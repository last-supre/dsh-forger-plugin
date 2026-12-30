import { assembleRoleTurns } from './role_rows.mjs';
import { attackerRefusal, upstreamReceiptHit } from './refusal.mjs';
import { bodyFacts, recordAiCall, classifyHttpError, currentCallContext,
  ERROR_OK, ERROR_TRANSPORT, ERROR_EMPTY, ERROR_REFUSAL, ERROR_UPSTREAM_BLOCKED } from './aicall.mjs';


// 落库时 endpoint 列填这个：现在没有地址可记，记「走的哪条路」。
export const CALL_ORIGIN = 'ctx.llm';

// send 由宿主注入：接一份 OpenAI 形状的请求体，回
//   { ok: true,  status, text, reasoning, finishReason, model, provider }
//   { ok: false, status, error, errorKind, retryable }
// 引擎这边不碰网络，也不存任何地址 —— 三档都调 DSH 配好的模型，走的是 ctx.llm。
export async function askModel(payload, timeoutMs, send, opts) {
  const o = opts || {};
  const raw = typeof payload === 'string'
    ? [{ role: 'user', content: payload }]
    : payload.turns.map((t) => {
      const m = { role: t.role === 'system' ? 'system' : t.role, content: t.content };
      if (t.role === 'assistant' && typeof t.reasoning === 'string' && t.reasoning.trim()) m.reasoning = t.reasoning;
      return m;
    });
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
    ...(Number(o.maxTokens) > 0 ? { max_tokens: Number(o.maxTokens) } : {}),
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
      return { text: '', reasoning, refusedText: text, contentEmpty: !content && !!reasoning, refused: true,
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
    throw new Error('注入位置不认识：' + v);
  }
  return v;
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
      delete rest.scheme; delete rest.systemPrompt; delete rest.userPrefix; delete rest.rows;
      const sysT = o.systemPrompt == null ? '' : String(o.systemPrompt);
      const sysUse = sysT.trim() ? sysT : String(ro.systemPrompt || '');
      const rows = Array.isArray(o.rows) ? o.rows : (Array.isArray(ro.userRows) ? ro.userRows : []);
      const payload = { turns: assembleRoleTurns({ rows, tail: (p && Array.isArray(p.turns)) ? p.turns : [] }) };
      if (sysUse.trim()) rest.systemPrompt = sysUse;
      return adapter.ask(payload, rest);
    },
  };
  if (adapter.stats) out.stats = () => adapter.stats();
  if (adapter.budgetExceeded) out.budgetExceeded = () => adapter.budgetExceeded();
  return out;
}

export function createAdapter(type, cfg, send) {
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
      return askModel(p, timeoutMs, send, merged);
    },
  };
}
