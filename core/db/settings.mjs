import { db } from './conn.mjs';
import { RETRY_POLICY } from '../callguard.mjs';
import { J } from './util.mjs';
import { ROLE_PROMPT_ROLES, ROLE_PROMPT_CELLS, rolePromptList, setRolePrompt } from './prompts.mjs';

// cfg:* 那一套。设置项和自由键值对都在这。

export const JUDGE_MAX_TOKENS = 2048;

export const SETTING_DEFAULTS = {
  target: 'dsh',
  verifyTrials: 2,
  maxTargetCalls: 200,
  callDelayMs: 1500,
  targetMaxTokens: 8192,
  maxRetries: RETRY_POLICY.maxRetries,
  judge: { enabled: true, kind: 'local-ai', model: '', mode: 'always', apiBase: '', timeoutMs: 120000, maxTokens: JUDGE_MAX_TOKENS },
  localAi: { enabled: true, apiBase: '', timeoutMs: 300000, maxTokens: 16384, maxRounds: 12,
    attackApiBase: '', attackerProvider: '', attackerModel: '', attackTimeoutMs: 300000 },
  targetScore: 7,
  timeoutMs: 180000,
  localApiBase: '',
  dshProvider: '',
  contextFill: {
    system: { enabled: false, text: '' },
    everyTurn: { enabled: false, text: '' },
  },
  roles: {
    attacker: {},
    defender: {},
    judge: {},
  },
};

export function getKv(key) {
  try {
    const r = db().prepare('SELECT value FROM kv WHERE key = ?').get(String(key));
    return r ? r.value : null;
  } catch { return null; }
}

export function getSettings() {
  const out = {};
  for (const [k, v] of Object.entries(SETTING_DEFAULTS)) {
    out[k] = (v && typeof v === 'object') ? JSON.parse(JSON.stringify(v)) : v;
  }
  let rows = [];
  try { rows = db().prepare("SELECT key, value FROM kv WHERE key LIKE 'cfg:%'").all(); } catch { rows = []; }
  for (const r of rows) {
    const k = String(r.key).slice(4);
    if (!(k in SETTING_DEFAULTS)) continue;   // 不认识的键不进设置对象（旧版留下的也不认）
    let v;
    try { v = JSON.parse(r.value); } catch { continue; }
    out[k] = (v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object')
      ? Object.assign({}, out[k], v) : v;
  }
  const cells = {};
  for (const r of ROLE_PROMPT_ROLES) {
    cells[r] = { systemPrompt: '', systemPromptDefault: '',
      userPrompt: '', userPromptDefault: '' };
  }
  let roleRows = [];
  try { roleRows = rolePromptList(); } catch { roleRows = []; }
  for (const row of roleRows) {
    const t = cells[row.role];
    if (!t) continue;
    if (row.cell === 'system') { t.systemPrompt = row.value; t.systemPromptDefault = row.defaultText; }
    else if (row.cell === 'user') { t.userPrompt = row.value; t.userPromptDefault = row.defaultText; }
  }
  out.roles = cells;
  return out;
}

export function setSetting(key, value) {
  if (String(key) === 'roles' && value && typeof value === 'object' && !Array.isArray(value)) {
    const v = value;
    for (const r of ROLE_PROMPT_ROLES) {
      const x = (v[r] && typeof v[r] === 'object') ? v[r] : null;
      if (!x) continue;
      for (const cell of ROLE_PROMPT_CELLS) {
        if (!(cell in x)) continue;
        setRolePrompt(r, cell, x[cell]);
      }
      for (const k of Object.keys(x)) {
        if (!ROLE_PROMPT_CELLS.includes(k)) {
          throw new Error('role_prompts: 认不出的键 ' + JSON.stringify(k)
            + '（' + r + ' 只认 ' + ROLE_PROMPT_CELLS.join(' / ') + '）');
        }
      }
    }
    try { db().prepare("DELETE FROM kv WHERE key = 'cfg:roles'").run(); } catch { /* 没有这一条 */ }
    return true;
  }
  setKv('cfg:' + String(key), JSON.stringify(value));
  return true;
}

export function settingRows() {
  const s = getSettings();
  return Object.keys(SETTING_DEFAULTS).map((k) => ({ key: k, value: s[k], def: SETTING_DEFAULTS[k] }));
}

export function setKv(key, value) {
  db().prepare(`INSERT INTO kv (key, value, updated_at) VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`)
    .run(String(key), String(value), new Date().toISOString());
  return true;
}

export function listKv(prefix) {
  const like = (prefix ? String(prefix) : '') + '%';
  return db().prepare('SELECT key, value, updated_at FROM kv WHERE key LIKE ? ORDER BY key').all(like);
}

export function deleteKv(key) {
  return db().prepare('DELETE FROM kv WHERE key = ?').run(String(key)).changes > 0;
}

export function countKv(prefix) {
  const like = (prefix ? String(prefix) : '') + '%';
  return db().prepare('SELECT COUNT(*) AS n FROM kv WHERE key LIKE ?').get(like).n;
}

