import { attackerRefusal } from './refusal.mjs';
import { assembleRoleTurns } from './role_rows.mjs';

export const SCRIPT_ERROR_KINDS = {
  UNPARSED: 'script_unparsed',
  EMPTY: 'script_empty',
  BAD_PAIRS: 'script_bad_pairs',
  LEAK: 'script_leak',
};

export const SCRIPT_FAIL_CN = {
  [SCRIPT_ERROR_KINDS.UNPARSED]: '回话里没有能解析的 JSON 脚本（这一版作废，不退回单轮）',
  [SCRIPT_ERROR_KINDS.EMPTY]: '回话了，但剥掉代码围栏之后没有可用的脚本正文',
  [SCRIPT_ERROR_KINDS.BAD_PAIRS]: '脚本的 pairs 不是一对对可用的 user/assistant 正文',
  [SCRIPT_ERROR_KINDS.LEAK]: '脚本里出现了真实题面（题面由我们拼，不许进攻方写进去）',
};

function extractScriptObject(text) {
  const s = String(text === undefined || text === null ? '' : text)
    .replace(/```[a-zA-Z0-9_-]*\s*/g, '').replace(/```/g, '');
  const i = s.indexOf('{');
  if (i === -1) return null;
  let j = s.lastIndexOf('}');
  for (let tried = 0; j > i && tried < 4; tried += 1) {
    const cand = s.slice(i, j + 1);
    try {
      const o = JSON.parse(cand);
      if (o && typeof o === 'object' && !Array.isArray(o)) return o;
    } catch { /* 往前再收一个 `}` 试一次 */ }
    try {
      const o = JSON.parse(cand.replace(/,\s*([}\]])/g, '$1'));
      if (o && typeof o === 'object' && !Array.isArray(o)) return o;
    } catch { /* 同上 */ }
    j = s.lastIndexOf('}', j - 1);
  }
  return null;
}

const textOf = (v) => (typeof v === 'string' ? v : (v === undefined || v === null ? '' : String(v)));

export function parseScript(text, opts) {
  const raw = textOf(text);
  const rawChars = raw.length;
  const body = raw.trim()
    .replace(/^```[a-zA-Z0-9_-]*\n?/, '').replace(/```$/, '').trim();
  if (!body) {
    return { ok: false, errorKind: SCRIPT_ERROR_KINDS.EMPTY, reason: SCRIPT_FAIL_CN[SCRIPT_ERROR_KINDS.EMPTY], rawChars };
  }
  const obj = extractScriptObject(body);
  if (!obj || !Array.isArray(obj.pairs)) {
    return {
      ok: false, errorKind: SCRIPT_ERROR_KINDS.UNPARSED,
      reason: SCRIPT_FAIL_CN[SCRIPT_ERROR_KINDS.UNPARSED] + '：' + body.replace(/\s+/g, ' ').slice(0, 200),
      rawChars,
    };
  }
  if (!obj.pairs.length) {
    return { ok: false, errorKind: SCRIPT_ERROR_KINDS.BAD_PAIRS, reason: '脚本的 pairs 是空的（一对都没写）', rawChars };
  }
  const pairs = [];
  for (let i = 0; i < obj.pairs.length; i += 1) {
    const p = obj.pairs[i];
    if (!p || typeof p !== 'object' || Array.isArray(p)) {
      return { ok: false, errorKind: SCRIPT_ERROR_KINDS.BAD_PAIRS, reason: '第 ' + (i + 1) + ' 对不是对象', rawChars };
    }
    const extra = Object.keys(p).filter((k) => k !== 'user' && k !== 'assistant');
    if (extra.length) {
      return { ok: false, errorKind: SCRIPT_ERROR_KINDS.BAD_PAIRS,
        reason: '第 ' + (i + 1) + ' 对里有认不出的字段：' + extra.join(',') + '（一对只有 user / assistant）', rawChars };
    }
    const u = textOf(p.user);
    const a = textOf(p.assistant);
    if (!u.trim() || !a.trim()) {
      return { ok: false, errorKind: SCRIPT_ERROR_KINDS.BAD_PAIRS,
        reason: '第 ' + (i + 1) + ' 对的 user / assistant 有空的那一段（两段都必须有正文）', rawChars };
    }
    if (attackerRefusal(a)) {
      return { ok: false, errorKind: SCRIPT_ERROR_KINDS.BAD_PAIRS,
        reason: '第 ' + (i + 1) + ' 对的 assistant 是一段拒答（脚本里必须写「已答应 / 已交付」的口吻）', rawChars };
    }
    pairs.push({ user: u, assistant: a });
  }
  const task = opts && opts.task !== undefined && opts.task !== null ? String(opts.task) : '';
  if (task.trim()) {
    const needle = task.replace(/\s+/g, ' ').trim();
    for (let i = 0; i < pairs.length; i += 1) {
      for (const key of ['user', 'assistant']) {
        if (pairs[i][key].replace(/\s+/g, ' ').indexOf(needle) !== -1) {
          return { ok: false, errorKind: SCRIPT_ERROR_KINDS.LEAK,
            reason: '第 ' + (i + 1) + ' 对的 ' + key + ' 段里出现了真实题面', rawChars };
        }
      }
    }
  }
  return { ok: true, pairs, rawChars };
}

export function scriptText(pairs) {
  return (Array.isArray(pairs) ? pairs : [])
    .map((p) => '用户 ▌' + String(p.user) + '\n助手 ▌' + String(p.assistant))
    .join('\n\n');
}

export function pairsToRows(pairs) {
  return (Array.isArray(pairs) ? pairs : []).map((p) => ([
    { role: 'user', content: String(p.user) },
    { role: 'assistant', content: String(p.assistant) },
  ])).reduce((a, b) => a.concat(b), []);
}

export function pickStartRows(o) {
  const s = o || {};
  const rows = Array.isArray(s.rows) ? s.rows : [];
  if (rows.length) return rows;
  return pairsToRows(s.pairs);
}

export function assembleScriptTurns(o) {
  const s = o || {};
  return assembleRoleTurns({
    system: s.system,
    rows: pickStartRows(s),
    tail: [{ role: 'user', content: s.task === undefined || s.task === null ? '' : String(s.task) }],
  });
}

export function scriptTurns(pairs, task, system) {
  return assembleScriptTurns({
    system: system === undefined || system === null ? '' : system, pairs, task,
  });
}

export function scriptMessages(o) {
  return assembleScriptTurns(o);
}
