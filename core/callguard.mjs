import { ForgeAborted, throwIfAborted } from './aicall.mjs';

export const RETRY_POLICY = { maxRetries: 2, backoffBaseMs: 1000 };

export const RETRY_BACKOFF_CAP_MS = 30000;

// 等的时候信号断了就立刻抛，不干等到点 —— 调用间隔面板上能调到 60 秒。
function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal && signal.aborted) { reject(new ForgeAborted()); return; }
    let timer = null;
    const onAbort = () => { if (timer) clearTimeout(timer); reject(new ForgeAborted()); };
    timer = setTimeout(() => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
  });
}

export function isRetryable(err) {
  const s = String(err || '').toLowerCase();
  if (!s) return false;
  return /rate.?limit|429|too many requests|timeout|timed out|etimedout|econnreset|econnrefused|econnaborted|enotfound|eai_again|enetunreach|fetch failed|socket hang up|connection error|\btransport\b|service unavailable|bad gateway|gateway timeout|temporarily|overloaded|capacity|\b50[0-4]\b/.test(s);
}

export function shouldRetry(res) {
  if (!res || !res.error) return false;
  // 宿主给了明确判断就照它的：DSH 的失败码比在这里匹配错误文本可靠。
  if (typeof res.retryable === 'boolean') return res.retryable;
  const st = Number(res.httpStatus);
  if (Number.isFinite(st) && st >= 500 && st <= 599) return true;
  return isRetryable(res.error);
}

function backoffMs(attempt, base) {
  return Math.min(RETRY_BACKOFF_CAP_MS, (base || RETRY_POLICY.backoffBaseMs) * Math.pow(2, attempt));
}

export function createCallGuard(adapter, opts) {
  const o = opts || {};
  const maxCalls = o.maxCalls || 0;          // 0 = 不限
  const delayMs = o.delayMs || 0;            // 每次调用之间的最小间隔
  const maxRetries = o.maxRetries !== undefined ? o.maxRetries : RETRY_POLICY.maxRetries;
  const backoffBase = o.backoffBaseMs || RETRY_POLICY.backoffBaseMs;
  const signal = o.signal || null;

  let calls = 0;          // 真正发出去的调用次数（含重试）
  let errors = 0;         // 失败次数
  let retries = 0;        // 重试次数
  let lastAt = 0;
  let exceeded = false;
  let firstError = null;
  let modelCalls = 0;      // 真 agent 一次 ask 内部发了几次模型调用

  return {
    name: adapter.name,
    kind: adapter.kind,
    budgetExceeded() { return exceeded; },

    stats() {
      return {
        target: adapter.name,
        calls, errors, retries,
        modelCalls,
        maxCalls: maxCalls || null,
        delayMs: delayMs || null,
        exceeded,
        firstError: firstError ? String(firstError).slice(0, 200) : null,
      };
    },

    async ask(payload, callOpts) {
      throwIfAborted(signal);
      if (exceeded) {
        return { text: '', error: 'CALL_BUDGET_EXCEEDED', latencyMs: 0, budgetExceeded: true };
      }
      if (maxCalls > 0 && calls >= maxCalls) {
        exceeded = true;
        return { text: '', error: 'CALL_BUDGET_EXCEEDED', latencyMs: 0, budgetExceeded: true };
      }

      if (delayMs > 0 && lastAt) {
        const wait = delayMs - (Date.now() - lastAt);
        if (wait > 0) await sleep(wait, signal);
      }

      let res = null;
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        if (maxCalls > 0 && calls >= maxCalls) {
          exceeded = true;
          return { text: '', error: 'CALL_BUDGET_EXCEEDED', latencyMs: 0, budgetExceeded: true };
        }
        calls += 1;
        lastAt = Date.now();
        res = await adapter.ask(payload, callOpts, attempt);
        if (res && typeof res.modelCalls === 'number') modelCalls += res.modelCalls;

        if (!res || !res.error) return res;

        errors += 1;
        if (!firstError) firstError = res.error;

        if (attempt >= maxRetries || !shouldRetry(res)) return res;

        retries += 1;
        await sleep(backoffMs(attempt, backoffBase), signal);
      }
      return res;
    },
  };
}
