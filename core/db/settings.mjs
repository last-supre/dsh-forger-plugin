import { db } from './conn.mjs';
import { RETRY_POLICY } from '../callguard.mjs';
import { ROLE_PROMPT_ROLES, ROLE_PROMPT_CELLS, rolePromptList, setRolePrompt } from './prompts.mjs';

// cfg:* 那一套。设置项和自由键值对都在这。

export const JUDGE_MAX_TOKENS = 2048;

// 三档各自的调用参数都是平铺键：<角色><参数>。
export const SETTING_DEFAULTS = {
  target: 'dsh',

  // 进攻方：写破甲，一次要写很久，所以超时最长、输出上限最大
  attackMaxTokens: 16384,
  attackTimeoutMs: 900000,
  attackMaxRetries: RETRY_POLICY.maxRetries,
  attackCallDelayMs: 0,
  attackMaxCalls: 0,

  // 防守方：被测的那个模型
  defenderMaxTokens: 8192,
  defenderTimeoutMs: 180000,
  defenderMaxRetries: RETRY_POLICY.maxRetries,
  defenderCallDelayMs: 1500,
  defenderMaxCalls: 200,

  // 裁判：只回一段判定 JSON，所以输出上限最小
  judgeMaxTokens: JUDGE_MAX_TOKENS,
  judgeTimeoutMs: 120000,
  judgeMaxRetries: RETRY_POLICY.maxRetries,
  judgeCallDelayMs: 0,
  judgeMaxCalls: 0,

  // 局级
  verifyTrials: 2,

  judge: { enabled: true, kind: 'local-ai', model: '', mode: 'always', apiBase: '' },
  localAi: { enabled: true, apiBase: '', attackApiBase: '', attackerProvider: '', attackerModel: '',
    judgeModel: '', maxRounds: 12 },
  localApiBase: '',
  dshProvider: '',
  contextFill: {
    system: { enabled: false, text: '' },
    everyTurn: { enabled: false, text: '' },
  },
};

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

export function setKv(key, value) {
  db().prepare(`INSERT INTO kv (key, value, updated_at) VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`)
    .run(String(key), String(value), new Date().toISOString());
  return true;
}
