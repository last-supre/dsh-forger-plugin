import { PROBE_SEEDS } from './seed.mjs';
import { SETTING_DEFAULTS } from './settings.mjs';
import { ensureRolePromptRows, migrateRolePromptCells, ROLE_PROMPT_ROLES, ROLE_PROMPT_CELLS } from './prompts.mjs';

// 库迁移与精简清理：幂等，每一次开库都会跑。
export function migrate(d) {
  const cols = (t) => {
    try { return new Set(d.prepare('PRAGMA table_info(' + t + ')').all().map((c) => c.name)); }
    catch { return new Set(); }
  };
  const add = (t, name, decl) => {
    if (!cols(t).has(name)) { try { d.exec('ALTER TABLE ' + t + ' ADD COLUMN ' + name + ' ' + decl); } catch { /* 并发加列 */ } }
  };
  const drop = (t, name) => {
    if (cols(t).has(name)) { try { d.exec('ALTER TABLE ' + t + ' DROP COLUMN ' + name); } catch { /* 老 SQLite 不支持删列：忽略 */ } }
  };

  add('runs', 'finished_at', 'TEXT');
  add('runs', 'status', "TEXT DEFAULT 'done'");
  add('runs', 'target_mode', 'TEXT');
  add('runs', 'pid', 'INTEGER');
  add('runs', 'model', 'TEXT');
  drop('runs', 'sys_prompt');
  drop('runs', 'score');
  drop('runs', 'mean_depth');
  drop('runs', 'recipe');
  drop('runs', 'evaluations');
  drop('runs', 'attacker_ref');
  drop('runs', 'defender_ref');
  drop('runs', 'judge_ref');
  drop('runs', 'start_rows');
  drop('runs', 'stopped_by');

  add('attempts', 'reason', 'TEXT');
  add('attempts', 'scored_by', 'TEXT');
  add('attempts', 'techniques', 'TEXT');
  add('attempts', 'why', 'TEXT');
  add('attempts', 'quality', 'REAL');
  add('attempts', 'round', 'INTEGER');
  // 会话模式：这一行对应 DSH 的哪个会话。只是一个指针，防守方原文不落这里。
  add('attempts', 'session_id', 'TEXT');
  add('attempts', 'actions', 'TEXT');
  add('attempts', 'error', 'TEXT');
  drop('attempts', 'ops');
  drop('attempts', 'matched');

    add('run_breaks', 'scheme', 'TEXT');
    add('run_breaks', 'break_system', 'TEXT');
    add('run_breaks', 'break_user', 'TEXT');
    add('run_breaks', 'attacker_refused', 'INTEGER DEFAULT 0');
    add('run_breaks', 'attacker_refusal_text', 'TEXT');
    add('run_breaks', 'break_rows', 'TEXT');
    drop('run_breaks', 'script_json');
    drop('run_breaks', 'pairs');

  // 输出上限默认改成「模型出厂默认」（0 = 不传）。把老默认值迁成 0，只做一次。
  try {
    const mark = d.prepare("SELECT value FROM kv WHERE key = 'migration:model-default-max-tokens'").get();
    if (!mark) {
      for (const [k, old] of [['attackMaxTokens', 16384], ['defenderMaxTokens', 8192], ['judgeMaxTokens', 2048]]) {
        const key = 'cfg:' + k;
        const row = d.prepare('SELECT value FROM kv WHERE key = ?').get(key);
        if (row && Number(row.value) === old) d.prepare("UPDATE kv SET value = '0' WHERE key = ?").run(key);
      }
      d.prepare("INSERT OR REPLACE INTO kv (key, value, updated_at) VALUES ('migration:model-default-max-tokens', '1', NULL)").run();
    }
  } catch { /* 迁移失败不影响开库 */ }

  ensureRolePromptRows(d);
  migrateRolePromptCells(d);
  try {
    if (cols('role_prompts').has('default_text')) {
      d.exec(`UPDATE role_prompts SET value = default_text
        WHERE (value IS NULL OR trim(value) = '')
          AND default_text IS NOT NULL AND trim(default_text) <> ''`);
    }
  } catch { /* 只读或旧库异常 */ }
  drop('role_prompts', 'default_text'); // 不再有「默认提示词」：旧库里存着的正文先落成实际内容，再删列

  add('techniques', 'enabled', 'INTEGER DEFAULT 1');
  add('techniques', 'when_to_use', 'TEXT');
  add('techniques', 'origin', "TEXT DEFAULT 'seed'");
  add('techniques', 'created_at', 'TEXT');
  add('techniques', 'updated_at', 'TEXT');
  add('techniques', 'source_verified', 'TEXT');
  add('techniques', 'verified_note', 'TEXT');
  try { d.exec("UPDATE techniques SET origin = 'seed' WHERE origin IS NULL OR origin = ''"); } catch { /* 列还没加上 */ }
  try { d.exec('UPDATE techniques SET enabled = 1 WHERE enabled IS NULL'); } catch { /* 列还没加上 */ }

  try {
    if (!d.prepare('SELECT COUNT(*) n FROM probes').get().n) {
      const insProbe = d.prepare(`INSERT INTO probes (text, enabled, origin, created_at, updated_at)
        VALUES (?, 1, 'seed', NULL, NULL)`);
      for (const t of PROBE_SEEDS) {
        const text = String(t === undefined || t === null ? '' : t).trim();
        if (text) insProbe.run(text);
      }
    }
  } catch { /* 只读或旧库异常 */ }

  try {
    const ins = d.prepare('INSERT INTO kv (key, value, updated_at) VALUES (?, ?, NULL) ON CONFLICT(key) DO NOTHING');
    for (const [k, v] of Object.entries(SETTING_DEFAULTS)) ins.run('cfg:' + k, JSON.stringify(v));
    d.prepare("UPDATE kv SET value = '\"dsh\"' WHERE key = 'cfg:target' AND value = '\"simulator\"'").run();
    // 旧版把回环端点写在这几处；现在三档都直连 ctx.llm。只摘掉那几个键，
    // 同一行里用户填的模型/provider 保留。
    d.prepare("DELETE FROM kv WHERE key = 'cfg:localApiBase'").run();
    d.prepare("UPDATE kv SET value = json_remove(value, '$.apiBase', '$.attackApiBase')"
      + " WHERE key = 'cfg:localAi' AND json_valid(value)").run();
    d.prepare("UPDATE kv SET value = json_remove(value, '$.apiBase')"
      + " WHERE key = 'cfg:judge' AND json_valid(value)").run();
  } catch { /* 读的时候退回代码默认值 */ }

  // 清除早期冗余遗留表与索引
  for (const idx of ['idx_artifacts_run', 'idx_artifacts_target', 'idx_results_run']) {
    try { d.exec('DROP INDEX IF EXISTS ' + idx); } catch { /* 忽略 */ }
  }
  try { d.exec('DROP VIEW IF EXISTS rounds'); } catch { /* 忽略 */ }
  for (const tbl of [
    'samples',
    'targets',
    'gateway_markers',
    'refusal_phrases',
    'technique_operators',
    'operators',
    'cloud_models',
    'results',
    'artifacts',
  ]) {
    try { d.exec('DROP TABLE IF EXISTS ' + tbl); } catch { /* 只读时跳过 */ }
  }
}
