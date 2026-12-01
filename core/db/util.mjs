// 几个到处都要的小东西。没有依赖，谁都能用。

export const catalogText = (v) => (v === undefined || v === null ? null : (typeof v === 'string' ? v : String(v)));

export const J = (s) => { try { return s ? JSON.parse(s) : null; } catch { return null; } };

export function invalid(msg) {
  const e = new Error(msg);
  e.code = 'invalid';
  return e;
}

export function notFound(msg) {
  const e = new Error(msg);
  e.code = 'notfound';
  return e;
}

export function pickFields(x, names) {
  const out = {};
  for (const k of names) if (x[k] !== undefined) out[k] = x[k] && typeof x[k] === 'object' ? JSON.stringify(x[k]) : x[k];
  return out;
}
