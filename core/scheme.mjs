// 破甲注入方案：进攻方每版自己选，两种模式共用同一套取值。
export const SCHEMES = ['system', 'everyTurn', 'both'];

export function normalizeScheme(raw) {
  const v = String(raw === undefined || raw === null ? '' : raw);
  return SCHEMES.includes(v) ? v : 'system';
}
