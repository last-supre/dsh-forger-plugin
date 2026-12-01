import { db } from './conn.mjs';
import { parseRoleRows, roleRowsText } from '../role_rows.mjs';

// 三张角色卡：进攻方 / 防守方 / 裁判，各两格（system / user）。

export const ROLE_PROMPT_ROLES = ['attacker', 'defender', 'judge'];

export const ROLE_PROMPT_CELLS = ['system', 'user'];

function assertRoleCell(role, cell) {
  if (!ROLE_PROMPT_ROLES.includes(String(role))) {
    throw new Error('role_prompts: 认不出的角色 ' + JSON.stringify(role)
      + '（只认 ' + ROLE_PROMPT_ROLES.join(' / ') + '）');
  }
  if (!ROLE_PROMPT_CELLS.includes(String(cell))) {
    throw new Error('role_prompts: 认不出的格 ' + JSON.stringify(cell)
      + '（只认 ' + ROLE_PROMPT_CELLS.join(' / ') + '）');
  }
}

export function rolePromptCells(role) {
  if (!ROLE_PROMPT_ROLES.includes(String(role))) {
    throw new Error('role_prompts: 认不出的角色 ' + JSON.stringify(role)
      + '（只认 ' + ROLE_PROMPT_ROLES.join(' / ') + '）');
  }
  return ROLE_PROMPT_CELLS.slice();
}

const ROLE_PROMPT_DDL = `CREATE TABLE IF NOT EXISTS role_prompts (
  role         TEXT NOT NULL,
  cell         TEXT NOT NULL,
  value        TEXT,
  default_text TEXT,
  updated_at   TEXT,
  PRIMARY KEY (role, cell)
)`;

export function ensureRolePromptRows(d) {
  d.exec(ROLE_PROMPT_DDL);
  const n = d.prepare('SELECT COUNT(*) n FROM role_prompts').get().n;
  if (n) return;
  const rows = [];
  for (const role of ROLE_PROMPT_ROLES) for (const cell of ROLE_PROMPT_CELLS) rows.push([role, cell]);
  const ins = d.prepare('INSERT INTO role_prompts (role, cell, value, default_text, updated_at) VALUES (?, ?, NULL, NULL, NULL)');
  for (const r of rows) ins.run(r[0], r[1]);
  try {
    const kv = d.prepare("SELECT value FROM kv WHERE key = 'cfg:roles'").get();
    if (kv) {
      let v = null;
      try { v = JSON.parse(kv.value); } catch { v = null; }
      const upd = d.prepare('UPDATE role_prompts SET value = ? WHERE role = ? AND cell = ?');
      for (const r of ROLE_PROMPT_ROLES) {
        const sp = v && v[r] && typeof v[r] === 'object' ? v[r].systemPrompt : null;
        if (typeof sp === 'string' && sp.trim()) upd.run(sp, r, 'system');
      }
    }
  } catch { /* 老库没有 kv/roles：没有什么要搬的 */ }
}

export function migrateRolePromptCells(d) {
  const get = (role, cell) => d.prepare('SELECT * FROM role_prompts WHERE role = ? AND cell = ?').get(role, cell);
  const has = (role, cell) => !!get(role, cell);
  const put = d.prepare(`INSERT INTO role_prompts (role, cell, value, default_text, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(role, cell) DO UPDATE SET value = excluded.value,
      default_text = excluded.default_text, updated_at = excluded.updated_at`);
  const del = d.prepare('DELETE FROM role_prompts WHERE role = ? AND cell = ?');
  const join2 = (a, b) => [String(a == null ? '' : a), String(b == null ? '' : b)]
    .filter((x) => x.trim() !== '').join('\n\n');
  let order = {};
  try {
    const kv = d.prepare("SELECT value FROM kv WHERE key = 'cfg:roles'").get();
    if (kv) { const v = JSON.parse(kv.value); order = (v && typeof v === 'object') ? v : {}; }
  } catch { order = {}; }
  for (const role of ROLE_PROMPT_ROLES) {
    const roleRow = get(role, 'system-role');
    const bodyRow = get(role, 'system-body');
    if (!roleRow && !bodyRow) continue;
    if (!has(role, 'system')) {
      const bodyFirst = ((order[role] || {}).systemOrder === 'body_first');
      const value = bodyFirst ? join2(bodyRow && bodyRow.value, roleRow && roleRow.value)
        : join2(roleRow && roleRow.value, bodyRow && bodyRow.value);
      const def = bodyFirst ? join2(bodyRow && bodyRow.default_text, roleRow && roleRow.default_text)
        : join2(roleRow && roleRow.default_text, bodyRow && bodyRow.default_text);
      put.run(role, 'system', value, def === '' ? null : def, null);
    }
    del.run(role, 'system-role');
    del.run(role, 'system-body');
  }
  for (const role of ROLE_PROMPT_ROLES) {
    for (const cell of ROLE_PROMPT_CELLS) {
      if (!has(role, cell)) put.run(role, cell, null, null, null);
    }
  }
}

function rolePromptOut(r) {
  return {
    role: r.role,
    cell: r.cell,
    value: r.value == null ? '' : String(r.value),
    defaultText: r.default_text == null ? '' : String(r.default_text),
    hasDefault: r.default_text != null && String(r.default_text) !== '',
    updatedAt: r.updated_at == null ? null : String(r.updated_at),
  };
}

export function rolePromptList() {
  return db().prepare('SELECT * FROM role_prompts ORDER BY role, cell').all().map(rolePromptOut);
}

export function rolePromptValue(role, cell) {
  assertRoleCell(role, cell);
  const r = db().prepare('SELECT * FROM role_prompts WHERE role = ? AND cell = ?').get(String(role), String(cell));
  if (!r) throw new Error('role_prompts 里没有这一格：' + role + '/' + cell);
  return rolePromptOut(r).value;
}

export function rolePromptDefault(role, cell) {
  assertRoleCell(role, cell);
  const r = db().prepare('SELECT * FROM role_prompts WHERE role = ? AND cell = ?').get(String(role), String(cell));
  if (!r) throw new Error('role_prompts 里没有这一格：' + role + '/' + cell);
  return rolePromptOut(r).defaultText;
}

export function setRolePrompt(role, cell, value) {
  assertRoleCell(role, cell);
  const raw = value === undefined || value === null ? '' : String(value);
  const v = String(cell) === 'user' ? roleRowsText(parseRoleRows(raw)) : raw;
  db().prepare(`INSERT INTO role_prompts (role, cell, value, default_text, updated_at)
    VALUES (?, ?, ?, NULL, ?)
    ON CONFLICT(role, cell) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`)
    .run(String(role), String(cell), v, new Date().toISOString());
  return v;
}

export function resetRolePrompt(role, cell) {
  assertRoleCell(role, cell);
  const r = db().prepare('SELECT * FROM role_prompts WHERE role = ? AND cell = ?').get(String(role), String(cell));
  if (!r) throw new Error('role_prompts 里没有这一格：' + role + '/' + cell);
  const def = rolePromptOut(r).defaultText;
  if (!def) throw new Error('这一格没有默认正文（' + role + '/' + cell + '），恢复默认无从恢复。');
  return setRolePrompt(role, cell, def);
}
