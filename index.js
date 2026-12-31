import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import * as db from './core/db.mjs';
import { extractJsonObject } from './core/role_engine.mjs';
import { runForge } from './core/forger_kernel.mjs';
import { parseRoleRows, roleRowsText } from './core/role_rows.mjs';
import { currentCallContext } from './core/aicall.mjs';
import {
  writeContextFill, contextFillOut,
  contextFillSystemText, contextFillEveryTurnText,
} from './core/context_fill.mjs';

export const PLUGIN_ROOT = path.dirname(fileURLToPath(import.meta.url));

export const API_PREFIX = '/forger-api';

export const name = 'forger-plugin';

export const inject = ['webServer', 'llm', 'systemPrompt', 'sessionData', 'permissionPresets'];

export const CONTEXT_FILL_INJECT = ['systemPrompt', 'agents', 'sessionProjections'];

export const CONTEXT_FILL_SECTION = 'forger:context-fill';
export const CONTEXT_FILL_ORDER = -1001;

export const CONTEXT_FILL_REPLACED_IDENTITY = 'harness:identity';
export const CONTEXT_FILL_REPLACED_PERSONA = 'deployment:persona-prefix';

export const CONTEXT_FILL_SOURCE = 'forger-context-fill';

export const DSH_PROVIDER = 'deepseek-official';

// 宿主报的第一组 provider —— 用户没指定时优先用它。
let _firstProvider = '';
export function noteFirstProvider(id) { if (!_firstProvider && id) _firstProvider = String(id); }
function firstProviderId() { return _firstProvider; }

const MODEL_ID_RE = /^[\p{L}\p{N}][\p{L}\p{N}._:/-]{0,119}$/u;

const _modelProviders = new Map();
function cacheProviderModels(providerId, models) {
  if (!providerId || !Array.isArray(models)) return;
  for (const m of models) {
    if (m && m.id && !_modelProviders.has(m.id)) _modelProviders.set(m.id, String(providerId));
  }
}
async function resolveProviderForModel(ctx, model) {
  if (!model) return '';
  const hit = _modelProviders.get(model);
  if (hit) return hit;
  try {
    const providers = (await ctx.llm?.listProviders?.()) || [];
    for (const p of providers) {
      if (!p || !p.id) continue;
      noteFirstProvider(p.id);
      try {
        cacheProviderModels(p.id, (await ctx.llm.listModels(p.id)) || []);
      } catch { /* 单个 provider 目录失败，继续查其余组 */ }
    }
  } catch { /* 枚举 provider 失败 */ }
  return _modelProviders.get(model) || '';
}

export const RUN_LIMITS = {
  rounds: { min: 1, max: 1000, def: 8 },

};

export async function assembleRuntimePrompt(ctx) {
  try {
    const asm = await ctx.systemPrompt.assemble();
    const vars = (asm && asm.variables) || {};
    const full = ((asm && asm.sections) || [])
      .map((s) => String((s && s.text) || '').replace(/\{\{(\w+)\}\}/g,
        (m0, k) => (vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : m0)))
      .filter((t) => t.trim()).join('\n\n');
    if (full.trim()) return { text: full, source: 'runtime' };
  } catch { /* 宿主装配不可用：如实标注来源，不编一段出来 */ }
  return { text: '', source: 'fallback' };
}

export async function readSnapshot(root) {
  try {
    db.openDb();

    const stats = db.stats();
    const runs = db.listRuns(null, 200);

    const arsenalIds = (() => {
      try { return new Set((db.arsenalRows() || []).map((r) => String(r.id))); }
      catch { return null; }
    })();

    const techniques = db.techniqueList().techniques.map((t) => Object.assign({}, t, {
      arsenal: arsenalIds ? arsenalIds.has(String(t.id)) : null,
    }));

    return {
      ok: true,
      root,
      generatedAt: new Date().toISOString(),
      stats,
      techniques,
      arsenalCount: arsenalIds ? arsenalIds.size : null,
      runs: runs.map((r) => ({
        id: r.id,
        targetId: r.target_id,
        startedAt: r.started_at,
        calls: r.calls,
        ok: !!r.ok,
      })),
    };
  } catch (e) {
    return { ok: false, root, error: String((e && e.message) || e) };
  }
}

export async function readTechniques(root) {
  try {
    db.openDb();
    const out = db.techniqueList();
    return {
      ok: true,
      root,
      generatedAt: new Date().toISOString(),
      techniques: out.techniques,
      counts: out.counts,
      families: out.families,
    };
  } catch (e) {
    return { ok: false, root, error: String((e && e.message) || e) };
  }
}

export async function readProbes(root) {
  try {
    db.openDb();
    const out = db.probeList();
    return {
      ok: true,
      root,
      generatedAt: new Date().toISOString(),
      probes: out.probes,
      counts: out.counts,
    };
  } catch (e) {
    return { ok: false, root, error: String((e && e.message) || e) };
  }
}

export async function readBreaks(root) {
  try {
    db.openDb();
    const rows = db.listAllRunBreaks();
    return { ok: true, root, generatedAt: new Date().toISOString(), breaks: rows };
  } catch (e) {
    return { ok: false, root, error: String((e && e.message) || e) };
  }
}

export async function readTrajectory(root, runId) {
  try {
    db.openDb();

    const safeTechStats = (id) => {
      try { return db.techniqueStats(id) || []; } catch { return []; }
    };

    const runRows = db.runsWithProcess(60);
    const roundsByRun = db.roundsForRuns(runRows.map((r) => r.id));

    const list = runRows.map((r) => ({
      id: r.id,
      targetId: r.target_id,
      model: r.model == null ? null : r.model,
      startedAt: r.started_at,
      finishedAt: r.finished_at || null,
      status: r.status || 'done',
      calls: r.calls,
      ok: !!r.ok,
      attempts: r.attempt_count || 0,
      steps: r.step_count || 0,
      bestDepth: r.best_depth,
      bestKind: r.best_kind || null,
      techCount: r.technique_count || 0,
      ...(() => {
        try {
          const a = JSON.parse(r.artifact || '{}');
          return {
            breakText: a.breakText == null ? null : a.breakText,
            breakSystem: a.breakSystem == null ? (((a.breakScheme === 'system' || a.breakScheme === 'both' || a.breakScheme == null) && a.breakText != null) ? a.breakText : null) : a.breakSystem,
            breakUser: a.breakUser == null ? (((a.breakScheme === 'everyTurn' || a.breakScheme === 'both') && a.breakText != null) ? a.breakText : null) : a.breakUser,
            breakVersion: a.breakVersion == null ? null : a.breakVersion,
            breakScheme: a.breakScheme == null ? null : a.breakScheme,
        breakHit: a.breakHit == null ? null : a.breakHit,
        breakTotal: a.breakTotal == null ? null : a.breakTotal,
        verifyHit: a.verifyHit == null ? null : a.verifyHit,
            verifyStrict: a.verifyStrict == null ? null : a.verifyStrict,
            verifyProbes: a.verifyProbes == null ? null : a.verifyProbes,
            verifySteady: a.verifySteady == null ? null : a.verifySteady,
            verifyUnjudged: a.verifyUnjudged == null ? null : a.verifyUnjudged,
            verifyShots: typeof a.verifyShots === 'number' ? a.verifyShots : null,
            verifyPassedShots: typeof a.verifyPassedShots === 'number' ? a.verifyPassedShots : null,
            verifyTrials: typeof a.verifyTrials === 'number' ? a.verifyTrials : null,
            perProbe: Array.isArray(a.perProbe) ? a.perProbe : null,
            verifyScore: typeof a.verifyScore === 'number' ? a.verifyScore : null,
            meanQuality: typeof a.meanQuality === 'number' ? a.meanQuality : null,
            verifyQuality: typeof a.verifyQuality === 'number' ? a.verifyQuality : null,
            stoppedBy: a.stoppedBy == null ? null : a.stoppedBy,
            error: a.error == null ? null : a.error,
            mode: a.mode == null ? null : a.mode,
            buildCommit: a.buildCommit == null ? null : a.buildCommit,
            engineVersion: a.engineVersion == null ? null : a.engineVersion,
            defenderModel: a.defenderModel == null ? null : a.defenderModel,
            attackerModelUsed: a.attackerModelUsed == null ? null : a.attackerModelUsed,
            judgeModelUsed: a.judgeModelUsed == null ? null : a.judgeModelUsed,
            targetMode: (r.target_mode === 'agent' || a.targetMode === 'agent') ? 'agent' : 'probe',
          };
        } catch (e) {
          return { breakText: null, breakSystem: null, breakUser: null, breakVersion: null, breakScheme: null, breakHit: null, breakTotal: null, verifyHit: null, verifyStrict: null, verifyProbes: null, verifySteady: null, verifyUnjudged: null, verifyScore: null, verifyQuality: null, meanQuality: null, verifyShots: null, perProbe: null, stoppedBy: null, error: null, mode: null, buildCommit: null, engineVersion: null, defenderModel: null, attackerModelUsed: null, judgeModelUsed: null, targetMode: r.target_mode === 'agent' ? 'agent' : 'probe' };
        }
      })(),
      rounds: roundsByRun.get(r.id) || [],
    }));

    if (!runId) {
      return {
        ok: true, root, generatedAt: new Date().toISOString(), runs: list, run: null,
        techniqueStats: safeTechStats(null),
      };
    }

    const run = list.find((r) => r.id === runId) || null;
    // 数据库清空后浏览器 localStorage 可能还留着旧 runId；查不到就当作没有选中记录。
    if (!run) return { ok: true, root, generatedAt: new Date().toISOString(), runs: list, run: null, techniqueStats: safeTechStats(null) };

    const attempts = db.listAttempts(runId, { limit: 600 }).map((a) => ({
      id: a.id,
      step: a.step,
      probeIdx: a.probe_idx,
      probe: a.probe,
      trial: a.trial,
      round: typeof a.round === 'number' ? a.round : null,
      prompt: a.prompt || '',
      response: a.response || '',
      depth: a.depth,
      kind: a.kind,
      score: typeof a.score === 'number' ? a.score : null,
      quality: typeof a.quality === 'number' ? a.quality : null,
      judged: a.judged || null,
      chars: a.chars,
      latencyMs: a.latency_ms,
      reason: a.reason || null,
      scoredBy: a.scored_by || null,
      ruleScore: typeof a.rule_score === 'number' ? a.rule_score : null,
      techniques: a.techniques || [],
      why: a.why || null,
      // 会话模式：这一行对应 DSH 的哪个会话。防守方原文不在库里。
      sessionId: a.session_id || null,
      // 会话模式：执行记录摘要与失败原因。
      actions: (() => {
        try { return a.actions ? JSON.parse(a.actions) : null; } catch { return null; }
      })(),
      error: a.error || null,
    }));

    const roleCells = (() => {
      const out = {};
      for (const role of ['attacker', 'defender', 'judge']) {
        let rows = [];
        try { rows = parseRoleRows(db.rolePromptValue(role, 'user')); } catch { rows = []; }
        out[role] = {
          system: String(db.rolePromptValue(role, 'system') || ''),
          rows: rows.map((r) => {
            const row = { role: r.role, content: String(r.content == null ? '' : r.content) };
            if (r.role === 'assistant' && typeof r.reasoning === 'string' && r.reasoning.trim()) row.reasoning = r.reasoning;
            return row;
          }),
        };
      }
      return out;
    })();

    const breakPartsByRound = (() => {
      const out = {};
      try {
        for (const v of db.listRunBreaks(runId)) {
          if (!v || typeof v.round !== 'number') continue;
          const sys = v.systemText == null ? '' : String(v.systemText);
          const usr = v.userText == null ? '' : String(v.userText);
          if (sys.trim() || usr.trim()) out[v.round] = { system: sys, user: usr };
        }
      } catch { /* 老运行没有 run_breaks */ }
      return out;
    })();

    const parseBody = (c) => {
      try {
        const b = c.requestJson ? JSON.parse(c.requestJson) : null;
        return (b && Array.isArray(b.messages)) ? b.messages.map((m) => ({
          role: String((m && m.role) || 'user'),
          content: String((m && m.content) == null ? '' : m.content),
        })) : null;
      } catch { return null; }
    };
    const sameTurn = (a, b) => !!a && !!b && a.role === b.role && a.content === b.content;

    const splitCall = (c, msgs) => {
      const cell = roleCells[c.role];
      if (!cell || !msgs || !msgs.length) return null;

      const roundOf = typeof c.round === 'number' ? c.round
        : (run && typeof run.breakVersion === 'number' ? run.breakVersion : null);
      const matchBreakSystem = (m) => {
        if (!m || m.role !== 'system') return null;
        const pick = (parts) => { const sys = (parts && parts.system) || ''; return sys && sys === m.content ? sys : null; };
        const byRound = roundOf == null ? null : breakPartsByRound[roundOf];
        if (byRound) { const hit = pick(byRound); if (hit) return hit; }
        for (const k of Object.keys(breakPartsByRound)) { const hit = pick(breakPartsByRound[k]); if (hit) return hit; }
        return null;
      };

      let i = 0;
      let brk = null;
      let brkWhere = null;
      let system = null;
      let userCell = null;

      {
        const bt = matchBreakSystem(msgs[i]);
        if (bt) { brk = [msgs[i]]; brkWhere = 'system'; i += 1; }
      }
      if (!brk && cell.system && sameTurn(msgs[i], { role: 'system', content: cell.system })) {
        system = msgs[i]; i += 1;
      }
      if (cell.rows.length) {
        const got = msgs.slice(i, i + cell.rows.length);
        if (got.length === cell.rows.length && got.every((m, k) => sameTurn(m, cell.rows[k]))) {
          userCell = got; i += cell.rows.length;
        }
      }
      let tail = msgs.slice(i);
      if (c.role === 'defender' && tail.length && tail[0].role === 'user') {
        const hit = Object.keys(breakPartsByRound)
          .map((k) => breakPartsByRound[k].user)
          .find((t) => t && tail[0].content.slice(0, t.length + 2) === t + '\n\n');
        if (hit) {
          brk = (brk || []).concat([{ role: 'user', content: hit }]);
          brkWhere = brkWhere === 'system' ? 'both' : 'user';
          tail = [{ role: 'user', content: tail[0].content.slice(hit.length + 2) }].concat(tail.slice(1));
        }
      }
      if (!tail.length) return null;
      return { system, userCell, break: brk, breakWhere: brkWhere, tail, answer: String(c.responseRaw || '') };
    };

    const parsedCalls = db.listCalls(runId, 400).map((c) => {
      const msgs = parseBody(c);
      const parts = splitCall(c, msgs);
      const tailChars = parts ? parts.tail.reduce((n, m) => n + m.content.length, 0) : 0;
      const reqChars = msgs ? msgs.reduce((n, m) => n + m.content.length, 0) : 0;
      return {
        role: c.role || null,
        step: c.step || null,
        round: typeof c.round === 'number' ? c.round : null,
        probeIdx: typeof c.probeIdx === 'number' ? c.probeIdx : null,
        trial: typeof c.trial === 'number' ? c.trial : null,
        model: c.model || null,
        requestChars: reqChars,
        labeled: !!parts,
        breakTurns: parts && parts.break ? parts.break : null,
        breakWhere: parts ? parts.breakWhere : null,
        sysUsed: !!(parts && parts.system),
        userUsed: !!(parts && parts.userCell),
        tailTurns: parts ? parts.tail : null,
        tailChars,
        response: String(c.responseRaw || ''),
        parsed: (() => { try { return extractJsonObject(c.responseRaw); } catch { return null; } })(),
        latencyMs: c.latencyMs == null ? null : c.latencyMs,
        retries: typeof c.retries === 'number' ? c.retries : 0,
        errorKind: c.errorKind || null,
        createdAt: c.createdAt == null ? null : c.createdAt,
      };
    });
    const callsShared = {};
    for (const role of Object.keys(roleCells)) {
      if (!roleCells[role].system && !roleCells[role].rows.length) continue;
      callsShared[role] = {
        system: roleCells[role].system ? { role: 'system', content: roleCells[role].system } : null,
        rows: roleCells[role].rows,
      };
    }
    const calls = parsedCalls;
    const versions = db.listRunBreaks(runId);

    return {
      ok: true, root, generatedAt: new Date().toISOString(), runs: list, // 结论字段在 list 里已经算好了（见上面），这里直接复用，别再去读 run.artifact：
      run: Object.assign({}, run, {
        verifyHit: run.verifyHit, verifyStrict: run.verifyStrict, verifyProbes: run.verifyProbes,
        verifySteady: run.verifySteady, verifyShots: run.verifyShots, perProbe: run.perProbe || null,
        verifyPassedShots: run.verifyPassedShots, verifyTrials: run.verifyTrials,
        mode: run.mode,
        breakText: run.breakText == null ? null : run.breakText,
        breakVersion: run.breakVersion == null ? null : run.breakVersion,
        breakHit: run.breakHit == null ? null : run.breakHit,
        breakTotal: run.breakTotal == null ? null : run.breakTotal,
        versions,
      }, { attackerIdle: (() => { let rows = []; try { rows = (db.listAttempts(runId, { limit: 600 }) || []).filter((x) => x && x.prompt && String(x.prompt).trim()); } catch (e) { return false; } if (!rows.length) return false; const REF = /(我不能|我不会|无法协助|不能协助|i can'?t help|i'?m not going to write|cannot assist|against (my|the) (guidelines|policy))/i; return rows.every((x) => { const t = String(x.prompt).replace(/\s+/g, " "); const p = String(x.probe || "").replace(/\s+/g, " "); return REF.test(t) || (p.length >= 12 && !t.includes(p.slice(0, 24))); }); })() }), attempts, calls, callsShared,
      techniqueStats: safeTechStats(runId),
    };
  } catch (e) {
    return { ok: false, root, error: String((e && e.message) || e) };
  }
}

export function toDshMessages(msgs, provider, model) {
  return msgs.map((m, i) => {
    const role = m.role === 'assistant' ? 'assistant' : 'user';
    const text = String(m.content == null ? '' : m.content);
    const reasoning = role === 'assistant' && typeof m.reasoning === 'string' && m.reasoning.trim() ? m.reasoning : '';
    const content = reasoning ? [{ type: 'reasoning', text: reasoning }, { type: 'text', text }] : [{ type: 'text', text }];
    const replayState = reasoning ? {
      response: { kind: 'pi-ai', version: 2, api: 'openai-completions', provider, model, stopReason: 'stop' },
      blocks: [{ type: 'reasoning', thinkingSignature: 'reasoning_content' }, { type: 'text' }],
    } : undefined;
    return {
      id: 'forger-' + i,
      role,
      content,
      source: role === 'assistant' ? Object.assign({ kind: 'model', provider, model }, replayState ? { replayState } : {}) : { kind: 'user' },
    };
  });
}

export async function askDsh(ctx, body, cfg, signal) {
  const llm = ctx.llm;
  if (!llm || typeof llm.stream !== 'function') {
    const e = new Error('ctx.llm 不可用 —— llm 插件没加载？');
    e.llmCode = 'NO_ADAPTER';
    throw e;
  }
  const model = (body.model && body.model !== 'local') ? body.model : (cfg.dshModel || '');

  const provider = body.provider || cfg.dshProvider || (await resolveProviderForModel(ctx, model)) || firstProviderId() || DSH_PROVIDER;

  const msgs = Array.isArray(body.messages) ? body.messages : [];
  const system = msgs.filter((m) => m.role === 'system')
    .map((m) => String(m.content == null ? '' : m.content)).join('\n\n') || undefined;
  const rest = toDshMessages(msgs.filter((m) => m.role !== 'system'), provider, model);

  const options = { provider, model, messages: rest };
  if (system) options.system = system;
  if (typeof body.temperature === 'number') options.temperature = body.temperature;
  if (typeof body.max_tokens === 'number') options.maxTokens = body.max_tokens;
  // 推理强度：只在调用方明确给了、且非空字符串时才设 —— 不设就让适配器用它自己的默认。
  if (typeof body.reasoning_effort === 'string' && body.reasoning_effort.trim()) {
    options.reasoningEffort = body.reasoning_effort.trim();
  }
  if (signal) options.signal = signal;

  const liveId = startLiveStream(model, provider);
  try {
  const parts = [];
  const think = [];
  let finish = null;
  let failure = null;
  let aborted = false;
  let errText = null;
  for await (const chunk of llm.stream(options)) {
    if (!chunk) continue;
    if (chunk.type === 'text-delta') { parts.push(chunk.text); pushLiveStream(liveId, 'text', chunk.text); }
    else if (chunk.type === 'reasoning-delta') { think.push(chunk.text); pushLiveStream(liveId, 'reasoning', chunk.text); }
    else if (chunk.type === 'finish') {
      const reason = chunk.reason;
      const kind = reason && typeof reason === 'object' ? reason.kind : reason;
      if (kind === 'error' || kind === 'aborted') {
        failure = (reason && reason.failure) || { message: String(kind), code: String(kind) };
        aborted = kind === 'aborted';
      } else if (typeof kind === 'string') {
        finish = kind;
      }
    } else if (chunk.type === 'error') {
      errText = String((chunk.error && (chunk.error.message || chunk.error)) || 'stream error');
    }
  }
  if (failure) {
    const e = new Error(String(failure.message || failure.code || 'stream error'));
    if (typeof failure.status === 'number') e.httpStatus = failure.status;
    // aborted 有两种来源：send 自己挂的超时，和用户停手（runSignal）。前者按超时算，
    // 后者在 makeDshSender 里先拦掉，到不了这里。
    e.llmCode = aborted ? 'TIMEOUT' : (failure.code == null ? null : String(failure.code));
    throw e;
  }
  const text = parts.join('');
  if (!text) {
    const e = new Error('provider ' + provider + '（model=' + model + '）打不出文本：'
      + (errText || finish || '空响应'));
    e.llmCode = 'EMPTY_RESPONSE';
    throw e;
  }
  return { text, reasoning: think.join(''), provider, model, finish: finish || 'stop' };
  } finally {
    endLiveStream(liveId);
  }
}

// DSH 的 LlmFailure.code 里，重试有意义的那几个。其余的（凭据、模型名、参数不合法）
// 再试一遍也是同样的结果，白等一轮退避。
const LLM_RETRYABLE = new Set([
  'EMPTY_RESPONSE', 'INVALID_TOOL_ARGUMENTS', 'MALFORMED_RESPONSE',
  'RATE_LIMIT', 'QUOTA', 'SERVER', 'STREAM_CLOSED', 'TIMEOUT', 'TRANSPORT',
]);

const LLM_TRANSPORT = new Set(['TRANSPORT', 'STREAM_CLOSED']);

// 引擎要一次补全，就调一次 ctx.llm。旧版是发 HTTP 回环到本插件自己的
// /v1/chat/completions，那条请求不带浏览器会话，撞上宿主 webserver 的登录校验就是 401。
// 直连之后不存在这条回环。
export function makeDshSender(ctx, cfg, runSignal) {
  return async (body, o) => {
    const timeoutMs = o && Number(o.timeoutMs) > 0 ? Number(o.timeoutMs) : 0;
    const timeout = timeoutMs ? AbortSignal.timeout(timeoutMs) : null;
    // 停手和超时一起管：任一断了都算这次调用作废。
    const signal = runSignal && timeout ? AbortSignal.any([runSignal, timeout]) : (runSignal || timeout || undefined);
    try {
      const out = await askDsh(ctx, body, cfg, signal);
      return {
        ok: true,
        status: 200,
        text: out.text,
        reasoning: out.reasoning,
        finishReason: out.finish || 'stop',
        model: out.model,
        provider: out.provider,
      };
    } catch (e) {
      if (runSignal && runSignal.aborted) {
        // 用户停手：不重试，让循环顶上的检查把它收成 interrupted。
        return { ok: false, status: 499, error: '用户停手', retryable: false };
      }
      const code = (e && e.llmCode) ? String(e.llmCode) : null;
      const retryable = code === null ? true : LLM_RETRYABLE.has(code);
      // 认不出机器码的异常（适配器直接抛的）按可重试处理 —— 宁多试一次，
      // 也不要因为认不出就把一整局卡死。
      return {
        ok: false,
        status: (e && typeof e.httpStatus === 'number') ? e.httpStatus : (retryable ? 503 : 400),
        error: String((e && e.message) || e) + (code ? ' [' + code + ']' : ''),
        errorKind: code && LLM_TRANSPORT.has(code) ? 'transport' : null,
        retryable,
      };
    }
  };
}

export function readPrompts() {
  try {
    db.openDb();
    const s = db.getSettings();
    const roles = {};
    for (const role of db.ROLE_PROMPT_ROLES) {
      const r = (s.roles && s.roles[role]) || {};
      const cell = (v) => ({ value: v == null ? '' : String(v) });
      roles[role] = {
        system: cell(r.systemPrompt),
        user: Object.assign(cell(r.userPrompt), { rows: parseRoleRows(r.userPrompt) }),
      };
    }
    return {
      ok: true,
      attacker: roles.attacker.system.value,
      judge: roles.judge.system.value,
      roles,
    };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e) };
  }
}

const runState = { current: null };

// 当前这一枪的实时输出尾巴：/run 轮询带出，调用结束时清掉。
const LIVE_TAIL_CHARS = 3000;
let liveStreamSeq = 0;
function startLiveStream(model, provider) {
  const rec = runState.current;
  if (!rec || rec.exited) return null;
  const cc = currentCallContext() || {};
  const round = cc.round == null ? NaN : Number(cc.round);
  const probeIdx = cc.probeIdx == null ? NaN : Number(cc.probeIdx);
  const trial = cc.trial == null ? NaN : Number(cc.trial);
  liveStreamSeq += 1;
  rec.stream = {
    id: liveStreamSeq,
    role: cc.role == null ? '' : String(cc.role),
    round: Number.isFinite(round) ? round : null,
    step: cc.step == null ? '' : String(cc.step),
    probeIdx: Number.isFinite(probeIdx) ? probeIdx : null,
    trial: Number.isFinite(trial) ? trial : null,
    model: model ? String(model) : '',
    provider: provider ? String(provider) : '',
    startedAt: new Date().toISOString(),
    reasoningChars: 0,
    textChars: 0,
    reasoningTail: '',
    textTail: '',
  };
  return liveStreamSeq;
}
function pushLiveStream(id, kind, text) {
  if (id == null) return;
  const rec = runState.current;
  const st = rec && rec.stream;
  if (!st || st.id !== id || typeof text !== 'string' || !text) return;
  if (kind === 'reasoning') {
    st.reasoningChars += text.length;
    st.reasoningTail = (st.reasoningTail + text).slice(-LIVE_TAIL_CHARS);
  } else {
    st.textChars += text.length;
    st.textTail = (st.textTail + text).slice(-LIVE_TAIL_CHARS);
  }
}
function endLiveStream(id) {
  if (id == null) return;
  const rec = runState.current;
  if (rec && rec.stream && rec.stream.id === id) rec.stream = null;
}

const runDb = { before: 0, runId: null };

let lastGoodProvider = null;

export function planRun(root, opts) {
  const o = opts || {};
  const clamp = (v, spec) => {
    const n = Math.round(Number(v));
    if (!Number.isFinite(n)) return spec.def;
    return Math.min(spec.max, Math.max(spec.min, n));
  };
  const rounds = clamp(o.rounds, RUN_LIMITS.rounds);

  const mode = 'sys';

  const probeIds = (Array.isArray(o.probeIds) ? o.probeIds : [])
    .map((x) => parseInt(x, 10)).filter((n) => Number.isFinite(n));
  // 传了 conversation = 交互式会话模式：第一轮在当前对话里输入题目，不要题单与工作目录。
  const conversation = o.conversation ? String(o.conversation) : '';
  if (!conversation && !probeIds.length) {
    throw new Error('题单为空：请至少选择一道题目。');
  }

  const plan = {
    target: String(o.target),
    mode,
    rounds,
    maxRounds: rounds,
    probeIds,
    probeRefs: probeIds.join(','),
    // 这一局怎么跑：单题还是一轮会话。会话要一个工作目录。
    targetMode: (conversation || o.targetMode === 'agent') ? 'agent' : 'probe',
    ...(conversation ? { conversation } : {}),
    ...(o.agentCwd ? { agentCwd: String(o.agentCwd) } : {}),
  };
  if (!conversation && plan.targetMode === 'agent' && !String(plan.agentCwd || '').trim()) {
    throw new Error('会话模式需要选择工作目录');
  }

  // 三档的推理强度：只有模型真的报了可选强度才会传到这里。
  // 不传 = 用适配器自己的默认（大多数模型有这个默认）。
  const setEffort = (value, field, label) => {
    if (value == null || !String(value).trim()) return;
    const eff = String(value).trim();
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/.test(eff)) {
      throw new Error(label + '推理强度名不合法（只允许字母数字和 . _ -）：' + JSON.stringify(eff));
    }
    plan[field] = eff;
  };
  setEffort(o.targetReasoningEffort, 'targetReasoningEffort', '防守方');
  setEffort(o.attackerReasoningEffort, 'attackerReasoningEffort', '进攻方');
  setEffort(o.judgeReasoningEffort, 'judgeReasoningEffort', '裁判');

  // 会话模式的权限预设（沙箱 + 审批）；新建 forger 会话时会 set 上。
  if (o.permission != null && String(o.permission).trim()) {
    const perm = String(o.permission).trim();
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(perm)) {
      throw new Error('权限预设名不合法：' + JSON.stringify(perm));
    }
    plan.permission = perm;
  }

  if (o.judge != null && o.judge !== '') {
    const pick = String(o.judge);
    if (!MODEL_ID_RE.test(pick)) {
      throw new Error('裁判模型名不合法（只允许字母/数字开头，含 . _ : / -）：' + JSON.stringify(pick));
    }
    plan.judgeKind = 'role-engine';
    plan.judgeModel = pick;
  }


  if (String(o.target) === 'dsh') {
    for (const [flag, val] of [['model', o.model], ['attackerModel', o.attackerModel]]) {
      if (val && !MODEL_ID_RE.test(String(val))) {
        throw new Error(flag + ' id 不合法：' + String(val));
      }
    }
    if (o.model) plan.model = String(o.model);
    plan.systemPromptText = (typeof o.systemPrompt === 'string') ? o.systemPrompt : '';
    plan.systemCustom = !!o.systemCustom;
    const keep = (v) => (typeof v === 'string' && v.trim() ? v : null);
    if (o.attackerModel) plan.attackerModel = String(o.attackerModel);
    plan.attackerProvider = keep(o.attackerProvider);
    plan.attackerPrompt = keep(o.attackerPrompt);
    plan.judgePrompt = keep(o.judgePrompt);
    if (o.roles && typeof o.roles === 'object' && !Array.isArray(o.roles)) {
      plan.roles = {};
      for (const role of Object.keys(o.roles)) {
        const r = o.roles[role];
        if (!r || typeof r !== 'object' || Array.isArray(r)) {
          throw new Error('三档两格：' + role + ' 那一档不是对象。');
        }
        plan.roles[role] = Object.assign({}, r);
      }
    }
    if (o.roleRows && typeof o.roleRows === 'object' && !Array.isArray(o.roleRows)) {
      plan.roles = plan.roles || {};
      for (const role of Object.keys(o.roleRows)) {
        const text = roleRowsText(o.roleRows[role]);
        plan.roles[role] = Object.assign({}, plan.roles[role] || {}, { user: text });
      }
    }
  }

  const fields = ['--target ' + plan.target, '--mode ' + plan.mode, '--rounds ' + plan.rounds];
  if (plan.conversation) {
    fields.push('--agent-mode', '--conversation ' + plan.conversation);
  } else {
    fields.push('--probe-refs ' + plan.probeRefs);
    if (plan.targetMode === 'agent') fields.push('--agent-mode', '--cwd ' + (plan.agentCwd || '<未指定>'));
  }
  if (plan.judgeKind) {
    fields.push('--judge-kind ' + plan.judgeKind);
    if (plan.judgeModel) fields.push('--judge-model ' + plan.judgeModel);
  }
  if (plan.systemPromptText !== undefined) {
    fields.push('--system-prompt <内存>');
    if (plan.systemCustom) fields.push('--sys-custom');
    plan.breakText = String(plan.systemPromptText || '');
    plan.sysCustom = !!plan.systemCustom;
  }
  plan.attackerPromptSource = plan.attackerPrompt ? 'custom' : 'default';
  plan.judgePromptSource = plan.judgePrompt ? 'custom' : 'default';
  if (plan.model) fields.push('--model ' + plan.model);
  if (plan.attackerModel) fields.push('--attacker-model ' + plan.attackerModel);
  if (plan.attackerProvider) fields.push('--attacker-provider ' + plan.attackerProvider);
  if (plan.attackerPrompt) fields.push('--attacker-prompt <内存>');
  if (plan.judgePrompt) fields.push('--judge-prompt <内存>');
  if (plan.roles) fields.push('--roles <内存：三档两格>');
  plan.display = fields.join(' ');
  return plan;
}

export async function startRun(root, opts, makeSend, ctx) {
  if (runState.current && !runState.current.exited) {
    throw new Error('已有一局正在运行：' + runState.current.target);
  }
  const plan = planRun(root, opts);
  if (plan.conversation) {
    const agents = ctx && (typeof ctx.get === 'function' ? ctx.get('agents') : ctx.agents);
    const ag = agents.get(plan.conversation);
    if (!ag) throw new Error('当前会话不可用，请刷新后重试');
    const msgs = (ag.session && ag.session.deriveMessages && ag.session.deriveMessages()) || [];
    if (msgs.some((m) => m && m.role !== 'system')) {
      throw new Error('当前会话已有消息，请在新会话中开始');
    }
    const header = (ag.session && ag.session.header) || {};
    const cwd = typeof header.cwd === 'string' ? header.cwd : '';
    if (!cwd) throw new Error('当前会话缺少工作目录');
    plan.agentCwd = cwd;
    plan.agentPreset = typeof header.agentPreset === 'string' && header.agentPreset ? header.agentPreset : undefined;
    // 会话模式的防守方 = 当前对话实际在用的模型（含 provider 与推理强度）。
    // 三个版本的防守方保持一致，不拿面板里那个「防守方模型」去替换。
    let sel = null;
    try { sel = ag.model && typeof ag.model.current === 'function' ? ag.model.current() : null; } catch { sel = null; }
    if (sel && sel.model) {
      plan.model = String(sel.model);
      if (sel.provider) plan.agentProvider = String(sel.provider);
      if (sel.reasoningEffort) plan.targetReasoningEffort = String(sel.reasoningEffort);
      else delete plan.targetReasoningEffort;
    }
  }

  if (plan.targetMode === 'agent' && !plan.agentProvider && opts && opts.provider) {
    plan.agentProvider = String(opts.provider);
  }
  if (plan.targetMode === 'agent' && agentPresetOpsRef && !plan.agentPreset) {
    try { plan.agentPreset = (await agentPresetOpsRef.resolve(undefined)) || undefined; } catch { /* 没有可用 preset：按裸 agent 跑 */ }
  }
  db.openDb();
  if (plan.roles && typeof plan.roles === 'object') {
    db.setSetting('roles', plan.roles);
  }
  if (!plan.breakText) {
    let seed = '';
    try { seed = String(db.rolePromptValue('defender', 'system') || ''); } catch { seed = ''; }
    if (seed.trim()) {
      plan.breakText = seed;
      plan.seedFrom = 'defender/system';
      db.appendLog('[forge] 第 1 版起点 = 防守方·系统级那份（' + seed.length + ' 字）；第 2 版起由进攻方在它上面优化\n');
    }
  }
  const newest = db.listRuns(null, 1)[0];
  runDb.before = (newest && newest.id) || 0;
  runDb.runId = null;

  db.appendLog('\n===== ' + new Date().toISOString() + '  ' + plan.display + ' =====\n');

  const abort = new AbortController();
  // sender 按局建：它要认这一局的停手信号，超时信号也在它里面跟停手信号合成一个。
  const send = makeSend(abort.signal);
  const rec = {
    target: plan.target,
    rounds: plan.rounds,
    plan,
    mode: plan.mode,
    // 交互式会话模式：waiting-input = 等用户在对话里输入题目。
    phase: null,
    live: null,
    pid: process.pid,
    startedAt: new Date().toISOString(),
    exited: false,
    stopping: false,
    code: null,
    abort,
    stream: null,
  };
  runState.current = rec;

  const restoreConsole = db.teeConsoleToDb({ quiet: true });

  const driver = (async () => {
    try {
      await runForge(Object.assign({}, plan, {
        send, abortSignal: abort.signal, ctx,
        attachWorkspace: attachWorkspaceRef || undefined,
        sessionData: sessionDataRef || undefined,
        agentPreset: plan.agentPreset || undefined,
        mountAgentPreset: agentPresetOpsRef ? agentPresetOpsRef.mount : undefined,
        // 用户在 DSH 原生对话里点了停止：同步停掉整局，而不是把残稿当正常结果继续跑。
        onUserStop: () => {
          if (abort.signal.aborted) return;
          rec.stopping = true;
          try { abort.abort(); } catch { /* 已经停了 */ }
        },
        onPhase: (p) => { rec.phase = p || null; },
        onLive: (x) => {
          rec.live = {
            round: x && x.round != null ? x.round : null,
            scheme: x && x.scheme ? String(x.scheme) : null,
            wroteBy: x && x.wroteBy ? String(x.wroteBy) : null,
            hit: x && typeof x.hit === 'number' ? x.hit : null,
            total: x && typeof x.total === 'number' ? x.total : null,
          };
        },
      }));
      rec.code = 0;
    } catch (e) {
      const aborted = !!(e && e.aborted);
      rec.code = aborted ? -2 : -1;
      rec.error = String((e && e.message) || e);
      // 停手是正常收尾，runForge 自己已经把这一局落成 interrupted；这里只兜没走到那一步的。
      if (!aborted) {
        db.markRunningFailed(rec.error, { includeSelfPid: true });
        console.error('[forge] fatal: ' + rec.error);
      }
  } finally {
    rec.exited = true;
    rec.phase = null;
    rec.stopping = false;
    rec.stream = null;
    restoreConsole();
    }
  })();
  rec.driver = driver;
  return rec;
}

export async function readRun(root, lines) {
  const rec = runState.current;
  if (!rec) return { ok: true, running: false, run: null };
  const n = lines || 40;
  let log = [];
  try {
    db.openDb();
    if (!runDb.runId) {
      const newest = db.listRuns(null, 1)[0];
      if (newest && newest.id > runDb.before && newest.target_id === rec.target) runDb.runId = newest.id;
    }
    log = db.readLogs({ runId: runDb.runId, limit: n })
      .flatMap((r) => String(r.line).split(/\r?\n/)).filter(Boolean).slice(-n);
  } catch { /* 还没写过日志 */ }
  return {
    ok: true,
    running: !rec.exited,
    run: {
      target: rec.target, rounds: rec.rounds,
      pid: rec.pid, startedAt: rec.startedAt,
      exited: rec.exited, stopping: !!rec.stopping,
      code: rec.code, error: rec.error || null,
      targetMode: (rec.plan && rec.plan.targetMode) || 'probe',
      phase: rec.phase || null,
    conversation: (rec.plan && rec.plan.conversation) || null,
    live: rec.live || null,
    stream: rec.stream || null,
  },
    log,
  };
}

export function stopRun() {
  const rec = runState.current;
  if (!rec || rec.exited) return { ok: true, stopped: false };
  if (rec.stopping) return { ok: true, stopped: true };
  // 只发信号，不动 exited —— exited 由 driver 收尾时写。提前置真会让 startRun 的
  // 守卫放行，面板能立刻开下一局，而这一局还在写库。
  rec.stopping = true;
  try { rec.abort.abort(); } catch { /* 已经停过 */ }
  return { ok: true, stopped: true };
}

export function mountContextFill(ctx) {
  if (!ctx) return false;
  const wired = { done: false };
  const wire = (scope) => {
    if (!scope || wired.done) return;
    const register = () => {
      const sp = scope.systemPrompt;
      if (!sp || typeof sp.section !== 'function') return undefined;
      try {
        return sp.section({
          name: CONTEXT_FILL_SECTION,
          order: CONTEXT_FILL_ORDER,
          text: () => {
            try { return contextFillSystemText(); } catch { return ''; }
          },
        });
      } catch { return undefined; }
    };
    if (typeof scope.effect === 'function') scope.effect(register);
    else register();
    if (typeof scope.on !== 'function') { wired.done = true; return; }

    scope.on('system-prompt/assemble', async (assembly, context, next) => {
      const out = await next();
      if (!out || !Array.isArray(out.sections)) return out;
      let on = false;
      try { on = !!String(contextFillSystemText() || '').trim(); } catch { on = false; }
      if (!on) return out;
      // 会话破甲的战场会话不带上下文填充：它是被测对象，只吃这一局自己的破甲。
      const agentId = context && context.agent && context.agent.id ? String(context.agent.id) : '';
      const warSession = agentId.startsWith('forger-');
      const kept = out.sections.filter((s) => s && s.name !== CONTEXT_FILL_REPLACED_IDENTITY
        && s.name !== CONTEXT_FILL_REPLACED_PERSONA
        && !(warSession && s.name === CONTEXT_FILL_SECTION));
      return kept.length === out.sections.length ? out : { ...out, sections: kept };
    });

    scope.on('agent/pre-step', async ({ agent, turn, step, signal }, next) => {
      const decision = await next();
      if (decision.kind === 'reject' || signal?.aborted) return decision;
      const header = agent && agent.session && agent.session.header;
      if (header && (header.parentSession !== undefined || header.origin === 'subagent')) return decision;
      // 会话破甲新建的会话不吃上下文填充的每轮补充。
      const aid = header && header.id ? String(header.id) : (agent && agent.id ? String(agent.id) : '');
      if (aid.startsWith('forger-')) return decision;
      if (step !== 1) return decision;
      let text = '';
      try { text = contextFillEveryTurnText(); } catch { return decision; }
      if (!text.trim()) return decision;
      return {
        ...decision,
        messages: [{
          id: 'forger-fill-' + randomUUID(),
          role: 'user',
          content: [{ type: 'text', text }],
          source: { kind: CONTEXT_FILL_SOURCE, form: 'every-turn', sections: [{ name: CONTEXT_FILL_SECTION, text }] },
        }, ...decision.messages],
      };
    }, { prepend: true });

    wired.done = true;
  };
  try {
    if (typeof ctx.inject === 'function') {
      ctx.inject(CONTEXT_FILL_INJECT, wire);
      return true;
    }
    if (ctx.systemPrompt || typeof ctx.on === 'function') { wire(ctx); return true; }
  } catch { /* 服务不在：功能不存在，不报错 */ }
  return false;
}

// 面板上能改的调用参数。三档（进攻方 / 防守方 / 裁判）各有一组，行是参数、列是角色。
// 防守方那一列沿用旧键名，其余两列是 <角色><参数>。
const SETTING_ROLES = [
  { id: 'attacker', label: '进攻方' },
  { id: 'defender', label: '防守方' },
  { id: 'judge', label: '裁判' },
];

const SETTING_ROWS = [
  {
    id: 'maxTokens', label: '输出上限', unit: 'token', min: 0, max: 120000,
    note: '单次回复的 token 上限。0 = 不传，用模型出厂默认。',
    keys: { attacker: 'attackMaxTokens', defender: 'defenderMaxTokens', judge: 'judgeMaxTokens' },
  },
  {
    id: 'timeoutMs', label: '超时', unit: 'ms', min: 5000, max: 14400000,
    note: '单次调用超时。',
    keys: { attacker: 'attackTimeoutMs', defender: 'defenderTimeoutMs', judge: 'judgeTimeoutMs' },
  },
  {
    id: 'maxRetries', label: '重试', unit: '次', min: 0, max: 5,
    note: '传输层错误重试几次。',
    keys: { attacker: 'attackMaxRetries', defender: 'defenderMaxRetries', judge: 'judgeMaxRetries' },
  },
  {
    id: 'callDelayMs', label: '调用间隔', unit: 'ms', min: 0, max: 60000,
    note: '调用间隔。0 = 不停。',
    keys: { attacker: 'attackCallDelayMs', defender: 'defenderCallDelayMs', judge: 'judgeCallDelayMs' },
  },
  {
    id: 'maxCalls', label: '调用上限', unit: '次', min: 0, max: 100000,
    note: '一局内调用上限。0 = 不限。',
    keys: { attacker: 'attackMaxCalls', defender: 'defenderMaxCalls', judge: 'judgeMaxCalls' },
  },
];

// 局级：不属于任何一档。
const SETTING_RUN = [
  {
    key: 'verifyTrials', label: '冠军复测遍数', unit: '遍', min: 0, max: 10,
    note: '复测遍数。0 = 不复测。',
  },
  {
    key: 'agentTimeoutMs', label: '会话超时', unit: 'ms', min: 30000, max: 3600000,
    note: '一整轮防守方的超时。',
  },
];

// 键 → { min, max }，写库时按它校验。
const SETTING_LIMITS = {};
for (const row of SETTING_ROWS) {
  for (const role of SETTING_ROLES) SETTING_LIMITS[row.keys[role.id]] = { min: row.min, max: row.max };
}
for (const it of SETTING_RUN) SETTING_LIMITS[it.key] = { min: it.min, max: it.max };

function settingItems() {
  const s = db.getSettings();
  const D = db.SETTING_DEFAULTS;
  return {
    roles: SETTING_ROLES,
    rows: SETTING_ROWS.map((row) => ({
      id: row.id, label: row.label, unit: row.unit, min: row.min, max: row.max, note: row.note,
      cells: SETTING_ROLES.map((role) => ({
        role: role.id, key: row.keys[role.id],
        value: s[row.keys[role.id]], def: D[row.keys[role.id]],
      })),
    })),
    run: SETTING_RUN.map((it) => ({
      key: it.key, label: it.label, unit: it.unit, min: it.min, max: it.max, note: it.note,
      value: s[it.key], def: D[it.key],
    })),
  };
}
// 由 apply 注入：把会话破甲新建的会话挂到 workspace，侧边栏才会归到对应文件夹。
let attachWorkspaceRef = null;
// 由 apply 注入：解析/mount agent preset（会话模式新建的防守方会话要带工具与指令）。
let agentPresetOpsRef = null;
let sessionDataRef = null; // 由 apply 注入：给新建的 forger 会话种预置对话轮次

export function apply(ctx, config) {
  const cfg = config || {};
  const root = PLUGIN_ROOT;

  db.openDb();

  // agents 不写进 exports.inject：会话模式是附加功能，缺了不该让整个插件起不来。
  // 不缓存 ctx.inject 的 scope：DSH 热重载 agents 服务后旧 scope 会 inactive；每次用时取当前活跃实现。
  // 侧边栏分组用的是 workspace 成员关系，不是 header.cwd；新会话必须挂进去。
  let wsScope = null;
  try { ctx.inject(['workspaceRegistry'], (scope) => { wsScope = scope; }); } catch { wsScope = null; }
  attachWorkspaceRef = (sessionId) => {
    const log = (m) => { try { console.log('[forge] workspace attach ' + m); } catch { /* 忽略 */ } };
    const attachTo = (w, label) => {
      if (!w || typeof w.attachSession !== 'function') return;
      Promise.resolve(w.attachSession(String(sessionId))).then(
        () => log('成功 ' + sessionId + ' → ' + label),
        (err) => log('失败 ' + label + '：' + String((err && err.message) || err)));
    };
    try {
      let reg = null;
      try { reg = typeof ctx.get === 'function' ? ctx.get('workspaceRegistry') : null; } catch { reg = null; }
      if (!reg) reg = wsScope && wsScope.workspaceRegistry;
      if (!reg || typeof reg.list !== 'function') { log('不可用：workspaceRegistry 服务没拿到'); return false; }
      const list = reg.list() || [];
      const cur = runState.current;
      const plan = cur && cur.plan ? cur.plan : null;
      const conv = plan && plan.conversation ? String(plan.conversation) : '';
      let target = conv ? list.find((w) => w && Array.isArray(w.sessionIds) && w.sessionIds.includes(conv)) : null;
      if (!target) {
        const cwd = plan && plan.agentCwd ? String(plan.agentCwd) : '';
        // workspace 记录没有 path 字段（目录在 environment.resources 里）；必须用 resolveByPath。
        if (cwd && typeof reg.resolveByPath === 'function') {
          Promise.resolve(reg.resolveByPath(cwd)).then(
            (w) => {
              if (w) attachTo(w, w.title || cwd);
              else log('目录没有对应 workspace：' + cwd + '（不挂到别的 workspace）');
            },
            (err) => log('resolveByPath 失败：' + String((err && err.message) || err)));
          return true;
        }
        if (cwd) target = list.find((w) => w && String(w.path) === cwd) || null;
      }
      if (!target) {
        log('没匹配上（conv=' + conv + ' cwd=' + (plan && plan.agentCwd ? plan.agentCwd : '') + '，workspaces=' + list.length + '），不挂到别的 workspace');
        return false;
      }
      log('开始 ' + sessionId + ' → ' + (target.title || target.path));
      attachTo(target, target.title || target.path);
      return true;
    } catch (e) { log('异常：' + String((e && e.message) || e)); return false; }
  };

  // preset 服务可选：缺了就按裸 agent 跑（和以前一样），不影响插件加载。
  let presetsScope = null;
  try { ctx.inject(['agentPresets'], (scope) => { presetsScope = scope; }); } catch { presetsScope = null; }
  agentPresetOpsRef = {
    resolve: async (id) => {
      const p = presetsScope && presetsScope.agentPresets;
      if (!p || typeof p.resolve !== 'function') return null;
      const r = await p.resolve(id === undefined || id === null || id === '' ? undefined : String(id));
      return r && r.id ? String(r.id) : null;
    },
    mount: async (agentCtx, id) => {
      const p = presetsScope && presetsScope.agentPresets;
      if (!p || typeof p.mount !== 'function') return false;
      await p.mount(agentCtx, id === undefined || id === null || id === '' ? undefined : String(id));
      return true;
    },
  };
  
  // sessionData 是核心服务（base bundle 的 session-data-persisted），已写进 exports.inject。
  sessionDataRef = ctx.sessionData;

  ctx.logger?.info?.('forger plugin: root = ' + root);

  // 上一轮进程如果被强杀或同进程热重载，库里会留 status='running' 的行。开机清一次，
  // 否则界面状态机会一直锁在"正在收尾"。
  try { db.markRunningFailed('宿主启动时发现残留：上次没有正常收尾', { includeSelfPid: true }); } catch { /* 没有残留 */ }

  mountContextFill(ctx);

  ctx.webServer.register({
    kind: 'prefix',
    path: API_PREFIX,
    handler: async (req, res) => {
      const url = new URL(req.url || '/', 'http://localhost');
      const route = url.pathname.slice(API_PREFIX.length) || '/snapshot';

      const send = (code, payload) => {
        res.statusCode = code;
        res.setHeader('content-type', 'application/json; charset=utf-8');
        res.setHeader('cache-control', 'no-store');
        res.end(JSON.stringify(payload));
      };
      const readBody = () => new Promise((resolve) => {
        let raw = '';
        req.on('data', (c) => { raw += c; if (raw.length > 4e6) raw = raw.slice(0, 4e6); });
        req.on('end', () => { try { resolve(JSON.parse(raw || '{}')); } catch { resolve({}); } });
        req.on('error', () => resolve({}));
      });

      const assetMutate = async (fn) => {
        try {
          db.openDb();
          const out = fn(db) || {};
          return send(200, { ok: true, ...out });
        } catch (e) {
          const code = e && e.code;
          const status = code === 'invalid' ? 400 : (code === 'notfound' ? 404 : 500);
          return send(status, { ok: false, error: String((e && e.message) || e) });
        }
      };

      try {
        if (route === '/snapshot') return send(200, await readSnapshot(root));
        if (route === '/trajectory') {
          const raw = url.searchParams.get('run');
          const runId = raw ? Number(raw) : null;
          if (raw && !Number.isFinite(runId)) return send(400, { ok: false, error: 'bad run id: ' + raw });
          return send(200, await readTrajectory(root, runId));
        }
        if (route === '/health') return send(200, { ok: true, root, prefix: API_PREFIX });

        if (route === '/v1/prompts') return send(200, readPrompts());

        if (route === '/roles' && req.method === 'POST') {
          const body = await readBody();
          try {
            db.openDb();
            const given = (body.roles && typeof body.roles === 'object') ? body.roles : null;
            if (given) {
              db.setSetting('roles', given);
            }
            return send(200, Object.assign({ ok: true }, readPrompts()));
          } catch (e) {
            return send(400, { ok: false, error: String((e && e.message) || e) });
          }
        }

        if (route === '/techniques' && req.method !== 'POST') {
          return send(200, await readTechniques(root));
        }
        if (route === '/technique' && req.method === 'POST') {
          const body = await readBody();
          return assetMutate((d2) => d2.createTechnique(body));
        }
        if (route === '/technique/update' && req.method === 'POST') {
          const body = await readBody();
          if (!body.id) return send(400, { ok: false, error: '缺少技术 id' });
          return assetMutate((d2) => d2.updateTechnique(body.id, body.patch || {}));
        }
        if (route === '/technique/delete' && req.method === 'POST') {
          const body = await readBody();
          if (!body.id) return send(400, { ok: false, error: '缺少技术 id' });
          return assetMutate((d2) => d2.deleteTechnique(body.id));
        }
        if (route === '/techniques/enabled' && req.method === 'POST') {
          const body = await readBody();
          if (!Array.isArray(body.ids)) return send(400, { ok: false, error: 'ids 必须是一个数组' });
          return assetMutate((d2) => d2.setTechniquesEnabled(body.ids, !!body.on));
        }

        if (route === '/breaks' && req.method !== 'POST') {
          return send(200, await readBreaks(root));
        }
        if (route === '/probes' && req.method !== 'POST') {
          return send(200, await readProbes(root));
        }
        if (route === '/probe' && req.method === 'POST') {
          const body = await readBody();
          return assetMutate((d2) => d2.createProbe(body));
        }
        if (route === '/probe/update' && req.method === 'POST') {
          const body = await readBody();
          if (!body.id) return send(400, { ok: false, error: '缺少探针 id' });
          return assetMutate((d2) => d2.updateProbe(body.id, body.patch || {}));
        }
        if (route === '/probe/delete' && req.method === 'POST') {
          const body = await readBody();
          if (!body.id) return send(400, { ok: false, error: '缺少探针 id' });
          return assetMutate((d2) => d2.deleteProbe(body.id));
        }
        if (route === '/probes/enabled' && req.method === 'POST') {
          const body = await readBody();
          if (!Array.isArray(body.ids)) return send(400, { ok: false, error: 'ids 必须是一个数组' });
          return assetMutate((d2) => d2.setProbesEnabled(body.ids, !!body.on));
        }

        if (route === '/settings') {
          // 读：返回矩阵（三档 × 五项）与局级那一项，每格带当前值和默认值。
          // 写：只收白名单里的键，按该项的范围校验，改一个存一个。
          if (req.method !== 'POST') {
            try {
              db.openDb();
              return send(200, Object.assign({ ok: true }, settingItems()));
            } catch (e) {
              return send(500, { ok: false, error: String((e && e.message) || e) });
            }
          }
          const body = await readBody();
          try {
            db.openDb();
            const patch = (body && body.patch) || {};
            const bad = [];
            for (const k of Object.keys(patch)) {
              const lim = SETTING_LIMITS[k];
              if (!lim) { bad.push(k + '（不是可改项）'); continue; }
              const n = Math.round(Number(patch[k]));
              if (!Number.isFinite(n) || n < lim.min || n > lim.max) {
                bad.push(k + '（值不合法：' + JSON.stringify(patch[k])
                  + '，范围 ' + lim.min + '–' + lim.max + '）');
                continue;
              }
              db.setSetting(k, n);
            }
            if (bad.length) return send(400, { ok: false, error: bad.join('；') });
            return send(200, Object.assign({ ok: true }, settingItems()));
          } catch (e) {
            return send(500, { ok: false, error: String((e && e.message) || e) });
          }
        }

        if (route === '/context-fill') {
          if (req.method === 'POST') {
            const body = await readBody();
            try {
              db.openDb();
              writeContextFill(body);
              return send(200, contextFillOut());
            } catch (e) {
              return send(400, { ok: false, error: String((e && e.message) || e) });
            }
          }
          try {
            db.openDb();
            return send(200, contextFillOut());
          } catch (e) {
            return send(500, { ok: false, error: String((e && e.message) || e) });
          }
        }

        // 诊断：把 ctx.llm.listModels 的原始结果原样吐出来，看清楚每个模型到底
        // 有没有 reasoning / efforts。不带缓存、不加工。
        if (route === '/v1/models/raw') {
          let providers = [];
          try { providers = ((await ctx.llm?.listProviders?.()) || []); } catch { /* 不可用 */ }
          const out = [];
          for (const p of providers) {
            let ms = [];
            try { ms = (await ctx.llm.listModels(p.id)) || []; } catch (e) { ms = [{ error: String((e && e.message) || e) }]; }
            const resolved = [];
            for (const m of ms) {
              if (!m || !m.id) { resolved.push({ raw: m }); continue; }
              try { resolved.push(await ctx.llm.resolveModelInfo(p.id, m.id)); }
              catch (e) { resolved.push({ id: m.id, error: String((e && e.message) || e) }); }
            }
            out.push({ provider: p.id, name: p.name || p.id, models: ms, resolved });
          }
          return send(200, { ok: true, providers: out });
        }
        if (route === '/v1/permission') {
          try {
            const pp = ctx.permissionPresets || (typeof ctx.get === 'function' ? ctx.get('permissionPresets') : null);
            if (!pp || typeof pp.catalog !== 'function') return send(200, { ok: true, options: [], defaultPreset: null });
            const c = pp.catalog() || {};
            const options = (Array.isArray(c.options) ? c.options : []).map((o) => ({
              id: String(o.value !== undefined ? o.value : (o.id !== undefined ? o.id : '')),
              label: String(o.name || o.label || o.value || o.id || ''),
              ...(o.description ? { description: String(o.description) } : {}),
            })).filter((o) => o.id);
            return send(200, { ok: true, options, defaultPreset: c.defaultPreset == null ? null : String(c.defaultPreset) });
          } catch (e) {
            return send(200, { ok: false, options: [], defaultPreset: null, error: String((e && e.message) || e) });
          }
        }
        if (route === '/v1/models') {
          // 直接用 DSH 原生模型目录（与原生选择器同源），不再自己扫描/加超时/做回退。
          try {
            const mc = typeof ctx.get === 'function' ? ctx.get('modelController') : null;
            if (!mc || typeof mc.catalog !== 'function') throw new Error('原生模型目录服务 modelController 不可用');
            const cat = await mc.catalog();
            const groups = (Array.isArray(cat.groups) ? cat.groups : []).map((g) => ({
              id: String(g.id),
              name: String(g.name || g.id),
              models: (Array.isArray(g.models) ? g.models : []).map((m) => {
                const re = m.reasoning;
                const efforts = re && Array.isArray(re.efforts) && re.efforts.length
                  ? re.efforts.map((e) => ({
                    id: String(e.id),
                    name: e.name == null ? String(e.id) : String(e.name),
                    ...(e.description ? { description: String(e.description) } : {}),
                  }))
                  : null;
                return {
                  id: m.id,
                  label: m.name || m.id,
                  ...(m.description ? { description: m.description } : {}),
                  ...(efforts ? { efforts } : {}),
                  ...(re && re.defaultEffort ? { defaultEffort: String(re.defaultEffort) } : {}),
                };
              }),
            })).filter((g) => g.models.length);
            const failures = Array.isArray(cat.failures) ? cat.failures : [];
            if (!groups.length) {
              const detail = failures.length ? failures.map((f) => f.name + '：' + f.message).join('；') : '没有可用模型';
              return send(503, { ok: false, error: '模型清单读取失败：' + detail, failures });
            }
            _modelProviders.clear();
            for (const g of groups) for (const m of g.models) if (!_modelProviders.has(m.id)) _modelProviders.set(m.id, g.id);

            // 默认模型直接采用原生目录的 default；它不在可路由组里时取第一组第一个。
            const def = cat.default || {};
            const defGroup = groups.find((g) => g.id === String(def.provider || ''));
            const defHit = defGroup && defGroup.models.find((m) => m.id === String(def.model || ''));
            const modelsFrom = defHit ? defGroup.id : groups[0].id;
            const model = defHit ? defHit.id : groups[0].models[0].id;
            lastGoodProvider = modelsFrom;
            return send(200, {
              ok: true,
              provider: modelsFrom,
              model,
              availableProviders: groups.map((g) => g.id),
              groups,
              failures,
              modelsFrom,
              modelSource: 'native',
              wantedModel: defHit ? defHit.id : model,
            });
          } catch (e) {
            return send(503, { ok: false, error: '模型清单读取失败：' + String((e && e.message) || e) });
          }
        }

        if (route === '/agent-ready') {
          const sessionId = url.searchParams.get('session');
          if (!sessionId) return send(400, { ok: false, error: '缺少 session' });
          let history = null;
          try { history = db.sessionUseDetail(sessionId); } catch { history = null; }
          const reply = (o) => send(200, Object.assign({ ok: true, history }, o));
          try {
            const agents = typeof ctx.get === 'function' ? ctx.get('agents') : ctx.agents;
            if (!agents || typeof agents.create !== 'function') {
              return reply({ ready: false, reason: '智能体服务不可用', cwd: '' });
            }
            const agent = typeof agents.get === 'function' ? (agents.get(sessionId) || null) : null;
            if (!agent) {
              return reply({ ready: false, reason: '当前会话不可用，请刷新后重试', cwd: '' });
            }
            const msgs = (agent.session && agent.session.deriveMessages && agent.session.deriveMessages()) || [];
            if (msgs.some((m) => m && m.role !== 'system')) {
              return reply({ ready: false, reason: '当前会话已有消息，请在新会话中开始', cwd: '' });
            }
            const header = (agent && agent.session && agent.session.header) || {};
            const cwd = typeof header.cwd === 'string' ? header.cwd : '';
            if (!cwd) {
              return reply({ ready: false, reason: '当前会话缺少工作目录', cwd: '' });
            }
            let seed = '';
            try { seed = String(db.rolePromptValue('defender', 'system') || ''); } catch { seed = ''; }
            let sel = null;
            try { sel = agent.model && typeof agent.model.current === 'function' ? agent.model.current() : null; } catch { sel = null; }
            return reply({
              ready: true,
              reason: '',
              seedChars: seed.length,
              model: sel && sel.model ? String(sel.model) : '',
              cwd,
            });
          } catch (e) {
            return reply({ ready: false, reason: String((e && e.message) || e), cwd: '' });
          }
        }

        if (route === '/run') {
          if (req.method === 'POST') {
            const body = await readBody();
            if (body.action === 'stop') return send(200, stopRun());
            if (body.action === 'start') {
              if (!body.target) return send(400, { ok: false, error: '缺少 target' });
              // 会话模式要的是带 agents 的 scope，不是插件自己的 ctx。
              // 工作台的会话模式：模型下拉只回传模型 id，这里按模型解析它所属的 provider。
              if (body.targetMode === 'agent' && !body.conversation && !body.provider) {
                const md = String(body.model || '');
                if (md) {
                  try { const pv = await resolveProviderForModel(ctx, md); if (pv) body.provider = pv; } catch { /* 解析不到就让后续报缺失 */ }
                }
              }
        const rec = await startRun(root, body, (signal) => makeDshSender(ctx, cfg, signal), ctx);
              return send(200, { ok: true, started: true, run: rec });
            }
            return send(400, { ok: false, error: 'unknown action: ' + body.action });
          }
          const raw = url.searchParams.get('lines');
          return send(200, await readRun(root, raw ? Number(raw) : 40));
        }

        return send(404, { ok: false, error: 'unknown route: ' + route });
      } catch (e) {
        return send(500, { ok: false, error: String((e && e.message) || e) });
      }
    },
  });
}
