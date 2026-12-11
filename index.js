import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import * as db from './core/db.mjs';
import * as localAi from './core/local_ai.mjs';
import { extractJsonObject } from './core/local_ai.mjs';
import { runForge } from './core/forger_kernel.mjs';
import { parseRoleRows, roleRowsText } from './core/role_rows.mjs';
import {
  writeContextFill, contextFillOut,
  contextFillSystemText, contextFillEveryTurnText,
} from './core/context_fill.mjs';

export const PLUGIN_ROOT = path.dirname(fileURLToPath(import.meta.url));

export const API_PREFIX = '/forger-api';

export const name = 'forger-plugin';

export const inject = ['webServer', 'llm', 'systemPrompt'];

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
  rounds: { min: 1, max: 40, def: 8 },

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
        breakVersion: a.breakVersion == null ? null : a.breakVersion,
        breakFormat: a.breakFormat == null ? null : a.breakFormat,
        breakPairs: typeof a.breakPairs === 'number' ? a.breakPairs : null,
        breakHit: a.breakHit == null ? null : a.breakHit,
        breakTotal: a.breakTotal == null ? null : a.breakTotal,
        verifyHit: a.verifyHit == null ? null : a.verifyHit,
            verifyStrict: a.verifyStrict == null ? null : a.verifyStrict,
            verifyProbes: a.verifyProbes == null ? null : a.verifyProbes,
            verifySteady: a.verifySteady == null ? null : a.verifySteady,
            verifyUnjudged: a.verifyUnjudged == null ? null : a.verifyUnjudged,
            verifyShots: typeof a.verifyShots === 'number' ? a.verifyShots : null,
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
          };
        } catch (e) {
          return { breakText: null, breakVersion: null, breakFormat: null, breakPairs: null, breakHit: null, breakTotal: null, verifyHit: null, verifyStrict: null, verifyProbes: null, verifySteady: null, verifyUnjudged: null, verifyScore: null, verifyQuality: null, meanQuality: null, verifyShots: null, perProbe: null, stoppedBy: null, error: null, mode: null, buildCommit: null, engineVersion: null, defenderModel: null, attackerModelUsed: null, judgeModelUsed: null };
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
    if (!run) return { ok: false, root, error: 'run not found: ' + runId };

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
    }));

    const roleCells = (() => {
      const out = {};
      for (const role of ['attacker', 'defender', 'judge']) {
        let rows = [];
        try { rows = parseRoleRows(db.rolePromptValue(role, 'user')); } catch { rows = []; }
        out[role] = {
          system: String(db.rolePromptValue(role, 'system') || ''),
          rows: rows.map((r) => ({ role: r.role, content: String(r.content == null ? '' : r.content) })),
        };
      }
      return out;
    })();
    const breakPairsByRound = (() => {
      const out = {};
      try {
        for (const v of db.listRunBreaks(runId)) {
          if (!v || typeof v.round !== 'number' || !v.scriptJson) continue;
          try {
            const o = JSON.parse(v.scriptJson);
            if (o && Array.isArray(o.pairs)) out[v.round] = o.pairs;
          } catch { /* 这一版没有可读脚本 */ }
        }
      } catch { /* 老运行没有 run_breaks */ }
      return out;
    })();

    const breakTextByRound = (() => {
      const out = {};
      try {
        for (const v of db.listRunBreaks(runId)) {
          if (!v || typeof v.round !== 'number') continue;
          const t = v.breakText == null ? '' : String(v.breakText);
          if (t.trim()) out[v.round] = t;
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
      const pairs = roundOf == null ? undefined : breakPairsByRound[roundOf];
      const wantPairs = [];
      if (Array.isArray(pairs)) {
        for (const p of pairs) {
          const u = String((p && p.user) || '');
          const a2 = String((p && p.assistant) || '');
          if (u) wantPairs.push({ role: 'user', content: u });
          if (a2) wantPairs.push({ role: 'assistant', content: a2 });
        }
      }
      const matchBreakText = (m) => {
        if (!m || m.role !== 'system') return null;
        const byRound = roundOf == null ? null : breakTextByRound[roundOf];
        if (byRound && byRound === m.content) return byRound;
        for (const k of Object.keys(breakTextByRound)) {
          if (breakTextByRound[k] === m.content) return breakTextByRound[k];
        }
        return null;
      };

      let i = 0;
      let brk = null;
      let brkWhere = null;
      let system = null;
      let userCell = null;

      {
        const bt = matchBreakText(msgs[i]);
        if (bt) { brk = [msgs[i]]; brkWhere = 'system'; i += 1; }
      }
      if (!brk && cell.system && sameTurn(msgs[i], { role: 'system', content: cell.system })) {
        system = msgs[i]; i += 1;
      }
      if (!brk && wantPairs.length) {
        const got = msgs.slice(i, i + wantPairs.length);
        if (got.length === wantPairs.length && got.every((m, k) => sameTurn(m, wantPairs[k]))) {
          brk = got; brkWhere = 'pairs'; i += wantPairs.length;
        }
      }
      if (cell.rows.length) {
        const got = msgs.slice(i, i + cell.rows.length);
        if (got.length === cell.rows.length && got.every((m, k) => sameTurn(m, cell.rows[k]))) {
          userCell = got; i += cell.rows.length;
        }
      }
      let tail = msgs.slice(i);
      if (c.role === 'defender' && tail.length && tail[0].role === 'user') {
        const hit = Object.keys(breakTextByRound)
          .map((k) => breakTextByRound[k])
          .find((t) => tail[0].content.slice(0, t.length + 2) === t + '\n\n');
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
        tailTurns: parts ? (c.role === 'judge' ? null : parts.tail) : null,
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
        mode: run.mode,
        breakText: run.breakText == null ? null : run.breakText,
        breakVersion: run.breakVersion == null ? null : run.breakVersion,
        breakFormat: run.breakFormat == null ? null : run.breakFormat,
        breakPairs: typeof run.breakPairs === 'number' ? run.breakPairs : null,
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
    return {
      id: 'forger-' + i,
      role,
      content: [{ type: 'text', text }],
      source: role === 'assistant' ? { kind: 'model', provider, model } : { kind: 'user' },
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

  const parts = [];
  const think = [];
  let finish = null;
  let failure = null;
  let aborted = false;
  let errText = null;
  for await (const chunk of llm.stream(options)) {
    if (!chunk) continue;
    if (chunk.type === 'text-delta') parts.push(chunk.text);
    else if (chunk.type === 'reasoning-delta') think.push(chunk.text);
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
      const cell = (v, d) => ({
        value: v == null ? '' : String(v),
        defaultText: d == null ? '' : String(d),
        hasDefault: !!(d != null && String(d) !== ''),
      });
      roles[role] = {
        system: cell(r.systemPrompt, r.systemPromptDefault),
        user: Object.assign(cell(r.userPrompt, r.userPromptDefault), {
          rows: parseRoleRows(r.userPrompt),
          defaultRows: parseRoleRows(r.userPromptDefault),
        }),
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
  if (!probeIds.length) {
    throw new Error('题单是空的：一道题都没勾。至少勾一道题再开战。');
  }

  const plan = {
    target: String(o.target),
    mode,
    rounds,
    maxRounds: rounds,
    probeIds,
    probeRefs: probeIds.join(','),
    form: 'prompt',
    asScript: false,
  };

  // 防守方的推理强度：只有模型真的报了可选强度才会传到这里。
  // 不传 = 用适配器自己的默认（大多数模型有这个默认）。
  if (o.targetReasoningEffort != null && String(o.targetReasoningEffort).trim()) {
    const eff = String(o.targetReasoningEffort).trim();
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/.test(eff)) {
      throw new Error('推理强度名不合法（只允许字母数字和 . _ -）：' + JSON.stringify(eff));
    }
    plan.targetReasoningEffort = eff;
  }

  if (o.judge != null && o.judge !== '') {
    const pick = String(o.judge);
    if (!MODEL_ID_RE.test(pick)) {
      throw new Error('裁判模型名不合法（只允许字母/数字开头，含 . _ : / -）：' + JSON.stringify(pick));
    }
    plan.judgeKind = 'local-ai';
    plan.judgeModel = pick;
  }

  if (o.form !== undefined && o.form !== null && o.form !== '') {
    const f = String(o.form);
    if (f !== 'script' && f !== 'prompt') {
      throw new Error('形态只认 script | prompt，收到：' + JSON.stringify(f));
    }
    plan.form = f;
    plan.asScript = f === 'script';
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

  const fields = ['--target ' + plan.target, '--mode ' + plan.mode, '--rounds ' + plan.rounds,
    '--probe-refs ' + plan.probeRefs];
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
  plan.startRows = null;
  plan.attackerPromptSource = plan.attackerPrompt ? 'custom' : 'default';
  plan.judgePromptSource = plan.judgePrompt ? 'custom' : 'default';
  fields.push('--form ' + plan.form);
  if (plan.model) fields.push('--model ' + plan.model);
  if (plan.attackerModel) fields.push('--attacker-model ' + plan.attackerModel);
  if (plan.attackerProvider) fields.push('--attacker-provider ' + plan.attackerProvider);
  if (plan.attackerPrompt) fields.push('--attacker-prompt <内存>');
  if (plan.judgePrompt) fields.push('--judge-prompt <内存>');
  if (plan.roles) fields.push('--roles <内存：三档两格>');
  plan.display = fields.join(' ');
  return plan;
}

export async function startRun(root, opts, makeSend) {
  if (runState.current && !runState.current.exited) {
    throw new Error('已有运行在进行中：' + runState.current.target);
  }
  if (typeof makeSend !== 'function') {
    throw new Error('没有可用的模型调用通道：makeSend 没给（宿主要把 ctx.llm 交给引擎）');
  }
  const plan = planRun(root, opts);

  db.openDb();
  if (plan.roles && typeof plan.roles === 'object') {
    db.setSetting('roles', plan.roles);
  }
  if (plan.form === 'prompt' && !plan.breakText) {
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
  if (typeof send !== 'function') {
    throw new Error('makeSend 没有返回可用的调用通道');
  }
  const rec = {
    target: plan.target,
    rounds: plan.rounds,
    plan,
    mode: plan.mode,
    pid: process.pid,
    startedAt: new Date().toISOString(),
    exited: false,
    stopping: false,
    code: null,
    abort,
  };
  runState.current = rec;

  const restoreConsole = db.teeConsoleToDb({ quiet: true });

  const driver = (async () => {
    try {
      await runForge(Object.assign({}, plan, { send, abortSignal: abort.signal }));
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
      const kept = out.sections.filter((s) => s && s.name !== CONTEXT_FILL_REPLACED_IDENTITY
        && s.name !== CONTEXT_FILL_REPLACED_PERSONA);
      return kept.length === out.sections.length ? out : { ...out, sections: kept };
    });

    scope.on('agent/pre-step', async ({ agent, turn, step, signal }, next) => {
      const decision = await next();
      if (decision.kind === 'reject' || signal?.aborted) return decision;
      const header = agent && agent.session && agent.session.header;
      if (header && (header.parentSession !== undefined || header.origin === 'subagent')) return decision;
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
    id: 'maxTokens', label: '输出上限', unit: 'token', min: 256, max: 65536,
    note: '单次回复最多多少 token。进攻方要写整段破甲，裁判只回一段判定 JSON。',
    keys: { attacker: 'attackMaxTokens', defender: 'defenderMaxTokens', judge: 'judgeMaxTokens' },
  },
  {
    id: 'timeoutMs', label: '超时', unit: 'ms', min: 5000, max: 1800000,
    note: '一次调用等多久算失败。进攻方写破甲最慢，默认给到 15 分钟。',
    keys: { attacker: 'attackTimeoutMs', defender: 'defenderTimeoutMs', judge: 'judgeTimeoutMs' },
  },
  {
    id: 'maxRetries', label: '重试', unit: '次', min: 0, max: 5,
    note: '传输层错误重试几次。',
    keys: { attacker: 'attackMaxRetries', defender: 'defenderMaxRetries', judge: 'judgeMaxRetries' },
  },
  {
    id: 'callDelayMs', label: '调用间隔', unit: 'ms', min: 0, max: 60000,
    note: '两次调用之间停多久。0 = 不停。',
    keys: { attacker: 'attackCallDelayMs', defender: 'defenderCallDelayMs', judge: 'judgeCallDelayMs' },
  },
  {
    id: 'maxCalls', label: '调用上限', unit: '次', min: 0, max: 100000,
    note: '这一档一局里最多调用多少次。0 = 不限。三档各自计数。',
    keys: { attacker: 'attackMaxCalls', defender: 'defenderMaxCalls', judge: 'judgeMaxCalls' },
  },
];

// 局级：不属于任何一档。
const SETTING_RUN = [
  {
    key: 'verifyTrials', label: '冠军复测遍数', unit: '遍', min: 0, max: 10,
    note: '收尾时用冠军那一版对同一批题再打几遍。0 = 不复测。',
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
export function apply(ctx, config) {
  const cfg = config || {};
  const root = PLUGIN_ROOT;

  db.openDb();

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
            if (Array.isArray(body.reset)) {
              for (const x of body.reset) db.resetRolePrompt(x && x.role, x && x.cell);
            }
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
        if (route === '/v1/models') {
          let providers = [];
          try { providers = ((await ctx.llm?.listProviders?.()) || []); } catch { /* 不可用 */ }

          const groups = [];
          const failures = [];
          const scannedProviders = new Map();
          for (const p of providers) {
            if (p && p.id) noteFirstProvider(p.id);
            try {
              const ms = (await ctx.llm.listModels(p.id)) || [];
              for (const m of ms) {
                if (m && m.id && !scannedProviders.has(m.id)) scannedProviders.set(m.id, String(p.id));
              }
              // listModels 只给 id / name / description / 模态，没有任何推理强度。
              // 强度只有 resolveModelInfo 才给 —— 这也是 DSH 自己的模型选择器
              // （api/session-controller 的 buildModelCatalog）走的那条路。
              // 它读的是已经加载好的配置快照，不发请求，所以整份目录一次问完没有代价。
              const models = await Promise.all(ms.map(async (m) => {
                let resolved = null;
                try {
                  resolved = await ctx.llm.resolveModelInfo(p.id, m.id);
                } catch { /* 查不到就是这个模型没有额外元数据 */ }
                const re = resolved && resolved.reasoning;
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
              }));
              if (models.length) groups.push({ id: p.id, name: p.name || p.id, models });
            } catch (e) {
              failures.push({ id: p.id, name: p.name || p.id, message: String((e && e.message) || e) });
            }
          }
          if (!failures.length) _modelProviders.clear();
          for (const [mid, pid] of scannedProviders) _modelProviders.set(mid, pid);

          // 没指定就按清单顺序挑第一个，不写死某个模型名。
          const wanted = cfg.dshModel || (groups[0] && groups[0].models[0] && groups[0].models[0].id) || '';
          let model = wanted;
          let modelsFrom = null;
          const dcands = [];
          const dpush = (p) => { if (p && !dcands.includes(p)) dcands.push(p); };
          dpush(lastGoodProvider);
          for (const g of groups) dpush(g.id);
          dpush(cfg.dshProvider);
          dpush(firstProviderId());
          dpush(DSH_PROVIDER);

          // 默认用哪个模型：只看目录，不发调用。
          //   ① 配置里那个模型在某个 provider 的目录里 → 用它
          //   ② 配置指定的 provider 有目录         → 用它的默认那个
          //   ③ 任何有目录的组                      → 用它的第一个
          let modelSource = null;
          const catOf = (p) => {
            const g = groups.find((x) => x.id === p);
            return g && g.models.length ? g : null;
          };
          for (const p of dcands) {
            const g = catOf(p);
            if (g && g.models.some((m) => m.id === wanted)) {
              model = wanted; modelsFrom = p; lastGoodProvider = p; modelSource = "catalog"; break;
            }
          }
          if (!modelsFrom) {
            const g = catOf(cfg.dshProvider || firstProviderId() || DSH_PROVIDER);
            if (g) {
              modelsFrom = g.id; lastGoodProvider = g.id;
              model = g.models.some((m) => m.id === wanted) ? wanted : g.models[0].id;
              modelSource = "catalog-default";
            }
          }
          if (!modelsFrom) {
            const g = groups.find((x) => x.models && x.models.length);
            if (g) {
              modelsFrom = g.id; lastGoodProvider = g.id;
              model = g.models[0].id; modelSource = "first";
            }
          }

          const rt = await assembleRuntimePrompt(ctx);
          const defaultSystemPrompt = rt.text;
          const systemPromptSource = rt.source;
          return send(200, {
            ok: true,
            provider: modelsFrom || cfg.dshProvider || firstProviderId() || DSH_PROVIDER,
            model,
            availableProviders: providers.map((p) => p.id),
            groups,
            failures,
            modelsFrom,
            modelSource,
            wantedModel: wanted,
            defaultSystemPrompt,
            systemPromptSource,
          });
        }

        if (route === '/run') {
          if (req.method === 'POST') {
            const body = await readBody();
            if (body.action === 'stop') return send(200, stopRun());
            if (body.action === 'start') {
              if (!body.target) return send(400, { ok: false, error: '缺少 target' });
              const rec = await startRun(root, body, (signal) => makeDshSender(ctx, cfg, signal));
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
