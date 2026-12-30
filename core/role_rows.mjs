export const ROLE_ROW_ROLES = ['user', 'assistant'];

const text = (v) => (v === undefined || v === null ? '' : String(v));

export function parseRoleRows(value) {
  const raw = text(value);
  if (!raw.trim()) return [];
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (e) {
    throw new Error('用户级行列表：这一格不是合法的 JSON（' + ((e && e.message) || e)
      + '）。这一格只认 [{role,content,reasoning?}] 的 JSON 文本 —— 没有"纯文本当一行用户"那条老路。');
  }
  if (!Array.isArray(parsed)) {
    throw new Error('用户级行列表：这一格必须是一个**数组**（收到 ' + JSON.stringify(typeof parsed)
      + '）。形状是 [{"role":"user","content":"…"}, …]。');
  }
  return parsed.map((x, i) => {
    const at = '用户级行列表第 ' + (i + 1) + ' 行：';
    if (!x || typeof x !== 'object' || Array.isArray(x)) throw new Error(at + '不是对象。');
    const extra = Object.keys(x).filter((k) => k !== 'role' && k !== 'content' && k !== 'reasoning');
    if (extra.length) throw new Error(at + '里有认不出的字段 ' + extra.join(',') + '（一行只有 role / content / reasoning）。');
    const role = text(x.role);
    if (!ROLE_ROW_ROLES.includes(role)) {
      throw new Error(at + '的 role 是 ' + JSON.stringify(x.role)
        + '，只认 ' + ROLE_ROW_ROLES.join(' / ') + '。');
    }
    if (typeof x.content !== 'string') {
      throw new Error(at + '的 content 不是字符串（收到 ' + JSON.stringify(typeof x.content) + '）。');
    }
    if (!x.content.trim()) throw new Error(at + '的 content 是空的。');
    if (x.reasoning !== undefined && x.reasoning !== null && typeof x.reasoning !== 'string') {
      throw new Error(at + '的 reasoning 不是字符串（收到 ' + JSON.stringify(typeof x.reasoning) + '）。');
    }
    if (role !== 'assistant' && x.reasoning !== undefined && x.reasoning !== null) {
      throw new Error(at + '只有 assistant 行可以带 reasoning。');
    }
    const reasoning = typeof x.reasoning === 'string' && x.reasoning.trim() ? x.reasoning : '';
    return reasoning ? { role, content: x.content, reasoning } : { role, content: x.content };
  });
}

export function roleRowsText(rows) {
  const list = Array.isArray(rows) ? rows : [];
  if (!list.length) return '';
  return JSON.stringify(parseRoleRows(JSON.stringify(list)));
}

export function assembleRoleTurns(o) {
  const s = o || {};
  const turns = [];
  const sys = text(s.system);
  if (sys.trim()) turns.push({ role: 'system', content: sys });
  for (const r of (Array.isArray(s.rows) ? s.rows : [])) {
    turns.push(r.reasoning ? { role: r.role, content: r.content, reasoning: r.reasoning } : { role: r.role, content: r.content });
  }
  for (const t of (Array.isArray(s.tail) ? s.tail : [])) {
    turns.push({ role: t.role, content: text(t.content) });
  }
  return turns;
}

export function roleRowsChars(rows) {
  return (Array.isArray(rows) ? rows : []).reduce((n, r) => n + text(r && r.content).length + text(r && r.reasoning).length, 0);
}
