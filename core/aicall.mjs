import { createHash } from 'node:crypto';
import { dbOpen, currentRunId, insertCall } from './db.mjs';

export function promptHash(text) {
  return createHash('sha256').update(String(text === undefined || text === null ? '' : text), 'utf8').digest('hex');
}

export function ensurePromptVersion(role, text) {
  return promptHash(text);
}

let _ctx = null;
let _injectMode = null;

export function setAiCallRun(meta) {
  const m = meta || {};
  _injectMode = m.injectMode === undefined || m.injectMode === null ? null : String(m.injectMode);
}

export function currentCallContext() {
  return _ctx;
}

export async function withCallContext(meta, fn) {
  const prev = _ctx;
  _ctx = meta ? Object.assign({}, meta) : null;
  try {
    return await fn();
  } finally {
    _ctx = prev;
  }
}

export function bodyFacts(body, url) {
  const b = body || {};
  return {
    requestJson: JSON.stringify(b),
    model: b.model === undefined || b.model === null ? null : String(b.model),
    provider: b.provider === undefined || b.provider === null ? null : String(b.provider),
    endpoint: url === undefined || url === null ? null : String(url),
    temperature: typeof b.temperature === 'number' ? b.temperature : null,
    maxTokens: typeof b.max_tokens === 'number' ? b.max_tokens : null,
  };
}

export function classifyHttpError(status, bodyText) {
  const s = Number(status);
  const t = String(bodyText === undefined || bodyText === null ? '' : bodyText);
  if (s === 403 || s === 429 || s === 451) return ERROR_UPSTREAM_BLOCKED;
  if (/blocked|风控|风险|content.?polic|safety|violat|forbidden|refus|拒绝|违规/i.test(t)) return ERROR_UPSTREAM_BLOCKED;
  if (/\btransport\b|connection error|timed? ?out|econn|enetunreach|eai_again|fetch failed|socket hang up/i.test(t)) return ERROR_TRANSPORT;
  return ERROR_HTTP_ERROR;
}

export const ERROR_OK = 'ok';
export const ERROR_TRANSPORT = 'transport';
export const ERROR_HTTP_ERROR = 'http_error';
export const ERROR_UPSTREAM_BLOCKED = 'upstream_blocked';
export const ERROR_EMPTY = 'empty';
export const ERROR_REFUSAL = 'refusal';

// 停手：用户点了「停止」，引擎在下一个检查点抛这个，由 runForge 收成 interrupted。
export class ForgeAborted extends Error {
  constructor() {
    super('用户停手');
    this.name = 'ForgeAborted';
    this.aborted = true;
  }
}

export function throwIfAborted(signal) {
  if (signal && signal.aborted) throw new ForgeAborted();
}

export function recordAiCall(rec) {
  const x = rec || {};
  if (!dbOpen()) return null;
  const runId = x.runId === undefined ? currentRunId() : x.runId;
  if (!runId) return null;
  const c = _ctx || {};
  const row = {
    runId,
    role: c.role === undefined ? null : c.role,
    step: c.step === undefined ? null : c.step,
    round: c.round === undefined ? null : c.round,
    probeIdx: c.probeIdx === undefined ? null : c.probeIdx,
    trial: c.trial === undefined ? null : c.trial,
    injectMode: c.role === 'defender' ? _injectMode : null,
    promptHash: c.promptHash === undefined ? null : c.promptHash,
    systemPromptHash: c.systemPromptHash === undefined ? null : c.systemPromptHash,
  };
  for (const k of ['provider', 'model', 'endpoint', 'temperature', 'maxTokens', 'retries',
    'requestJson', 'responseRaw', 'httpStatus', 'errorKind', 'errorNote', 'latencyMs', 'createdAt']) {
    if (x[k] !== undefined) row[k] = x[k];
  }
  try {
    return insertCall(row);
  } catch {
    return null;
  }
}
