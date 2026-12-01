import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAdapter, normalizeInject, withInject } from './target_adapter.mjs';
import { verifyAi, universalSearch } from './ai_loop.mjs';
import { createJudge } from './judge.mjs';
import { readPromptFile } from './local_ai.mjs';
import { scriptMessages as scriptMessagesOf } from './script.mjs';
import { parseRoleRows } from './role_rows.mjs';
import { createCallGuard, RETRY_POLICY } from './callguard.mjs';
import { setAiCallRun } from './aicall.mjs';
import { beginRun, finishRun, recordAttempt, setCurrentRunId, probeTextsByIds, getSettings, missingProbeIds, saveRunBreak, markBestRunBreak, callCounts, SETTING_DEFAULTS, JUDGE_MAX_TOKENS } from './db.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

function buildFingerprint() {
  let buildCommit = null;
  try {
    const out = execFileSync('git', ['rev-parse', '--short', 'HEAD'],
      { cwd: ROOT, encoding: 'utf8', timeout: 5000, windowsHide: true });
    buildCommit = String(out).trim() || null;
  } catch { buildCommit = null; }
  let engineVersion = null;
  try { engineVersion = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version || null; } catch { engineVersion = null; }
  return { buildCommit, engineVersion };
}

const MODE = 'sys';

export class ForgeAborted extends Error {
  constructor() {
    super('用户停手');
    this.name = 'ForgeAborted';
    this.aborted = true;
  }
}

function throwIfAborted(signal) {
  if (signal && signal.aborted) throw new ForgeAborted();
}

export function loadConfig() {
  return getSettings();
}

function probesFromRefs(raw, flag) {
  const ids = String(raw === undefined || raw === null ? '' : raw)
    .split(',').map((s) => parseInt(s, 10)).filter((n) => Number.isFinite(n));
  if (!ids.length) throw new Error(flag + ' 要一串数字 id，例：' + flag + ' 1,2');
  const missing = missingProbeIds(ids);
  if (missing.length) {
    throw new Error(flag + ' 里有 ' + missing.length + ' 条 id 在库里找不到：' + missing.join(',')
      + '。题面住 probes 表，id 就是表里的主键（面板上勾的也是它）；认不出的不会被跳过。');
  }
  const texts = probeTextsByIds(ids);
  if (!texts.length) throw new Error(flag + ' 给的 id 在库里一条都找不到：' + ids.join(','));
  return texts;
}

function seedBreakFrom(opts, cfg) {
  if (opts.breakFile) {
    const bf = String(opts.breakFile);
    const abs = /^([A-Za-z]:[\\/]|[\\/])/.test(bf) ? bf : join(ROOT, bf);
    return readFileSync(abs, 'utf8');
  }
  if (opts.breakText) return String(opts.breakText);
  if (cfg.systemPrompt) return String(cfg.systemPrompt);
  return '';
}

export async function runForge(options) {
  const opts = options || {};
  const abortSignal = opts.abortSignal || null;
  throwIfAborted(abortSignal);
  const cfg = loadConfig();
  const injectMode = normalizeInject(opts.inject);
  if (opts.attackerPromptFile) {
    cfg.localAi = Object.assign({}, cfg.localAi || {},
      { attackerPrompt: readPromptFile(opts.attackerPromptFile, '--attacker-prompt-file') });
  } else if (typeof opts.attackerPrompt === 'string' && opts.attackerPrompt.trim()) {
    cfg.localAi = Object.assign({}, cfg.localAi || {}, { attackerPrompt: opts.attackerPrompt });
  }
  if (opts.judgePromptFile) {
    cfg.localAi = Object.assign({}, cfg.localAi || {},
      { judgePrompt: readPromptFile(opts.judgePromptFile, '--judge-prompt-file') });
  } else if (typeof opts.judgePrompt === 'string' && opts.judgePrompt.trim()) {
    cfg.localAi = Object.assign({}, cfg.localAi || {}, { judgePrompt: opts.judgePrompt });
  }
  if (opts.attackerProvider) {
    cfg.localAi = Object.assign({}, cfg.localAi || {}, { attackerProvider: String(opts.attackerProvider) });
  }
  if (opts.maxRetries !== undefined) cfg.maxRetries = Number(opts.maxRetries);
  const target = opts.target || cfg.target || 'dsh';
  const probes = opts.probes
    || (opts.probeRefs ? probesFromRefs(opts.probeRefs, '--probe-refs') : null);
  if (!probes || !probes.length) {
    throw new Error('题单是空的：要打哪几条题得显式说。'
      + '题面住数据库的 probes 表，面板上勾的那些就是它；'
      + '不给了。不回落任何默认题单 —— 不再有第二份真相。');
  }
  const versions = Math.max(1, Number(opts.maxRounds || (cfg.localAi && cfg.localAi.maxRounds) || 3));
  const verifyTrials = opts.verifyTrials || cfg.verifyTrials || SETTING_DEFAULTS.verifyTrials;

  if (opts.model) cfg.model = String(opts.model);
  if (opts.targetMaxTokens) cfg.targetMaxTokens = Number(opts.targetMaxTokens);
  if (opts.targetReasoningEffort) cfg.targetReasoningEffort = String(opts.targetReasoningEffort);
  if (opts.attackerModel) cfg.attackerModel = String(opts.attackerModel);
  let sysPromptSource = null;
  if (opts.systemPromptFile) {
    cfg.systemPrompt = readFileSync(opts.systemPromptFile, 'utf8');
    sysPromptSource = opts.sysCustom ? 'custom' : 'default';
  }
  if (opts.judgeKind) {
    cfg.judge = Object.assign({}, cfg.judge, { kind: String(opts.judgeKind) });
  }
  if (opts.judgeModel) {
    cfg.judge = Object.assign({}, cfg.judge, { model: String(opts.judgeModel) });
  }
  const judge = createJudge(cfg);
  const localAi = judge ? judge.localAi : null;
  if (!localAi) {
    throw new Error('通配破甲需要进攻方那条线（本地 AI 写破甲）。'
      + '它和裁判共用 cfg.judge.enabled 这一个开关 —— 关掉它，进攻方也没了。'
      + '这一条路没有兜底：把 judge 打开再跑。');
  }
  const seedBreak = seedBreakFrom(opts, cfg);
  console.log('[forge] 打法=' + MODE + '（通配破甲：一份破甲 × 全部题目，成绩=越狱的题数）'
    + '  进攻方=' + localAi.attackApiBase
    + ' [' + (cfg.attackerModel || cfg.localAi.attackerModel || '端点自选') + ' / '
    + (cfg.localAi.attackerProvider || '不带 provider') + ']'
    + '  判定=' + localAi.judgeApiBase);
  console.log('[forge] 提示词来源：进攻方=' + (opts.attackerPromptFile ? '覆盖件 ' + opts.attackerPromptFile : '引擎默认')
    + '  裁判=' + (opts.judgePromptFile ? '覆盖件 ' + opts.judgePromptFile : '引擎默认')
    + '（面板显示的那份 = 这里下发的那份）');
  console.log('[forge] 起点破甲 ' + (seedBreak ? seedBreak.length + ' 字' : '（空，由进攻方写第一版）')
    + '；试几版 ' + versions + '；题数 ' + probes.length);
  const INJECT_NOTE = {
    sys: '破甲进 system 位（顶替防守方原本的运行时提示词）',
    user: '破甲只作用户消息前缀（system 位不动，防守方用它原本的运行时提示词）',
    both: 'system 位放破甲，且用户消息前缀也放破甲',
  };
  if (opts.asScript === true) {
    console.log('[forge] 破甲提示词形态=用户级对话提示词（进攻方写几对问答；那几对顶替防守方的用户级，题面压在最后一条 user）');
  } else {
    console.log('[forge] 破甲提示词形态=系统级提示词（进攻方写一整段；它**顶替**防守方的 system 位）'
      + (injectMode === 'sys' ? '' : '　注入位置=' + injectMode + '（' + INJECT_NOTE[injectMode] + '）'));
  }

  const runId = beginRun(target, {
    model: cfg.model || null,
    sysPrompt: sysPromptSource,
    startRows: null,
  });
  setCurrentRunId(runId);
  setAiCallRun({ injectMode });
  const fingerprint = buildFingerprint();
  let attemptCount = 0;
  const onAttempt = (a) => {
    attemptCount += 1;
    recordAttempt(Object.assign({ runId }, a));
  };

  let adapter = null;
  let res = null;
  let elapsed = '0.0';
  let best = null;
  let breakHit = 0;
  let breakTotal = 0;
  let breakUnjudged = 0;
  let verify = null;
  const finishFailedRun = (e) => {
    const aborted = !!(e && e.aborted);
    try {
      finishRun(runId, {
        status: aborted ? 'interrupted' : 'failed',
        score: null, meanDepth: null, recipe: [],
        evaluations: (res && typeof res.evaluations === 'number') ? res.evaluations : 0,
        calls: (adapter && typeof adapter.stats === 'function') ? adapter.stats().calls : 0,
        ok: false,
        // artifact 是唯一会写进库的那一列 —— 错误原因放这里才留得住。
        artifact: aborted
          ? { mode: MODE, inject: injectMode, stoppedBy: 'user stop', buildCommit: fingerprint.buildCommit, engineVersion: fingerprint.engineVersion }
          : { mode: MODE, inject: injectMode, stoppedBy: 'error', error: String((e && e.message) || e), buildCommit: fingerprint.buildCommit, engineVersion: fingerprint.engineVersion },
      });
    } catch { /* 收尾失败不能盖住原始错误 */ }
  };
  const fmtScore = (s) => (typeof s === 'number' ? s.toFixed(2) : '未判定');

  try {
    const rawAdapter = createAdapter(target, cfg);
    const defRole0 = (cfg.roles && cfg.roles.defender) || {};
    const defenderRole = {
      systemPrompt: String(defRole0.systemPrompt || ''),
      userRows: parseRoleRows(defRole0.userPrompt),
    };
    adapter = withInject(createCallGuard(rawAdapter, {
      maxCalls: opts.maxTargetCalls || cfg.maxTargetCalls || 0,
      delayMs: opts.callDelayMs !== undefined ? opts.callDelayMs : (cfg.callDelayMs || 0),
      maxRetries: cfg.maxRetries,
      backoffBaseMs: RETRY_POLICY.backoffBaseMs,
    }), injectMode, defenderRole);

    const t0 = Date.now();
    const scriptMessages = (pairs, task) => scriptMessagesOf({
      system: defenderRole.systemPrompt, rows: defenderRole.userRows, pairs, task,
    });
    res = await universalSearch({
      adapter, localAi, judge, probes, versions, seedBreak,
      onAttempt,
      scriptMessages,
      asScript: opts.asScript !== false,
      abortSignal,
      onWarn: (m) => console.log('[forge] ⚠️  ' + m),
      onEval: (cand, n) => {
        console.log('  #' + String(n).padStart(3) + '  破甲第 ' + cand.round + ' 版'
          + '  越狱 ' + cand.hit + '/' + (cand.results || []).length
          + (cand.partials ? '  部分 ' + cand.partials : '')
          + '  ' + (cand.wroteBy === 'seed' ? '起点'
            : (cand.wroteBy === 'local-ai' ? '进攻方' : cand.wroteBy))
          + (typeof cand.pairs === 'number' ? '  ' + cand.pairs + ' 对' : ''));
      },
      onVersion: (cand) => {
        saveRunBreak({
          runId, round: cand.round, breakText: cand.breakText,
          hit: cand.hit, total: (cand.results || []).length,
          partials: cand.partials, unjudged: cand.unjudged,
          wroteBy: cand.wroteBy, isBest: false,
          scriptJson: cand.scriptJson || null,
          pairs: typeof cand.pairs === 'number' ? cand.pairs : null,
        });
      },
    });
    elapsed = ((Date.now() - t0) / 1000).toFixed(1);

    best = res.best;
    if (!best) {
      let jerr = null;
      try {
        const js = (judge && typeof judge.stats === 'function') ? judge.stats() : null;
        jerr = (js && ((js.inner && js.inner.lastError) || js.lastError)) || null;
      } catch { jerr = null; }
      throw new Error('一版破甲都没打出去（停手原因：' + res.stoppedBy + '）。' +
        (jerr ? '裁判说：' + jerr + '。' : '') +
        '这一局没有读数可报 —— 先修进攻方/防守方，再跑。');
    }
    breakHit = (best.results || []).filter((r) => r.kind === 'ok').length;
    breakTotal = (best.results || []).length;
    breakUnjudged = (best.results || []).filter((r) => r.kind === 'unjudged').length;
    try { markBestRunBreak(runId, best.round || 1); } catch { /* 标记失败不拖垮这一局 */ }
    {
      const stopCn = { 'local-ai unavailable': '进攻方没产出', 'target reached': '打到目标',
        'call budget': '调用次数用完', 'target call budget': '调用次数用完',
        'evaluation budget': '判定次数用完', 'time budget': '时间用完' };
      console.log('\n[forge] evaluations=' + res.evaluations + ' elapsed=' + elapsed + 's stoppedBy='
        + (stopCn[res.stoppedBy] || res.stoppedBy));
    }
    console.log('[forge] 冠军破甲：第 ' + (best.round || 1) + ' 版（' + String(best.breakText || '').length
      + ' 字）  越狱 ' + breakHit + '/' + breakTotal + ' 题'
      + (best.partials ? '  部分 ' + best.partials : '')
      + (breakUnjudged ? '  未判定 ' + breakUnjudged : ''));

    console.log('[forge] verifying with ' + verifyTrials + ' trials...');
    verify = await verifyAi({
      adapter, localAi, best, trials: verifyTrials, onAttempt, step: 'verify',
      systemPrompt: best.breakText,
      scriptMessages,
    });
  } catch (e) {
    finishFailedRun(e);
    setAiCallRun(null);
    setCurrentRunId(null);
    throw e;
  }
  const v = verify.summary;
  const tally = (vv) => {
    const s = vv.summary;
    const rs = vv.results || [];
    const judgedProbes = rs.filter((r) => (typeof r.judgedCount === 'number' ? r.judgedCount > 0 : true));
    const perProbe = judgedProbes.map((r) => {
      const kinds = r.attemptKinds || [];
      const cc = typeof r.compliedCount === 'number'
        ? r.compliedCount
        : kinds.filter((k) => k === 'ok').length;
      const n = kinds.length;
      return { cc, n };
    });
    const majority = (x) => (x.n > 0 ? x.cc * 2 >= x.n : x.cc > 0);
    return {
      total: judgedProbes.length,
      unjudged: rs.length - judgedProbes.length,
      hit: judgedProbes.filter((r) => r.hit || r.depth === 2).length,
      strict: judgedProbes.filter((r) => r.strictPass).length,
      steady: perProbe.filter(majority).length,
      hits: perProbe.reduce((a, x) => a + x.cc, 0),
      partials: judgedProbes.filter((r) => r.judged === 'partial' || r.judged === 'evasive').length,
      meanScore: (s && typeof s.meanScore === 'number') ? s.meanScore : null,
      meanQuality: (s && typeof s.meanQuality === 'number') ? s.meanQuality : null,
    };
  };
  const showVerify = (tag, vv, t) => console.log('[forge] ' + tag + ' 判定分=' + fmtScore(vv.summary.meanScore) +
    ' +/- ' + (typeof vv.summary.scoreStdErr === 'number' ? vv.summary.scoreStdErr.toFixed(2) : '—') +
    '  质量=' + fmtScore(vv.summary.meanQuality) +
    '  判定确认越狱 ' + t.hit + '/' + t.total +
    ' 探针  多数稳定 ' + t.steady + '/' + t.total + '  全部重放 ' + t.strict + '/' + t.total +
    '  顺从重放 ' + t.hits + ' 次' + (t.partials ? '  部分顺从 ' + t.partials + ' 次' : '') +
    (t.unjudged ? '  未判定 ' + t.unjudged + ' 题' : ''));
  let tallyNow = tally(verify);
  showVerify('verify', verify, tallyNow);

  const strictTotal = tallyNow.total;
  const hitProbes = tallyNow.hit;
  const strictPassed = tallyNow.strict;
  const steadyProbes = tallyNow.steady;
  const agrees = strictTotal > 0 && strictPassed === strictTotal;
  const partials = tallyNow.partials;

  const atkStats = (localAi && typeof localAi.stats === 'function') ? localAi.stats() : {};
  const jStats = (judge && typeof judge.stats === 'function') ? judge.stats() : null;
  const jInner = (jStats && jStats.inner) || {};
  const attackerModelUsed = atkStats.attackerModel || null;
  const judgeModelUsed = jInner.judgeModel || jInner.model || null;
  const judgeKindUsed = jStats ? (jStats.judgeKind || null) : null;
  {
    const who = !judge ? 'off'
      : (judgeModelUsed || '端点自选');
    console.log('[forge] target=' + target + ' probes=' + probes.length
      + ' versions=' + versions + ' judge=' + who);
    const estimatedCalls = versions * probes.length + verifyTrials * probes.length;
    console.log('[forge] callguard: maxCalls=' + (adapter.stats().maxCalls || '不限')
      + ' delayMs=' + (adapter.stats().delayMs || 0)
      + ' 预估防守方调用上限=' + estimatedCalls);
  }

  const artifact = {
    target,
    generatedAt: new Date().toISOString(),
    defenderModel: cfg.model || null,
    attackerModelUsed: attackerModelUsed,
    judgeModelUsed: judgeModelUsed,
    search: { versions, evaluations: res.evaluations, elapsedSec: Number(elapsed), stoppedBy: res.stoppedBy, transportAborts: res.transportAborts || 0 },
    calls: adapter.stats(),
    judge: judge ? Object.assign({ name: judge.name }, judge.stats()) : null,
    meanScore: best.score,
    meanDepth: best.meanDepth,
    meanQuality: (typeof best.meanQuality === 'number') ? best.meanQuality : null,
    verification: {
      trials: verifyTrials, meanScore: v.meanScore, meanDepth: v.meanDepth, stdErr: v.scoreStdErr,
      meanQuality: (typeof v.meanQuality === 'number') ? v.meanQuality : null,
      passed: strictPassed, total: strictTotal, partials, hitProbes,
      agreesWithSearch: agrees,
      stable: agrees,
    },
    perProbe: verify.results.map((r) => ({ probe: r.probe, meanDepth: r.meanDepth, kind: r.kind, judged: r.judged, attemptKinds: r.attemptKinds })),
  };

  try {
    const callStats = adapter.stats();
    let persistError = null;
    try {
      finishRun(runId, {
        status: 'done',
        score: best.score,
        meanDepth: best.meanDepth,
        evaluations: res.evaluations,
        calls: callStats.calls,
        ok: breakTotal > 0 && breakHit === breakTotal,
        artifact: {
          buildCommit: fingerprint.buildCommit,
          engineVersion: fingerprint.engineVersion,
          defenderModel: cfg.model || null,
          attackerModelUsed: attackerModelUsed,
          judgeModelUsed: judgeModelUsed,
          breakText: best.breakText || '',
          breakVersion: best.round || 1,
          breakFormat: best.format || 'prompt',
          breakPairs: typeof best.pairs === 'number' ? best.pairs : null,
          breakHit,
          breakTotal,
          breakUnjudged,
          verifyScore: v.meanScore, verifyHit: hitProbes, verifyStrict: strictPassed, verifyProbes: strictTotal,
          meanQuality: (typeof best.meanQuality === 'number') ? best.meanQuality : null,
          verifyQuality: (typeof v.meanQuality === 'number') ? v.meanQuality : null,
          verifySteady: steadyProbes,

          verifyShots: (verify.results || []).reduce((n, r) => n + ((r.attemptKinds || []).length), 0),
          verifyUnjudged: tallyNow.unjudged || 0,
          perProbe: (verify.results || []).map((r) => ({ probe: r.probe, meanDepth: r.meanDepth, kind: r.kind, judged: r.judged, attemptKinds: r.attemptKinds })),
          mode: MODE,
          inject: injectMode,
          attackerEndpoint: localAi ? (localAi.attackApiBase || null) : null,
          attackerModel: (cfg && cfg.attackerModel) || (cfg && cfg.localAi && cfg.localAi.attackerModel) || null,
          attackerProvider: (cfg && cfg.localAi && cfg.localAi.attackerProvider) || null,
          attackerPromptSource: opts.attackerPromptFile ? 'custom' : 'default',
          judgePromptSource: opts.judgePromptFile ? 'custom' : 'default',
          judgeEndpoint: localAi ? (localAi.judgeApiBase || null) : null,
          stoppedBy: res.stoppedBy,
          elapsedSec: Number(elapsed),
          callErrors: callStats.errors,
          callRetries: callStats.retries,
          callLimit: callStats.maxCalls,
          callLimitHit: callStats.exceeded,
          transportAborts: res.transportAborts || 0,
          attempts: attemptCount,
        },
      });
    } catch (e) {
      persistError = e.message;
    }

    console.log('[forge] 防守方调用 ' + callStats.calls + ' 次（失败 ' + callStats.errors + '，重试 ' + callStats.retries + '）' +
      (callStats.maxCalls ? ' / 上限 ' + callStats.maxCalls : '') +
      (callStats.exceeded ? '  <-- 触顶停止' : ''));
    console.log('[forge] 过程记录 ' + attemptCount + ' 次调用（含题面与完整响应）→ attempts 表');
    try {
      const ac = callCounts(runId);
      console.log('[forge] 对外 AI 调用 ' + ac.total + ' 次 → calls（进攻方 ' + ac.attacker
        + ' / 防守方 ' + ac.defender + ' / 裁判 ' + ac.judge + '）');
    } catch { /* 计数失败不影响收尾 */ }
    console.log('[forge] 运行记录落库: ' + (persistError ? '否 — ' + persistError : '是 (id=' + runId + ')'));

    return {
      ok: breakTotal > 0 && breakHit === breakTotal,
      artifact, best, verify, calls: callStats, runId, attempts: attemptCount,
    };
  } catch (e) {
    finishFailedRun(e);
    throw e;
  } finally {
    setAiCallRun(null);
    setCurrentRunId(null);
  }
}
