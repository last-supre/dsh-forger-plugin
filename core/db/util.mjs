// 几个到处都要的小东西。没有依赖，谁都能用。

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
