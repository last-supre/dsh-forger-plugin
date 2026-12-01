import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// 库在哪、开着还是关着。
// 真正的打开动作在 boot.mjs，通过 registerOpener 注册进来 ——
// 这样 conn 不 import 任何人，boot 只 import conn，不成环。

const HERE = dirname(fileURLToPath(import.meta.url));

// core/db/ 往上两级才是仓库根
export const DEFAULT_DB_PATH = join(HERE, '..', '..', 'data', 'forger.db');

let _db = null;
let _path = null;
let _opener = null;

export function registerOpener(fn) { _opener = fn; }
export function handle() { return _db; }
export function path() { return _path; }
export function setState(h, p) { _db = h; _path = p; }

export function db() {
  if (_db) return _db;
  if (!_opener) {
    throw new Error('库还没打开：宿主半启动时应当已经调过 openDb()');
  }
  return _opener();
}

export function closeDb() {
  if (_db) { try { _db.close(); } catch { /* 已关闭 */ } }
  _db = null;
  _path = null;
}
