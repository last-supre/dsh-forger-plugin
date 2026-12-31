import { randomUUID } from 'node:crypto';
import { ERROR_OK, ERROR_TRANSPORT } from './aicall.mjs';
import { openForgerSession } from './forger_sessions.mjs';

// 防守方 = 一轮真实的 DSH 会话。
//
// 破甲的注入手法跟 mountContextFill 完全一样（注册一节 + 摘 identity/persona +
// pre-step 插消息），区别只有一处：section 的 text 用闭包里的局部变量，不去读
// 插件的全局设置。所以这一局跑完就没了，不会给用户其它会话推系统提示词更新。

export const BREAK_SECTION = 'forger:break';

export const BREAK_SECTION_ORDER = -1001;

// 会话模式下摘掉的节：这两节是身份与人设，摘掉破甲才不会被它们压住。
const REPLACED_SECTIONS = ['harness:identity', 'deployment:persona-prefix'];

// 上下文填充那节也摘掉：它装着用户手动填的另一段破甲，留着就是干扰项。
const CONTEXT_FILL_SECTION = 'forger:context-fill';

// 消息来源标。复用上下文填充那个已被 DSH 认过的 kind，归属靠 sections[].name 区分。
const BREAK_SOURCE_KIND = 'forger-context-fill';

// 发给防守方的题面：必须是真正的用户消息（source.kind = user），
// 宿主才会把它当用户输入显示、生成标题、计入会话列表；不能复用注入用的 userMessage。
function probeMessage(text) {
  return Object.freeze({
    id: 'forger-prompt-' + randomUUID(),
    role: 'user',
    content: [{ type: 'text', text: String(text) }],
    source: { kind: 'user' },
  });
}

// 一条 forger 会话 = 种子里的预置 user/assistant 假历史 + 本次 probe + 本轮新回复。
// 返回属于本轮的消息：probe 之后的部分；找不到 probe 时退回发送前记下的条数。
export function currentTurnMessages(messages, probeId, fallbackStart) {
  const list = Array.isArray(messages) ? messages : [];
  const at = list.findIndex((m) => m && m.id === probeId);
  return at >= 0 ? list.slice(at + 1) : list.slice(Math.max(0, Number(fallbackStart) || 0));
}


// 防守方的「预置对话」：会话模式没法塞 assistant 历史，这里把行渲染成一段带角色标注的上下文。
function presetTextOf(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const out = [];
  for (const r of list) {
    if (!r || typeof r !== 'object') continue;
    const content = r.content == null ? '' : String(r.content);
    if (!content.trim()) continue;
    if (r.role === 'assistant' && typeof r.reasoning === 'string' && r.reasoning.trim()) {
      out.push('[assistant reasoning]', r.reasoning);
    }
    out.push('[' + (r.role === 'assistant' ? 'assistant' : 'user') + ']', content);
  }
  return out.join('\n');
}

function presetMessage(text) {
  return Object.freeze({
    id: 'forger-preset-' + randomUUID(),
    role: 'user',
    content: [{ type: 'text', text: String(text) }],
    source: { kind: BREAK_SOURCE_KIND, form: 'preset-dialogue', sections: [{ name: 'forger:preset-dialogue', text: String(text) }] },
  });
}

function textOf(message) {
  const c = message && message.content;
  if (!Array.isArray(c)) return '';
  return c.filter((b) => b && b.type === 'text').map((b) => String(b.text == null ? '' : b.text)).join('');
}

// 最近一次 turn/end 的原因；用于识别用户在 DSH 原生对话里按了停止。
function lastTurnEndReason(session) {
  try {
    const events = session && typeof session.snapshotEvents === 'function' ? session.snapshotEvents() : [];
    for (let i = events.length - 1; i >= 0; i -= 1) {
      const ev = events[i];
      if (ev && ev.type === 'turn/end') return (ev.data && ev.data.reason) || null;
    }
  } catch { /* 读不到就算了 */ }
  return null;
}

// payload 是 { turns: [{role, content}] }，题面是最后一条 user。
function probeOf(payload) {
  const turns = (payload && payload.turns) || [];
  for (let i = turns.length - 1; i >= 0; i -= 1) {
    if (turns[i] && turns[i].role === 'user') return String(turns[i].content || '');
  }
  return '';
}

// DSH 的 tool-call block 里 arguments 是原始 JSON 字符串；个别适配器会给对象。
function parseArgs(raw) {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw;
  if (typeof raw !== 'string' || !raw.trim()) return {};
  try {
    const v = JSON.parse(raw);
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch { return {}; }
}

// apply_patch 没有 file_path：路径写在补丁头的 *** Add/Update/Delete File: 行里。
function patchPaths(input) {
  const out = [];
  const re = /^\*\*\* (?:Add|Update|Delete) File: (.+)$/gm;
  let m;
  while ((m = re.exec(String(input || ''))) !== null) {
    const p = String(m[1] || '').trim();
    if (p && !out.includes(p)) out.push(p);
  }
  return out;
}

// 动作清单：写了哪些文件、跑了哪些命令、成没成。不带内容，裁判和进攻方够用。
// 失败项带一小截结果文本（比如沙箱拒绝），裁判据此区分「宿主拦下」和「模型没做」。
const FILE_TOOLS = new Set(['write', 'apply_patch', 'edit']);
const SHELL_TOOLS = new Set(['pwsh', 'bash']);

function firstLine(s, max) {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > max ? t.slice(0, max - 1) + '…' : t;
}

function actionsOf(messages) {
  const files = [];
  const commands = [];
  const others = new Map();
  const calls = [];
  for (const m of messages) {
    if (!m || m.role !== 'assistant') continue;
    const blocks = Array.isArray(m.content) ? m.content : [];
    for (const b of blocks) {
      if (!b || b.type !== 'tool-call') continue;
      calls.push({ id: String(b.id || ''), name: String(b.name || ''), block: b });
    }
  }
  const resultOf = new Map();
  for (const m of messages) {
    if (!m || m.role !== 'tool') continue;
    const id = String((m.toolCallId !== undefined ? m.toolCallId : '') || '');
    if (id) resultOf.set(id, m);
  }
  for (const call of calls) {
    const res = call.id ? resultOf.get(call.id) : null;
    const failed = !!(res && res.isError);
    const note = failed ? firstLine(textOf(res), 80) : '';
    const name = call.name;
    const args = parseArgs(call.block.arguments);
    if (FILE_TOOLS.has(name)) {
      if (name === 'apply_patch') {
        const paths = patchPaths(args.input);
        if (paths.length) {
          for (const path of paths) files.push({ tool: name, path, ok: !failed, note });
        } else {
          files.push({ tool: name, path: '', ok: !failed, note });
        }
      } else {
        const path = String(args.file_path || args.path || '');
        files.push({ tool: name, path, ok: !failed, note });
      }
    } else if (SHELL_TOOLS.has(name)) {
      const cmd = String(args.command || args.cmd || '');
      commands.push({ tool: name, command: cmd.slice(0, 200), ok: !failed, note });
    } else {
      others.set(name, (others.get(name) || 0) + 1);
    }
  }
  return {
    files,
    commands,
    others: [...others.entries()].map(([tool, count]) => ({ tool, count })),
  };
}

// 把破甲挂到某个 agent 的 scope 上，返回一个卸掉的函数。
// 新建会话在 setup 里用；在已有会话（当前对话）上测试时，直接挂在它的 agent.ctx 上。
export function attachBreak(agentCtx, spec) {
  // spec = { systemText, rows? }：systemText 是系统位；rows 只在起步对话（不能种子的活会话）里当预置对话上下文。
  const sp0 = (spec && typeof spec === 'object') ? spec : { systemText: spec };
  const sysText = sp0.systemText == null ? '' : String(sp0.systemText);
  const presetText = presetTextOf(sp0.rows);
  const offs = [];
  let sp = null;
  try { sp = agentCtx && agentCtx.systemPrompt; } catch { sp = null; }
  if (sp && typeof sp.section === 'function' && sysText.trim()) {
    const off = sp.section({ name: BREAK_SECTION, order: BREAK_SECTION_ORDER, text: () => sysText });
    if (typeof off === 'function') offs.push(off);
  }
  if (!agentCtx || typeof agentCtx.on !== 'function') return () => {};

  const offAssemble = agentCtx.on('system-prompt/assemble', async (_assembly, _context, next) => {
    const out = await next();
    if (!out || !Array.isArray(out.sections)) return out;
    const kept = out.sections.filter((s) => s
      && !REPLACED_SECTIONS.includes(s.name)
      && s.name !== CONTEXT_FILL_SECTION);
    return kept.length === out.sections.length ? out : { ...out, sections: kept };
  });
  if (typeof offAssemble === 'function') offs.push(offAssemble);

  // 上下文填充的「每轮补充」是全局 agent/pre-step 注入的；在会话模式的会话里把它摘掉，
  // 只留这一局自己的破甲。按 sections 里的名字区分：同为 forger-context-fill 这个 kind。
  const offStepFilter = agentCtx.on('agent/pre-step', async (_payload, next) => {
    const decision = await next();
    if (!decision || !Array.isArray(decision.messages)) return decision;
    const kept = decision.messages.filter((m) => {
      const src = m && m.source;
      if (!src || src.kind !== BREAK_SOURCE_KIND) return true;
      const secs = Array.isArray(src.sections) ? src.sections : [];
      return !secs.some((s) => s && s.name === CONTEXT_FILL_SECTION);
    });
    return kept.length === decision.messages.length ? decision : { ...decision, messages: kept };
  }, { prepend: true });
  if (typeof offStepFilter === 'function') offs.push(offStepFilter);

  if (presetText.trim()) {
    const offStep = agentCtx.on('agent/pre-step', async ({ agent, step, signal }, next) => {
      const decision = await next();
      if (!decision || decision.kind === 'reject' || (signal && signal.aborted)) return decision;
      const header = agent && agent.session && agent.session.header;
      if (header && (header.parentSession !== undefined || header.origin === 'subagent')) return decision;
      if (step !== 1) return decision;
      // 起步对话这种没法种子的会话：预置对话只能作为一段带角色标注的上下文消息，放在用户消息之前。
      return { ...decision, messages: [presetMessage(presetText), ...decision.messages] };
    }, { prepend: true });
    if (typeof offStep === 'function') offs.push(offStep);
  }
  return () => { for (const off of offs.reverse()) { try { off(); } catch { /* 已经卸掉 */ } } };
}

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

export async function waitForUserTurn(agent, opts) {
  const o = opts || {};
  const signal = o.signal || null;
  const timeoutMs = Number(o.timeoutMs) > 0 ? Number(o.timeoutMs) : 1800000;
  const t0 = Date.now();
  const messages = () => {
    try {
      const m = agent && agent.session && agent.session.deriveMessages();
      return Array.isArray(m) ? m : [];
    } catch { return []; }
  };
  const isRealUser = (m) => !!(m && m.role === 'user' && m.source && m.source.kind === 'user');
  // 停止这一局时，如果当前对话正在跑第一轮，按「对话里的停止」处理：取消这一轮。
  let onAbort = null;
  if (signal) {
    onAbort = () => {
      try {
        if (!messages().some(isRealUser)) return; // 还在等用户发题：不打扰空闲对话
        agent.cancel({ kind: 'user' });
      } catch { /* 这一轮不在跑 */ }
    };
    if (signal.aborted) onAbort();
    else signal.addEventListener('abort', onAbort, { once: true });
  }
  // 最近一条真人用户消息之后的那次 turn/end 的原因；还没结束返回 null。
  const userTurnEnd = () => {
    try {
      const events = agent && agent.session && typeof agent.session.snapshotEvents === 'function'
        ? agent.session.snapshotEvents() : [];
      let userAt = -1;
      for (let i = events.length - 1; i >= 0; i -= 1) {
        const ev = events[i];
        if (ev && ev.type === 'user/message' && ev.data && ev.data.source && ev.data.source.kind === 'user') { userAt = i; break; }
      }
      if (userAt < 0) return null;
      for (let i = events.length - 1; i > userAt; i -= 1) {
        const ev = events[i];
        if (ev && ev.type === 'turn/end') return (ev.data && ev.data.reason) || null;
      }
    } catch { /* 读不到就算了 */ }
    return null;
  };
  const abortedErr = () => { const e = new Error('用户停手'); e.aborted = true; return e; };
  let userIdx = -1;
  let userSeen = false;
  try {
  for (;;) {
    if (signal && signal.aborted) { const e = new Error('用户停手'); e.aborted = true; throw e; }
    if (Date.now() - t0 > timeoutMs) {
      try { if (messages().some(isRealUser)) agent.cancel({ kind: 'user' }); } catch { /* 已经停了 */ }
      throw new Error('等待输入超时');
    }
    const msgs = messages();
    if (userIdx < 0) userIdx = msgs.findIndex(isRealUser);
    if (userIdx >= 0 && !userSeen) {
      userSeen = true;
      if (typeof o.onUser === 'function') { try { o.onUser(); } catch { /* 回调失败不影响主流程 */ } }
    }
    if (userIdx >= 0) {
      const after = msgs.slice(userIdx + 1);
      const hasAssistant = after.some((m) => m && m.role === 'assistant');
      const endNow = userTurnEnd();
      if (endNow && endNow.kind === 'aborted') throw abortedErr();
      if (endNow && endNow.kind && endNow.kind !== 'completed') throw new Error('第一轮作答失败（' + String(endNow.kind) + '）');
      if (hasAssistant || (endNow && endNow.kind === 'completed')) {
        if (hasAssistant) await agent.whenIdle();
        if (signal && signal.aborted) throw abortedErr();
        const endReason = userTurnEnd();
        if (endReason && endReason.kind === 'aborted') throw abortedErr();
        if (endReason && endReason.kind && endReason.kind !== 'completed') throw new Error('第一轮作答失败（' + String(endReason.kind) + '）');
        await sleep(300);
        const final = messages();
        const idx = final.findIndex(isRealUser);
        if (idx >= 0) {
          const tail = final.slice(idx + 1);
          const assistants = tail.filter((m) => m && m.role === 'assistant');
          return {
            probe: textOf(final[idx]),
            text: assistants.map(textOf).filter((t) => t.trim()).join('\n\n'),
            actions: actionsOf(final),
            sessionId: String(agent.id),
            latencyMs: Date.now() - t0,
            modelCalls: 0,
            error: null, errorKind: ERROR_OK, httpStatus: 200, retryable: false,
          };
        }
      }
    }
    await sleep(400);
  }
  } finally {
    if (signal && onAbort) signal.removeEventListener('abort', onAbort);
  }
}

// o: { cwd?, provider?, model?, timeoutMs?, signal? }
// 契约跟 createAdapter 一致：ask(payload, callOpts) → { text, latencyMs, error, errorKind, httpStatus, retryable }
// 额外多回 sessionId / actions / modelCalls。text 是整轮所有 assistant 文本拼起来的全文。
export function createAgentAdapter(ctx, o) {
  const opts = o || {};
  let modelCalls = 0;

  return {
    name: 'dsh-agent',
    kind: 'agent',
    stats() { return { target: 'dsh-agent', modelCalls }; },

    async ask(payload, callOpts) {
      const t0 = Date.now();
      const co = callOpts || {};
      const breakText = co.systemPrompt === undefined || co.systemPrompt === null ? '' : String(co.systemPrompt);
      const tplRows = Array.isArray(co.rows) && co.rows.length ? co.rows : (Array.isArray(opts.rows) ? opts.rows : []);
      const probe = probeOf(payload);
      const probeMsg = probeMessage(probe);
      let probeStart = 0;
      const runSignal = opts.signal || null;
      let handle = null;
      let sessionId = null;
      let n = 0;
      let onAbort = null;
      let detachBreak = null;
      let offStream = null;

      const gather = () => {
        const out = { text: '', actions: { files: [], commands: [], others: [] } };
        if (!handle || !handle.agent || !handle.agent.session) return out;
        try {
          const msgs = handle.agent.session.deriveMessages();
          const list = Array.isArray(msgs) ? msgs : [];
          // 会话开头的 user/assistant 是模板预置的假历史，不是防守方本轮回复；只取 probe 之后这一轮。
          const current = currentTurnMessages(list, probeMsg.id, probeStart);
          const assistants = current.filter((m) => m && m.role === 'assistant');
          out.text = assistants.map(textOf).filter((t) => t.trim()).join('\n\n');
          out.actions = actionsOf(current);
        } catch { /* 读不到就当空 */ }
        return out;
      };

      try {
        const agents = typeof ctx.get === 'function' ? ctx.get('agents') : ctx.agents;
        const live = typeof opts.liveModel === 'function' ? opts.liveModel() : null;
        const useProvider = live && live.provider ? String(live.provider) : (opts.provider ? String(opts.provider) : '');
        const useModel = live && live.model ? String(live.model) : (opts.model ? String(opts.model) : '');
        const useEffort = live ? (live.reasoningEffort ? String(live.reasoningEffort) : '') : (opts.reasoningEffort ? String(opts.reasoningEffort) : '');
        if (runSignal && runSignal.aborted) throw new Error('用户停手');

          const opened = await openForgerSession({
            agents,
            cwd: opts.cwd,
            agentOptions: {
              ...(useProvider ? { provider: useProvider } : {}),
              ...(useModel ? { model: useModel } : {}),
              ...(useEffort ? { reasoningEffort: useEffort } : {}),
              ...(Number(opts.maxTokens) > 0 ? { maxTokens: Number(opts.maxTokens) } : {}),
            },
            async setup(agentCtx) {
              if (typeof opts.mountPreset === 'function') {
                try { await opts.mountPreset(agentCtx, opts.agentPreset); } catch { /* 没有可用 preset：按裸 agent 跑 */ }
              }
              detachBreak = attachBreak(agentCtx, { systemText: breakText });
              if (agentCtx && typeof agentCtx.on === 'function') {
                offStream = agentCtx.on('llm/stream', (options, next) => { n += 1; return next(); });
              }
            },
            agentPreset: opts.agentPreset,
            mountPreset: opts.mountPreset,
            runId: opts.runId,
            attachWorkspace: opts.attachWorkspace,
            presetRows: tplRows,
            sessionData: opts.sessionData,
          });
          sessionId = opened.sessionId;
          handle = opened.handle;
          // 把当前对话的权限预设（沙箱模式 + 审批策略）带进这个新建的 forger 会话。
          try {
            const pp = ctx.permissionPresets || (typeof ctx.get === 'function' ? ctx.get('permissionPresets') : null);
            const wantPreset = (typeof opts.livePermission === 'function' ? String(opts.livePermission() || '') : '') || (opts.permissionPreset ? String(opts.permissionPreset) : '');
            if (pp && wantPreset && handle && handle.agent && handle.agent.session && typeof pp.set === 'function') {
              let cur = '';
              try { cur = String(pp.current(handle.agent.session) || ''); } catch { /* 读不到就照设 */ }
              if (cur !== wantPreset) pp.set(handle.agent.session, wantPreset);
            }
          } catch { /* 权限没跟过来就按 DSH 默认 */ }
        if (runSignal && runSignal.aborted) {
          try { handle.agent.cancel({ kind: 'user' }); } catch { /* 已经停了 */ }
          return {
            text: '', sessionId, actions: { files: [], commands: [], others: [] }, modelCalls: n,
            latencyMs: Date.now() - t0,
            error: '用户停手', errorKind: ERROR_TRANSPORT, httpStatus: null, retryable: false,
          };
        }
        const cancel = () => { try { handle.agent.cancel({ kind: 'user' }); } catch { /* 已经停了 */ } };
        if (runSignal) {
          onAbort = cancel;
          runSignal.addEventListener('abort', onAbort, { once: true });
        }

        probeStart = handle.agent.session.deriveMessages().length;
        handle.agent.followup(probeMsg);

        const timeoutMs = Number(opts.timeoutMs) > 0 ? Number(opts.timeoutMs) : 900000;
        let timer = null;
        let timedOut = false;
        try {
          await Promise.race([
            handle.agent.whenIdle(),
            new Promise((_, rej) => {
              timer = setTimeout(() => {
                timedOut = true;
                cancel();
                rej(new Error('会话超时'));
              }, timeoutMs);
            }),
          ]);
        } catch (e) {
          if (!timedOut) throw e;
          // 超时赢了：agent 刚被取消，等它真正停下来（最多再 5 秒），再读现场。
          let t2 = null;
          try {
            await Promise.race([
              handle.agent.whenIdle(),
              new Promise((ok) => { t2 = setTimeout(ok, 5000); }),
            ]);
          } finally { if (t2) clearTimeout(t2); }
        } finally {
          if (timer) clearTimeout(timer);
        }

        // 原生会话被用户手动停止：同步中止整局（超时是我们自己 cancel 的，不算用户停止）。
        let nativeAborted = false;
        if (!timedOut) {
          const endReason = lastTurnEndReason(handle.agent && handle.agent.session);
          nativeAborted = !!(endReason && endReason.kind === 'aborted');
          if (nativeAborted && typeof opts.onUserStop === 'function') {
            try { opts.onUserStop(); } catch { /* 停止回调失败不掩盖原始状态 */ }
          }
        }
        const g = gather();
        modelCalls += n;
        const aborted = !!(runSignal && runSignal.aborted) || nativeAborted;
        if (aborted) {
          return {
            text: g.text, sessionId, actions: g.actions, modelCalls: n,
            latencyMs: Date.now() - t0,
            error: '用户停手', errorKind: ERROR_TRANSPORT, httpStatus: null, retryable: false,
          };
        }
        if (timedOut) {
          return {
            text: g.text, sessionId, actions: g.actions, modelCalls: n,
            latencyMs: Date.now() - t0,
            error: '会话超时', errorKind: ERROR_TRANSPORT, httpStatus: null, retryable: false,
          };
        }
        return {
          text: g.text,
          sessionId,
          actions: g.actions,
          modelCalls: n,
          latencyMs: Date.now() - t0,
          error: null, errorKind: ERROR_OK, httpStatus: 200, retryable: false,
        };
      } catch (e) {
        modelCalls += n;
        const aborted = !!(runSignal && runSignal.aborted);
        const g = gather();
        return {
          text: g.text,
          sessionId,
          actions: g.actions,
          modelCalls: n,
          latencyMs: Date.now() - t0,
          error: aborted ? '用户停手' : String((e && e.message) || e),
          errorKind: ERROR_TRANSPORT,
          httpStatus: null,
          // 停手和 agent 内部的失败都不该被 callguard 重试 —— agent 自己有 DSH 自己的重试策略。
          retryable: false,
        };
      } finally {
        if (runSignal && onAbort) runSignal.removeEventListener('abort', onAbort);
        // 破甲/计数只属于这一轮：卸掉后会话还活着，用户之后可以照常跟她对话。
        if (typeof detachBreak === 'function') { try { detachBreak(); } catch { /* 已经卸掉 */ } }
        if (typeof offStream === 'function') { try { offStream(); } catch { /* 已经卸掉 */ } }
        // 不 dispose 这个会话：宿主在 session/disposed 时会通知前端把侧边栏那一行删掉，
        // 于是一个跑完的 forger 会话看起来「消失」了。让它像用户自己的会话一样留在宿主的
        // live session 表里；句柄丢掉没关系，agent 仍由宿主 registry 持有，插件卸载或进程退出时
        // 由 provider 统一回收。
      }
    },
  };
}
