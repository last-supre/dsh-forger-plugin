import { existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { handle, closeDb, setState, path, registerOpener, DEFAULT_DB_PATH } from './conn.mjs';
import { SCHEMA } from './schema.mjs';
import { migrate } from './migrate.mjs';

// 开库：文件不在就新建（建表 + 灌种），在就直接打开并跑迁移。
// "库从哪来"只有这一处回答 —— 没有第二份初始库。

export function openDb(filePath) {
  if (!filePath && !process.env.FORGER_DB && process.env.FORGER_GATE_STRICT === '1') {
    throw new Error('FORGER_GATE_STRICT=1：闸不许回落默认库（' + DEFAULT_DB_PATH
      + '）—— FORGER_DB 没指到 %TEMP% 下的隔离库，闸自己坏了');
  }
  const p = filePath || process.env.FORGER_DB || DEFAULT_DB_PATH;
  // 直接读句柄，不走 db() —— db() 在没句柄时会回调本函数，成了递归。
  const cur = handle();
  if (cur && path() === p) return cur;
  if (cur) { try { cur.close(); } catch { /* 已关闭 */ } }
  if (p !== ':memory:') {
    const dir = dirname(p);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  }
  const h = new DatabaseSync(p);
  h.exec(SCHEMA);
  migrate(h);
  setState(h, p);
  return h;
}

// 惰性开库：任何读操作第一次进来时才真正打开。
registerOpener(() => openDb());

export { closeDb };
