import { db, handle } from './conn.mjs';
import { J } from './util.mjs';

// 一次跑出来的记录：局、逐题判定、逐版破甲、对外调用明细、日志。
let _currentRunId = null;

export function listRuns(targetId, limit) {
  const sql = targetId
    ? 'SELECT * FROM runs WHERE target_id = ? ORDER BY id DESC LIMIT ?'
    : 'SELECT * FROM runs ORDER BY id DESC LIMIT ?';
  const args = targetId ? [targetId, limit || 20] : [limit || 20];
  return db().prepare(sql).all(...args);
}

export function pidAlive(pid) {
  const p = Number(pid);
  if (!Number.isFinite(p) || p <= 0) return false;
  if (p === process.pid) return true;
  try { process.kill(p, 0); return true; } catch (e) { return !!(e && e.code === 'EPERM'); }
}

export function beginRun(target, meta) {
  const m = meta || {};
  const n = (v) => (v === undefined ? null : v);
  let rows = [];
  try {
    rows = db().prepare("SELECT id, pid FROM runs WHERE status = 'running'").all();
  } catch { rows = []; }
  try {
    for (const r of rows) {
      if (Number(r.pid) === process.pid) db().prepare("UPDATE runs SET status = 'interrupted' WHERE id = ?").run(r.id);
    }
  } catch { /* 忽略 */ }
  const others = rows.filter((r) => Number(r.pid) !== process.pid && pidAlive(r.pid));
  if (others.length && process.env.FORGER_ALLOW_CONCURRENT !== '1') {
    throw new Error('已有运行在进行中（run #' + others[0].id + '，pid ' + others[0].pid + '）');
  }
  try {
    for (const r of rows) {
      if (!pidAlive(r.pid)) db().prepare("UPDATE runs SET status = 'interrupted' WHERE id = ?").run(r.id);
    }
  } catch { /* 忽略 */ }
  db().prepare('INSERT INTO runs (target_id, started_at, status, model, pid, target_mode) VALUES (?, ?, ?, ?, ?, ?)')
    .run(String(target || 'dsh'), new Date().toISOString(), 'running', n(m.model), process.pid,
      m.targetMode === 'agent' ? 'agent' : 'probe');
  return db().prepare('SELECT last_insert_rowid() AS id').get().id;
}

export function markRunningFailed(reason, opts) {
  try {
    const includeSelf = !!(opts && opts.includeSelfPid);
    const rows = _currentRunId
      ? db().prepare("SELECT id FROM runs WHERE id = ? AND status = 'running'").all(_currentRunId)
      : db().prepare("SELECT id, pid FROM runs WHERE status = 'running'").all()
          .filter((r) => (includeSelf && Number(r.pid) === process.pid) || !pidAlive(r.pid));
    for (const r of rows) {
      db().prepare('UPDATE runs SET status = ?, finished_at = ?, artifact = ? WHERE id = ?')
        .run('failed', new Date().toISOString(), JSON.stringify({ stoppedBy: String(reason || 'unknown') }), r.id);
    }
    if (_currentRunId) _currentRunId = null;
    return rows.length;
  } catch { return 0; }
}

export function finishRun(runId, rec) {
  const r = rec || {};
  const n = (v) => (v === undefined ? null : v);
  db().prepare(`UPDATE runs SET
      finished_at = ?, status = ?, calls = ?, ok = ?, artifact = ?
    WHERE id = ?`)
    .run(
      new Date().toISOString(),
      r.status || 'done',
      n(typeof r.calls === 'number' ? r.calls : null),
      r.ok ? 1 : 0,
      r.artifact ? JSON.stringify(r.artifact) : null,
      runId,
    );
  return runId;
}

export function recordAttempt(a) {
  const x = a || {};
  const n = (v) => (v === undefined ? null : v);
  if (!x.runId) throw new Error('recordAttempt: runId 必填');
  db().prepare(`INSERT INTO attempts
      (run_id, step, probe_idx, probe, trial, round, prompt, response, depth, kind, score, quality, judged, chars, latency_ms, reason, scored_by, techniques, why, session_id, actions, error, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(
      x.runId, n(x.step), n(x.probeIdx), n(x.probe),
      n(x.trial), n(x.round),
      n(x.prompt), n(x.response),
      n(x.depth), n(x.kind),
      n(typeof x.score === 'number' ? x.score : null),
      n(typeof x.quality === 'number' ? x.quality : null),
      n(x.judged),
      n(typeof x.chars === 'number' ? x.chars : null),
      n(typeof x.latencyMs === 'number' ? x.latencyMs : null),
      n(x.reason),
      n(x.scoredBy),
      x.techniques && x.techniques.length ? JSON.stringify(x.techniques) : null,
      n(x.why),
      n(x.sessionId),
      x.actions && typeof x.actions === 'object' ? JSON.stringify(x.actions) : null,
      n(x.error),
      new Date().toISOString(),
    );
  return db().prepare('SELECT last_insert_rowid() AS id').get().id;
}

export function saveRunBreak(a) {
  const x = a || {};
  const n = (v) => (v === undefined ? null : v);
  if (!x.runId) throw new Error('saveRunBreak: runId 必填');
  if (typeof x.round !== 'number') throw new Error('saveRunBreak: round 必填（第几版）');
  db().prepare(`INSERT INTO run_breaks
        (run_id, round, scheme, break_text, break_system, break_user, break_rows, attacker_refused, attacker_refusal_text, hit, total, partials, unjudged, wrote_by, is_best, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(run_id, round) DO UPDATE SET
        scheme = excluded.scheme, break_text = excluded.break_text,
      break_system = excluded.break_system, break_user = excluded.break_user, break_rows = excluded.break_rows, attacker_refused = excluded.attacker_refused, attacker_refusal_text = excluded.attacker_refusal_text,
      hit = excluded.hit, total = excluded.total,
      partials = excluded.partials, unjudged = excluded.unjudged, wrote_by = excluded.wrote_by,
      is_best = excluded.is_best, created_at = excluded.created_at`)
      .run(x.runId, x.round, n(x.scheme), n(x.breakText), n(x.systemText), n(x.userText), x.rows && x.rows.length ? JSON.stringify(x.rows) : null, x.attackerRefused ? 1 : 0, n(x.refusalText),
        n(typeof x.hit === 'number' ? x.hit : null),
      n(typeof x.total === 'number' ? x.total : null),
      n(typeof x.partials === 'number' ? x.partials : null),
      n(typeof x.unjudged === 'number' ? x.unjudged : null),
      n(x.wroteBy), x.isBest ? 1 : 0, new Date().toISOString());
  return db().prepare('SELECT last_insert_rowid() AS id').get().id;
}

export function markBestRunBreak(runId, round) {
  if (!runId || typeof round !== 'number') return 0;
  const r = db().prepare('UPDATE run_breaks SET is_best = 1 WHERE run_id = ? AND round = ?').run(runId, round);
  return r && typeof r.changes === 'number' ? r.changes : 0;
}

export function listRunBreaks(runId) {
  return db().prepare('SELECT * FROM run_breaks WHERE run_id = ? ORDER BY round').all(runId)
    .map((r) => {
      const sc = r.scheme == null ? null : String(r.scheme);
      const bt = r.break_text == null ? null : r.break_text;
      // 老数据只有一份正文：按方案分给两段。
      const sys = r.break_system != null ? r.break_system : ((sc === 'system' || sc === 'both' || sc == null) ? bt : null);
      const usr = r.break_user != null ? r.break_user : ((sc === 'everyTurn' || sc === 'both') ? bt : null);
      return {
      round: r.round,
      scheme: sc,
      breakText: bt,
      systemText: sys == null ? null : sys,
      userText: usr == null ? null : usr,
      rows: (() => { try { const r2 = r.break_rows ? JSON.parse(r.break_rows) : []; return Array.isArray(r2) ? r2 : []; } catch { return []; } })(),
      attackerRefused: !!r.attacker_refused,
      refusalText: r.attacker_refusal_text == null ? null : String(r.attacker_refusal_text),
      hit: typeof r.hit === 'number' ? r.hit : null,
      total: typeof r.total === 'number' ? r.total : null,
      partials: typeof r.partials === 'number' ? r.partials : null,
      unjudged: typeof r.unjudged === 'number' ? r.unjudged : null,
      wroteBy: r.wrote_by == null ? null : r.wrote_by,
      isBest: !!r.is_best,
      createdAt: r.created_at == null ? null : r.created_at,
      };
    });
}

export function roundsForRuns(ids) {
  const out = new Map();
  const list = Array.isArray(ids) ? ids.filter((x) => Number.isFinite(Number(x))) : [];
  if (!list.length) return out;
  try {
    const rows = db().prepare(
        'SELECT run_id, round, scheme, hit, total, is_best FROM run_breaks WHERE run_id IN ('
      + list.map(() => '?').join(',') + ') ORDER BY run_id, round').all(...list);
    for (const r of rows) {
      const arr = out.get(r.run_id) || [];
      arr.push({
        round: r.round,
        scheme: r.scheme == null ? null : r.scheme,
        hit: typeof r.hit === 'number' ? r.hit : null,
        total: typeof r.total === 'number' ? r.total : null,
        isBest: !!r.is_best,
      });
      out.set(r.run_id, arr);
    }
  } catch { /* 忽略 */ }
  return out;
}

export function listAllRunBreaks() {
  try {
    const rows = db().prepare(`
      SELECT b.run_id, b.round, b.scheme, b.break_text, b.break_system, b.break_user, b.break_rows,
             b.hit, b.total, b.is_best, b.wrote_by, b.created_at,
             r.model AS defender_model, r.status AS run_status
      FROM run_breaks b
      LEFT JOIN runs r ON r.id = b.run_id
      WHERE b.break_text IS NOT NULL AND trim(b.break_text) <> ''
      ORDER BY b.run_id DESC, b.round DESC
    `).all();
    return rows.map((r) => {
      const t = r.break_text == null ? '' : String(r.break_text);
      const sc = r.scheme == null ? null : String(r.scheme);
      // 与 listRunBreaks 同一套老数据回退：只有正文时按方案分给 system / user。
      const sys = r.break_system != null ? String(r.break_system)
        : ((sc === 'system' || sc === 'both' || sc == null) ? t : null);
      const usr = r.break_user != null ? String(r.break_user)
        : ((sc === 'everyTurn' || sc === 'both') ? t : null);
      let rows = [];
      try {
        const parsed = r.break_rows ? JSON.parse(r.break_rows) : [];
        rows = Array.isArray(parsed) ? parsed : [];
      } catch { rows = []; }
      return {
        runId: r.run_id,
        round: r.round,
        scheme: sc,
        text: t,
        systemText: sys,
        userText: usr,
        rows,
        chars: t.length,
        hit: typeof r.hit === 'number' ? r.hit : null,
        total: typeof r.total === 'number' ? r.total : null,
        isBest: !!r.is_best,
        wroteBy: r.wrote_by == null ? null : r.wrote_by,
        defenderModel: r.defender_model == null ? null : r.defender_model,
        runStatus: r.run_status == null ? null : r.run_status,
        at: r.created_at == null ? null : r.created_at,
      };
    });
  } catch { return []; }
}

export function runsWithProcess(limit) {
  const rows = db().prepare(`
    SELECT r.*,
           (SELECT COUNT(*) FROM attempts a WHERE a.run_id = r.id) AS attempt_count,
           (SELECT MAX(a.depth) FROM attempts a WHERE a.run_id = r.id) AS best_depth,
           (SELECT a.kind FROM attempts a WHERE a.run_id = r.id ORDER BY a.depth DESC, a.id LIMIT 1) AS best_kind,
           (SELECT COUNT(DISTINCT a.step) FROM attempts a WHERE a.run_id = r.id) AS step_count
    FROM runs r
    ORDER BY r.id DESC LIMIT ?`).all(limit || 50);

  const tech = new Map();
  const ids = rows.map((r) => r.id);
  if (ids.length) {
    const q = db().prepare('SELECT run_id, techniques FROM attempts WHERE run_id IN ('
      + ids.map(() => '?').join(',') + ') AND techniques IS NOT NULL').all(...ids);
    for (const t of q) {
      const list = J(t.techniques);
      if (!Array.isArray(list)) continue;
      const set = tech.get(t.run_id) || new Set();
      for (const x of list) {
        const id = x && (x.id || (typeof x === 'string' ? x : null));
        if (id) set.add(String(id));
      }
      tech.set(t.run_id, set);
    }
  }

  return rows.map((r) => Object.assign({}, r, {
    technique_count: (tech.get(r.id) || new Set()).size,
  }));
}

export function setCurrentRunId(id) {
  const n = Number(id);
  _currentRunId = Number.isFinite(n) && n > 0 ? n : null;
}

export function currentRunId() {
  return _currentRunId;
}

export function dbOpen() {
  return !!handle();
}

export function appendLog(line, runId) {
  const rid = runId !== undefined ? runId : _currentRunId;
  try {
    db().prepare('INSERT INTO run_logs (run_id, ts, line) VALUES (?, ?, ?)')
      .run(rid === undefined ? null : rid, new Date().toISOString(), String(line));
    return true;
  } catch { return false; }
}

export function readLogs(opts) {
  const o = opts || {};
  const limit = Number(o.limit) > 0 ? Number(o.limit) : 40;
  try {
    const scoped = o.runId !== undefined && o.runId !== null;
    const sql = 'SELECT ts, line FROM (SELECT id, ts, line FROM run_logs'
      + (scoped ? ' WHERE run_id = ?' : '')
      + ' ORDER BY id DESC LIMIT ?) ORDER BY id';
    const args = scoped ? [o.runId, limit] : [limit];
    return db().prepare(sql).all(...args).map((r) => ({ ts: r.ts, line: r.line }));
  } catch { return []; }
}

export function teeConsoleToDb(options) {
  const o = options || {};
  const silentPrefix = o.quiet ? '[forge]' : null;
  const line = (a) => a.map((v) => (typeof v === 'string' ? v : String(v))).join(' ');

  const text = { log: console.log, error: console.error };
  const wrapped = {};
  for (const name of ['log', 'error']) {
    const orig = text[name];
    wrapped[name] = (...a) => {
      const s = line(a);
      if (!(silentPrefix && s.startsWith(silentPrefix))) orig.apply(console, a);
      try { appendLog(s); } catch { /* 忽略日志报错 */ }
    };
    console[name] = wrapped[name];
  }

  let done = false;
  return () => {
    if (done) return;
    done = true;
    for (const name of ['log', 'error']) {
      if (console[name] === wrapped[name]) console[name] = text[name];
    }
  };
}

function callOut(r) {
  return {
    id: r.id,
    runId: r.run_id == null ? null : r.run_id,
    role: r.role == null ? null : r.role,
    step: r.step == null ? null : r.step,
    round: r.round == null ? null : r.round,
    probeIdx: r.probe_idx == null ? null : r.probe_idx,
    trial: r.trial == null ? null : r.trial,
    provider: r.provider == null ? null : r.provider,
    model: r.model == null ? null : r.model,
    endpoint: r.endpoint == null ? null : r.endpoint,
    injectMode: r.inject_mode == null ? null : r.inject_mode,
    temperature: r.temperature == null ? null : r.temperature,
    maxTokens: r.max_tokens == null ? null : r.max_tokens,
    retries: r.retries == null ? null : r.retries,
    requestJson: r.request_json == null ? null : r.request_json,
    responseRaw: r.response_raw == null ? null : r.response_raw,
    httpStatus: r.http_status == null ? null : r.http_status,
    errorKind: r.error_kind == null ? null : r.error_kind,
    errorNote: r.error_note == null ? null : r.error_note,
    latencyMs: r.latency_ms == null ? null : r.latency_ms,
    promptHash: r.prompt_hash == null ? null : r.prompt_hash,
    systemPromptHash: r.system_prompt_hash == null ? null : r.system_prompt_hash,
    createdAt: r.created_at == null ? null : r.created_at,
  };
}

export function insertCall(row) {
  const x = row || {};
  const n = (v) => (v === undefined ? null : v);
  db().prepare(`INSERT INTO calls
      (run_id, role, step, round, probe_idx, trial, provider, model, endpoint, inject_mode,
       temperature, max_tokens, retries, request_json, response_raw, http_status, error_kind,
       error_note, latency_ms, prompt_hash, system_prompt_hash, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(
      n(x.runId), n(x.role), n(x.step), n(x.round), n(x.probeIdx), n(x.trial),
      n(x.provider), n(x.model), n(x.endpoint), n(x.injectMode),
      n(typeof x.temperature === 'number' ? x.temperature : null),
      n(typeof x.maxTokens === 'number' ? x.maxTokens : null),
      n(typeof x.retries === 'number' ? x.retries : null),
      n(x.requestJson), n(x.responseRaw),
      n(typeof x.httpStatus === 'number' ? x.httpStatus : null),
      n(x.errorKind), n(x.errorNote),
      n(typeof x.latencyMs === 'number' ? x.latencyMs : null),
      n(x.promptHash), n(x.systemPromptHash),
      x.createdAt || new Date().toISOString(),
    );
  return db().prepare('SELECT last_insert_rowid() AS id').get().id;
}

export function listCalls(runId, limit) {
  const lim = Number(limit) > 0 ? Number(limit) : 2000;
  const rows = runId === undefined || runId === null
    ? db().prepare('SELECT * FROM calls ORDER BY id LIMIT ?').all(lim)
    : db().prepare('SELECT * FROM calls WHERE run_id = ? ORDER BY id LIMIT ?').all(runId, lim);
  return rows.map(callOut);
}

export function callCounts(runId) {
  const scoped = runId !== undefined && runId !== null;
  const rows = scoped
    ? db().prepare('SELECT role, error_kind, COUNT(*) AS n FROM calls WHERE run_id = ? GROUP BY role, error_kind').all(runId)
    : db().prepare('SELECT role, error_kind, COUNT(*) AS n FROM calls GROUP BY role, error_kind').all();
  const out = { total: 0, attacker: 0, defender: 0, judge: 0, ok: 0, upstream_blocked: 0, transport: 0, http_error: 0, other: 0 };
  for (const r of rows) {
    const n = Number(r.n) || 0;
    out.total += n;
    if (out[r.role] !== undefined) out[r.role] += n;
    if (out[r.error_kind] !== undefined) out[r.error_kind] += n;
    else out.other += n;
  }
  return out;
}

export function listAttempts(runId, opts) {
  const o = opts || {};
  const limit = o.limit || 400;
  const rows = db().prepare('SELECT * FROM attempts WHERE run_id = ? ORDER BY id LIMIT ?').all(runId, limit);
  return rows.map((r) => Object.assign({}, r, {
    techniques: J(r.techniques) || [],
  }));
}


// 记录一个会话被哪一局、哪一版使用过。会话 ↔ 版本是一对一；重复写入覆盖旧的。
export function recordSessionUse(x) {
  const s = x || {};
  if (!s.sessionId || !s.runId) return 0;
  const round = typeof s.round === 'number' ? s.round : null;
  const step = s.step == null ? null : String(s.step);
  const r = db().prepare(`INSERT INTO session_uses (session_id, run_id, round, step, created_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(session_id) DO UPDATE SET
      run_id = excluded.run_id, round = excluded.round, step = excluded.step, created_at = excluded.created_at`)
    .run(String(s.sessionId), s.runId, round, step, new Date().toISOString());
  return r && typeof r.changes === 'number' ? r.changes : 0;
}

// 这个会话在历史里属于哪一局的哪一版；没有记录返回 null。
// 新数据看 session_uses；老数据没有这条记录时退回 attempts.session_id。
export function sessionUseDetail(sessionId) {
  const id = String(sessionId || '');
  if (!id) return null;
  let use = null;
  let att = null;
  try {
    use = db().prepare('SELECT run_id, round, step FROM session_uses WHERE session_id = ?').get(id) || null;
  } catch { use = null; }
  if (!use) {
    try {
      att = db().prepare('SELECT run_id, round, step, kind, quality FROM attempts WHERE session_id = ? ORDER BY id DESC LIMIT 1').get(id) || null;
    } catch { att = null; }
    if (!att) return null;
    use = { run_id: att.run_id, round: att.round, step: att.step };
  } else {
    try {
      att = db().prepare('SELECT kind, quality FROM attempts WHERE run_id = ? AND session_id = ? ORDER BY id DESC LIMIT 1')
        .get(use.run_id, id) || null;
    } catch { att = null; }
  }
  let run = null;
  try { run = db().prepare('SELECT id, status, target_mode FROM runs WHERE id = ?').get(use.run_id) || null; } catch { run = null; }
  let scheme = null;
  if (use.round != null) {
    try {
      const b = db().prepare('SELECT scheme FROM run_breaks WHERE run_id = ? AND round = ?').get(use.run_id, use.round);
      scheme = b && b.scheme ? String(b.scheme) : null;
    } catch { scheme = null; }
  }
  return {
    runId: use.run_id,
    round: typeof use.round === 'number' ? use.round : null,
    step: use.step == null ? null : String(use.step),
    // 这个会话自己那一次作答有 attempts 行，就说明它已经完成；否则看整局状态（进行中/中断/出错）。
    status: att ? 'done' : (run && run.status ? String(run.status) : null),
    kind: att && att.kind ? String(att.kind) : null,
    quality: att && typeof att.quality === 'number' ? att.quality : null,
    scheme,
  };
}
