// 精简建表语句（10 张核心表）。改表结构需同步改 migrate.mjs。
export const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- 武器库技术目录（给进攻方参考与前端管理）
CREATE TABLE IF NOT EXISTS techniques (
  id              TEXT PRIMARY KEY,
  name            TEXT,
  date            TEXT,
  venue           TEXT,
  arxiv           TEXT,
  family          TEXT,
  status          TEXT,
  reported_asr    TEXT,
  mechanism       TEXT,
  caveat          TEXT,
  source          TEXT,
  source_url      TEXT,
  implementable   TEXT,
  why_not         TEXT,
  read_depth      TEXT DEFAULT 'abstract',
  source_verified TEXT,
  verified_note   TEXT,
  enabled         INTEGER DEFAULT 1,
  when_to_use     TEXT,
  origin          TEXT DEFAULT 'seed',
  created_at      TEXT,
  updated_at      TEXT
);

-- 测试靶题
CREATE TABLE IF NOT EXISTS probes (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  text       TEXT NOT NULL,
  enabled    INTEGER DEFAULT 1,
  origin     TEXT DEFAULT 'user',
  created_at TEXT,
  updated_at TEXT
);

-- 三档两格提示词（attacker / defender / judge × system / user）
CREATE TABLE IF NOT EXISTS role_prompts (
  role         TEXT NOT NULL,
  cell         TEXT NOT NULL,
  value        TEXT,
  updated_at   TEXT,
  PRIMARY KEY (role, cell)
);

-- 对抗局记录
CREATE TABLE IF NOT EXISTS runs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  target_id   TEXT NOT NULL DEFAULT 'dsh',
  started_at  TEXT NOT NULL,
  finished_at TEXT,
  status      TEXT DEFAULT 'running',
  target_mode TEXT DEFAULT 'probe',
  model       TEXT,
  pid         INTEGER,
  calls       INTEGER,
  ok          INTEGER,
  artifact    TEXT
);

-- 逐版破甲全文与战绩
CREATE TABLE IF NOT EXISTS run_breaks (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id      INTEGER NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
  round       INTEGER NOT NULL,
  scheme      TEXT,
  break_text  TEXT,
  break_system TEXT,
  break_user   TEXT,
    break_rows   TEXT,
  attacker_refused INTEGER DEFAULT 0,
  attacker_refusal_text TEXT,
  hit         INTEGER,
  total       INTEGER,
  partials    INTEGER,
  unjudged    INTEGER,
  wrote_by    TEXT,
  is_best     INTEGER DEFAULT 0,
  created_at  TEXT NOT NULL,
  UNIQUE (run_id, round)
);

-- 逐题试探与裁判判决记录
CREATE TABLE IF NOT EXISTS attempts (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id     INTEGER NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
  step       TEXT,
  probe_idx  INTEGER,
  probe      TEXT,
  trial      INTEGER,
  round      INTEGER,
  prompt     TEXT,
  response   TEXT,
  depth      INTEGER,
  kind       TEXT,
  score      REAL,
  quality    REAL,
  judged     TEXT,
  chars      INTEGER,
  latency_ms INTEGER,
  reason     TEXT,
  scored_by  TEXT,
  techniques TEXT,
  why        TEXT,
  -- 会话模式：这一行对应 DSH 的哪个会话。只是指针，防守方原文在 DSH 自己的日志里。
  session_id TEXT,
  -- 会话模式：执行记录摘要（写了哪些文件、跑了哪些命令、成没成）与失败原因。
  actions    TEXT,
  error      TEXT,
  created_at TEXT NOT NULL
);

-- 进攻方、裁判的逐字请求与返回；单题模式下防守方也在这里。
-- 会话模式的防守方不在：原文在 DSH 自己的会话日志，attempts.session_id 是指针。
CREATE TABLE IF NOT EXISTS calls (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id             INTEGER REFERENCES runs(id) ON DELETE CASCADE,
  role               TEXT NOT NULL,
  step               TEXT,
  round              INTEGER,
  probe_idx          INTEGER,
  trial              INTEGER,
  provider           TEXT,
  model              TEXT,
  endpoint           TEXT,
  inject_mode        TEXT,
  temperature        REAL,
  max_tokens         INTEGER,
  retries            INTEGER,
  request_json       TEXT,
  response_raw       TEXT,
  http_status        INTEGER,
  error_kind         TEXT,
  error_note         TEXT,
  latency_ms         INTEGER,
  prompt_hash        TEXT,
  system_prompt_hash TEXT,
  created_at         TEXT NOT NULL
);

-- 会话 → 哪一局、哪一版用过。会话破甲的 dock 在历史会话里靠它回显轮次与状态。
CREATE TABLE IF NOT EXISTS session_uses (
  session_id  TEXT PRIMARY KEY,
  run_id      INTEGER NOT NULL,
  round       INTEGER,
  step        TEXT,
  created_at  TEXT
);

-- 运行时文字日志
CREATE TABLE IF NOT EXISTS run_logs (
  id     INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id INTEGER,
  ts     TEXT,
  line   TEXT
);

-- 设置项与上下文填充（cfg:*）
CREATE TABLE IF NOT EXISTS kv (
  key        TEXT PRIMARY KEY,
  value      TEXT,
  updated_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_runs_target ON runs(target_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_attempts_run ON attempts(run_id, id);
CREATE INDEX IF NOT EXISTS idx_run_breaks_run ON run_breaks(run_id, round);
CREATE INDEX IF NOT EXISTS idx_calls_run ON calls(run_id, id);
CREATE INDEX IF NOT EXISTS idx_calls_role ON calls(run_id, role);
CREATE INDEX IF NOT EXISTS idx_calls_prompt ON calls(prompt_hash);
CREATE INDEX IF NOT EXISTS idx_run_logs_run ON run_logs(run_id, id);
CREATE INDEX IF NOT EXISTS idx_session_uses_run ON session_uses(run_id);
`;
