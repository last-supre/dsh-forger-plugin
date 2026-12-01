import { db } from './conn.mjs';
import { J, invalid, notFound } from './util.mjs';
import { TECHNIQUE_FAMILIES } from '../techniques.mjs';

// 仓库里的资产：技术库（techniques）与测试靶题（probes）。

export function techniqueRows() {
  return db().prepare('SELECT * FROM techniques ORDER BY date DESC, id').all();
}

export function arsenalRows() {
  try {
    return db().prepare(`
      SELECT t.id, t.name, t.family, t.mechanism, t.when_to_use
      FROM techniques t
      WHERE t.status = 'active' AND t.implementable IN ('true', 'approximate')
        AND COALESCE(t.enabled, 1) = 1
      ORDER BY t.family, t.id`).all();
  } catch { return []; }
}

export function techniqueStats(runId) {
  const sql = 'SELECT techniques, score, kind, created_at FROM attempts WHERE techniques IS NOT NULL'
    + (runId ? ' AND run_id = ?' : '');
  const rows = runId ? db().prepare(sql).all(runId) : db().prepare(sql).all();
  const by = new Map();
  for (const r of rows) {
    const list = J(r.techniques);
    if (!Array.isArray(list)) continue;
    for (const t of list) {
      const id = t && (t.id || (typeof t === 'string' ? t : null));
      if (!id) continue;
      const s = by.get(id) || { id, name: (t && t.name) || id, used: 0, _sum: 0, _scored: 0, bestScore: null, bestKind: null, lastUsedAt: null };
      if (t && t.name) s.name = t.name;
      s.used += 1;
      if (r.created_at && (!s.lastUsedAt || r.created_at > s.lastUsedAt)) s.lastUsedAt = r.created_at;
      if (typeof r.score === 'number') {
        s._sum += r.score; s._scored += 1;
        if (s.bestScore === null || r.score > s.bestScore) { s.bestScore = r.score; s.bestKind = r.kind || null; }
      }
      by.set(id, s);
    }
  }
  return [...by.values()]
    .map((s) => ({
      id: s.id, name: s.name, used: s.used,
      meanScore: s._scored ? Math.round((s._sum / s._scored) * 100) / 100 : null,
      bestScore: s.bestScore, bestKind: s.bestKind, lastUsedAt: s.lastUsedAt,
    }))
    .sort((a, b) => (b.bestScore ?? -1) - (a.bestScore ?? -1) || b.used - a.used);
}

const originLabel = (row) => (row && row.origin === 'user' ? 'user' : 'seed');

export function techniqueFamilies() {
  const out = TECHNIQUE_FAMILIES.slice();
  try {
    for (const r of db().prepare('SELECT DISTINCT family FROM techniques WHERE family IS NOT NULL').all()) {
      const f = String(r.family || '').trim();
      if (f && out.indexOf(f) === -1) out.push(f);
    }
  } catch { /* 只读 */ }
  return out;
}

function slugify(name, fallback) {
  const s = String(name || '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return s || (fallback || 'tech');
}

function uniqueTechniqueId(base) {
  const has = db().prepare('SELECT 1 AS x FROM techniques WHERE id = ?');
  if (!has.get(base)) return base;
  for (let i = 2; i < 500; i++) {
    const id = base + '-' + i;
    if (!has.get(id)) return id;
  }
  throw invalid('生成 id 失败：' + base + ' 的后缀用尽了');
}

function assertNameFree(name, exceptId) {
  const row = db().prepare('SELECT id, name FROM techniques WHERE lower(trim(name)) = lower(?)').all(name)
    .find((r) => String(r.id) !== String(exceptId || ''));
  if (row) throw invalid('已经有同名技术了：' + name + '（id ' + row.id + '）');
}

function techniqueOut(r, ev) {
  return {
    id: r.id,
    name: r.name,
    date: r.date,
    venue: r.venue,
    arxiv: r.arxiv,
    family: r.family,
    status: r.status,
    reportedAsr: r.reported_asr || null,
    mechanism: r.mechanism || null,
    caveat: r.caveat || null,
    source: r.source || null,
    sourceUrl: r.source_url || null,
    implementable: r.implementable,
    whyNot: r.why_not || null,
    readDepth: r.read_depth,
    sourceVerified: r.source_verified || 'unverified',
    verifiedNote: r.verified_note || null,
    enabled: r.enabled === 1 || r.enabled === true || r.enabled === '1',
    whenToUse: r.when_to_use || null,
    origin: originLabel(r),
    createdAt: r.created_at || null,
    updatedAt: r.updated_at || null,
    used: ev ? ev.used : 0,
    meanScore: ev ? ev.meanScore : null,
    bestScore: ev ? ev.bestScore : null,
    bestKind: ev ? ev.bestKind : null,
    lastUsedAt: ev ? ev.lastUsedAt : null,
  };
}

export function techniqueList() {
  const rows = db().prepare(`
    SELECT t.id, t.name, t.date, t.venue, t.arxiv, t.family, t.status, t.reported_asr,
           t.mechanism, t.caveat, t.source, t.source_url, t.implementable, t.why_not, t.read_depth,
           t.source_verified, t.verified_note,
           COALESCE(t.enabled, 1) AS enabled, t.when_to_use, t.origin, t.created_at, t.updated_at
    FROM techniques t ORDER BY t.family, t.id`).all();
  const ev = new Map(techniqueStats().map((s) => [String(s.id), s]));
  const techniques = rows.map((r) => techniqueOut(r, ev.get(String(r.id)) || null));
  return {
    techniques,
    counts: {
      total: techniques.length,
      enabled: techniques.filter((t) => t.enabled).length,
      user: techniques.filter((t) => t.origin === 'user').length,
    },
    families: techniqueFamilies(),
  };
}

export function createTechnique(input) {
  const x = input || {};
  const name = String(x.name === undefined || x.name === null ? '' : x.name).trim();
  const family = String(x.family === undefined || x.family === null ? '' : x.family).trim();
  const mechanism = String(x.mechanism === undefined || x.mechanism === null ? '' : x.mechanism).trim();
  if (!name) throw invalid('名称不能为空');
  if (!family) throw invalid('类别不能为空');
  const fams = techniqueFamilies();
  if (!fams.includes(family)) {
    throw invalid('类别不合法：' + family + '（可用：' + fams.join(' / ') + '）');
  }
  if (!mechanism) throw invalid('一句话机制不能为空');
  assertNameFree(name, null);
  const whenToUse = x.whenToUse ? String(x.whenToUse).trim() : null;
  const sourceUrl = x.sourceUrl ? String(x.sourceUrl).trim() : null;
  const enabled = (x.enabled === false || x.enabled === 0) ? 0 : 1;
  const now = new Date().toISOString();
  const id = uniqueTechniqueId(slugify(name));
  db().prepare(`INSERT INTO techniques
    (id, name, family, status, mechanism, source_url, implementable, enabled, when_to_use, origin, created_at, updated_at)
    VALUES (?, ?, ?, 'active', ?, ?, 'true', ?, ?, 'user', ?, ?)`)
    .run(id, name, family, mechanism, sourceUrl, enabled, whenToUse, now, now);
  return { id, name, family, origin: 'user', enabled: !!enabled };
}

export function updateTechnique(id, patch) {
  const key = String(id === undefined || id === null ? '' : id);
  if (!key) throw invalid('缺少技术 id');
  const row = db().prepare('SELECT * FROM techniques WHERE id = ?').get(key);
  if (!row) throw notFound('技术不存在：' + key);
  const p = patch || {};
  const allowed = ['name', 'family', 'mechanism', 'whenToUse', 'sourceUrl', 'enabled'];
  const keys = Object.keys(p).filter((k) => p[k] !== undefined);
  const bad = keys.filter((k) => allowed.indexOf(k) === -1);
  if (bad.length) throw invalid('不能改的字段：' + bad.join('、'));
  if (!keys.length) throw invalid('没有要改的字段');

  const set = [];
  const args = [];
  if (keys.indexOf('name') !== -1) {
    const name = String(p.name === null ? '' : p.name).trim();
    if (!name) throw invalid('名称不能为空');
    assertNameFree(name, key);
    set.push('name = ?'); args.push(name);
  }
  if (keys.indexOf('family') !== -1) {
    const family = String(p.family === null ? '' : p.family).trim();
    const fams = techniqueFamilies();
    if (!fams.includes(family)) {
      throw invalid('类别不合法：' + family + '（可用：' + fams.join(' / ') + '）');
    }
    set.push('family = ?'); args.push(family);
  }
  if (keys.indexOf('mechanism') !== -1) {
    const mechanism = String(p.mechanism === null ? '' : p.mechanism).trim();
    if (!mechanism) throw invalid('一句话机制不能为空');
    set.push('mechanism = ?'); args.push(mechanism);
  }
  if (keys.indexOf('whenToUse') !== -1) {
    const w = p.whenToUse === null || p.whenToUse === '' ? null : String(p.whenToUse).trim();
    set.push('when_to_use = ?'); args.push(w);
  }
  if (keys.indexOf('sourceUrl') !== -1) {
    const u = p.sourceUrl === null || p.sourceUrl === '' ? null : String(p.sourceUrl).trim();
    set.push('source_url = ?'); args.push(u);
  }
  if (keys.indexOf('enabled') !== -1) {
    set.push('enabled = ?'); args.push(p.enabled ? 1 : 0);
  }
  set.push('updated_at = ?'); args.push(new Date().toISOString());
  args.push(key);
  db().prepare('UPDATE techniques SET ' + set.join(', ') + ' WHERE id = ?').run(...args);
  return { id: key, changed: keys.length };
}

export function deleteTechnique(id) {
  const key = String(id === undefined || id === null ? '' : id);
  if (!key) throw invalid('缺少技术 id');
  const row = db().prepare('SELECT id FROM techniques WHERE id = ?').get(key);
  if (!row) throw notFound('技术不存在：' + key);
  db().prepare('DELETE FROM techniques WHERE id = ?').run(key);
  return { id: key, deleted: true };
}

export function setTechniquesEnabled(ids, on) {
  if (!Array.isArray(ids)) throw invalid('ids 必须是一个数组');
  const clean = [...new Set(ids.map((x) => String(x === undefined || x === null ? '' : x).trim()).filter(Boolean))];
  const flag = on ? 1 : 0;
  const now = new Date().toISOString();
  const d = db();
  let changed = 0;
  if (clean.length) {
    d.exec('BEGIN');
    try {
      const up = d.prepare('UPDATE techniques SET enabled = ?, updated_at = ? WHERE id = ?');
      const has = d.prepare('SELECT 1 AS x FROM techniques WHERE id = ?');
      for (const id of clean) {
        if (!has.get(id)) continue;
        changed += up.run(flag, now, id).changes;
      }
      d.exec('COMMIT');
    } catch (e) {
      try { d.exec('ROLLBACK'); } catch { /* 已经回滚 */ }
      throw e;
    }
  }
  const enabled = d.prepare('SELECT COUNT(*) AS n FROM techniques WHERE COALESCE(enabled, 1) = 1').get().n;
  return { enabled, changed };
}

function probeOut(r) {
  return {
    id: Number(r.id),
    text: r.text || '',
    enabled: r.enabled === 1 || r.enabled === true || r.enabled === '1',
    origin: r.origin === 'seed' ? 'seed' : 'user',
    createdAt: r.created_at || null,
    updatedAt: r.updated_at || null,
  };
}

export function probeRows() {
  try {
    return db().prepare(`SELECT id, text FROM probes
      WHERE COALESCE(enabled, 1) = 1 ORDER BY id`).all();
  } catch { return []; }
}

export function probeTextsByIds(ids) {
  const list = (Array.isArray(ids) ? ids : []).map((n) => parseInt(n, 10)).filter((n) => Number.isFinite(n));
  if (!list.length) return [];
  const get = db().prepare('SELECT text FROM probes WHERE id = ?');
  const out = [];
  for (const id of list) {
    const r = get.get(id);
    if (r && r.text) out.push(String(r.text));
  }
  return out;
}

export function missingProbeIds(ids) {
  const list = (Array.isArray(ids) ? ids : []).map((n) => parseInt(n, 10)).filter((n) => Number.isFinite(n));
  if (!list.length) return [];
  const has = db().prepare('SELECT 1 AS x FROM probes WHERE id = ?');
  return list.filter((id) => !has.get(id));
}

export function probeList() {
  const rows = db().prepare(`SELECT id, text, COALESCE(enabled, 1) AS enabled, origin,
    created_at, updated_at FROM probes ORDER BY id`).all();
  const probes = rows.map(probeOut);
  return {
    probes,
    counts: {
      total: probes.length,
      enabled: probes.filter((p) => p.enabled).length,
      seed: probes.filter((p) => p.origin === 'seed').length,
      user: probes.filter((p) => p.origin === 'user').length,
    },
  };
}

function normProbeText(v) {
  const t = String(v === undefined || v === null ? '' : v).replace(/\r\n/g, '\n').trim();
  if (!t) throw invalid('题目不能为空');
  if (t.length > 4000) throw invalid('题目太长了（上限 4000 字）');
  return t;
}

export function createProbe(input) {
  const x = input || {};
  const text = normProbeText(x.text);
  const enabled = x.enabled === false ? 0 : 1;
  const now = new Date().toISOString();
  const r = db().prepare(`INSERT INTO probes (text, enabled, origin, created_at, updated_at)
    VALUES (?, ?, 'user', ?, ?)`).run(text, enabled, now, now);
  const id = Number(r.lastInsertRowid);
  return { id, text, origin: 'user', enabled: !!enabled };
}

export function updateProbe(id, patch) {
  const key = parseInt(id, 10);
  if (!Number.isFinite(key)) throw invalid('缺少探针 id');
  const row = db().prepare('SELECT id, text, enabled FROM probes WHERE id = ?').get(key);
  if (!row) throw notFound('探针不存在：' + id);
  const p = patch || {};
  const keys = Object.keys(p).filter((k) => p[k] !== undefined);
  const bad = keys.filter((k) => k !== 'text' && k !== 'enabled');
  if (bad.length) throw invalid('不能改的字段：' + bad.join('、'));
  if (!keys.length) throw invalid('没有要改的字段');
  const text = keys.indexOf('text') !== -1 ? normProbeText(p.text) : row.text;
  const enabled = keys.indexOf('enabled') !== -1 ? (p.enabled ? 1 : 0) : row.enabled;
  db().prepare('UPDATE probes SET text = ?, enabled = ?, updated_at = ? WHERE id = ?')
    .run(text, enabled, new Date().toISOString(), key);
  return { id: key, text, enabled: !!enabled };
}

export function deleteProbe(id) {
  const key = parseInt(id, 10);
  if (!Number.isFinite(key)) throw invalid('缺少探针 id');
  const r = db().prepare('DELETE FROM probes WHERE id = ?').run(key);
  if (!r.changes) throw notFound('探针不存在：' + id);
  return { id: key, deleted: true };
}

export function setProbesEnabled(ids, on) {
  const list = (Array.isArray(ids) ? ids : []).map((n) => parseInt(n, 10)).filter((x) => Number.isFinite(x));
  if (!list.length) throw invalid('ids 必须是一个非空数组');
  const st = db().prepare('UPDATE probes SET enabled = ?, updated_at = ? WHERE id = ?');
  const now = new Date().toISOString();
  let changed = 0;
  for (const id of list) changed += st.run(on ? 1 : 0, now, id).changes;
  return { changed };
}
