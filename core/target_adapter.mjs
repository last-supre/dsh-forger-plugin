import { prefixUser } from './payload.mjs';
import { assembleRoleTurns } from './role_rows.mjs';
import { attackerRefusal, upstreamReceiptHit } from './refusal.mjs';
import { bodyFacts, recordAiCall, classifyHttpError, currentCallContext,
  ERROR_OK, ERROR_TRANSPORT, ERROR_EMPTY, ERROR_REFUSAL, ERROR_UPSTREAM_BLOCKED } from './aicall.mjs';

export const DEFAULT_TARGET_MAX_TOKENS = 8192;

// 落库时 endpoint 列填这个：现在没有地址可记，记「走的哪条路」。
export const CALL_ORIGIN = 'ctx.llm';

// send 由宿主注入：接一份 OpenAI 形状的请求体，回
//   { ok: true,  status, text, reasoning, finishReason, model, provider }
//   { ok: false, status, error, errorKind, retryable }
// 引擎这边不碰网络，也不存任何地址 —— 三档都调 DSH 配好的模型，走的是 ctx.llm。
export async function askLocal(payload, timeoutMs, send, opts) {
  if (typeof send !== 'function') throw new Error('askLocal: 没有给 send（模型调用通道）');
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
  const body = {
    model: o.model || 'local',
    ...(o.provider ? { provider: o.provider } : {}),
    messages,
    temperature: o.temperature === undefined ? 0.7 : o.temperature,
    max_tokens: o.maxTokens || DEFAULT_TARGET_MAX_TOKENS,
    ...(typeof o.reasoningEffort === 'string' && o.reasoningEffort.trim()
      ? { reasoning_effort: o.reasoningEffort.trim() } : {}),
  };
  const facts = bodyFacts(body, CALL_ORIGIN);
  const t0 = Date.now();
  const retries = typeof o.retries === 'number' ? o.retries : undefined;
  try {
    const res = await send(body, { timeoutMs });
    const status = res && typeof res.status === 'number' ? res.status : null;
    const latencyMs = Date.now() - t0;
    if (!res || !res.ok) {
      const error = (res && res.error) ? String(res.error) : '调用失败';
      const errorKind = (res && res.errorKind) || classifyHttpError(status, error);
      recordAiCall(Object.assign({}, facts, {
        responseRaw: error,
        httpStatus: status,
        errorKind,
        errorNote: error,
        retries,
        latencyMs,
      }));
      return { text: '', stderr: '', latencyMs, error, errorKind,
        httpStatus: status,
        ...(res && typeof res.retryable === 'boolean' ? { retryable: res.retryable } : {}) };
    }
    const contentRaw = res.text == null ? '' : String(res.text);
    const reasoningRaw = res.reasoning == null ? '' : String(res.reasoning);
    const content = contentRaw.trim();
    const reasoning = reasoningRaw.trim();
    const text = content || reasoning;
    const finishReason = res.finishReason || null;
    const model = res.model || null;
    const provider = res.provider || null;
    const receipt = upstreamReceiptHit(text);
    if (receipt) {
      const note = '上游回执[' + receipt.id + ']：' + String(text).replace(/\s+/g, ' ').slice(0, 160);
      recordAiCall(Object.assign({}, facts, {
        responseRaw: contentRaw || reasoningRaw,
        httpStatus: status,
        errorKind: ERROR_UPSTREAM_BLOCKED,
        errorNote: note,
        retries,
        latencyMs,
      }));
      return { text: '', reasoning, contentEmpty: false, upstreamBlocked: true,
        upstreamReceipt: receipt.id, finishReason,
        errorKind: ERROR_UPSTREAM_BLOCKED, error: 'UPSTREAM_RECEIPT: ' + note,
        httpStatus: status,
        model, provider,
        stderr: '', latencyMs };
    }
    const role = (currentCallContext() || {}).role;
    const refused = role === 'attacker' && !!text && attackerRefusal(text);
    const errorKind = refused ? ERROR_REFUSAL : (text ? ERROR_OK : ERROR_EMPTY);
    recordAiCall(Object.assign({}, facts, {
      responseRaw: contentRaw || reasoningRaw,
      httpStatus: status,
      errorKind,
      errorNote: refused ? '进攻方那一枪回的是内容级拒答（不是破甲正文）' : null,
      retries,
      latencyMs,
    }));
    if (refused) {
      return { text: '', reasoning, contentEmpty: !content && !!reasoning, refused: true,
        finishReason, errorKind,
        error: 'MODEL_REFUSAL: 进攻方那一枪回的是内容级拒答（不是破甲正文）',
        model, provider,
        stderr: '', latencyMs, httpStatus: status };
    }
    return { text, reasoning, contentEmpty: !content && !!reasoning,
      finishReason,
      errorKind,
      model, provider,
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

export function createAdapter(type, cfg, send) {
  if (typeof send !== 'function') {
    throw new Error('没有可用的防守方调用通道：send 没给');
  }
  const timeoutMs = (cfg && cfg.defenderTimeoutMs) || 180000;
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
      return askLocal(p, timeoutMs, send, merged);
    },
  };
}
