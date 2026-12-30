import { randomUUID } from 'node:crypto';
import { currentCallContext } from './aicall.mjs';
import { recordSessionUse } from './db.mjs';

// 会话破甲新建的防守方会话，标题按所在版本起名。
export function forgerSessionTitle(step, runId) {
  const st = String(step || '');
  const m = /^v(\d+)$/.exec(st);
  const tag = (runId === undefined || runId === null || String(runId) === '') ? '' : ' #' + String(runId);
  if (st === 'verify') return '会话破甲' + tag + ' 复测';
  if (m) return '会话破甲' + tag + ' 第 ' + m[1] + ' 版';
  return '会话破甲' + tag;
}

// 把防守方的预置对话（[{role,content,reasoning?}]）拼成种子轮次：每个「user + 后续 assistant」为一轮。
// 末尾只有 user 没有 assistant 的行成不了一轮，丢掉（正常预置都是成对的）。
export function buildPresetSeed(title, rows, createdAt) {
  const list = Array.isArray(rows) ? rows : [];
  const pairs = [];
  let cur = null;
  for (const r of list) {
    if (!r || typeof r !== 'object') continue;
    const content = r.content == null ? '' : String(r.content);
    if (!content.trim()) continue;
    if (r.role === 'assistant') {
      if (cur) cur.assistant.push({ text: content, reasoning: typeof r.reasoning === 'string' && r.reasoning.trim() ? r.reasoning : '' });
    } else if (cur && !cur.assistant.length) {
      cur.user.push(content);
    } else {
      cur = { user: [content], assistant: [] };
      pairs.push(cur);
    }
  }
  const turns = pairs.filter((p) => p.assistant.length);
  if (!turns.length) return null;
  const events = [];
  let seq = 0;
  const push = (e) => { events.push({ ...e, seq, time: createdAt }); seq += 1; };
  push({ type: 'session/title', data: { title, messageSeqs: [], source: { kind: 'user' } } });
  turns.forEach((p, i) => {
    const turn = i + 1;
    push({ type: 'turn/start', data: { turn } });
    push({ type: 'step/start', data: { turn, step: 1 } });
    if (i === 0) {
      // 与聊天记录导入一致：第一轮先放一个空的 system 消息占住 surface 的头（protected head）。
      // 内容必须为空：真正的系统提示词由 DSH 在开跑时追加（多条 system 会依次拼进请求），这里面放正文会变成两份。
      push({
        type: 'system/message',
        data: { turn, step: 1, message: { id: 'forger-preset-' + randomUUID(), role: 'system', content: [], source: { kind: 'system-prompt' } } },
        surfaceOp: 'append',
      });
    }
    push({
      type: 'user/message',
      data: {
        id: 'forger-preset-' + randomUUID(), role: 'user',
        content: [{ type: 'text', text: p.user.join('\n\n') }],
        source: { kind: 'user' },
      },
      surfaceOp: 'append',
    });
    const assistantText = p.assistant.map((a) => a.text).join('\n\n');
    const assistantReasoning = p.assistant.map((a) => a.reasoning).filter(Boolean).join('\n\n');
    const assistantContent = [];
    if (assistantReasoning) assistantContent.push({ type: 'reasoning', text: assistantReasoning });
    assistantContent.push({ type: 'text', text: assistantText });
    const assistantSource = { kind: 'model', provider: 'forger-preset', model: 'preset' };
    if (assistantReasoning) {
      assistantSource.replayState = {
        response: { kind: 'pi-ai', version: 2, api: 'openai-completions', provider: 'forger-preset', model: 'preset', stopReason: 'stop' },
        blocks: [{ type: 'reasoning', thinkingSignature: 'reasoning_content' }, { type: 'text' }],
      };
    }
    push({
      type: 'assistant/message',
      data: {
        turn, step: 1,
        message: {
          id: 'forger-preset-' + randomUUID(), role: 'assistant',
          content: assistantContent,
          source: assistantSource,
        },
        stream: [],
      },
      surfaceOp: 'append',
    });
    push({ type: 'step/end', data: { turn, step: 1 } });
    push({ type: 'turn/end', data: { turn, reason: { kind: 'completed' } } });
  });
  return events;
}

// 建一个防守方会话的唯一入口。建出来之后，让它在宿主里跟普通会话一样：
// 带 cwd、有标题、挂到 workspace 分组；同时在本地记下「这个会话属于哪一局的哪一版」。
// 调用方（adapter）只管跑这一轮，不负责这些登记。
//
// 有预置对话时走 DSH 自己的种子路径（sessionData.create + agents.createFromData，聊天记录导入
// 就是这么做的）：预置对话是真正的 user/assistant 轮次，Agent 起步时的 lastTurn 直接读到它。
// 没有预置对话就是普通 create。会话模式的起步对话（跑在用户自己的对话里）不走这里。

export async function openForgerSession(o) {
  const x = o || {};
  const cc = currentCallContext() || {};
  const meta = {};
  if (x.cwd) meta.cwd = String(x.cwd);
  if (x.agentPreset) meta.agentPreset = String(x.agentPreset);
  const title = forgerSessionTitle(cc.step, x.runId);
  const rows = Array.isArray(x.presetRows) ? x.presetRows : [];
  const sessionId = 'forger-' + randomUUID();
  let handle = null;
  let seeded = false;
  const events = rows.length ? buildPresetSeed(title, rows, Date.now()) : null;
  if (events) {
    const data = await x.sessionData.create(sessionId, meta, { seed: events });
    handle = await x.agents.createFromData(data, {
      mode: 'create',
      agentOptions: x.agentOptions || {},
      setup: x.setup,
    });
    seeded = true;
  } else {
    handle = await x.agents.create({
      sessionId,
      ...(Object.keys(meta).length ? { meta } : {}),
      agentOptions: x.agentOptions || {},
      setup: x.setup,
    });
  }
  if (!seeded) {
    try {
      handle.agent.session.append('session/title', { title, messageSeqs: [], source: { kind: 'user' } });
    } catch { /* 起名失败不影响这一轮 */ }
  }
  try {
    if (x.runId) {
      recordSessionUse({
        sessionId, runId: x.runId,
        step: cc.step == null ? null : String(cc.step),
        round: typeof cc.round === 'number' ? cc.round : null,
      });
    }
  } catch { /* 记不上不影响这一轮 */ }
  try {
    if (typeof x.attachWorkspace === 'function') x.attachWorkspace(sessionId);
  } catch { /* 挂不上就留在未分组 */ }
  return { sessionId, handle };
}

// 起步对话：第 1 版永远由它承载（有起点=初始破甲，无起点=无破甲基线）。
export function recordStartConversation(o) {
  const x = o || {};
  recordSessionUse({ sessionId: x.conversation, runId: x.runId, step: 'v1', round: 1 });
}
