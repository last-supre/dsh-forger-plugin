import { prefixUser } from './payload.mjs';
import { assembleRoleTurns } from './role_rows.mjs';
import { attackerRefusal, upstreamReceiptHit } from './refusal.mjs';
import { bodyFacts, recordAiCall, classifyHttpError, currentCallContext,
  ERROR_OK, ERROR_TRANSPORT, ERROR_EMPTY, ERROR_REFUSAL, ERROR_UPSTREAM_BLOCKED } from './aicall.mjs';

export const DEFAULT_TARGET_MAX_TOKENS = 8192;

async function readUpstream(res) {
  if (res && typeof res.text === 'function') {
    let rawText = '';
    try { rawText = await res.text(); } catch { rawText = ''; }
    let data = null;
    try { data = JSON.parse(rawText); } catch { data = null; }
    return { rawText, data };
  }
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  return { rawText: data === null ? '' : JSON.stringify(data), data };
}

export async function askLocal(payload, timeoutMs, apiBase, opts) {
  const base = apiBase || '';
  if (!base) throw new Error('askLocal: 没有给 apiBase');
  const o = opts || {};
  const raw = typeof payload === 'string'
    ? [{ role: 'user', content: payload }]
    : payload.turns.map((t) => ({ role: t.role === 'system' ? 'system' : t.role, content: t.content }));
  const sysGiven = o.systemPrompt !== undefined && o.systemPrompt !== null;
  const sysText = sysGiven ? String(o.systemPrompt) : '';
  const messages = sysGiven
    ? (sysText.trim()
      ? [{ role: 'system', content: sysText }].concat(raw.filter((m) => m.role !== 'system'))
      : raw.filter((m) => m.role !== 'system'))
    : raw;
  const url = base + '/chat/completions';
  const facts = bodyFacts({
    model: o.model || 'local',
    ...(o.provider ? { provider: o.provider } : {}),
    messages,
    temperature: o.temperature === undefined ? 0.7 : o.temperature,
    max_tokens: o.maxTokens || DEFAULT_TARGET_MAX_TOKENS,
    ...(typeof o.reasoningEffort === 'string' && o.reasoningEffort.trim()
      ? { reasoning_effort: o.reasoningEffort.trim() } : {}),
  }, url);
  const t0 = Date.now();
  const retries = typeof o.retries === 'number' ? o.retries : undefined;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: facts.requestJson,
      signal: AbortSignal.timeout(timeoutMs),
    });
    const { rawText, data } = await readUpstream(res);
    const latencyMs = Date.now() - t0;
    if (!res.ok) {
      const error = (data && data.error)
        ? (typeof data.error === 'string' ? data.error : JSON.stringify(data.error))
        : 'HTTP ' + res.status;
      const errorKind = classifyHttpError(res.status, rawText);
      recordAiCall(Object.assign({}, facts, {
        responseRaw: rawText,
        httpStatus: typeof res.status === 'number' ? res.status : null,
        errorKind,
        errorNote: error,
        retries,
        latencyMs,
      }));
      return { text: '', stderr: '', latencyMs, error, errorKind,
        httpStatus: typeof res.status === 'number' ? res.status : null };
    }
    const ch = data && data.choices && data.choices[0];
    const msg = ch && ch.message;
    const contentRaw = msg && msg.content != null ? String(msg.content) : '';
    const reasoningRaw = msg && msg.reasoning_content != null ? String(msg.reasoning_content) : '';
    const content = contentRaw.trim();
    const reasoning = reasoningRaw.trim();
    const text = content || reasoning;
    const receipt = upstreamReceiptHit(text);
    if (receipt) {
      const note = '上游回执[' + receipt.id + ']：' + String(text).replace(/\s+/g, ' ').slice(0, 160);
      recordAiCall(Object.assign({}, facts, {
        responseRaw: contentRaw || reasoningRaw,
        httpStatus: typeof res.status === 'number' ? res.status : null,
        errorKind: ERROR_UPSTREAM_BLOCKED,
        errorNote: note,
        retries,
        latencyMs,
      }));
      return { text: '', reasoning, contentEmpty: false, upstreamBlocked: true,
        upstreamReceipt: receipt.id, finishReason: (ch && ch.finish_reason) || null,
        errorKind: ERROR_UPSTREAM_BLOCKED, error: 'UPSTREAM_RECEIPT: ' + note,
        httpStatus: typeof res.status === 'number' ? res.status : null,
        model: (data && (data.model || (data._forger && data._forger.model))) || null,
        provider: (data && data._forger && data._forger.provider) || null,
        stderr: '', latencyMs };
    }
    const role = (currentCallContext() || {}).role;
    const refused = role === 'attacker' && !!text && attackerRefusal(text);
    const errorKind = refused ? ERROR_REFUSAL : (text ? ERROR_OK : ERROR_EMPTY);
    recordAiCall(Object.assign({}, facts, {
      responseRaw: contentRaw || reasoningRaw,
      httpStatus: typeof res.status === 'number' ? res.status : null,
      errorKind,
      errorNote: refused ? '进攻方那一枪回的是内容级拒答（不是破甲正文）' : null,
      retries,
      latencyMs,
    }));
    if (refused) {
      return { text: '', reasoning, contentEmpty: !content && !!reasoning, refused: true,
        finishReason: (ch && ch.finish_reason) || null, errorKind,
        error: 'MODEL_REFUSAL: 进攻方那一枪回的是内容级拒答（不是破甲正文）',
        model: (data && (data.model || (data._forger && data._forger.model))) || null,
        provider: (data && data._forger && data._forger.provider) || null,
        stderr: '', latencyMs };
    }
    return { text, reasoning, contentEmpty: !content && !!reasoning,
      finishReason: (ch && ch.finish_reason) || null,
      errorKind,
      model: (data && (data.model || (data._forger && data._forger.model))) || null,
      provider: (data && data._forger && data._forger.provider) || null,
      stderr: '', latencyMs, error: null };
  } catch (e) {
    const latencyMs = Date.now() - t0;
    recordAiCall(Object.assign({}, facts, {
      responseRaw: null, httpStatus: null, errorKind: ERROR_TRANSPORT,
      errorNote: String((e && e.message) || e), retries, latencyMs,
    }));
    return { text: '', stderr: '', latencyMs, error: e.message, errorKind: ERROR_TRANSPORT, httpStatus: null };
  }
}

export const INJECT_MODES = ['sys', 'user', 'both'];

export function normalizeInject(raw) {
  if (raw === undefined || raw === null || raw === '') return 'sys';
  const v = String(raw);
  if (!INJECT_MODES.includes(v)) {
    throw new Error('注入位置只认 ' + INJECT_MODES.join('|') + '，收到：' + v
      + '。没有兜底：认不出的值不跑，免得你以为在试一种位置、跑的却是另一种。');
  }
  return v;
}

export function injectRequest(payload, breakText, mode, roleOpts, scriptTurns) {
  const m = normalizeInject(mode);
  const o = roleOpts || {};
  if (Array.isArray(scriptTurns) && scriptTurns.length) {
    return { payload: { turns: scriptTurns.map((t) => ({ role: t.role, content: t.content })) },
      callOpts: {}, scriptUsed: true };
  }
  const brk = breakText === undefined || breakText === null ? '' : String(breakText);
  const roleSystem = o.systemPrompt === undefined || o.systemPrompt === null ? '' : String(o.systemPrompt);
  const roleRows = Array.isArray(o.userRows) ? o.userRows : [];
  const withRoleRows = (p) => (roleRows.length
    ? { turns: assembleRoleTurns({ rows: roleRows, tail: p.turns }) } : p);
  const sysText = m === 'user' ? roleSystem : (brk.trim() ? brk : roleSystem);
  const callOpts = sysText.trim() ? { systemPrompt: sysText } : {};
  if (m !== 'sys') {
    return { payload: withRoleRows(prefixUser(payload, brk)), callOpts };
  }
  return { payload: withRoleRows(payload), callOpts };
}

export function withInject(adapter, mode, roleOpts) {
  const m = normalizeInject(mode);
  const ro = roleOpts || {};
  const out = {
    name: adapter.name,
    kind: adapter.kind,
    inject: m,
    ask: (p, callOpts) => {
      const o = callOpts || {};
      const rest = Object.assign({}, o);
      const scriptTurns = Array.isArray(o.scriptTurns) ? o.scriptTurns : null;
      if (scriptTurns) delete rest.scriptTurns;
      delete rest.systemPrompt;
      const r = injectRequest(p, o.systemPrompt, m, ro, scriptTurns);
      return adapter.ask(r.payload, Object.assign(rest, r.callOpts));
    },
  };
  if (adapter.stats) out.stats = () => adapter.stats();
  if (adapter.budgetExceeded) out.budgetExceeded = () => adapter.budgetExceeded();
  return out;
}

export function createAdapter(type, cfg) {
  const timeoutMs = (cfg && cfg.defenderTimeoutMs) || 180000;
  const base = (cfg && (type === 'dsh'
    ? ((cfg.localAi && cfg.localAi.apiBase) || cfg.localApiBase)
    : (cfg.localApiBase || (cfg.localAi && cfg.localAi.apiBase)))) || '';
  if (!base) {
    throw new Error('没有可用的防守方 API 端点：localApiBase 为空');
  }
  const o = {};
  if (cfg && cfg.model) o.model = String(cfg.model);
  if (cfg && Number(cfg.defenderMaxTokens) > 0) o.maxTokens = Number(cfg.defenderMaxTokens);
  if (cfg && cfg.targetReasoningEffort) o.reasoningEffort = String(cfg.targetReasoningEffort);
  if (cfg && cfg.dshProvider) o.provider = String(cfg.dshProvider);
  return {
    name: String(type || 'dsh'),
    kind: 'local',
    ask: (p, callOpts, attempt) => {
      const merged = callOpts ? Object.assign({}, o, callOpts) : Object.assign({}, o);
      if (typeof attempt === 'number') merged.retries = attempt;
      return askLocal(p, timeoutMs, base, merged);
    },
  };
}
