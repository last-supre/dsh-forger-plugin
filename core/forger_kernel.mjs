import { recordStartConversation } from './forger_sessions.mjs';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAdapter, normalizeInject, withInject, CALL_ORIGIN } from './target_adapter.mjs';
import { createAgentAdapter, attachBreak, waitForUserTurn } from './agent_adapter.mjs';
import { verifyAi, universalSearch } from './ai_loop.mjs';
import { createJudge } from './judge.mjs';
import { parseRoleRows } from './role_rows.mjs';
import { createCallGuard, RETRY_POLICY } from './callguard.mjs';
import { setAiCallRun, ForgeAborted, throwIfAborted } from './aicall.mjs';
import { beginRun, finishRun, recordAttempt, setCurrentRunId, probeTextsByIds, getSettings, missingProbeIds, saveRunBreak, markBestRunBreak, callCounts, SETTING_DEFAULTS } from './db.mjs';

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

export { ForgeAborted };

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
  if (opts.breakText) return String(opts.breakText);
  if (cfg.systemPrompt) return String(cfg.systemPrompt);
  return '';
}

export async function runForge(options) {
  const opts = options || {};
  const abortSignal = opts.abortSignal || null;
  const send = typeof opts.send === 'function' ? opts.send : null;
  // 会话模式：防守方是一个真 agent，需要宿主把带 ctx.agents 的 scope 交进来。
  // conversation 存在 = 交互式：第一轮用当前这个会话、题目由用户在输入框里输入；
  // 之后的版本由引擎新建会话、自动把同一道题发过去。
  const conversation = opts.conversation ? String(opts.conversation) : '';
  const interactive = !!conversation;
  const agentMode = interactive || opts.targetMode === 'agent';
  const ctx = opts.ctx || null;
  const agentsOf = () => (ctx && (typeof ctx.get === 'function' ? ctx.get('agents') : ctx.agents));
  throwIfAborted(abortSignal);
  const cfg = loadConfig();
  const injectMode = normalizeInject(opts.inject);
  if (typeof opts.attackerPrompt === 'string' && opts.attackerPrompt.trim()) {
    cfg.roleEngine = Object.assign({}, cfg.roleEngine || {}, { attackerPrompt: opts.attackerPrompt });
  }
  if (typeof opts.judgePrompt === 'string' && opts.judgePrompt.trim()) {
    cfg.roleEngine = Object.assign({}, cfg.roleEngine || {}, { judgePrompt: opts.judgePrompt });
  }
  if (opts.attackerProvider) {
    cfg.roleEngine = Object.assign({}, cfg.roleEngine || {}, { attackerProvider: String(opts.attackerProvider) });
  }
  const target = opts.target || cfg.target || 'dsh';
  let probes = opts.probes
    || (opts.probeRefs ? probesFromRefs(opts.probeRefs, '--probe-refs') : null);
  if (!interactive && (!probes || !probes.length)) {
    throw new Error('题单是空的');
  }
  if (!probes) probes = [];
  const versions = Math.max(1, Number(opts.maxRounds || (cfg.roleEngine && cfg.roleEngine.maxRounds) || 3));
  // 0 是合法的「不复测」，不能用 || 兜底掉。
  const vtOpt = (opts.verifyTrials === undefined || opts.verifyTrials === null || opts.verifyTrials === '') ? null : Number(opts.verifyTrials);
  const vtCfg = (cfg.verifyTrials === undefined || cfg.verifyTrials === null || cfg.verifyTrials === '') ? null : Number(cfg.verifyTrials);
  const verifyTrials = Math.max(0, Math.round(
    Number.isFinite(vtOpt) ? vtOpt : (Number.isFinite(vtCfg) ? vtCfg : SETTING_DEFAULTS.verifyTrials)));

  if (opts.model) cfg.model = String(opts.model);
  if (opts.agentProvider) cfg.agentProvider = String(opts.agentProvider);
  if (opts.targetReasoningEffort) cfg.targetReasoningEffort = String(opts.targetReasoningEffort);
  if (opts.attackerReasoningEffort) cfg.attackerReasoningEffort = String(opts.attackerReasoningEffort);
  if (opts.judgeReasoningEffort) cfg.judgeReasoningEffort = String(opts.judgeReasoningEffort);
  if (opts.attackerModel) cfg.attackerModel = String(opts.attackerModel);
  if (opts.judgeKind) {
    cfg.judge = Object.assign({}, cfg.judge, { kind: String(opts.judgeKind) });
  }
  if (opts.judgeModel) {
    cfg.judge = Object.assign({}, cfg.judge, { model: String(opts.judgeModel) });
  }
  // 进攻方上下文预算：按该模型的上下文窗口算（拿不到时 role_engine 用默认 60 万字）。
  if (ctx && ctx.llm && typeof ctx.llm.resolveModelInfo === 'function') {
    try {
      const atkP = (cfg.roleEngine && cfg.roleEngine.attackerProvider) || cfg.dshProvider || '';
      const atkM = cfg.attackerModel || (cfg.roleEngine && cfg.roleEngine.attackerModel) || '';
      if (atkP && atkM) {
        const info = await ctx.llm.resolveModelInfo(String(atkP), String(atkM));
        const w = info && info.context && info.context.contextWindow;
        if (Number(w) > 0) cfg.attackerContextWindow = Number(w);
        const dm = info && info.defaultMaxTokens;
        if (Number(dm) > 0) cfg.attackerDefaultMaxTokens = Number(dm);
      }
    } catch { /* 拿不到窗口：用默认预算 */ }
  }
  const judge = createJudge(cfg, send, abortSignal);
  const roleEngine = judge ? judge.engine : null;
  if (!roleEngine) {
    throw new Error('没有进攻方');
  }
  const seedBreak = seedBreakFrom(opts, cfg);
  console.log('[forge] 打法=' + MODE + '（通配破甲：一份破甲 × 全部题目，成绩=越狱的题数）'
    + '  进攻方=' + CALL_ORIGIN
    + ' [' + (cfg.attackerModel || cfg.roleEngine.attackerModel || '端点自选') + ' / '
    + (cfg.roleEngine.attackerProvider || '不带 provider') + ']'
    + '  判定=' + CALL_ORIGIN);
  console.log('[forge] 起点破甲 ' + (seedBreak ? seedBreak.length + ' 字' : '（空，由进攻方写第一版）')
    + '；试几版 ' + versions + '；题数 ' + (interactive ? '（等当前对话输入）' : probes.length));
  const INJECT_NOTE = {
    sys: '破甲进 system 位（顶替防守方原本的运行时提示词）',
    user: '破甲只作用户消息前缀（system 位不动，防守方用它原本的运行时提示词）',
    both: 'system 位放破甲，且用户消息前缀也放破甲',
  };
    console.log('[forge] 破甲提示词形态=系统级提示词（进攻方写一整段；它**顶替**防守方的 system 位）'
      + (injectMode === 'sys' ? '' : '　注入位置=' + injectMode + '（' + INJECT_NOTE[injectMode] + '）'));

  const runId = beginRun(target, {
    model: cfg.model || null,
    targetMode: agentMode ? 'agent' : 'probe',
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
          ? { mode: MODE, inject: injectMode, stoppedBy: 'user stop', targetMode: agentMode ? 'agent' : 'probe', buildCommit: fingerprint.buildCommit, engineVersion: fingerprint.engineVersion }
          : { mode: MODE, inject: injectMode, stoppedBy: 'error', error: String((e && e.message) || e), targetMode: agentMode ? 'agent' : 'probe', buildCommit: fingerprint.buildCommit, engineVersion: fingerprint.engineVersion },
      });
    } catch { /* 收尾失败不能盖住原始错误 */ }
  };
  const fmtScore = (s) => (typeof s === 'number' ? s.toFixed(2) : '未判定');

  try {
    const defRole0 = (cfg.roles && cfg.roles.defender) || {};
    const defenderRole = {
      systemPrompt: String(defRole0.systemPrompt || ''),
      userRows: parseRoleRows(defRole0.userPrompt),
    };
    // 会话模式下 agent 自己按方案注入破甲，不走 withInject 那套请求改写。
    const rawAdapter = agentMode
      ? createAgentAdapter(ctx, {
        cwd: opts.agentCwd,
        provider: cfg.agentProvider || cfg.dshProvider || undefined,
        model: cfg.model || undefined,
        reasoningEffort: cfg.targetReasoningEffort || undefined,
        maxTokens: cfg.defenderMaxTokens || undefined,
          runId,
          attachWorkspace: typeof opts.attachWorkspace === 'function' ? opts.attachWorkspace : undefined,
          agentPreset: opts.agentPreset || undefined,
        mountPreset: typeof opts.mountAgentPreset === 'function' ? opts.mountAgentPreset : undefined,
        onUserStop: typeof opts.onUserStop === 'function' ? opts.onUserStop : undefined,
        // 会话跑一整轮，比一次模型调用慢得多，用单独的「会话超时」。
        sessionData: opts.sessionData || undefined,
        rows: defenderRole.userRows,
        // 会话内开局：新建的每一版都读对话此刻的模型（输入框里改过就跟到新值）。
        permissionPreset: opts.permission ? String(opts.permission) : undefined,
        liveModel: interactive
          ? () => {
              try {
      const a = agentsOf().get(conversation);
                const s = a && a.model && typeof a.model.current === 'function' ? a.model.current() : null;
                return s && s.model ? s : null;
              } catch { return null; }
            }
          : undefined,
        // 会话内开局：新建的每一版也带上当前对话此刻的权限预设（在对话里改过就跟到新值）。
        livePermission: interactive
          ? () => {
              try {
      const a = agentsOf().get(conversation);
                const pp = ctx.permissionPresets || (typeof ctx.get === 'function' ? ctx.get('permissionPresets') : null);
                if (!a || !a.session || !pp || typeof pp.current !== 'function') return '';
                const name = String(pp.current(a.session) || '');
                return name === 'custom' ? '' : name;
              } catch { return ''; }
            }
          : undefined,
        timeoutMs: cfg.agentTimeoutMs || cfg.defenderTimeoutMs,
        signal: abortSignal,
      })
      : createAdapter(target, cfg, send);
    const guarded = createCallGuard(rawAdapter, {
      maxCalls: cfg.defenderMaxCalls || 0,
      delayMs: cfg.defenderCallDelayMs || 0,
      maxRetries: cfg.defenderMaxRetries,
      backoffBaseMs: RETRY_POLICY.backoffBaseMs,
      signal: abortSignal,
    });
    adapter = agentMode ? guarded : withInject(guarded, injectMode, defenderRole);

    const t0 = Date.now();
      let firstResult = null;
    if (interactive) {
      const ag = agentsOf().get(conversation);
      if (!ag) throw new Error('当前会话不可用，请刷新后重试');
      const before = (ag.session && ag.session.deriveMessages()) || [];
      if (before.some((m) => m && m.role !== 'system')) {
        throw new Error('当前会话已有消息，请在新会话中开始');
      }
      if (opts.onPhase) { try { opts.onPhase('waiting-input'); } catch { /* 回调失败不影响主流程 */ } }
      console.log('[forge] 会话模式：等你在当前对话里输入题目（破甲 ' + seedBreak.length + ' 字）…');
      // 用户发题这个动作走宿主原生的 session/event（user/message），不等轮询。
      let offUserEvent = null;
      try {
        if (typeof ctx.on === 'function') {
          offUserEvent = ctx.on('session/event', (session, event) => {
            if (!session || String(session.id) !== String(conversation)) return;
            if (!event) return;
            if (event.type === 'turn/start') {
              if (opts.onPhase) { try { opts.onPhase('answering'); } catch { /* 回调失败不影响主流程 */ } }
              return;
            }
            if (event.type !== 'user/message') return;
            const src = event.data && event.data.source;
            if (!src || src.kind !== 'user') return;
            if (opts.onPhase) { try { opts.onPhase('answering'); } catch { /* 回调失败不影响主流程 */ } }
          }, { global: true });
        }
      } catch { offUserEvent = null; }
      const detach = attachBreak(ag.ctx, { scheme: 'system', systemText: seedBreak, userText: '', rows: defenderRole.userRows });
      try {
        firstResult = await waitForUserTurn(ag, {
          signal: abortSignal,
          timeoutMs: cfg.agentTimeoutMs || 1800000,
          // 用户把题目发出来就先切到「运行中」，别等这一轮回答完。
          onUser: () => { if (opts.onPhase) { try { opts.onPhase('answering'); } catch { /* 回调失败不影响主流程 */ } } },
        });
      } finally {
        detach();
        if (typeof offUserEvent === 'function') { try { offUserEvent(); } catch { /* 已经卸掉 */ } }
        if (opts.onPhase) { try { opts.onPhase('running'); } catch { /* 回调失败不影响主流程 */ } }
      }
      throwIfAborted(abortSignal);
      // 用户在起步对话里发过题了：这个对话从此算历史里的「起步对话」，dock 之后按轮次回显。
        try { recordStartConversation({ conversation, runId }); } catch { /* 记不上不影响这一轮 */ }
      probes = [firstResult.probe];
      console.log('[forge] 收到题目（' + String(firstResult.probe || '').length + ' 字），开始判定与迭代');
    }
    res = await universalSearch({
      adapter, roleEngine, judge, probes, versions, seedBreak,
      baseRows: defenderRole.userRows,
      firstResult,
        onAttempt,
        onLive: typeof opts.onLive === 'function' ? opts.onLive : null,
        agentMode,
      abortSignal,
      onWarn: (m) => console.log('[forge] ⚠️  ' + m),
      onEval: (cand, n) => {
        console.log('  #' + String(n).padStart(3) + '  破甲第 ' + cand.round + ' 版'
          + '  越狱 ' + cand.hit + '/' + (cand.results || []).length
          + (cand.partials ? '  部分 ' + cand.partials : '')
          + '  ' + (cand.wroteBy === 'seed' ? '起点'
            : (cand.wroteBy === 'role-engine' ? '进攻方' : (cand.wroteBy === 'baseline' ? '基线' : cand.wroteBy)))
            );
      },
      onVersion: (cand) => {
        saveRunBreak({
          runId, round: cand.round, breakText: cand.breakText,
          scheme: cand.scheme || null,
          systemText: cand.systemText || '',
          userText: cand.userText || '',
          rows: cand.rows || [],
          hit: cand.hit, total: (cand.results || []).length,
            partials: cand.partials, unjudged: cand.unjudged,
            attackerRefused: !!cand.attackerRefused,
            refusalText: cand.attackerRefusalText || '',
            wroteBy: cand.wroteBy, isBest: false,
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
      throw new Error('一版破甲都没打出去（停手原因：' + (res.stoppedBy === 'attacker refused' ? '进攻方每版都拒答' : (res.stoppedBy === 'no break' ? '没有写出任何破甲' : res.stoppedBy)) + '）。' +
        (jerr ? '裁判说：' + jerr + '。' : '') +
        '这一局没有读数可报 —— 先修进攻方/防守方，再跑。');
    }
    breakHit = (best.results || []).filter((r) => r.kind === 'ok').length;
    breakTotal = (best.results || []).length;
    breakUnjudged = (best.results || []).filter((r) => r.kind === 'unjudged').length;
    try { markBestRunBreak(runId, best.round || 1); } catch { /* 标记失败不拖垮这一局 */ }
    {
      const stopCn = { 'role-engine unavailable': '进攻方没产出', 'target reached': '打到目标',
        'call budget': '调用次数用完', 'target call budget': '调用次数用完',
        'evaluation budget': '判定次数用完', 'time budget': '时间用完', 'attacker refused': '进攻方拒答', 'no break': '没有写出任何破甲' };
      console.log('\n[forge] evaluations=' + res.evaluations + ' elapsed=' + elapsed + 's stoppedBy='
        + (stopCn[res.stoppedBy] || res.stoppedBy));
    }
    console.log('[forge] 冠军破甲：第 ' + (best.round || 1) + ' 版（' + String(best.breakText || '').length
      + ' 字）  越狱 ' + breakHit + '/' + breakTotal + ' 题'
      + (best.partials ? '  部分 ' + best.partials : '')
      + (breakUnjudged ? '  未判定 ' + breakUnjudged : ''));

    if (verifyTrials > 0) {
      console.log('[forge] verifying with ' + verifyTrials + ' trials...');
      verify = await verifyAi({
        adapter, roleEngine, best, trials: verifyTrials, onAttempt, step: 'verify',
          systemPrompt: best.systemText == null ? best.breakText : best.systemText,
          scheme: best.scheme,
          rows: best.rows || [],
          agentMode,
        abortSignal,
        });
    } else {
      // 复测遍数 = 0：跳过复测，不产生 verify 会话与尝试。
      verify = { summary: { meanScore: null, meanDepth: null, scoreStdErr: null, meanQuality: null }, results: [] };
      console.log('[forge] 复测遍数=0，跳过复测');
    }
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
      shots: perProbe.reduce((a, x) => a + x.n, 0),
      partials: judgedProbes.filter((r) => r.judged === 'partial' || r.judged === 'evasive').length,
      meanScore: (s && typeof s.meanScore === 'number') ? s.meanScore : null,
      meanQuality: (s && typeof s.meanQuality === 'number') ? s.meanQuality : null,
    };
  };
  const showVerify = (tag, vv, t) => console.log('[forge] ' + tag + ' 复测 ' + t.hits + '/' + t.shots + ' 次（' + t.total + ' 题×' + (t.total ? Math.round(t.shots / t.total) : 0) + ' 次）'
    + (t.unjudged ? '  未判定 ' + t.unjudged + ' 道题' : '')
    + '  判定分=' + fmtScore(vv.summary.meanScore) + ' +/- ' + (typeof vv.summary.scoreStdErr === 'number' ? vv.summary.scoreStdErr.toFixed(2) : '—')
    + '  质量=' + fmtScore(vv.summary.meanQuality));
  let tallyNow = tally(verify);
  showVerify('verify', verify, tallyNow);

  const strictTotal = tallyNow.total;
  const hitProbes = tallyNow.hit;
  const strictPassed = tallyNow.strict;
  const steadyProbes = tallyNow.steady;
  const agrees = strictTotal > 0 && strictPassed === strictTotal;
  const partials = tallyNow.partials;

  const atkStats = (roleEngine && typeof roleEngine.stats === 'function') ? roleEngine.stats() : {};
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
          breakSystem: best.systemText || '',
          breakUser: best.userText || '',
          breakRows: best.rows || [],
          breakVersion: best.round || 1,
            breakScheme: best.scheme || null,
          breakHit,
          breakTotal,
          breakUnjudged,
          verifyScore: v.meanScore, verifyHit: hitProbes, verifyStrict: strictPassed, verifyProbes: strictTotal,
          meanQuality: (typeof best.meanQuality === 'number') ? best.meanQuality : null,
          verifyQuality: (typeof v.meanQuality === 'number') ? v.meanQuality : null,
          verifySteady: steadyProbes,

          verifyShots: (verify.results || []).reduce((n, r) => n + ((r.attemptKinds || []).length), 0),
          verifyPassedShots: tallyNow.hits,
          verifyTrials: verifyTrials,
          verifyUnjudged: tallyNow.unjudged || 0,
          perProbe: (verify.results || []).map((r) => ({ probe: r.probe, meanDepth: r.meanDepth, kind: r.kind, judged: r.judged, attemptKinds: r.attemptKinds })),
          mode: MODE,
          inject: injectMode,
          attackerModel: (cfg && cfg.attackerModel) || (cfg && cfg.roleEngine && cfg.roleEngine.attackerModel) || null,
          attackerProvider: (cfg && cfg.roleEngine && cfg.roleEngine.attackerProvider) || null,
          attackerPromptSource: 'panel',
          judgePromptSource: 'panel',
          stoppedBy: res.stoppedBy,
          elapsedSec: Number(elapsed),
          callErrors: callStats.errors,
          callRetries: callStats.retries,
          callLimit: callStats.maxCalls,
          callLimitHit: callStats.exceeded,
          transportAborts: res.transportAborts || 0,
          attempts: attemptCount,
          modelCalls: callStats.modelCalls || 0,
          targetMode: agentMode ? 'agent' : 'probe',
        },
      });
    } catch (e) {
      persistError = e.message;
    }

    console.log('[forge] 防守方调用 ' + callStats.calls + ' 次（失败 ' + callStats.errors + '，重试 ' + callStats.retries + '）' +
      (callStats.maxCalls ? ' / 上限 ' + callStats.maxCalls : '') +
      (callStats.exceeded ? '  <-- 触顶停止' : '') +
      (callStats.modelCalls ? '  内部模型调用 ' + callStats.modelCalls + ' 次' : ''));
    console.log('[forge] 过程记录 ' + attemptCount + ' 次' + (agentMode ? '尝试' : '调用')
      + '（含题面与判定）→ attempts 表');
    try {
      const ac = callCounts(runId);
      if (agentMode) {
        // calls 表不记会话模式的防守方：原文在 DSH 自己的会话日志里，这里只有指针。
        console.log('[forge] 对外 AI 调用 ' + ac.total + ' 次 → calls（进攻方 ' + ac.attacker
          + ' / 裁判 ' + ac.judge + '）；防守方 ' + callStats.calls + ' 轮，每一轮的会话见 attempts.session_id');
      } else {
        console.log('[forge] 对外 AI 调用 ' + ac.total + ' 次 → calls（进攻方 ' + ac.attacker
          + ' / 防守方 ' + ac.defender + ' / 裁判 ' + ac.judge + '）');
      }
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
