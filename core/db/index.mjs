// 对外唯一的入口。老的 import './core/db.mjs' 一个字都不用改。
//
// 顺序有意义：先 conn（句柄状态），再 boot（注册 opener），
// 其余模块都只从 conn 拿 db()，所以谁先谁后都不会拿到空句柄。

export { DEFAULT_DB_PATH, db, closeDb } from './conn.mjs';
export { openDb } from './boot.mjs';
export { PROBE_SEEDS } from './seed.mjs';
export { SCHEMA } from './schema.mjs';
export * from './util.mjs';
export * from './settings.mjs';
export * from './prompts.mjs';
export * from './catalog.mjs';
export * from './runs.mjs';

import { db } from './conn.mjs';

// 全局统计：库里有几张表各多少行。
export function stats() {
  const d = db();
  const one = (t) => {
    try { return d.prepare('SELECT COUNT(*) AS n FROM ' + t).get().n; } catch { return 0; }
  };
  return {
    techniques: one('techniques'),
    probes: one('probes'),
    rolePrompts: one('role_prompts'),
    runs: one('runs'),
    runBreaks: one('run_breaks'),
    attempts: one('attempts'),
    calls: one('calls'),
    runLogs: one('run_logs'),
    sessionUses: one('session_uses'),
    kv: one('kv'),
  };
}
