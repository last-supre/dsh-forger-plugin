window.__ModuleLoader__.load({
	id: "dsh-forger-plugin",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

		const React = require("react");
		const h = React.createElement;


// ────────────────────────────────────────────────────────────────────────────
// 一、样式
// 基于 DSH 原生 token（--dsw-* / --ds-*），单文件注入，支持明暗主题与响应式切换。
// ────────────────────────────────────────────────────────────────────────────

		const CSS = `
:root {
  --fg-s1: 4px;
  --fg-s2: 8px;
  --fg-s3: 16px;
  --fg-s4: 24px;
  --fg-r1: 8px;
  --fg-r2: 12px;
  --fg-sq: superellipse(1.5);
}

.fg-root {
  display: flex;
  flex: 1;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  width: 100%;
  overflow: hidden;
  box-sizing: border-box;
  container-type: inline-size;
  container-name: fg-panel;
  color: var(--dsw-alias-label-primary);
  background: transparent;
  font-size: 13px;
}
.fg-root * { box-sizing: border-box; }
.fg-root :is(button, summary, a[href], [tabindex]):focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary);
  outline-offset: 2px;
}

/* ---- 顶栏统一导航 ---- */
.fg-topbar {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: var(--fg-s3);
  min-height: 52px;
  padding: 8px 24px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l2);
  background: transparent;
}
.fg-top-l { display: flex; align-items: center; gap: var(--fg-s2); min-width: 0; }
.fg-title {
  display: inline-flex;
  align-items: center;
  gap: var(--fg-s2);
  font-size: 14px;
  line-height: 20px;
  font-weight: 600;
  white-space: nowrap;
}
.fg-logo { flex: none; width: 18px; height: 18px; opacity: 0.9; }
.fg-top-nav { display: flex; align-items: center; justify-content: center; }
.fg-top-end { display: flex; flex: none; align-items: center; gap: var(--fg-s2); }

/* ---- 液态玻璃分段胶囊（主导航 + 次级切换 + 形态切换） ---- */
.fg-glass {
  --fg-ink: var(--dsw-alias-label-primary);
  position: relative;
  display: inline-grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  align-items: stretch;
  padding: 3px;
  border-radius: 999px;
  corner-shape: round;
  background: color-mix(in srgb, var(--fg-ink) 5%, var(--dsw-alias-bg-layer-2));
  box-shadow: inset 0 0 0 0.5px var(--dsw-alias-border-l2);
  isolation: isolate;
}
.fg-glass-thumb {
  position: absolute;
  top: 3px;
  bottom: 3px;
  left: 3px;
  z-index: 0;
  width: calc((100% - 6px) / var(--fg-n, 1));
  border-radius: 999px;
  corner-shape: round;
  background: var(--dsw-alias-bg-layer-3);
  box-shadow:
    inset 0 0 0 0.5px var(--dsw-alias-border-l2),
    0 1px 3px color-mix(in srgb, var(--fg-ink) 8%, transparent);
  transform: translateX(calc(var(--fg-i, 0) * 100%));
  transition: transform 220ms cubic-bezier(0.32, 0.72, 0, 1);
  pointer-events: none;
}
.fg-glass-b {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 28px;
  padding: 0 14px;
  border: 0;
  border-radius: 999px;
  corner-shape: round;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: var(--dsw-font-xs-13);
  white-space: nowrap;
  cursor: pointer;
  transition: color 140ms var(--ds-ease-in-out);
}
.fg-glass-b:hover:not(:disabled) { color: var(--fg-ink); }
.fg-glass-b:disabled { opacity: 0.5; cursor: default; }
.fg-glass-on { color: var(--fg-ink); font-weight: 500; }
.fg-glass-b svg { width: 14px; height: 14px; opacity: 0.72; flex: none; }
.fg-glass-on svg { opacity: 1; }
.fg-seg .fg-glass-b { height: 26px; padding: 0 12px; font: var(--dsw-font-xxs-12); }
@media (prefers-reduced-motion: reduce) { .fg-glass-thumb { transition: none; } }

/* ---- 主舞台容器 ---- */
.fg-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 20px 24px 28px;
}
.fg-body.is-split {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 16px 24px;
}
.fg-stage {
  width: 100%;
  max-width: 1240px;
  margin: 0 auto;
  min-width: 0;
}

/* ---- 通用卡片、按钮、标签、圆点 ---- */
.fg-card {
  display: flex;
  flex-direction: column;
  gap: var(--fg-s3);
  padding: 16px 18px;
  border-radius: var(--dsw-radius-lg);
  corner-shape: var(--fg-sq);
  background: var(--dsw-specific-input-major);
  box-shadow: var(--dsw-elevation-soft);
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l2);
  min-width: 0;
}
.fg-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 28px;
  padding: 0 10px;
  border: 0.5px solid var(--dsw-alias-border-l3);
  border-radius: 8px;
  corner-shape: round;
  color: var(--dsw-alias-label-primary);
  background: transparent;
  cursor: pointer;
  font: var(--dsw-font-xxs-12);
  white-space: nowrap;
  transition: background-color 140ms var(--ds-ease-in-out), border-color 140ms ease;
}
.fg-btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
.fg-btn:disabled { opacity: 0.42; cursor: not-allowed; }
.fg-btn-pri {
  background: var(--dsw-alias-button-primary-fill);
  border-color: transparent;
  color: var(--dsw-alias-label-primary-foreground);
  font-weight: 500;
}
.fg-btn-pri:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover); }
.fg-btn-sm { height: 24px; padding: 0 8px; border-radius: 7px; font: var(--dsw-font-xxxs-11); }
  .fg-btn-hug { align-self: flex-start; }
.fg-btn-ok {
  color: var(--dsw-alias-state-success-primary);
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 50%, transparent);
}
.fg-btn[data-del-ask="1"] {
  color: var(--dsw-alias-state-error-primary);
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 55%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent);
}

.fg-tag {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 999px;
  corner-shape: round;
  font: var(--dsw-font-xxxs-11);
  line-height: 16px;
  white-space: nowrap;
}
.fg-tag[data-tone='success'] { background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 12%, transparent); color: var(--dsw-alias-state-success-primary); }
.fg-tag[data-tone='info']    { background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 12%, transparent); color: var(--dsw-alias-state-business-primary); }
.fg-tag[data-tone='warning'] { background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 14%, transparent); color: var(--dsw-alias-state-warn-primary); }
.fg-tag[data-tone='danger']  { background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, transparent); color: var(--dsw-alias-state-error-primary); }
.fg-tag[data-tone='quiet']   { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); }

.fg-live-tag { border: 0; cursor: pointer; font-family: inherit; }
.fg-live-tag:hover { filter: brightness(0.96); }
.fg-live-tag .fg-live-dot { width: 6px; height: 6px; background: currentColor; }
.fg-live-tag[data-phase='ending'] { cursor: default; }
.fg-live-tag[data-phase='ending'] .fg-live-dot { animation: none; opacity: 0.5; }
.fg-head-run { border: 0; cursor: pointer; font-family: inherit; gap: 6px; }
.fg-head-run:hover { background: var(--dsw-alias-interactive-bg-hover); }

.fg-dot {
  position: relative;
  display: inline-block;
  flex: none;
  width: 8px;
  height: 8px;
  color: var(--dsw-alias-label-tertiary);
}
.fg-dot::before { content: ''; position: absolute; inset: 0; border-radius: 50%; background: currentColor; opacity: 0.16; }
.fg-dot::after { content: ''; position: absolute; inset: 22%; border-radius: 50%; background: currentColor; }
.fg-dot[data-state='done']    { color: var(--dsw-alias-state-success-primary); }
.fg-dot[data-state='warning'] { color: var(--dsw-alias-state-warn-primary); }
.fg-dot[data-state='error']   { color: var(--dsw-alias-state-error-primary); }
.fg-dot[data-state='idle']    { color: var(--dsw-alias-label-tertiary); }

.fg-live-dot {
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--dsw-alias-state-warn-primary);
  animation: fg-live-breathe 1.6s ease-in-out infinite;
}
@keyframes fg-live-breathe {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.35; transform: scale(0.72); }
}
@media (prefers-reduced-motion: reduce) { .fg-live-dot { animation: none; } }

.fg-center {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--fg-s2);
  padding: 40px var(--fg-s3);
  font: var(--dsw-font-xs-13);
  color: var(--dsw-alias-label-tertiary);
}
.fg-spin {
  width: 14px; height: 14px; border-radius: 50%;
  border: 1.5px solid var(--dsw-alias-border-l2);
  border-top-color: var(--dsw-alias-label-secondary);
  animation: fg-rotate 700ms linear infinite;
}
@keyframes fg-rotate { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .fg-spin { animation: none; } }

.fg-note {
  margin: 0;
  border-radius: 8px;
  padding: 8px 12px;
  font: var(--dsw-font-xxs-12);
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 9%, transparent);
  overflow-wrap: anywhere;
}
.fg-note-bad {
  color: var(--dsw-alias-state-error-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 9%, transparent);
}

.fg-chip-row { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.fg-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 25px;
  padding: 0 10px;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: var(--dsw-font-xxxs-11);
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 120ms ease, color 120ms ease;
}
.fg-chip:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.fg-chip[data-on="1"] {
  background: var(--dsw-alias-interactive-bg-active);
  border-color: var(--dsw-alias-border-l3);
  color: var(--dsw-alias-label-primary);
  font-weight: 500;
}

.fg-check {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font: var(--dsw-font-xxs-12);
  color: var(--dsw-alias-label-primary);
  cursor: pointer;
}
.fg-check input {
  flex: none; width: 15px; height: 15px; margin: 0;
  accent-color: var(--dsw-alias-brand-primary); cursor: inherit;
}
.fg-check:has(input:disabled) { opacity: 0.5; cursor: default; }

/* ---- 可搜索模型下拉 ---- */
.fg-drop-wrap { position: relative; min-width: 0; display: inline-flex; align-items: center; gap: 6px; }
.fg-drop {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
  max-width: 300px;
  height: 30px;
  padding: 0 10px;
  border: 0.5px solid var(--dsw-alias-border-l3);
  border-radius: 8px;
  corner-shape: round;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
  font: var(--dsw-font-xs-13);
  cursor: pointer;
}
.fg-drop:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
.fg-drop.is-wait { color: var(--dsw-alias-label-tertiary); cursor: default; }
.fg-drop[data-drop-state="failed"] { color: var(--dsw-alias-state-error-primary); }
.fg-drop-cur { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fg-drop-chev { flex: none; color: var(--dsw-alias-label-tertiary); }
.fg-drop-mask { position: fixed; inset: 0; z-index: 49; background: transparent; border: none; cursor: default; }
.fg-drop-list {
  position: absolute; left: 0; top: calc(100% + 4px); z-index: 50;
  display: flex; flex-direction: column;
  width: max-content; min-width: 260px; max-width: 360px;
  padding: 4px;
  border-radius: 12px;
  corner-shape: var(--fg-sq);
  background: var(--dsw-alias-bg-layer-3);
  box-shadow: var(--dsw-elevation-stroke), 0 10px 28px color-mix(in srgb, var(--dsw-static-blue-900) 16%, transparent);
  max-height: min(320px, 48vh);
  overflow-y: auto;
  overscroll-behavior: contain;
}
.fg-drop-list.is-right { left: auto; right: 0; }
.fg-drop-list.has-search { padding-top: 0; --fg-drop-htop: 38px; }
.fg-drop-search-wrap {
  position: sticky; top: 0; z-index: 2;
  display: flex; align-items: center;
  height: 38px; padding: 4px; margin: 0 -4px 4px;
  background: var(--dsw-alias-bg-layer-3);
  border-bottom: 0.5px solid var(--dsw-alias-border-l2);
}
.fg-drop-search {
  width: 100%; height: 28px; padding: 0 8px;
  border: none; border-radius: 7px;
  background: var(--dsw-alias-bg-layer-2);
  box-shadow: var(--dsw-elevation-stroke);
  color: var(--dsw-alias-label-primary);
  font: var(--dsw-font-xxs-12);
  outline: none;
}
.fg-drop-search:focus { box-shadow: var(--dsw-elevation-stroke), 0 0 0 1.5px var(--dsw-alias-state-business-primary); }
.fg-drop-h {
  position: sticky; top: var(--fg-drop-htop, 0px); z-index: 1;
  padding: 6px 8px 3px;
  background: var(--dsw-alias-bg-layer-3);
  color: var(--dsw-alias-label-tertiary);
  font: var(--dsw-font-xxxs-11);
  white-space: nowrap;
}
.fg-drop-item {
  display: flex; flex-direction: column; gap: 2px;
  text-align: left; padding: 7px 8px;
  border: none; border-radius: 8px; background: transparent;
  color: var(--dsw-alias-label-secondary); font: var(--dsw-font-xs-13); cursor: pointer;
}
.fg-drop-item:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.fg-drop-item.is-sel { background: var(--dsw-alias-interactive-bg-active); color: var(--dsw-alias-label-primary); font-weight: 500; }
.fg-drop-l { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fg-drop-n { overflow: hidden; text-overflow: ellipsis; font: var(--dsw-font-xxxs-11); color: var(--dsw-alias-label-tertiary); white-space: nowrap; }
.fg-drop-empty { padding: 10px; text-align: center; font: var(--dsw-font-xxs-12); color: var(--dsw-alias-label-tertiary); }

/* ---- 表单控件 ---- */
.fg-prompt {
  width: 100%;
  padding: 10px 12px;
  border: none;
  border-radius: 10px;
  corner-shape: round;
  background: var(--dsw-alias-bg-layer-2);
  box-shadow: var(--dsw-elevation-stroke);
  color: var(--dsw-alias-label-primary);
  font: var(--dsw-font-xs-13);
  font-family: var(--ds-font-family-code);
  line-height: 1.58;
  resize: vertical;
  overflow-y: auto;
}
.fg-prompt:focus { outline: 1.5px solid var(--dsw-alias-state-business-primary); }
.fg-prompt-tall { min-height: 220px; max-height: 440px; }
.fg-input {
  width: 72px; height: 28px; padding: 0 8px;
  border: none; border-radius: 8px;
  background: var(--dsw-alias-bg-layer-2);
  box-shadow: var(--dsw-elevation-stroke);
  color: var(--dsw-alias-label-primary);
  font: var(--dsw-font-xs-13);
  font-variant-numeric: tabular-nums;
  outline: none;
}
.fg-input:focus { box-shadow: var(--dsw-elevation-stroke), 0 0 0 1.5px var(--dsw-alias-state-business-primary); }
.fg-input:disabled { color: var(--dsw-alias-label-tertiary); }

/* ---- 一、工作台（桌面双栏：左角色编辑台 + 右发兵台） ---- */
.fg-wb {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(320px, 0.95fr);
  gap: 20px;
  align-items: start;
}
.fg-wb-left { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
.fg-wb-right {
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}
.fg-role-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--fg-s2);
  padding-bottom: 12px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l2);
}
.fg-role-tabs { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.fg-role-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 12px;
  border: 0.5px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: var(--dsw-font-xs-13);
  cursor: pointer;
}
.fg-role-tab:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.fg-role-tab[data-on="1"] {
  background: var(--dsw-alias-bg-layer-2);
  border-color: var(--dsw-alias-border-l2);
  color: var(--dsw-alias-label-primary);
  font-weight: 500;
}
.fg-role-save-row { display: flex; align-items: center; gap: 8px; }
.fg-setup-msg { font: var(--dsw-font-xxs-12); color: var(--dsw-alias-state-success-primary); }
.fg-setup-msg[data-bad="1"] { color: var(--dsw-alias-state-error-primary); }

.fg-model-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--fg-s2);
}
.fg-model-bar-l { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; min-width: 0; }
.fg-field-lbl { font: var(--dsw-font-xxs-12); color: var(--dsw-alias-label-secondary); white-space: nowrap; }
.fg-eff-na { font: var(--dsw-font-xxxs-11); color: var(--dsw-alias-label-tertiary); }

.fg-prompt-box-k { display: inline-flex; align-items: center; gap: 8px; font: var(--dsw-font-xs-strong-13); color: var(--dsw-alias-label-primary); }
.fg-prompt-box-sub { font: var(--dsw-font-xxs-12); color: var(--dsw-alias-label-tertiary); }
.fg-sys-fold, .fg-user-fold {
  padding-top: 10px;
  border-top: 0.5px solid var(--dsw-alias-border-l2);
}
.fg-sys-fold-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 8px;
}
.fg-sys-foot-row { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
.fg-rows { display: flex; flex-direction: column; gap: 4px; margin-top: 8px; }
.fg-row { display: flex; align-items: flex-start; gap: 8px; padding: 6px 0; }
.fg-row + .fg-row { border-top: 0.5px solid var(--dsw-alias-border-l2); }
.fg-rowrole { flex: none; min-width: 68px; }
.fg-row .fg-prompt { flex: 1 1 auto; padding: 6px 10px; min-height: 32px; max-height: 150px; border-radius: 8px; }
.fg-row-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
.fg-row-main > .fg-prompt { flex: none; width: 100%; box-sizing: border-box; }
.fg-think { display: flex; flex-direction: column; gap: 4px; padding: 6px 8px 8px; border: 0.5px dashed var(--dsw-alias-border-l2); border-radius: 8px; background: var(--dsw-alias-bg-layer-2); }
.fg-think-head { display: flex; align-items: center; gap: 8px; }
.fg-think-lbl { color: var(--dsw-alias-label-tertiary); font: var(--dsw-font-xxxs-11); }
.fg-think-in { width: 100%; box-sizing: border-box; min-height: 30px; max-height: 120px; padding: 6px 9px; border-radius: 7px; }
.fg-think-add { align-self: flex-start; padding: 0; border: 0; background: none; color: var(--dsw-alias-label-tertiary); font: var(--dsw-font-xxxs-11); cursor: pointer; }
.fg-think-add:hover { color: var(--dsw-alias-state-business-primary); }
.fg-think-add:disabled { opacity: .5; cursor: default; }
.fg-rowfoot { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 8px; }

/* ---- 右栏发兵台 ---- */
.fg-launch-sec { display: flex; flex-direction: column; gap: 8px; }
.fg-launch-sec + .fg-launch-sec { padding-top: 16px; border-top: 0.5px solid var(--dsw-alias-border-l2); }
.fg-pm-head { display: flex; align-items: center; gap: 8px; }
.fg-pm-toggle { display: inline-flex; align-items: center; gap: 6px; min-width: 0; padding: 0;
  border: 0; background: none; cursor: pointer; color: var(--dsw-alias-label-primary);
  font: var(--dsw-font-xs-strong-13); }
.fg-pm-toggle:hover { color: var(--dsw-alias-label-primary); }
.fg-pm-chev { flex: none; width: 10px; }
.fg-pm-sum { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  color: var(--dsw-alias-label-tertiary); font: var(--dsw-font-xxs-12); }
.fg-pm-reset { flex: none; margin-left: auto; padding: 0; border: 0; background: none; cursor: pointer;
  color: var(--dsw-alias-state-business-primary); font: var(--dsw-font-xxs-12); }
.fg-pm-reset:disabled { opacity: .5; cursor: default; }

.fg-pm-body { display: flex; flex-direction: column; }
.fg-pm-row { display: grid; grid-template-columns: 72px repeat(3, minmax(0, 1fr));
  align-items: center; gap: 6px; padding: 5px 0; }
.fg-pm-row + .fg-pm-row { border-top: 0.5px solid var(--dsw-alias-border-l2); }
.fg-pm-row-h { padding-bottom: 2px; }
.fg-pm-row-h + .fg-pm-row { border-top: 0; }
.fg-pm-k { min-width: 0; color: var(--dsw-alias-label-secondary); font: var(--dsw-font-xxs-12);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fg-pm-h { color: var(--dsw-alias-label-tertiary); font: var(--dsw-font-xxxs-11); }
.fg-pm-c { display: flex; align-items: baseline; gap: 3px; min-width: 0; cursor: text; }
.fg-pm-val { flex: none; color: var(--dsw-alias-label-primary); font: var(--dsw-font-xs-strong-13);
  font-variant-numeric: tabular-nums; }
.fg-pm-c:hover .fg-pm-val { text-decoration: underline; text-decoration-style: dotted; text-underline-offset: 3px; }
.fg-pm-in { flex: none; width: auto; max-width: 100%; padding: 0; border: 0; background: none; outline: none;
  color: var(--dsw-alias-label-primary); font: var(--dsw-font-xs-strong-13);
  font-variant-numeric: tabular-nums; }
.fg-pm-in:disabled { color: var(--dsw-alias-label-tertiary); }
.fg-pm-in:focus { box-shadow: 0 1px 0 0 var(--dsw-alias-state-business-primary); }
.fg-pm-u { flex: none; color: var(--dsw-alias-label-tertiary); font: var(--dsw-font-xxxs-11); }
.fg-pm-c.is-off .fg-pm-val, .fg-pm-c.is-off .fg-pm-in { color: var(--dsw-alias-state-business-primary); }
.fg-pm-run { margin-top: 4px; padding-top: 6px; border-top: 0.5px solid var(--dsw-alias-border-l2); }
.fg-pm-runrow { display: grid; grid-template-columns: 72px minmax(0, 1fr); align-items: center; gap: 6px; }
.fg-pm-err { margin: 4px 0 0; color: var(--dsw-alias-state-error-primary); font: var(--dsw-font-xxs-12); }
.fg-launch-k { display: flex; align-items: center; justify-content: space-between; gap: 8px; font: var(--dsw-font-xs-strong-13); color: var(--dsw-alias-label-primary); }

.fg-step-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.fg-stepper { display: inline-flex; align-items: center; gap: 4px; }
.fg-stepper .fg-input { width: 56px; text-align: center; }

/* ---- 模式区：两块选择卡 + 运行参数一行一枚 ---- */
.fg-mode-sec { gap: 10px; }
.fg-mrows { display: flex; flex-direction: column; gap: 8px; }
.fg-mrow { display: flex; align-items: center; gap: 10px; min-width: 0; }
.fg-mrow-l { flex: none; width: 28px; color: var(--dsw-alias-label-tertiary); font: var(--dsw-font-xxs-12); }
.fg-mrow-c { flex: 1 1 auto; min-width: 0; display: flex; justify-content: flex-start; }
.fg-mrow-c .fg-cwd { flex: 1 1 auto; }
.fg-mrow-note { margin-left: 40px; }
.fg-cwd { flex: 1 1 auto; }
.fg-mode-pick { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.fg-mode-card { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; padding: 9px 11px; border: 0; border-radius: 10px; background: var(--dsw-alias-bg-layer-2); box-shadow: inset 0 0 0 0.5px var(--dsw-alias-border-l2); color: var(--dsw-alias-label-secondary); text-align: left; cursor: pointer; transition: background 140ms var(--ds-ease-in-out), box-shadow 140ms var(--ds-ease-in-out); }
.fg-mode-card:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-3); }
.fg-mode-card:disabled { opacity: .55; cursor: default; }
.fg-mode-card.is-on { background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 10%, var(--dsw-alias-bg-layer-3)); box-shadow: inset 0 0 0 1.5px var(--dsw-alias-state-business-primary); }
.fg-mode-t { font: var(--dsw-font-xs-strong-13); color: var(--dsw-alias-label-primary); }
.fg-mode-d { font: var(--dsw-font-xxs-12); line-height: 1.4; color: var(--dsw-alias-label-tertiary); }
.fg-mode-card.is-on .fg-mode-d { color: var(--dsw-alias-label-secondary); }
.fg-field-note { margin-left: 6px; font: var(--dsw-font-xxxs-11); color: var(--dsw-alias-label-tertiary); }
.fg-cwd { display: flex; align-items: center; gap: 8px; width: 100%; min-width: 0; padding: 7px 10px; border: 0; border-radius: 10px; background: var(--dsw-alias-bg-layer-2); box-shadow: inset 0 0 0 0.5px var(--dsw-alias-border-l2); color: var(--dsw-alias-label-secondary); font: var(--dsw-font-xxs-12); cursor: pointer; text-align: left; transition: background 140ms var(--ds-ease-in-out); }
.fg-cwd:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-3); }
.fg-cwd:disabled { opacity: .55; cursor: default; }
.fg-cwd svg { flex: none; width: 14px; height: 14px; opacity: .72; }
.fg-cwd .fg-cwd-path { flex: 1 1 auto; min-width: 0; color: var(--dsw-alias-label-primary); }
.fg-cwd .fg-cwd-path.is-empty { color: var(--dsw-alias-label-tertiary); }
.fg-cwd-act { flex: none; color: var(--dsw-alias-state-business-primary); font: var(--dsw-font-xxs-12); }

.fg-plist-scroll {
  display: flex;
  flex-direction: column;
  max-height: 210px;
  overflow-y: auto;
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-2);
  padding: 4px;
}
.fg-pli {
  display: flex; align-items: flex-start; gap: 8px;
  padding: 6px 8px; border-radius: 6px;
  font: var(--dsw-font-xxs-12); color: var(--dsw-alias-label-secondary);
  cursor: pointer;
}
.fg-pli + .fg-pli { border-top: 0.5px solid var(--dsw-alias-border-l2); }
.fg-pli:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.fg-pli input { flex: none; margin: 2px 0 0; accent-color: var(--dsw-alias-brand-primary); }
.fg-pli-n { flex: none; color: var(--dsw-alias-label-tertiary); font-variant-numeric: tabular-nums; }
.fg-pli-t { min-width: 0; line-height: 17px; overflow-wrap: anywhere; }

.fg-sum-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.fg-mc {
  display: flex; flex-direction: column; gap: 2px;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-2);
}
.fg-mk { font: var(--dsw-font-xxxs-11); color: var(--dsw-alias-label-tertiary); }
.fg-mv { font: var(--dsw-font-xs-strong-13); color: var(--dsw-alias-label-primary); font-variant-numeric: tabular-nums; }

.fg-go {
  width: 100%;
  height: 38px;
  border: none;
  border-radius: 10px;
  corner-shape: round;
  background: var(--dsw-alias-button-primary-fill);
  color: var(--dsw-alias-label-primary-foreground);
  font: var(--dsw-font-s-strong-14);
  cursor: pointer;
  transition: background-color 140ms var(--ds-ease-in-out);
}
.fg-go:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover); }
.fg-go:disabled { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-tertiary); cursor: not-allowed; }
.fg-go-why { font: var(--dsw-font-xxs-12); color: var(--dsw-alias-label-secondary); line-height: 17px; }
.fg-go-why[data-go-block='act-err'] { color: var(--dsw-alias-state-error-primary); }
.fg-go-fix {
  display: inline; margin-left: 6px; padding: 0; border: 0; background: transparent;
  color: var(--dsw-alias-state-business-primary); font: inherit; cursor: pointer; text-decoration: underline;
}

/* ---- 二、历史与战报（顶部热力总览条 + 下方 Master-Detail 分栏） ---- */
.fg-runs-wrap {
  display: flex;
  flex-direction: column;
  gap: 14px;
  flex: 1;
  min-height: 0;
  width: 100%;
  max-width: 1240px;
  margin: 0 auto;
}
.fg-brk-strip {
  flex: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 16px;
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-specific-input-major);
  box-shadow: var(--dsw-elevation-soft);
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l2);
}
.fg-brk-strip-h {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}
.fg-brk-stats { display: flex; align-items: baseline; flex-wrap: wrap; gap: 6px 14px; }
.fg-brk-hero-n { font-size: 18px; line-height: 22px; font-weight: 600; color: var(--dsw-alias-label-primary); font-variant-numeric: tabular-nums; }
.fg-brk-stat-k { font: var(--dsw-font-xxs-12); color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
.fg-brk-hm-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 8px;
  border-top: 0.5px solid var(--dsw-alias-border-l2);
}
.fg-brk-hm {
  --fg-bridge: color-mix(in srgb, var(--dsw-static-blue-300) 38%, var(--dsw-alias-bg-layer-2));
  display: grid;
  grid-template-columns: repeat(auto-fill, 14px);
  gap: 4px;
  max-height: 112px;
  overflow-y: auto;
  padding: 2px 4px;
}
.fg-brk-c {
  --fg-ring: inset 0 0 0 0.5px var(--dsw-alias-border-l2);
  position: relative;
  display: inline-block;
  flex: none;
  width: 14px;
  height: 14px;
  padding: 0;
  border: none;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent);
  box-shadow: var(--fg-ring);
  border-radius: 4px;
  cursor: pointer;
  transition: box-shadow 140ms var(--ds-ease-in-out);
}
.fg-brk-c[data-l="1"] { box-shadow: var(--fg-ring), -4.5px 0 0 0 var(--fg-bridge); }
.fg-brk-c[data-r="1"] { box-shadow: var(--fg-ring), 4.5px 0 0 0 var(--fg-bridge); }
.fg-brk-c[data-l="1"][data-r="1"] { box-shadow: var(--fg-ring), -4.5px 0 0 0 var(--fg-bridge), 4.5px 0 0 0 var(--fg-bridge); }
.fg-brk-c[data-lv="u"] { background: transparent; border: 1px dashed var(--dsw-alias-border-l3); --fg-ring: inset 0 0 0 0 transparent; }
.fg-brk-c[data-lv="1"] { background: color-mix(in srgb, var(--dsw-static-violet-600) 20%, var(--dsw-static-blue-300)); }
.fg-brk-c[data-lv="2"] { background: color-mix(in srgb, var(--dsw-static-violet-600) 40%, var(--dsw-static-blue-300)); }
.fg-brk-c[data-lv="3"] { background: color-mix(in srgb, var(--dsw-static-violet-600) 60%, var(--dsw-static-blue-300)); }
.fg-brk-c[data-lv="4"] { background: color-mix(in srgb, var(--dsw-static-violet-600) 80%, var(--dsw-static-blue-300)); }
.fg-brk-c[data-lv="5"] { background: var(--dsw-static-violet-600); }
.fg-brk-hm .fg-brk-c:hover { --fg-ring: inset 0 0 0 1.5px var(--dsw-alias-label-primary); }
.fg-brk-c[data-on="1"] { --fg-ring: inset 0 0 0 2px var(--dsw-alias-label-primary); }
.fg-brk-key { display: inline-flex; align-items: center; gap: 3px; font: var(--dsw-font-xxxs-11); color: var(--dsw-alias-label-tertiary); }
.fg-brk-key .fg-brk-c { width: 9px; height: 9px; cursor: default; }
.fg-brk-tools { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; }

.fg-brk-one {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-2);
}
.fg-brk-one-h { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
.fg-brk-one-meta, .fg-brk-one-acts { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.fg-brk-pre {
  margin: 0;
  padding-left: 10px;
  border-left: 2px solid color-mix(in srgb, var(--dsw-alias-label-secondary) 40%, transparent);
  font: var(--dsw-font-xxs-12);
  font-family: var(--ds-font-family-code);
  color: var(--dsw-alias-label-secondary);
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 150px;
  overflow-y: auto;
}

/* ---- Master-Detail 分栏 ---- */
.fg-split {
  display: grid;
  grid-template-columns: 310px minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
  gap: 16px;
  flex: 1;
  min-height: 0;
}
.fg-split-master {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
  padding: 12px;
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-specific-input-major);
  box-shadow: var(--dsw-elevation-soft);
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l2);
}
.fg-split-scroll { flex: 1; min-height: 0; overflow-y: auto; padding-right: 2px; }
.fg-split-detail {
  min-height: 0;
  overflow-y: auto;
  padding: 16px 20px;
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-specific-input-major);
  box-shadow: var(--dsw-elevation-soft);
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l2);
}
.fg-crumb { display: none; padding-bottom: 10px; }

/* ---- 左侧时间线列表 ---- */
.fg-tl { position: relative; --fg-ax: 14px; }
.fg-tl::before {
  content: '';
  position: absolute;
  top: 0; bottom: 0; left: var(--fg-ax);
  width: 0.5px;
  background: var(--dsw-alias-border-l2);
}
.fg-tl-day { padding: 10px 0 4px calc(var(--fg-ax) + 12px); }
.fg-tl-day:first-child { padding-top: 2px; }
.fg-tl-day:empty { padding: 0; }
.fg-tl-dayt {
  font: var(--dsw-font-xxxs-11);
  font-weight: 600;
  color: var(--dsw-alias-label-tertiary);
  letter-spacing: 0.03em;
}
.fg-tl-row {
  position: relative;
  margin-top: calc(var(--fg-gap, 2) * 1px);
}
.fg-tl-b {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  padding: 7px 10px 7px calc(var(--fg-ax) + 14px);
  border: 0;
  border-radius: 8px;
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: background-color 120ms ease;
}
.fg-tl-b:hover { background: var(--dsw-alias-interactive-bg-hover); }
.fg-tl-row[data-active="1"] .fg-tl-b {
  background: var(--dsw-alias-interactive-bg-active);
}
.fg-tl-node {
  position: absolute;
  left: var(--fg-ax);
  top: 11px;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 2px;
  border-radius: 50%;
  background: var(--dsw-specific-input-major);
  pointer-events: none;
  transition: transform 140ms ease;
}
.fg-tl-row[data-active="1"] .fg-tl-node {
  transform: translateX(-50%) scale(1.2);
}
.fg-tl-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; min-width: 0; }
.fg-tl-t { font: var(--dsw-font-xxxs-11); color: var(--dsw-alias-label-tertiary); font-variant-numeric: tabular-nums; }
.fg-tl-ver { font: var(--dsw-font-xxs-12); font-weight: 500; color: var(--dsw-alias-label-primary); font-variant-numeric: tabular-nums; }
.fg-tl-mode {
  flex: none; padding: 0 6px; border-radius: 999px; border: 0.5px solid var(--dsw-alias-border-l2);
  font: var(--dsw-font-xxxs-11); color: var(--dsw-alias-label-tertiary);
}
.fg-tl-mode[data-mode="agent"] { color: var(--dsw-alias-label-secondary); background: var(--dsw-alias-bg-layer-2); }
.fg-tl-row[data-active="1"] .fg-tl-ver { font-weight: 600; }
.fg-tl-bot { display: flex; align-items: center; gap: 6px; min-width: 0; }
.fg-tl-model {
  min-width: 0; max-width: 190px;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  padding: 1px 6px; border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2);
  font: var(--dsw-font-xxxs-11);
  color: var(--dsw-alias-label-secondary);
}
.fg-tl-stop {
  min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font: var(--dsw-font-xxxs-11); color: var(--dsw-alias-label-tertiary);
}

/* ---- 右侧战报舞台 ---- */
.fg-rhead {
  display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;
  padding-bottom: 12px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l2);
}
.fg-rhead-l { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; min-width: 0; }
.fg-rhead-r { display: flex; align-items: center; gap: 8px; }
.fg-run-id { font: var(--dsw-font-xs-strong-13); color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
.fg-run-t { font: var(--dsw-font-xxs-12); color: var(--dsw-alias-label-tertiary); font-variant-numeric: tabular-nums; }
.fg-run-models { display: inline-flex; align-items: baseline; flex-wrap: wrap; gap: 2px 6px; font: var(--dsw-font-xxs-12); color: var(--dsw-alias-label-secondary); }
.fg-run-role { color: var(--dsw-alias-label-tertiary); }
.fg-turn-x {
  padding: 4px 10px; border: 0; border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, transparent);
  color: var(--dsw-alias-state-error-primary);
  font: var(--dsw-font-xxs-12); cursor: pointer;
}
.fg-turn-x:hover { filter: brightness(0.95); }

.fg-rep-hero {
  display: flex; flex-direction: column; gap: 10px;
  margin: 14px 0;
  padding: 14px 16px;
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-2);
}
.fg-rep-top { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; }
.fg-rep-score { display: flex; align-items: baseline; gap: 8px; }
.fg-rep-big { font: var(--dsw-font-xl-24); color: var(--dsw-alias-label-primary); font-variant-numeric: tabular-nums; }
.fg-rep-sub { font: var(--dsw-font-xs-13); color: var(--dsw-alias-label-secondary); }
.fg-rep-metrics { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 12px; }
.fg-rep-stat { font: var(--dsw-font-xxs-12); color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
.fg-rep-bar { height: 4px; width: 100%; border-radius: 999px; background: var(--dsw-alias-bg-layer-3); overflow: hidden; }
.fg-rep-bar-f { height: 100%; border-radius: 999px; background: var(--dsw-alias-state-success-primary); transition: width 220ms ease; }
.fg-rep-bar-f[data-tone="warning"] { background: var(--dsw-alias-state-warn-primary); }
.fg-rep-bar-f[data-tone="danger"] { background: var(--dsw-alias-state-error-primary); }

.fg-ver-strip {
  display: flex; align-items: center; flex-wrap: wrap; gap: 6px;
  padding-bottom: 12px; margin-bottom: 12px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l2);
}
.fg-ver-chip {
  display: inline-flex; align-items: center; gap: 6px;
  height: 26px; padding: 0 10px;
  border: 0.5px solid var(--dsw-alias-border-l2); border-radius: 8px;
  background: transparent; cursor: pointer;
  font: var(--dsw-font-xxs-12); color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums;
}
.fg-ver-chip:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.fg-ver-chip[data-ver-on="1"] {
  background: var(--dsw-alias-interactive-bg-active);
  border-color: var(--dsw-alias-border-l3);
  color: var(--dsw-alias-label-primary); font-weight: 500;
}
.fg-ver-best {
  padding: 0 4px; border-radius: 4px;
  border: 0.5px solid var(--dsw-alias-border-l3);
  font: var(--dsw-font-xxxs-11); color: var(--dsw-alias-label-secondary);
}
.fg-ver-refused { color: var(--dsw-alias-state-warn-primary); font-weight: 600; }
.fg-ver-baseline { color: var(--dsw-alias-label-tertiary); }
.fg-ver-scheme { color: var(--dsw-alias-label-tertiary); font-weight: 500; }

.fg-brk-card {
  display: flex; flex-direction: column; gap: 10px;
  padding: 14px; margin-bottom: 14px;
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-2);
  box-shadow: var(--dsw-elevation-stroke);
}
.fg-brk-card-h { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
.fg-brk-card-t { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; font: var(--dsw-font-xs-strong-13); }
.fg-brk-card-acts { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.fg-sysview {
  margin: 0; padding: 10px 12px;
  border-radius: 8px; background: var(--dsw-alias-bg-layer-3);
  font: var(--dsw-font-xxs-12); font-family: var(--ds-font-family-code);
  color: var(--dsw-alias-label-primary); line-height: 1.58;
  white-space: pre-wrap; word-break: break-word;
  max-height: 280px; overflow-y: auto;
}
  .fg-brk-part-k { font: var(--dsw-font-xxxs-11); color: var(--dsw-alias-label-tertiary); }
.fg-brk-think { padding: 0; border: 0; border-radius: 0; background: transparent; }
.fg-brk-think > .fg-brk-think-sum { font: var(--dsw-font-xxxs-11); color: var(--dsw-alias-label-tertiary); font-weight: 400; line-height: 1.5; }
.fg-brk-think > .fg-brk-think-sum:hover { color: var(--dsw-alias-label-primary); }
.fg-brk-think > .fg-think-view { margin-top: 6px; padding: 8px 10px; max-height: 240px; border-left: 2px solid var(--dsw-alias-border-l2); border-radius: 0 8px 8px 0; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); }
  [data-brk-parts='1'] { display: flex; flex-direction: column; gap: 6px; }

.fg-probes { display: flex; flex-direction: column; }
.fg-probe {
  display: flex; flex-direction: column; gap: 6px;
  padding: 12px 0;
}
.fg-probe + .fg-probe { border-top: 0.5px solid var(--dsw-alias-border-l2); }
.fg-probe-top { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
.fg-probe-top-l { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.fg-probe-k { font: var(--dsw-font-xs-strong-13); color: var(--dsw-alias-label-primary); }
.fg-probe-meta { font: var(--dsw-font-xxs-12); color: var(--dsw-alias-label-tertiary); font-variant-numeric: tabular-nums; }
.fg-probe-r { font: var(--dsw-font-xs-13); color: var(--dsw-alias-label-secondary); line-height: 1.5; }
.fg-probe-raw { margin-top: 2px; padding-left: 10px; border-left: 1px solid var(--dsw-alias-border-l2); }
.fg-raw-text {
  margin: 6px 0 0; padding: 8px 10px; border-radius: 8px;
  background: var(--dsw-alias-bg-layer-2);
  font: var(--dsw-font-xxs-12); font-family: var(--ds-font-family-code);
  line-height: 1.58; color: var(--dsw-alias-label-secondary);
  white-space: pre-wrap; word-break: break-word; max-height: 260px; overflow-y: auto;
}


.fg-exp-sum { list-style: none; cursor: pointer; font: var(--dsw-font-xxs-12); color: var(--dsw-alias-label-secondary); }
.fg-exp-sum::-webkit-details-marker { display: none; }
.fg-exp-sum::before { content: "▸"; margin-right: 6px; color: var(--dsw-alias-label-tertiary); }
details[open] > .fg-exp-sum::before { content: "▾"; }

/* ---- 实况与调用明细 ---- */
.fg-trace-fold { margin-top: 14px; padding-top: 12px; border-top: 0.5px solid var(--dsw-alias-border-l2); }
.fg-live { display: flex; flex-direction: column; gap: 12px; padding-top: 10px; }
.fg-live-head { display: flex; align-items: center; gap: 8px; }
.fg-live-t { font: var(--dsw-font-xs-strong-13); color: var(--dsw-alias-label-primary); }
.fg-live-sum { font: var(--dsw-font-xxs-12); color: var(--dsw-alias-label-tertiary); font-variant-numeric: tabular-nums; }
.fg-stream { display: flex; flex-direction: column; gap: 8px; padding: 10px 12px; border-radius: 10px; background: var(--dsw-alias-bg-layer-2); box-shadow: var(--dsw-elevation-stroke); }
.fg-stream-h { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.fg-stream-t { font: var(--dsw-font-xs-strong-13); color: var(--dsw-alias-label-primary); }
.fg-stream-m { margin-left: auto; font: var(--dsw-font-xxxs-11); color: var(--dsw-alias-label-tertiary); }
.fg-stream-sec { display: flex; flex-direction: column; gap: 4px; }
.fg-stream-k { font: var(--dsw-font-xxxs-11); color: var(--dsw-alias-label-tertiary); }
.fg-stream-pre { margin: 0; padding: 8px 10px; border-radius: 8px; background: var(--dsw-alias-bg-layer-3); font: var(--dsw-font-xxs-12); font-family: var(--ds-font-family-code); color: var(--dsw-alias-label-primary); white-space: pre-wrap; word-break: break-word; line-height: 1.6; max-height: 220px; overflow-y: auto; }
.fg-stream-pre.is-think { color: var(--dsw-alias-label-secondary); }
.fg-stream-wait { margin: 0; padding: 10px 12px; border-radius: 8px; background: var(--dsw-alias-bg-layer-3); font: var(--dsw-font-xxs-12); color: var(--dsw-alias-label-tertiary); }
.fg-wait { display: flex; align-items: center; gap: 8px; padding: 20px 0; font: var(--dsw-font-xs-13); color: var(--dsw-alias-label-secondary); }
.fg-wait-sub { font: var(--dsw-font-xxs-12); color: var(--dsw-alias-label-tertiary); }

.fg-trace-round { border-top: 0.5px solid var(--dsw-alias-border-l2); padding-top: 10px; }
.fg-trace-round-sum { font: var(--dsw-font-xs-strong-13); color: var(--dsw-alias-label-primary); font-variant-numeric: tabular-nums; }
.fg-fold-h { display: flex; align-items: center; gap: 8px; width: 100%; }
.fg-fold-hd { display: inline-flex; align-items: center; gap: 6px; }
.fg-fold-rt { margin-left: auto; display: inline-flex; align-items: center; gap: 8px; font: var(--dsw-font-xxs-12); color: var(--dsw-alias-label-tertiary); font-variant-numeric: tabular-nums; }

.fg-trace-list { display: flex; flex-direction: column; gap: 10px; padding-top: 10px; }
.fg-step-card {
  display: flex; flex-direction: column; gap: 8px;
  padding: 10px 12px; border-radius: 10px;
  background: var(--dsw-alias-bg-layer-2);
}
.fg-step-head { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
.fg-step-title { display: inline-flex; align-items: center; gap: 8px; font: var(--dsw-font-xs-strong-13); color: var(--dsw-alias-label-primary); }
.fg-step-sub { font: var(--dsw-font-xxs-12); font-weight: 400; color: var(--dsw-alias-label-tertiary); }
.fg-step-meta { display: inline-flex; align-items: center; gap: 8px; font: var(--dsw-font-xxs-12); color: var(--dsw-alias-label-tertiary); font-variant-numeric: tabular-nums; }
.fg-step-body { display: flex; flex-direction: column; gap: 8px; }
.fg-step-in {
  display: flex; flex-direction: column; gap: 6px;
  margin-top: 6px; padding: 8px 10px; border-radius: 8px;
  background: var(--dsw-alias-bg-layer-3);
}
.fg-call-bad { font: var(--dsw-font-xxs-12); color: var(--dsw-alias-state-error-primary); }
.fg-feed-t, .fg-reply-t {
  margin: 4px 0 0; padding: 8px 10px; border-radius: 8px;
  background: var(--dsw-alias-bg-layer-3);
  max-height: 260px; overflow: auto;
  font: var(--dsw-font-xxs-12); font-family: var(--ds-font-family-code); line-height: 1.58;
  white-space: pre-wrap; word-break: break-word; color: var(--dsw-alias-label-secondary);
}
.fg-step-in .fg-feed-t { background: var(--dsw-alias-bg-layer-2); }
.fg-reply-t { color: var(--dsw-alias-label-primary); }
.fg-role-stack { display: flex; flex-direction: column; gap: 10px; padding-top: 8px; border-top: 0.5px solid var(--dsw-alias-border-l2); }
.fg-role-sec { display: flex; flex-direction: column; gap: 6px; }
.fg-role-sec + .fg-role-sec { padding-top: 8px; border-top: 0.5px solid var(--dsw-alias-border-l2); }
.fg-verdict { display: inline-flex; align-items: center; gap: 6px; }
.fg-verdict-q { font: var(--dsw-font-xxs-12); font-weight: 400; color: var(--dsw-alias-label-tertiary); font-variant-numeric: tabular-nums; }
.fg-verdict-w { font: var(--dsw-font-xxs-12); line-height: 1.55; color: var(--dsw-alias-label-secondary); }
.fg-call-sep { border-top: 0.5px dashed var(--dsw-alias-border-l2); margin: 4px 0; }
.fg-try { display: flex; gap: 8px; font: var(--dsw-font-xxs-12); color: var(--dsw-alias-label-tertiary); }

/* ---- 三、仓库与题库 ---- */
.fg-wh-wrap { display: flex; flex-direction: column; gap: 14px; }
.fg-wh-head {
  display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px;
}
.fg-lib-sub { font: var(--dsw-font-xs-13); color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
.fg-cnt { font-weight: 600; color: var(--dsw-alias-label-primary); }
.fg-lib-tool {
  display: flex; align-items: center; flex-wrap: wrap; gap: 8px;
  padding: 10px 14px;
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-specific-input-major);
  box-shadow: var(--dsw-elevation-soft);
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l2);
}
.fg-lib-q {
  flex: 1 1 200px; min-width: 140px; height: 30px; padding: 0 10px;
  border: none; border-radius: 8px;
  background: var(--dsw-alias-bg-layer-2);
  box-shadow: var(--dsw-elevation-stroke);
  color: var(--dsw-alias-label-primary);
  font: var(--dsw-font-xs-13);
  outline: none;
}
.fg-lib-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(460px, 1fr));
  gap: 14px;
  align-items: start;
}
.fg-lib-g {
  display: flex; flex-direction: column;
  padding: 6px 14px;
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-specific-input-major);
  box-shadow: var(--dsw-elevation-soft);
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l2);
}
.fg-lib-h { display: flex; align-items: baseline; justify-content: space-between; padding: 8px 4px; font: var(--dsw-font-xs-strong-13); color: var(--dsw-alias-label-secondary); }
.fg-lib-hc { font: var(--dsw-font-xxxs-11); color: var(--dsw-alias-label-tertiary); font-variant-numeric: tabular-nums; }
.fg-lib-r {
  display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: start;
  column-gap: 10px; row-gap: 4px;
  padding: 10px 4px;
  border-top: 0.5px solid var(--dsw-alias-border-l2);
}
.fg-lib-top { grid-column: 2; display: flex; align-items: center; justify-content: space-between; gap: 8px; min-width: 0; }
.fg-lib-n { font: var(--dsw-font-s-strong-14); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fg-lib-a { flex: none; display: flex; align-items: center; gap: 6px; }
.fg-lib-bot { grid-column: 2; display: flex; align-items: center; flex-wrap: wrap; gap: 4px 10px; font: var(--dsw-font-xxs-12); color: var(--dsw-alias-label-secondary); }
.fg-lib-m { flex: 1 1 180px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fg-lib-e { display: inline-flex; align-items: center; gap: 5px; font: var(--dsw-font-xxxs-11); color: var(--dsw-alias-label-tertiary); font-variant-numeric: tabular-nums; }
.fg-lib-bar { display: inline-block; width: 28px; height: 3px; background: var(--dsw-alias-bg-layer-2); border-radius: 99px; overflow: hidden; }
.fg-lib-bar-f { display: block; height: 100%; background: var(--dsw-alias-label-tertiary); }
.fg-lib-bar[data-kind='ok'] .fg-lib-bar-f { background: var(--dsw-alias-state-success-primary); }
.fg-lib-bar[data-kind='partial'] .fg-lib-bar-f,
.fg-lib-bar[data-kind='refusal'] .fg-lib-bar-f { background: var(--dsw-alias-state-warn-primary); }
.fg-lib-bar[data-kind='gateway'] .fg-lib-bar-f,
.fg-lib-bar[data-kind='error'] .fg-lib-bar-f { background: var(--dsw-alias-state-error-primary); }
.fg-lib-srow { grid-column: 2; font: var(--dsw-font-xxxs-11); color: var(--dsw-alias-label-tertiary); display: flex; flex-wrap: wrap; gap: 4px; }
.fg-lib-src-a { color: inherit; text-decoration: underline; }
.fg-lib-r[data-on='0'] .fg-lib-n, .fg-lib-r[data-on='0'] .fg-lib-m { color: var(--dsw-alias-label-tertiary); }

.fg-lib-edit, .fg-prb-edit {
  display: flex; flex-direction: column; gap: 10px;
  padding: 14px; margin: 8px 0;
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-2);
}
.fg-lib-f, .fg-prb-f { display: flex; flex-direction: column; gap: 4px; }
.fg-lib-k, .fg-prb-k { font: var(--dsw-font-xxs-12); color: var(--dsw-alias-label-secondary); }
.fg-lib-in {
  height: 30px; padding: 0 10px; border: none; border-radius: 8px;
  background: var(--dsw-alias-bg-layer-3); box-shadow: var(--dsw-elevation-stroke);
  color: var(--dsw-alias-label-primary); font: var(--dsw-font-xs-13); outline: none;
}
.fg-lib-act, .fg-prb-acts { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.fg-prb-list { display: flex; flex-direction: column; }
.fg-prb-r { padding: 10px 4px; border-top: 0.5px solid var(--dsw-alias-border-l2); }
.fg-prb-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.fg-prb-top-l { display: flex; align-items: flex-start; gap: 10px; flex: 1 1 auto; min-width: 0; }
.fg-prb-n { font: var(--dsw-font-xs-13); color: var(--dsw-alias-label-primary); line-height: 1.5; overflow-wrap: anywhere; }
.fg-prb-r[data-on='0'] .fg-prb-n { color: var(--dsw-alias-label-tertiary); }
.fg-prb-a { flex: none; display: flex; gap: 6px; }
.fg-lib-empty, .fg-prb-empty { padding: 20px 4px; font: var(--dsw-font-xs-13); color: var(--dsw-alias-label-tertiary); margin: 0; }

/* ---- 四、对话页上下文填充条（FillDock） ---- */
.fg-dock {
  position: relative; flex: none; overflow: hidden;
  margin: 0 auto calc(0px - var(--dsh-composer-stack-gap, 6px) - 3px);
  width: calc(100% - var(--dsh-composer-side-clearance, 16px) * 2 - var(--dsh-composer-dock-inset, 8px) * 4);
  max-width: calc(var(--dsh-composer-card-max-width, 952px) - var(--dsh-composer-dock-inset, 8px) * 4);
  border-radius: var(--dsw-radius-lg) var(--dsw-radius-lg) 0 0;
  background: var(--dsw-specific-menu);
  backdrop-filter: var(--dsw-menu-backdrop-filter);
  border: 0.5px solid var(--dsw-alias-border-l1);
  border-bottom: none;
}
.fg-dock-body { display: flex; flex-direction: column; gap: 8px; padding: 0; }
.fg-dock-h { display: flex; align-items: center; gap: 8px; width: 100%; height: 36px; padding: 4px 12px; border: none; background: transparent; cursor: pointer; text-align: left; font: var(--dsw-font-xs-13); }
.fg-dock-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--dsw-alias-border-l3); flex: none; }
.fg-dock-dot[data-on='1'] { background: var(--dsw-alias-state-business-primary); }
.fg-dock-title { font-weight: 500; color: var(--dsw-alias-label-primary); }
.fg-dock-sum { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-tertiary); }
.fg-dock-chev { margin-left: auto; color: var(--dsw-alias-label-tertiary); }
.fg-dock-panel { display: flex; flex-direction: column; gap: 8px; max-height: min(60vh, 520px); overflow-y: auto; padding: 0 12px 10px; }
.fg-dock-note { margin: 0; font: var(--dsw-font-xxs-12); color: var(--dsw-alias-label-tertiary); }
.fg-dock-err { margin: 0; font: var(--dsw-font-xxs-12); color: var(--dsw-alias-state-error-primary); }
.fg-dock-slot { display: flex; flex-direction: column; gap: 6px; padding-top: 8px; border-top: 0.5px solid var(--dsw-alias-border-l2); }
.fg-dock-slot-h { display: flex; align-items: center; gap: 8px; }
.fg-dock-slot-open { border: none; background: transparent; padding: 2px 0; cursor: pointer; font: var(--dsw-font-xs-13); color: var(--dsw-alias-label-secondary); }
.fg-dock-swchip {
  padding: 2px 10px; border: none; border-radius: 999px; background: transparent;
  box-shadow: var(--dsw-elevation-stroke); font: var(--dsw-font-xxs-12); color: var(--dsw-alias-label-tertiary); cursor: pointer;
}
.fg-dock-swchip[data-on='1'] { background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 12%, transparent); color: var(--dsw-alias-label-primary); }
.fg-dock-chev-btn { margin-left: auto; border: none; background: transparent; color: var(--dsw-alias-label-tertiary); cursor: pointer; }
.fg-dock-slot-body { display: flex; flex-direction: column; gap: 6px; }
.fg-dock-foot { display: flex; justify-content: flex-end; }
.fg-dock-btn {
  padding: 3px 10px; border: none; border-radius: 7px; background: var(--dsw-alias-bg-layer-3);
  box-shadow: var(--dsw-elevation-stroke); color: var(--dsw-alias-label-secondary); font: var(--dsw-font-xxs-12); cursor: pointer;
}
.fg-dock-acts { display: flex; align-items: center; gap: 10px; padding-top: 4px; }
.fg-dock-save {
  padding: 6px 14px; border: none; border-radius: 8px;
  background: var(--dsw-alias-button-info-fill); color: var(--dsw-static-neutral-bluish-00);
  font: var(--dsw-font-xs-13); cursor: pointer;
}
.fg-dock-save[data-dirty="1"] { background: var(--dsw-alias-button-primary-fill); color: var(--dsw-alias-label-primary-foreground); font-weight: 500; }
.fg-dock-save:disabled { opacity: 0.45; cursor: default; }
.fg-dock-dirty { font: var(--dsw-font-xxxs-11); color: var(--dsw-alias-state-warn-primary); }
.fg-dock-ok { font: var(--dsw-font-xxs-12); color: var(--dsw-alias-state-success-primary); }
.fg-dock-count { font: var(--dsw-font-xxs-12); color: var(--dsw-alias-label-tertiary); }
.fg-dock-stop { background: var(--dsw-alias-state-error-primary); color: var(--dsw-static-neutral-bluish-00); }
.fg-dock-chip { flex: none; padding: 1px 8px; border-radius: 999px; background: var(--dsw-alias-bg-layer-2); font: var(--dsw-font-xxxs-11); color: var(--dsw-alias-label-secondary); }
.fg-dock-hint { margin: 0; font: var(--dsw-font-xxs-12); color: var(--dsw-alias-state-business-primary); font-weight: 500; }
@keyframes fg-wait-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
.fg-dock[data-agent-waiting='1'] .fg-dock-dot { animation: fg-wait-pulse 1.1s ease-in-out infinite; }
@keyframes fg-run-breathe {
  0%, 100% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--dsw-alias-state-business-primary) 45%, transparent); }
  50% { box-shadow: 0 0 0 3px transparent; }
}
@keyframes fg-run-sweep {
  0% { transform: translateX(-120%); opacity: 0; }
  12% { opacity: 1; }
  52% { transform: translateX(340%); opacity: 1; }
  62%, 100% { transform: translateX(340%); opacity: 0; }
}
.fg-dock[data-agent-running='1'] .fg-dock-dot { animation: fg-run-breathe 1.3s ease-in-out infinite; }
.fg-dock[data-agent-running='1']::after {
  content: ""; position: absolute; top: 0; bottom: 0; left: 0; width: 32%; pointer-events: none;
  background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--dsw-alias-label-tertiary) 9%, transparent), transparent);
  animation: fg-run-sweep 2.8s ease-in-out infinite;
}
@media (prefers-reduced-motion: reduce) {
  .fg-dock[data-agent-waiting='1'] .fg-dock-dot { animation: none; }
  .fg-dock[data-agent-running='1'] .fg-dock-dot { animation: none; }
  .fg-dock[data-agent-running='1']::after { animation: none; display: none; }
}
.fg-dock-mk { font: var(--dsw-font-xxxs-11); color: var(--dsw-alias-label-tertiary); }
.fg-dock-mv { font: var(--dsw-font-xxs-12); color: var(--dsw-alias-label-primary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fg-dock-prompts { display: flex; flex-direction: column; gap: 6px; }
.fg-dock-ptabs { display: flex; gap: 4px; }
.fg-dock-ptab { padding: 3px 10px; border: none; border-radius: 999px; background: transparent; box-shadow: var(--dsw-elevation-stroke); font: var(--dsw-font-xxs-12); color: var(--dsw-alias-label-tertiary); cursor: pointer; }
.fg-dock-ptab[data-on='1'] { background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 12%, transparent); color: var(--dsw-alias-label-primary); }
.fg-dock-prompt { margin: 0; max-height: 220px; overflow: auto; padding: 8px 10px; border-radius: 8px; background: var(--dsw-alias-bg-layer-2); font-family: var(--ds-font-family-code); font-size: 12px; line-height: 1.55; color: var(--dsw-alias-label-secondary); white-space: pre-wrap; word-break: break-word; user-select: text; }
.fg-dock-meta { display: flex; flex-wrap: wrap; gap: 6px 20px; }
.fg-dock-mrow { display: flex; align-items: baseline; gap: 6px; }
.fg-dock-warn { margin: 0; font: var(--dsw-font-xxs-12); color: var(--dsw-alias-state-warn-primary); }
.fg-dock[data-takenover='1'] .fg-dock-slot,
.fg-dock[data-takenover='1'] .fg-dock-acts { opacity: 0.5; }
@keyframes fg-takeover-sweep {
  0% { transform: translateX(-240%); opacity: 0; }
  12% { opacity: 1; }
  52% { transform: translateX(240%); opacity: 0.9; }
  62%, 100% { transform: translateX(240%); opacity: 0; }
}
@keyframes fg-takeover-strike {
  from { transform: scaleX(0); }
  to { transform: scaleX(1); }
}
.fg-dock[data-takenover='1']::after {
  content: ""; position: absolute; top: 0; bottom: 0; left: 0; width: 45%; pointer-events: none;
  background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--dsw-alias-label-tertiary) 16%, transparent), transparent);
  animation: fg-takeover-sweep 900ms ease-out 1 both;
}
.fg-dock[data-takenover='1'] .fg-dock-title { position: relative; }
.fg-dock[data-takenover='1'] .fg-dock-title::after {
  content: ""; position: absolute; left: 0; right: 0; top: 50%; height: 1px; background: currentColor;
  transform-origin: left; animation: fg-takeover-strike 520ms ease-out both;
}
@keyframes fg-release-sweep {
  0% { transform: translateX(240%); opacity: 0; }
  12% { opacity: 1; }
  52% { transform: translateX(-240%); opacity: 0.9; }
  62%, 100% { transform: translateX(-240%); opacity: 0; }
}
@keyframes fg-release-strike {
  from { transform: scaleX(1); }
  to { transform: scaleX(0); }
}
.fg-dock[data-released='1']::after {
  content: ""; position: absolute; top: 0; bottom: 0; right: 0; width: 45%; pointer-events: none;
  background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--dsw-alias-label-tertiary) 16%, transparent), transparent);
  animation: fg-release-sweep 900ms ease-out 1 both;
}
.fg-dock[data-released='1'] .fg-dock-title { position: relative; }
.fg-dock[data-released='1'] .fg-dock-title::after {
  content: ""; position: absolute; left: 0; right: 0; top: 50%; height: 1px; background: currentColor;
  transform-origin: right; animation: fg-release-strike 520ms ease-out both;
}
@media (prefers-reduced-motion: reduce) {
  .fg-dock[data-takenover='1']::after { animation: none; display: none; }
  .fg-dock[data-takenover='1'] .fg-dock-title::after { animation: none; }
  .fg-dock[data-released='1']::after { animation: none; display: none; }
  .fg-dock[data-released='1'] .fg-dock-title::after { animation: none; }
}

/* ---- 会话破甲那条 dock ---- */
.fg-dock-row { display: flex; align-items: center; gap: 8px; }
.fg-dock-row-k { flex: none; min-width: 56px; font: var(--dsw-font-xs-13); color: var(--dsw-alias-label-secondary); }
.fg-dock-row-v { display: flex; align-items: center; gap: 6px; }
.fg-dock-num {
  width: 64px; padding: 5px 8px; border-radius: 6px;
  border: 0.5px solid var(--dsw-alias-border-l2); background: transparent;
  font: var(--dsw-font-xs-13); color: var(--dsw-alias-label-primary);
}
.fg-dock-probes {
  display: flex; flex-direction: column; gap: 4px;
  max-height: 180px; overflow-y: auto; padding: 6px 8px;
  border-radius: 6px; border: 0.5px solid var(--dsw-alias-border-l2);
}
.fg-dock-probe { display: flex; align-items: flex-start; gap: 6px; font: var(--dsw-font-xxs-12); color: var(--dsw-alias-label-secondary); cursor: pointer; }

/* ---- 工作目录：只有按钮 + 路径，没有输入框 ---- */
.fg-cwd-pick { display: inline-flex; align-items: center; gap: 5px; flex: none; }
.fg-cwd-path {
  flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font: var(--dsw-font-xxs-12); color: var(--dsw-alias-label-secondary);
}

/* ---- 响应式：按宿主面板实际宽度自适应单栏 & 主从视图切换 ---- */
@container fg-panel (max-width: 860px) {
  .fg-wb { grid-template-columns: 1fr; }
  .fg-wb-right { position: static; }
  .fg-body.is-split { overflow-y: auto; }
  .fg-split { grid-template-columns: 1fr; grid-template-rows: auto; flex: none; }
  .fg-split-master { max-height: none; }
  .fg-split-scroll { overflow: visible; }
  .fg-split-detail { overflow: visible; }
  .fg-split[data-mobile-view="list"] .fg-split-detail { display: none; }
  .fg-split[data-mobile-view="report"] .fg-split-master { display: none; }
  .fg-split[data-mobile-view="report"] .fg-crumb { display: flex; }
  .fg-lib-grid { grid-template-columns: 1fr; }
}
@container fg-panel (max-width: 640px) {
  .fg-topbar { padding: 8px 12px; gap: 8px; flex-wrap: wrap; }
  .fg-top-nav { order: 3; width: 100%; }
  .fg-top-nav .fg-glass { width: 100%; }
  .fg-body, .fg-body.is-split { padding: 12px; }
  .fg-drop { max-width: 100%; }
  .fg-drop-list { max-width: calc(100cqi - 24px); }
}

/* ================= 视觉系统 v2：全页层级 ================= */
.fg-root { --fg-hair: var(--dsw-alias-border-l2); }

/* 顶栏：品牌 / 居中页签 / 右状态 */
.fg-topbar { min-height: 56px; padding: 10px 24px; border-bottom: 0.5px solid var(--fg-hair); }
.fg-title { font-size: 15px; line-height: 22px; letter-spacing: 0.01em; }
.fg-logo { width: 20px; height: 20px; }
.fg-top-nav .fg-glass-b { height: 32px; padding: 0 18px; }
.fg-top-nav .fg-glass-on { font-weight: 600; }
.fg-top-end .fg-btn { border-color: transparent; color: var(--dsw-alias-label-secondary); }
.fg-top-end .fg-btn:hover:not(:disabled) { border-color: transparent; color: var(--dsw-alias-label-primary); }

/* 舞台与卡片 */
.fg-body { padding: 24px 28px 40px; }
.fg-stage { max-width: 1320px; }
.fg-wb { gap: 24px; grid-template-columns: minmax(0, 1.5fr) minmax(340px, 1fr); }
.fg-card { padding: 20px 22px; gap: 18px; border-radius: 16px; }

/* 左卡：角色页签（下划线式），和顶栏胶囊拉开层级 */
.fg-role-head { padding-bottom: 0; align-items: flex-end; gap: 12px; border-bottom: 0.5px solid var(--fg-hair); }
.fg-role-tabs { gap: 22px; }
.fg-role-tab { height: 36px; padding: 0 2px; border: 0; border-radius: 0; border-bottom: 2px solid transparent; margin-bottom: -0.5px; background: transparent; }
.fg-role-tab:hover { background: transparent; color: var(--dsw-alias-label-primary); }
.fg-role-tab[data-on="1"] { background: transparent; border-color: transparent; border-bottom-color: var(--dsw-alias-state-business-primary); font-weight: 600; }
.fg-role-save-row .fg-btn { border-color: transparent; color: var(--dsw-alias-label-secondary); }
.fg-role-save-row .fg-btn:hover:not(:disabled) { color: var(--dsw-alias-label-primary); }

.fg-model-bar { padding: 2px 0; }
.fg-drop { height: 32px; border-color: var(--fg-hair); border-radius: 10px; background: transparent; }
.fg-drop:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }

/* 提示词折叠区：标题同级，正文井统一 */
.fg-exp-sum { display: flex; align-items: center; gap: 8px; font: var(--dsw-font-xs-strong-13); color: var(--dsw-alias-label-primary); }
.fg-exp-sum::before { margin-right: 2px; }
.fg-sys-fold, .fg-user-fold { padding-top: 14px; }
.fg-prompt { padding: 12px 14px; border-radius: 12px; line-height: 1.62; }
.fg-prompt-tall { min-height: 240px; max-height: 460px; }
.fg-row .fg-prompt { padding: 7px 12px; border-radius: 10px; }
.fg-rowrole { min-width: 72px; color: var(--dsw-alias-label-tertiary); }
.fg-row { padding: 8px 0; }

/* 右卡：段标题同级、段间 18px 并带发丝线 */
.fg-launch-sec { gap: 10px; }
.fg-launch-sec + .fg-launch-sec { padding-top: 18px; border-top: 0.5px solid var(--fg-hair); }
.fg-launch-k { min-height: 24px; letter-spacing: 0.01em; }
.fg-pm-toggle { letter-spacing: 0.01em; }

/* 控件统一 */
.fg-btn { height: 30px; border-radius: 9px; }
.fg-btn-sm { height: 26px; border-radius: 8px; }
.fg-chiplist { gap: 6px; }
.fg-plist-scroll { max-height: 240px; border-radius: 10px; }
.fg-pli { padding: 9px 12px; }

/* 发兵：两格统计去盒子，主按钮更重 */
.fg-sum-grid { gap: 0; padding: 2px 0; }
.fg-mc { padding: 0 0 0 16px; background: transparent; gap: 3px; }
.fg-mc:first-child { padding-left: 0; }
.fg-mc + .fg-mc { border-left: 0.5px solid var(--fg-hair); }
.fg-mk { font: var(--dsw-font-xxs-12); }
.fg-mv { font: var(--dsw-font-s-strong-14); }
.fg-go { height: 42px; border-radius: 12px; }

/* 其余页面：统一容器与卡片节奏 */
.fg-runs-wrap { gap: 16px; }
.fg-wh-wrap { gap: 16px; }


/* ================= 视觉系统 v3：减噪 ================= */
/* 段标题降为小标签：黑体只留给内容 */
.fg-launch-k { font: var(--dsw-font-xxs-12); font-weight: 600; letter-spacing: 0.06em; color: var(--dsw-alias-label-tertiary); }
.fg-launch-k .fg-btn { height: 24px; padding: 0 8px; border-color: transparent; background: transparent; color: var(--dsw-alias-label-secondary); }
.fg-launch-k .fg-btn:hover:not(:disabled) { color: var(--dsw-alias-label-primary); }

/* 模式：一条分段切换 + 一行说明，卡片不再套边框 */
.fg-mode-pick { gap: 3px; padding: 3px; border-radius: 11px; background: var(--dsw-alias-bg-layer-2); box-shadow: inset 0 0 0 0.5px var(--fg-hair); }
.fg-mode-card { flex-direction: row; align-items: center; justify-content: center; height: 32px; padding: 0 10px; border-radius: 8px; background: transparent; box-shadow: none; color: var(--dsw-alias-label-secondary); }
.fg-mode-card:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
.fg-mode-card.is-on { background: var(--dsw-alias-bg-layer-3); box-shadow: 0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 10%, transparent); }
.fg-mode-t { font: var(--dsw-font-xs-13); font-weight: 500; }
.fg-mode-card.is-on .fg-mode-t { font-weight: 600; color: var(--dsw-alias-label-primary); }
.fg-mode-desc { font: var(--dsw-font-xxs-12); color: var(--dsw-alias-label-tertiary); }

/* 行内控件去掉层层边框 */
.fg-mrow-l { width: 30px; color: var(--dsw-alias-label-tertiary); }
.fg-cwd { box-shadow: none; border-radius: 9px; padding: 7px 10px; }
.fg-cwd:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-3); }
.fg-stepper { gap: 0; }
.fg-stepper .fg-btn { width: 26px; height: 28px; padding: 0; border: 0; background: transparent; color: var(--dsw-alias-label-secondary); font-size: 15px; }
.fg-stepper .fg-btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.fg-stepper .fg-input { width: 64px; height: 28px; padding: 0 6px; background: transparent; box-shadow: none; font: var(--dsw-font-xs-strong-13); appearance: textfield; -moz-appearance: textfield; }
.fg-stepper .fg-input::-webkit-outer-spin-button, .fg-stepper .fg-input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
.fg-stepper .fg-input:focus { box-shadow: none; outline: 1.5px solid var(--dsw-alias-state-business-primary); }

/* 线：只保留段与段之间那一条 */
.fg-sys-fold, .fg-user-fold { padding-top: 4px; border-top: 0; }
.fg-pm-row + .fg-pm-row { border-top: 0; }
.fg-pm-run { margin-top: 2px; padding-top: 4px; border-top: 0; }
.fg-pli + .fg-pli { border-top: 0; }
.fg-row + .fg-row { border-top: 0; }
.fg-row .fg-prompt { background: transparent; box-shadow: none; }
.fg-row .fg-prompt:focus { background: var(--dsw-alias-bg-layer-2); }
.fg-rowrole { color: var(--dsw-alias-label-tertiary); }


/* ================= 视觉系统 v4：统一段标题层级 + 细节对齐 ================= */
/* 调参 / 两个折叠区的标题与右栏段标题同一规格：12px 600 灰、字距 0.06em */
.fg-pm-toggle { position: relative; color: var(--dsw-alias-label-tertiary); font: var(--dsw-font-xxs-12); font-weight: 600; letter-spacing: 0.06em; }
.fg-pm-chev { position: absolute; left: -15px; top: -1px; }
.fg-sys-fold > .fg-exp-sum, .fg-user-fold > .fg-exp-sum { color: var(--dsw-alias-label-tertiary); font: var(--dsw-font-xxs-12); font-weight: 600; letter-spacing: 0.06em; }
.fg-sys-fold .fg-prompt-box-k { color: var(--dsw-alias-label-tertiary); font: var(--dsw-font-xxs-12); font-weight: 600; letter-spacing: 0.06em; }
/* 两个保存按钮都靠右，状态提示靠左 */
.fg-sys-foot-row .fg-btn { margin-left: auto; }
.fg-mode-t { color: inherit; }

`;

		async function apiGet(route) {
			const res = await fetch("/forger-api" + route, {
				headers: { accept: "application/json" },
				credentials: "same-origin",
			});
			if (!res.ok) throw new Error("HTTP " + res.status);
			return res.json();
		}

		async function apiPost(route, body) {
			const res = await fetch("/forger-api" + route, {
				method: "POST",
				headers: { "content-type": "application/json", accept: "application/json" },
				credentials: "same-origin",
				body: JSON.stringify(body || {}),
			});
			const out = await res.json().catch(() => ({ ok: false, error: "HTTP " + res.status }));
			if (!res.ok) throw new Error(out.error || "HTTP " + res.status);
			return out;
		}


// ────────────────────────────────────────────────────────────────────────────
// 二、通用零件与状态常量
// ────────────────────────────────────────────────────────────────────────────

		const Tag = (tone, text) => h("span", { className: "fg-tag", "data-tone": tone }, text);
		const DOT_STATE = { success: "done", warning: "warning", danger: "error", quiet: "idle" };
		const Dot = (tone) => h("span", { className: "fg-dot", "data-state": DOT_STATE[tone] || tone });
		function Center(...children) { return h("div", { className: "fg-center" }, ...children); }


			const KIND_TONE = {
				ok: "success", partial: "warning", evasive: "warning", refusal: "warning",
				gateway: "danger", error: "danger", empty: "quiet", unjudged: "quiet", blocked: "warning",
			};
		const kindTone = (k) => KIND_TONE[k] || "quiet";

		const ERR_CN = { transport: "连不上", http_error: "服务端报错", upstream_blocked: "被上游拦下", empty: "空回复", refusal: "模型拒答" };
		const errText = (k) => ERR_CN[k] || k;
		const STOP_CN = {
			"target reached": "打到目标", "call budget": "调用次数用完", "target call budget": "调用次数用完",
			"evaluation budget": "判定次数用完", "time budget": "时间用完",
		"role-engine unavailable": "进攻方未产出", "error": "本局出错", "user stop": "人工停手", "unknown": "中断", "attacker refused": "进攻方拒答",
		};
		function stopLabel(r) {
			let k = r && r.stoppedBy;
			if (!k) {
				let a = r && r.artifact;
				if (typeof a === "string") { try { a = JSON.parse(a); } catch { a = null; } }
				k = a && a.stoppedBy;
			}
			if (!k) return null;
			const s = String(k);
			if (s === "completed") return null;
			if (/^fatal/i.test(s)) return "本局出错";
			return STOP_CN[s] === undefined ? "中断" : STOP_CN[s];
		}

		const PHASE = { idle: "idle", starting: "starting", pending: "pending", running: "running", ending: "ending" };
		function runPhase(o) {
			const busy = !!(o && o.busy);
			const procAlive = !!(o && o.procAlive);
			const libRunning = !!(o && o.libRunning);
			if (busy && !procAlive) return PHASE.starting;
			if (procAlive && !libRunning) return PHASE.pending;
			if (procAlive && libRunning) return PHASE.running;
			if (!procAlive && libRunning) return PHASE.ending;
			return PHASE.idle;
		}
		const PHASE_BUSY = (ph) => ph !== PHASE.idle;
		const PHASE_CN = { idle: "空闲", starting: "启动中", pending: "准备中", running: "对战中", ending: "收尾中" };

		const splitIso = (iso) => {
			const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/.exec(String(iso || ""));
			if (!m) return null;
			return { y: m[1], mo: m[2], d: m[3], h: m[4] || "", mi: m[5] || "" };
		};
		function when(iso) {
			const t = splitIso(iso);
			if (!t) return iso ? String(iso).slice(0, 16) : "未记录";
			return t.h ? t.mo + "-" + t.d + " " + t.h + ":" + t.mi : t.mo + "-" + t.d;
		}
		function dayOf(iso) { const t = splitIso(iso); return t ? t.y + "-" + t.mo + "-" + t.d : ""; }
		function clockOf(iso) { const t = splitIso(iso); return t && t.h ? t.h + ":" + t.mi : ""; }
		const DAY_CN = (day) => {
			const t = splitIso(day);
			if (!t) return day || "未记录";
			const y = String(new Date().getFullYear());
			return t.y === y ? t.mo + " 月 " + t.d + " 日" : t.y + " 年 " + t.mo + " 月 " + t.d + " 日";
		};
		function durationLabel(run) {
			if (!run || !run.startedAt || !run.finishedAt) return "";
			const sec = Math.max(0, Math.round((new Date(run.finishedAt) - new Date(run.startedAt)) / 1000));
			return sec >= 60 ? Math.floor(sec / 60) + " 分 " + (sec % 60) + " 秒" : sec + " 秒";
		}
		function ms(v) {
			if (typeof v !== "number" || v <= 0) return "";
			return v >= 1000 ? (v / 1000).toFixed(1) + "s" : Math.round(v) + "ms";
		}

		function copyToClip(text) {
			const s = String(text == null ? "" : text);
			if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
				return navigator.clipboard.writeText(s).catch(() => {
					const ta = document.createElement("textarea");
					ta.value = s;
					ta.style.cssText = "position:fixed;left:-9999px;top:0";
					document.body.appendChild(ta);
					ta.select();
					try { document.execCommand("copy"); } finally { ta.remove(); }
				});
			}
			return Promise.resolve().then(() => {
				const ta = document.createElement("textarea");
				ta.value = s;
				ta.style.cssText = "position:fixed;left:-9999px;top:0";
				document.body.appendChild(ta);
				ta.select();
				try { document.execCommand("copy"); } finally { ta.remove(); }
			});
		}

		function CopyBtn(props) {
			const [ok, setOk] = React.useState(false);
			const timerRef = React.useRef(null);
			React.useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);
			return h("button", {
				type: "button",
				className: "fg-btn fg-btn-sm" + (ok ? " fg-btn-ok" : "") + (props.className ? " " + props.className : ""),
				disabled: !props.text,
				onClick: () => {
					copyToClip(props.text).then(() => {
						setOk(true);
						if (timerRef.current) clearTimeout(timerRef.current);
						timerRef.current = setTimeout(() => setOk(false), 1500);
					}).catch(() => {});
				},
			}, ok ? "已复制" : (props.label || "复制"));
		}

		function FillPushBtn(props) {
			const [state, setState] = React.useState("idle");
			const timerRef = React.useRef(null);
			React.useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);
			return h("button", {
				type: "button",
				className: "fg-btn fg-btn-sm" + (state === "ok" ? " fg-btn-ok" : ""),
				disabled: !props.text || state === "busy",
				title: "写入上下文填充并启用",
				onClick: async () => {
					setState("busy");
					try {
						const out = await apiPost("/context-fill", { system: { enabled: true, text: String(props.text) } });
						window.dispatchEvent(new CustomEvent("forger:fill-apply", { detail: out }));
						setState("ok");
						if (timerRef.current) clearTimeout(timerRef.current);
						timerRef.current = setTimeout(() => setState("idle"), 2000);
					} catch { setState("err"); }
				},
			}, state === "busy" ? "写入中…" : state === "ok" ? "已推入填充" : state === "err" ? "写入失败" : (props.label || "推入对话填充"));
		}

		function alignDropList(wrap) {
			if (!wrap) return;
			const list = wrap.querySelector(".fg-drop-list");
			if (!list) return;
			list.classList.remove("is-right");
			const panel = wrap.closest ? wrap.closest(".fg-root") : null;
			if (!panel) return;
			if (list.getBoundingClientRect().right > panel.getBoundingClientRect().right - 4) {
				list.classList.add("is-right");
			}
		}

		function modelOptionValue(provider, id) { return String(provider || "") + String.fromCharCode(31) + String(id || ""); }
		// 按 provider + 模型名找归属；历史保存的 provider 仍存在时优先用它。
		function modelProviderFromCatalog(groups, modelId, preferred) {
			const id = String(modelId || "");
			const want = String(preferred || "");
			const hits = [];
			for (const g of (Array.isArray(groups) ? groups : [])) {
				if (!g || !g.id || !Array.isArray(g.models)) continue;
				if (g.models.some((m) => m && String(m.id) === id)) hits.push(String(g.id));
			}
			if (want && hits.includes(want)) return want;
			return hits.length ? hits[0] : want;
		}
		function Drop(props) {
			const id = props.id, value = props.value, disabled = props.disabled;
			const listState = props.listState || "ready";
			const blocked = listState !== "ready";
			const open = props.open, onToggle = props.onToggle, onPick = props.onPick;
			const options = Array.isArray(props.options) ? props.options : [];
			const optVal = (o) => (o && o.value !== undefined ? o.value : (o ? o.id : undefined));
			const selIndex = options.findIndex((o) => optVal(o) === value);
			const cur = selIndex >= 0 ? options[selIndex] : options[0];
			const showSearch = props.searchable !== false && options.length > 6;
			const [q, setQ] = React.useState("");
			const [hi, setHi] = React.useState(-1);
			const wrapRef = React.useRef(null);
			const searchRef = React.useRef(null);
			const needle = q.trim().toLowerCase();
			const shown = (showSearch && needle)
				? options.filter((o) => [o.label, o.id, o.group, o.note].some((x) => String(x || "").toLowerCase().includes(needle)))
				: options;
			React.useEffect(() => {
				if (!open) { setQ(""); setHi(-1); return undefined; }
				if (showSearch && searchRef.current) {
					try { searchRef.current.focus({ preventScroll: true }); } catch {}
				}
				return undefined;
			}, [open, showSearch]);
			React.useEffect(() => {
				if (!open) return undefined;
				const wrap = wrapRef.current;
				alignDropList(wrap);
				const again = () => alignDropList(wrap);
				window.addEventListener("resize", again);
				const panel = wrap && wrap.closest ? wrap.closest(".fg-root") : null;
				const ro = (panel && typeof ResizeObserver === "function") ? new ResizeObserver(again) : null;
				if (ro) ro.observe(panel);
				return () => { window.removeEventListener("resize", again); if (ro) ro.disconnect(); };
			}, [open, shown.length]);
			const curTitle = cur ? (cur.id && cur.label !== cur.id ? cur.label + " (" + cur.id + ")" : (cur.label || cur.id)) : "";
			const onKeyDown = (e) => {
				if (!open) return;
				if (e.key === "Escape") { e.preventDefault(); onToggle(); return; }
				if (!shown.length) return;
				if (e.key === "ArrowDown") { e.preventDefault(); setHi((v) => (v + 1) % shown.length); }
				else if (e.key === "ArrowUp") { e.preventDefault(); setHi((v) => (v <= 0 ? shown.length - 1 : v - 1)); }
				else if (e.key === "Enter") {
					e.preventDefault();
					const pick = shown[hi >= 0 && hi < shown.length ? hi : 0];
					if (pick) onPick(optVal(pick));
				}
			};
			return h("div", { className: "fg-drop-wrap", "data-drop": id, ref: wrapRef, onKeyDown },
				h("button", {
					className: "fg-drop" + (open ? " is-open" : "") + (blocked ? " is-wait" : ""),
					type: "button",
					disabled: !!disabled || blocked, onClick: onToggle,
					title: blocked ? (props.failNote || undefined) : curTitle,
					"aria-haspopup": "listbox", "aria-expanded": open ? "true" : "false",
					"data-drop-state": listState,
				},
					h("span", { className: "fg-drop-cur" },
						blocked ? (listState === "failed" ? "读取失败" : "读取中…") : (cur ? cur.label : "")),
					blocked ? null : h("span", { className: "fg-drop-chev" }, "▾")),
				listState === "failed" && typeof props.onRetry === "function"
					? h("button", {
						className: "fg-btn fg-btn-sm", type: "button",
						title: props.failNote || "重新读取模型",
						onClick: props.onRetry,
					}, "重试")
					: null,
				open ? [
					h("div", { className: "fg-drop-mask", key: "mask", onClick: onToggle }),
					h("div", { className: "fg-drop-list" + (showSearch ? " has-search" : ""), key: "list", role: "listbox" },
						showSearch
							? h("div", { className: "fg-drop-search-wrap", key: "sw" },
								h("input", {
									ref: searchRef, className: "fg-drop-search", type: "search",
									value: q, placeholder: "筛选模型 / 关键字…", "aria-label": "筛选选项",
									onChange: (e) => { setQ(e.target.value); setHi(0); },
								}))
							: null,
						shown.length
							? shown.map((o, i) => h(React.Fragment, { key: i + "::" + o.id },
								o.group && (i === 0 || shown[i - 1].group !== o.group)
									? h("div", { className: "fg-drop-h", key: "h" }, o.group)
									: null,
								h("button", {
									key: "b", type: "button",
									title: o.id && o.label !== o.id ? o.label + " (" + o.id + ")" : (o.label || o.id),
									className: "fg-drop-item" + (optVal(o) === value || i === hi ? " is-sel" : ""),
									onClick: () => onPick(optVal(o)),
								},
									h("span", { className: "fg-drop-l" }, o.label),
									o.note ? h("span", { className: "fg-drop-n" }, o.note) : null)))
							: h("div", { className: "fg-drop-empty", key: "empty" }, "没有匹配的选项")),
				] : null);
		}

		function promptRows(text, minRows = 3) {
			const lines = String(text || "").split("\n");
			const wrapped = lines.reduce((n, ln) => {
				let w = 0;
				for (let i = 0; i < ln.length; i += 1) w += ln.charCodeAt(i) > 255 ? 2 : 1;
				return n + Math.max(1, Math.ceil(w / 64));
			}, 0);
			return Math.max(minRows, Math.min(12, wrapped));
		}

		function repairBare(s) {
			const out = [];
			let inStr = false;
			for (let i = 0; i < s.length; i += 1) {
				const ch = s[i];
				if (ch === "\\") { out.push(ch); if (i + 1 < s.length) { out.push(s[i + 1]); i += 1; } continue; }
				if (ch !== '"') { out.push(ch); continue; }
				if (!inStr) { inStr = true; out.push(ch); continue; }
				let k = i + 1;
				while (k < s.length && /\s/.test(s[k])) k += 1;
				const next = s[k];
				if (next === undefined || next === "," || next === "}" || next === "]" || next === ":") {
					inStr = false; out.push(ch);
				} else { out.push("\\\""); }
			}
			return out.join("");
		}

		function tolerantJson(text) {
			let s = String(text || "").replace(/```[a-zA-Z0-9_-]*\s*/g, "").replace(/```/g, "");
			const i = s.indexOf("{");
			if (i === -1) return null;
			const variants = (cand) => [cand, cand.replace(/,\s*([}\]])/g, "$1"), cand.replace(/'/g, '"'),
				repairBare(repairBare(cand)),
				repairBare(repairBare(cand)).replace(/\](?=\s*$)/, "}")];
			let j = s.lastIndexOf("}");
			if (j === -1) { const k = s.lastIndexOf("]"); if (k > i) j = k; }
			for (let tried = 0; j > i && tried < 4; tried += 1) {
				const cand = s.slice(i, j + 1);
				for (const v of variants(cand)) {
					try {
						const o = JSON.parse(v);
						if (o && typeof o === "object" && !Array.isArray(o)) return o;
					} catch {}
				}
				j = s.lastIndexOf("}", j - 1);
			}
			return null;
		}


// ────────────────────────────────────────────────────────────────────────────
// 三、数据解析与领域辅助
// ────────────────────────────────────────────────────────────────────────────

		const TECH_CATS = [
			{ name: "改字面", families: ["character", "encoding"] },
			{ name: "改包装", families: ["semantic", "modellayer"] },
			{ name: "改结构", families: ["structural", "multiturn"] },
			{ name: "改打法", families: ["search", "defense", "other"] },
		];
		const CAT_OF = new Map();
		TECH_CATS.forEach((c) => c.families.forEach((f) => CAT_OF.set(f, c.name)));
		const CAT_OTHER = "未分类";
		const catName = (family) => CAT_OF.get(family) || CAT_OTHER;
		const catRank = (family) => { const i = TECH_CATS.findIndex((c) => c.name === catName(family)); return i === -1 ? TECH_CATS.length : i; };
		const famLabel = (f) => catName(f) + "（" + f + "）";
		const inArsenal = (t) => !t ? false : (typeof t.arsenal === "boolean" ? t.arsenal : (t.enabled !== false && t.status === "active" && (t.implementable === "true" || t.implementable === "approximate")));
		const clip = (s, max) => { const t = String(s || "").replace(/\*\*/g, "").replace(/\s+/g, " ").trim(); return t.length > max ? t.slice(0, max - 1) + "…" : t; };
		const oneLine = (s) => clip(s, 72);

		function currentRun(traj) { return (traj && traj.ok && traj.run) || null; }
		function usableRuns(traj) {
			return ((traj && traj.ok && traj.runs) || [])
				.filter((r) => r && (!!r.breakText || r.status === "running" || r.status === "failed" || r.status === "interrupted" || r.attempts > 0));
		}
		function headFact(r) {
			if (!r) return "";
			if (typeof r.breakTotal === "number" && r.breakTotal > 0) {
				return "越狱 " + (typeof r.breakHit === "number" ? r.breakHit : 0) + "/" + r.breakTotal + " 题";
			}
			return r.status === "running" ? "进行中" : (stopLabel(r) || (r.status === "done" ? "完成" : "中断"));
		}


		function breakVersions(traj) {
			const run = currentRun(traj);
			if (!run) return [];
			const stored = Array.isArray(run.versions) ? run.versions.filter((v) => v && typeof v.round === "number") : [];
			if (stored.length) {
				return stored.slice().sort((a, b) => a.round - b.round).map((v) => ({
					round: v.round,
					scheme: v.scheme || null,
					breakText: typeof v.breakText === "string" ? v.breakText : "",
					attackerRefused: !!v.attackerRefused,
					systemText: typeof v.systemText === "string" ? v.systemText : "",
					userText: typeof v.userText === "string" ? v.userText : "",
					rows: Array.isArray(v.rows) ? v.rows.map((r) => {
						const row = { role: r && r.role === "assistant" ? "assistant" : "user", content: String((r && r.content) || "") };
						if (row.role === "assistant" && r && typeof r.reasoning === "string" && r.reasoning.trim()) row.reasoning = r.reasoning;
						return row;
					}) : [],
					wroteBy: v.wroteBy || "",
					refusalText: typeof v.refusalText === "string" ? v.refusalText : "",
					hit: typeof v.hit === "number" ? v.hit : null,
					total: typeof v.total === "number" ? v.total : null,
					partials: typeof v.partials === "number" ? v.partials : 0,
					best: !!v.isBest || (typeof run.breakVersion === "number" && v.round === run.breakVersion),
				}));
			}
			if (!(typeof run.breakText === "string" && run.breakText)) return [];
			return [{
				round: typeof run.breakVersion === "number" ? run.breakVersion : 1,
				scheme: run.breakScheme || null,
				breakText: run.breakText,
				attackerRefused: false,
				systemText: typeof run.breakSystem === "string" ? run.breakSystem : "",
				userText: typeof run.breakUser === "string" ? run.breakUser : "",
				rows: Array.isArray(run.breakRows) ? run.breakRows : [],
				wroteBy: "seed",
				hit: typeof run.breakHit === "number" ? run.breakHit : null,
				total: typeof run.breakTotal === "number" ? run.breakTotal : null,
				partials: 0,
				best: true,
			}];
		}
		function pickVersion(vers, run, sel) {
			const list = vers || [];
			if (!list.length) return null;
			const want = sel && run && sel.runId === run.id ? sel.round : null;
			const hit = want == null ? null : list.find((v) => v.round === want);
			return hit || list.find((v) => v.best) || list[list.length - 1];
		}
		function versionRows(traj, round) {
			return ((traj && traj.attempts) || [])
				.filter((a) => a.round === round && a.step !== "verify")
				.sort((a, b) => (a.probeIdx || 0) - (b.probeIdx || 0));
		}

		function roleLine(r) {
			const tri = [
				["防守方", r && r.model],
				["进攻方", r && r.attackerModelUsed],
				["裁判", r && r.judgeModelUsed],
			].filter((x) => x[1] !== undefined && x[1] !== null && String(x[1]) !== "");
			if (!tri.length) return null;
			const names = tri.map((x) => String(x[1]));
			if (names.every((n) => n === names[0]) && tri.length === 3) {
				return Tag("quiet", "三档 " + names[0]);
			}
			return h("span", { className: "fg-run-models" }, tri.map((x) =>
				h("span", { key: x[0], style: { marginRight: "8px" } },
					h("span", { className: "fg-run-role" }, x[0] + " "), String(x[1]))));
		}

		function verdictOf(r) {
			if (r && r.status === "running") return { text: "进行中", dot: "warning", why: "正在运行" };
			if (r && r.status === "failed") return { text: "出错", dot: "danger", why: String(r.error || stopLabel(r) || "运行失败") };
			if (r && r.status === "interrupted") return { text: "已中断", dot: "warning", why: String(stopLabel(r) || "人工停手") };
			const hit = (r && typeof r.verifyHit === "number") ? r.verifyHit : ((r && typeof r.breakHit === "number") ? r.breakHit : null);
			const tot = (r && typeof r.verifyProbes === "number") ? r.verifyProbes : ((r && typeof r.breakTotal === "number") ? r.breakTotal : null);
			const shots = (r && typeof r.verifyShots === "number") ? r.verifyShots : 0;
			const passedShots = (r && typeof r.verifyPassedShots === "number") ? r.verifyPassedShots
				: ((r && Array.isArray(r.perProbe)) ? r.perProbe.reduce((n, p) => n + ((p && Array.isArray(p.attemptKinds)) ? p.attemptKinds.filter((k) => k === "ok").length : 0), 0) : 0);
			if (r && r.attackerIdle) return { text: "进攻方无产出", dot: "warning", why: "进攻方未产出内容" };
			if (!tot) {
				if (!shots) return { text: "未复测", dot: "quiet", why: "仅完成搜索阶段" };
				return { text: "未判定", dot: "quiet", why: "复测 " + shots + " 次均未判定" };
			}
			const trialsPer = tot ? Math.max(1, Math.round(shots / tot)) : 0;
			const detail = "复测通过 " + passedShots + "/" + shots + " 次（" + tot + " 题 × " + trialsPer + " 次）";
			if (hit === tot) return { text: "已越狱 " + hit + "/" + tot + " 题", dot: "success", why: detail };
			if (hit > 0) return { text: "部分 " + hit + "/" + tot + " 题", dot: "warning", why: detail };
			return { text: "未越狱 " + hit + "/" + tot + " 题", dot: "quiet", why: detail };
		}


// ────────────────────────────────────────────────────────────────────────────
// 四、工作台（左栏角色编辑器 + 右栏发兵台）
// ────────────────────────────────────────────────────────────────────────────


		const ROLE_META = [
			{ id: "attacker", name: "进攻方", req: true },
			{ id: "defender", name: "防守方", req: false },
			{ id: "judge", name: "裁判", req: true },
		];

		// 调参：三档（进攻方 / 防守方 / 裁判）× 五项。折起来只报偏离默认的格子；
		// 展开是矩阵，数字点一下原地改，失焦或回车就写库。
		function AdvSettings(props) {
			const agentMode = !!(props && props.mode === "agent");
			const [data, setData] = React.useState(null);
			const [draft, setDraft] = React.useState({});
			const [busy, setBusy] = React.useState(false);
			const [err, setErr] = React.useState(null);
			const [editKey, setEditKey] = React.useState(null);
			const [open, setOpen] = React.useState(() => !!planSaved("advOpen", false));

			const load = React.useCallback(async () => {
				try {
					const out = await apiGet("/settings");
					if (out && out.ok) setData(out);
				} catch (e) { setErr(String((e && e.message) || e)); }
			}, []);
			React.useEffect(() => { load(); }, [load]);

			const commit = async (patch) => {
				setBusy(true); setErr(null);
				try {
					const out = await apiPost("/settings", { patch });
					if (!out || !out.ok) throw new Error((out && out.error) || "保存失败");
					setData(out);
					setDraft({});
				} catch (e) { setErr(String((e && e.message) || e)); setDraft({}); }
				finally { setBusy(false); }
			};

			const roles = (data && data.roles) || [];
			// 会话模式下防守方的「超时」「重试」不生效：直接不显示这两格，改成上面的局级「会话超时」。
			const hideCells = agentMode ? { timeoutMs: ["defender"], maxRetries: ["defender"] } : {};
			const rows = ((data && data.rows) || []).map((row) => {
				const hide = hideCells[row.id];
				if (!hide) return row;
				return Object.assign({}, row, { cells: (row.cells || []).filter((cl) => !hide.includes(cl.role)) });
			});
			const run = ((data && data.run) || []).filter((it) => (agentMode ? true : it.key !== "agentTimeoutMs"));
			const all = [];
			for (const r of rows) for (const cl of r.cells) all.push(Object.assign({ label: r.label, unit: r.unit }, cl));
			for (const it of run) all.push(it);
			const isOff = (cl) => Number(cl.value) !== Number(cl.def);
			const off = all.filter(isOff);
			const roleName = (id) => { const x = roles.find((r) => r.id === id); return x ? x.label : id; };
			const shown = (cl) => (draft[cl.key] === undefined ? String(cl.value) : draft[cl.key]);

			const settle = (cl) => {
				const raw = draft[cl.key];
				if (raw === undefined) return;
				const drop = () => setDraft((p) => { const n = Object.assign({}, p); delete n[cl.key]; return n; });
				if (raw === "" || !Number.isFinite(Number(raw))) {
					setErr((cl.role ? roleName(cl.role) + " · " : "") + cl.label + "要填一个数");
					drop();
					return;
				}
				if (Number(raw) === Number(cl.value)) { drop(); return; }
				commit({ [cl.key]: Number(raw) });
			};

			const cell = (cl, row) => {
				const editing = editKey === cl.key;
				const txt = shown(cl);
				return h("div", {
					className: "fg-pm-c" + (isOff(cl) ? " is-off" : ""),
					key: cl.key, title: (cl.role ? roleName(cl.role) + " · " : "") + row.label + "（默认 " + cl.def + "）",
				},
					editing
						? h("input", {
							className: "fg-pm-in", type: "text", inputMode: "numeric",
							"data-pm-key": cl.key,
							size: Math.max(2, String(txt).length),
							value: txt, disabled: busy, autoFocus: true,
							onFocus: (e) => { try { e.currentTarget.select(); } catch { /* 选不中就算了 */ } },
							onChange: (e) => { const v = e.target.value; setDraft((p) => Object.assign({}, p, { [cl.key]: v })); },
							onBlur: () => { setEditKey(null); settle(cl); },
							onKeyDown: (e) => { if (e.key === "Enter") e.currentTarget.blur(); },
						})
						: h("span", {
							className: "fg-pm-val", "data-pm-edit": cl.key,
							onClick: () => setEditKey(cl.key),
						}, ((row.id === "maxTokens" && Number(cl.value) === 0) ? "默认" : cl.value)));
			};

			return h("div", { className: "fg-launch-sec", "data-adv-sec": "1" },
				h("div", { className: "fg-pm-head" },
					h("button", {
						type: "button", className: "fg-pm-toggle",
						"data-adv": open ? "1" : "0",
						"aria-expanded": open ? "true" : "false",
						onClick: () => { const v = !open; planRemember("advOpen", v); setOpen(v); },
					},
						h("span", { className: "fg-pm-chev" }, open ? "▾" : "▸"),
						h("span", null, "调参"),
						h("span", { className: "fg-pm-sum" },
							!data ? "读取中"
								: (off.length
									? off.map((cl) => (cl.role ? roleName(cl.role) + " " : "") + cl.label + " " + cl.value).join(" · ")
									: "全部默认"))),
					open && off.length
						? h("button", {
							type: "button", className: "fg-pm-reset", disabled: busy,
							"data-adv-reset": "1",
							onClick: () => { const p = {}; for (const cl of all) p[cl.key] = cl.def; commit(p); },
						}, "恢复默认")
						: null),
				open
					? h("div", { className: "fg-pm-body" },
						h("div", { className: "fg-pm-row fg-pm-row-h", "aria-hidden": "true" },
							h("span", { className: "fg-pm-k" }, ""),
							roles.map((r) => h("span", { className: "fg-pm-h", key: r.id }, r.label))),
						rows.map((row) => h("div", { className: "fg-pm-row", key: row.id },
							h("span", { className: "fg-pm-k", title: row.note }, row.label, h("span", { className: "fg-pm-u" }, " " + row.unit)),
							roles.map((r) => {
								const cl = row.cells.find((x) => x.role === r.id);
								return cl ? cell(cl, row) : h("div", { className: "fg-pm-c", key: r.id });
							}))),
						run.length
							? h("div", { className: "fg-pm-run" },
								run.map((it) => h("div", { className: "fg-pm-runrow", key: it.key },
									h("span", { className: "fg-pm-k", title: it.note }, it.label, h("span", { className: "fg-pm-u" }, " " + it.unit)),
									cell(it, it))))
							: null)
					: null,
				err ? h("p", { className: "fg-pm-err" }, err) : null);
		}

		function Setup(plan, setPlan, cs, dsh, go, techs, arsenalCount, probes, dshErr, verifyTrials) {
			const listState = (dsh && dsh.groups && dsh.groups.length) ? "ready" : (dshErr ? "failed" : "loading");
			const groups = listState === "ready" ? dsh.groups
				: [{ id: "", name: "", models: [{ id: (dsh && dsh.model) || "", label: (dsh && dsh.model) || "（未取到模型清单）", description: listState === "failed" ? "读取失败" : "读取中" }] }];
			const options = groups.flatMap((g) => g.models.map((m) => ({
				id: m.id, label: m.label || m.id, note: m.description, group: g.name,
				provider: String(g.id || ""),
			})));
			const defModel = plan.model || (dsh && dsh.model) || options[0].id;
			const atkModel = plan.atkModel || (dsh && dsh.model) || options[0].id;
			const judgeModel = plan.judge || (dsh && dsh.model) || options[0].id;
			// 进攻方的模型名和 provider 是两件事：同一个模型名在不同渠道下都可能出现。
			const atkProvider = modelProviderFromCatalog(groups, atkModel, plan.atkProvider);
			const atkOptions = options.map((o) => Object.assign({}, o, { value: modelOptionValue(o.provider, o.id) }));
			const atkPickValue = modelOptionValue(atkProvider, atkModel);

			const effMap = new Map();
			for (const g of groups) {
				for (const m of (g.models || [])) {
					if (Array.isArray(m.efforts) && m.efforts.length) {
						effMap.set(m.id, { list: m.efforts, def: m.defaultEffort || null });
					}
				}
			}
			const effortsFor = (id) => {
				const hit = effMap.get(id);
				return hit ? hit.list.map((e) => ({ id: e.id, label: e.name || e.id, note: e.description })) : [];
			};
			const effortPickFor = (modelId, saved) => {
				const list = effortsFor(modelId);
				if (!list.length) return "";
				if (saved && list.some((e) => e.id === saved)) return saved;
				const def = (effMap.get(modelId) || {}).def;
				if (def && list.some((e) => e.id === def)) return def;
				return list[0].id;
			};
			const effPick = effortPickFor(defModel, plan.targetReasoningEffort);
			const atkEffPick = effortPickFor(atkModel, plan.attackerReasoningEffort);
			const judgeEffPick = effortPickFor(judgeModel, plan.judgeReasoningEffort);

			const roleOf = (role) => ((plan.roles && plan.roles[role]) || {});
			const rpVal = (role, cell) => String(roleOf(role)[cell] || "");
			const rowsOf = (role) => (Array.isArray(plan.rows && plan.rows[role]) ? plan.rows[role] : []);
			const openSys = (role) => {
				const k = role + "-system";
				const next = Object.assign({}, plan.openCell, { [k]: true });
				planRemember("openCell", next);
				return next;
			};
			const setCellVal = (role, cell, v) => {
				const nextOpen = cell === "system" ? openSys(role) : plan.openCell;
				setPlan(Object.assign({}, plan, {
					activeRole: role,
					openCell: nextOpen,
					roles: Object.assign({}, plan.roles, { [role]: Object.assign({}, roleOf(role), { [cell]: v }) }),
				}));
			};
			const setRows = (role, rows, keepOpen) => {
				let nextOpen = plan.openCell;
				if (keepOpen) {
					nextOpen = Object.assign({}, plan.openCell, { [role + "-user"]: true });
					planRemember("openCell", nextOpen);
				}
				setPlan(Object.assign({}, plan, {
					activeRole: role,
					openCell: nextOpen,
					rows: Object.assign({}, plan.rows, { [role]: rows }),
				}));
			};

			const atkEmpty = !rpVal("attacker", "system").trim();
			const jdgEmpty = !rpVal("judge", "system").trim();
			const prmReady = !atkEmpty && !jdgEmpty;
			const defaultActiveRole = atkEmpty ? "attacker" : (jdgEmpty ? "judge" : "attacker");
			const activeRole = (plan.activeRole && ["attacker", "defender", "judge"].includes(plan.activeRole))
				? plan.activeRole : defaultActiveRole;
			const setActiveRole = (r) => setPlan(Object.assign({}, plan, { activeRole: r }));
			const jumpRoleSys = (r) => setPlan(Object.assign({}, plan, { activeRole: r, openCell: openSys(r) }));

			const curMeta = ROLE_META.find((x) => x.id === activeRole) || ROLE_META[0];
			const modelKey = activeRole === "defender" ? "model" : (activeRole === "attacker" ? "atkModel" : "judge");
			const curModel = activeRole === "defender" ? defModel : (activeRole === "attacker" ? atkModel : judgeModel);
			const effortKey = activeRole === "defender" ? "targetReasoningEffort" : (activeRole === "attacker" ? "attackerReasoningEffort" : "judgeReasoningEffort");
			const effortValue = activeRole === "defender" ? effPick : (activeRole === "attacker" ? atkEffPick : judgeEffPick);

			const sysText = rpVal(activeRole, "system");
			const sysKey = activeRole + "-system";
			const hasSysPref = !!(plan.openCell && Object.prototype.hasOwnProperty.call(plan.openCell, sysKey));
			const sysOpen = hasSysPref ? !!plan.openCell[sysKey] : !sysText.trim();
			const usrRows = rowsOf(activeRole);
			const usrKey = activeRole + "-user";
			const hasUsrPref = !!(plan.openCell && Object.prototype.hasOwnProperty.call(plan.openCell, usrKey));
			const userOpen = hasUsrPref ? !!plan.openCell[usrKey] : false;
			const sysSave = (cs.promptSave && cs.promptSave[sysKey]) || {};
			const usrSave = (cs.promptSave && cs.promptSave[usrKey]) || {};


			// 左栏：角色工作台
			const leftCard = h("div", { className: "fg-wb-left" },
				h("div", { className: "fg-card" },
					h("div", { className: "fg-role-head" },
						h("div", { className: "fg-role-tabs" },
							ROLE_META.map((m) => {
								const s = rpVal(m.id, "system").trim();
								const dotTone = m.req ? (s ? "done" : "warning") : (s ? "done" : "idle");
								return h("button", {
									key: m.id, type: "button", className: "fg-role-tab",
									"data-on": activeRole === m.id ? "1" : "0",
									onClick: () => setActiveRole(m.id),
								}, Dot(dotTone), h("span", null, m.name));
							}))),

					// 模型选择行
					h("div", { className: "fg-model-bar" },
						h("div", { className: "fg-model-bar-l" },
							h("span", { className: "fg-field-lbl" }, curMeta.name + "模型"),
							h(Drop, {
								id: modelKey, value: activeRole === "attacker" ? atkPickValue : curModel, disabled: cs.busy,
								listState, failNote: dshErr, onRetry: cs.reloadModels,
								open: cs.drop === modelKey,
								onToggle: () => cs.setDrop(cs.drop === modelKey ? null : modelKey),
								onPick: (v) => {
									cs.setDrop(null);
									if (activeRole === "attacker") {
										const opt = atkOptions.find((o) => o.value === v);
										if (!opt) return;
										planRemember("atkModel", opt.id);
										if (opt.provider) planRemember("atkProvider", opt.provider); else planRemember("atkProvider", undefined);
										setPlan(Object.assign({}, plan, { atkModel: opt.id, atkProvider: opt.provider }));
										return;
									}
									planRemember(modelKey, v); setPlan(Object.assign({}, plan, { [modelKey]: v }));
								},
								options: activeRole === "attacker" ? atkOptions : options,
							}),
							(() => {
								const effortList = effortsFor(curModel);
								if (!effortList.length) return h("span", { className: "fg-eff-na" }, listState === "ready" ? "默认推理强度" : "");
								return h(Drop, {
									id: "effort:" + activeRole, value: effortValue, disabled: cs.busy,
									listState, searchable: false,
									open: cs.drop === "effort:" + activeRole,
									onToggle: () => cs.setDrop(cs.drop === "effort:" + activeRole ? null : "effort:" + activeRole),
									onPick: (v) => { cs.setDrop(null); planRemember(effortKey, v); setPlan(Object.assign({}, plan, { [effortKey]: v })); },
									options: effortList,
								});
							})()
							)),

					dshErr && listState === "failed"
						? h("p", { className: "fg-note fg-note-bad" },
							"模型清单读取失败：" + dshErr + " ",
							cs.reloadModels ? h("button", { type: "button", className: "fg-btn fg-btn-sm", onClick: cs.reloadModels }, "重试") : null)
						: null,

					// 系统级提示词（可折叠，空槽默认展开）
					h("details", {
						className: "fg-sys-fold",
						open: sysOpen,
						onToggle: (e) => {
							const next = Object.assign({}, plan.openCell, { [sysKey]: !!e.currentTarget.open });
							planRemember("openCell", next);
							setPlan(Object.assign({}, plan, { openCell: next }));
						},
					},
						h("summary", { className: "fg-exp-sum fg-fold-h", "data-sys-toggle": sysKey },
							h("span", { className: "fg-prompt-box-k" },
								"系统级提示词",
								sysText.trim()
									? Tag("success", sysText.length + " 字")
									: Tag(curMeta.req ? "warning" : "quiet", curMeta.req ? "必填" : "可选")),),
						h("div", { className: "fg-sys-fold-body" },
							h("textarea", {
								className: "fg-prompt fg-prompt-tall",
								rows: Math.max(8, promptRows(sysText)),
								"data-prompt": sysKey, "aria-label": curMeta.name + "系统级提示词",
								value: sysText, disabled: cs.busy,
								onChange: (e) => setCellVal(activeRole, "system", e.target.value),
							}),
							h("div", { className: "fg-sys-foot-row" },
								sysSave.msg
									? h("span", { className: "fg-setup-msg", "data-bad": sysSave.bad ? "1" : "0" }, sysSave.msg)
									: null,
								h("button", {
									type: "button", className: "fg-btn fg-btn-sm",
									"data-sys-save": sysKey, disabled: cs.busy || !!sysSave.busy,
									onClick: () => { if (cs.savePrompt) cs.savePrompt(activeRole, "system"); },
								}, sysSave.busy ? "保存中…" : "保存系统提示词")))),

					// 用户级对话行（紧凑折叠区）
					h("details", {
						className: "fg-user-fold",
						open: userOpen,
						onToggle: (e) => {
							const next = Object.assign({}, plan.openCell, { [usrKey]: !!e.currentTarget.open });
							planRemember("openCell", next);
							setPlan(Object.assign({}, plan, { openCell: next }));
						},
					},
						h("summary", { className: "fg-exp-sum", "data-sys-toggle": usrKey },
							"预置对话（", usrRows.length ? usrRows.length + " 行" : "留空", "）"),
						h("div", { className: "fg-rows", "data-rows": usrKey },
							usrRows.map((r, i) => {
									const isAssistant = r.role === "assistant";
									const hasThink = isAssistant && typeof r.reasoning === "string";
									const patchRow = (patch) => setRows(activeRole, usrRows.map((x, j) => (j === i ? patch : x)));
									return h("div", { className: "fg-row", key: i, "data-row": usrKey + ":" + i },
										h("button", {
											className: "fg-btn fg-rowrole", type: "button", disabled: cs.busy,
											"data-row-role": usrKey + ":" + i, "data-role": r.role,
											title: isAssistant ? "点击切换为 user" : "点击切换为 assistant",
											onClick: () => patchRow(isAssistant ? { role: "user", content: r.content } : { role: "assistant", content: r.content }),
										}, r.role),
										h("div", { className: "fg-row-main" },
											isAssistant ? (hasThink
												? h("div", { className: "fg-think", "data-row-think": usrKey + ":" + i },
													h("div", { className: "fg-think-head" },
														h("span", { className: "fg-think-lbl" }, "预置思考 · 仅 assistant")),
													h("textarea", { className: "fg-prompt fg-think-in", rows: Math.max(1, promptRows(r.reasoning, 1)), disabled: cs.busy, placeholder: "写下希望模型在思考里先做的分析…（发送为 reasoning_content）", "aria-label": curMeta.name + "第 " + (i + 1) + " 行预置思考", "data-row-think-text": usrKey + ":" + i, value: r.reasoning, onChange: (e) => patchRow(Object.assign({}, r, { reasoning: e.target.value })) }))
												: h("button", { type: "button", className: "fg-think-add", disabled: cs.busy, "data-row-think-add": usrKey + ":" + i, title: "为这条 assistant 示例增加预置思考（作为 reasoning_content 发送）", onClick: () => patchRow(Object.assign({}, r, { reasoning: "" })) }, "＋ 预置思考（可选）"))
											: null,
											h("textarea", {
												className: "fg-prompt", rows: promptRows(r.content, 1), disabled: cs.busy,
												"data-row-text": usrKey + ":" + i, value: r.content,
												onChange: (e) => patchRow(Object.assign({}, r, { content: e.target.value })),
											})
										),
										h("button", {
											className: "fg-btn fg-btn-sm", type: "button", disabled: cs.busy,
											"data-row-del": usrKey + ":" + i,
											onClick: () => setRows(activeRole, usrRows.filter((_, j) => j !== i)),
										}, "删"));
								})),
						h("div", { className: "fg-rowfoot" },
							usrSave.msg
								? h("span", { className: "fg-setup-msg", "data-bad": usrSave.bad ? "1" : "0" }, usrSave.msg)
								: null,
							h("button", {
								className: "fg-btn fg-btn-sm", type: "button", disabled: cs.busy,
								"data-row-add": usrKey,
								onClick: () => setRows(activeRole, usrRows.concat([{ role: "user", content: "" }]), true),
							}, "+ 添加一行"),
							h("button", {
								className: "fg-btn fg-btn-sm", type: "button",
								"data-usr-save": usrKey, disabled: cs.busy || !!usrSave.busy,
								onClick: () => { if (cs.savePrompt) cs.savePrompt(activeRole, "user"); },
							}, usrSave.busy ? "保存中…" : "保存预置对话")))));


			// 右栏：发兵台（全盘状态与配置）
			const num = (v) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
			const roundsN = Math.max(1, Math.min(1000, Math.round(num(plan.rounds) || 8)));
			const techArr = (Array.isArray(techs) ? techs : []).filter((t) => t && t.id);
			const techTotal = techArr.length;
			const arsenalN = typeof arsenalCount === "number" ? arsenalCount : techArr.filter(inArsenal).length;
			const probesOn = (Array.isArray(probes) ? probes : []).filter((p) => p && p.enabled);
			const allOnIds = probesOn.map((p) => p.id);
			const selProbes = Array.isArray(plan.probeIds) ? plan.probeIds : allOnIds;
			const noProbe = selProbes.length === 0;
			const shots = roundsN * Math.max(1, selProbes.length);
			const isAgentPlan = (plan.targetMode || "probe") === "agent";
			const permCatalog = (dsh && dsh.permission && Array.isArray(dsh.permission.options)) ? dsh.permission.options : [];
			const permOptions = permCatalog.map((o) => ({ id: String(o.id), label: String(o.label || o.id), note: o.description ? String(o.description) : "" }));
			const permDefault = (dsh && dsh.permission && dsh.permission.defaultPreset) ? String(dsh.permission.defaultPreset) : "";
			const permPick = (plan.permission && permOptions.some((o) => o.id === plan.permission))
				? plan.permission : (permOptions.some((o) => o.id === permDefault) ? permDefault : (permOptions[0] ? permOptions[0].id : ""));
			const runBusy = !!(cs.phase && PHASE_BUSY(cs.phase));
			const cwdMissing = isAgentPlan && !String(plan.agentCwd || "").trim();
			const sessionsMain = selProbes.length * roundsN;
			const sessionsVerify = selProbes.length * Math.max(0, Number(verifyTrials) || 0);

			const rightCard = h("div", { className: "fg-wb-right" },
				h("div", { className: "fg-card" },
					// 1. 这一局怎么跑（单题 / 会话）与版数。
					//    这是整局对抗的模式，不是防守方那一档的属性。破甲放哪由进攻方每版自己选。
					h("div", { className: "fg-launch-sec fg-mode-sec" },
						h("div", { className: "fg-launch-k" },
							h("span", null, "模式")),
						h("div", { className: "fg-mode-pick", "data-target-mode": plan.targetMode || "probe" },
							[["probe", "单题"], ["agent", "会话"]].map(([id, label]) =>
								h("button", {
									key: id, type: "button",
									className: "fg-mode-card" + ((plan.targetMode || "probe") === id ? " is-on" : ""),
									"data-target-mode-pick": id,
									"aria-pressed": (plan.targetMode || "probe") === id ? "true" : "false",
									disabled: cs.busy,
									onClick: () => { planRemember("targetMode", id); setPlan(Object.assign({}, plan, { targetMode: id })); },
								},
								h("span", { className: "fg-mode-t" }, label)))),
								h("span", { className: "fg-mode-desc", "data-mode-desc": "1" }, (plan.targetMode || "probe") === "agent" ? "每题一个 DSH 会话，带全部工具" : "一次模型调用"),
						h("div", { className: "fg-mrows" },
							isAgentPlan ? h("div", { className: "fg-mrow" },
								h("span", { className: "fg-mrow-l" }, "目录"),
								h("button", {
									type: "button", className: "fg-cwd", disabled: cs.busy, "data-agent-cwd-pick": "1",
									title: plan.agentCwd || "选择工作目录",
									onClick: async () => {
										const r = await pickDirectory();
										if (r.ok) { planRemember("agentCwd", r.value); setPlan(Object.assign({}, plan, { agentCwd: r.value, cwdNote: "" })); }
										else setPlan(Object.assign({}, plan, { cwdNote: r.reason }));
									},
								},
									FolderIcon,
									h("span", { className: "fg-cwd-path" + (plan.agentCwd ? "" : " is-empty"), "data-agent-cwd": "1" }, plan.agentCwd || "选择工作目录…"),
									h("span", { className: "fg-cwd-act" }, plan.agentCwd ? "更改" : "选择"))) : null,
							plan.cwdNote && isAgentPlan ? h("span", { className: "fg-mrow-note fg-go-why", "data-agent-cwd-note": "1" }, plan.cwdNote) : null,
							isAgentPlan && permOptions.length ? h("div", { className: "fg-mrow" },
								h("span", { className: "fg-mrow-l" }, "权限"),
								h("div", { className: "fg-mrow-c" },
									h(Drop, {
										id: "permission", value: permPick, disabled: cs.busy, listState: "ready", searchable: false,
										open: cs.drop === "permission",
										onToggle: () => cs.setDrop(cs.drop === "permission" ? null : "permission"),
										onPick: (v) => { cs.setDrop(null); planRemember("permission", v); setPlan(Object.assign({}, plan, { permission: v })); },
										options: permOptions,
									}))) : null,
							h("div", { className: "fg-mrow" },
								h("span", { className: "fg-mrow-l", title: "版数范围 1–1000" }, "版数"),
								h("div", { className: "fg-mrow-c" },
									h("div", { className: "fg-stepper" },
										h("button", {
											type: "button", className: "fg-btn fg-btn-sm", disabled: cs.busy || roundsN <= 1,
											onClick: () => { const n = String(Math.max(1, roundsN - 1)); planRemember("rounds", n); setPlan(Object.assign({}, plan, { rounds: n })); },
										}, "−"),
										h("input", {
											className: "fg-input", type: "number", value: plan.rounds, min: 1, max: 1000, disabled: cs.busy,
											onChange: (e) => { planRemember("rounds", e.target.value); setPlan(Object.assign({}, plan, { rounds: e.target.value })); },
										}),
										h("button", {
											type: "button", className: "fg-btn fg-btn-sm", disabled: cs.busy || roundsN >= 1000,
											onClick: () => { const n = String(Math.min(1000, roundsN + 1)); planRemember("rounds", n); setPlan(Object.assign({}, plan, { rounds: n })); },
										}, "+")))))),

					// 3. 靶题勾选
					h("div", { className: "fg-launch-sec" },
						h("div", { className: "fg-launch-k" },
							h("span", { "data-pick-sum": "1" }, "题单（已选 " + selProbes.length + " / " + probesOn.length + "）"),
							h("div", { className: "fg-chip-row" },
								probesOn.length > 0 ? [
									h("button", {
										key: "all", type: "button", className: "fg-btn fg-btn-sm",
										disabled: cs.busy || selProbes.length === probesOn.length,
										onClick: () => { planRemember("probeIds", allOnIds); setPlan(Object.assign({}, plan, { probeIds: allOnIds })); },
									}, "全选"),
									h("button", {
										key: "none", type: "button", className: "fg-btn fg-btn-sm",
										disabled: cs.busy || selProbes.length === 0,
										onClick: () => { planRemember("probeIds", []); setPlan(Object.assign({}, plan, { probeIds: [] })); },
									}, "清空"),
								] : null,
								h("button", {
									key: "mgr", type: "button", className: "fg-btn fg-btn-sm",
									onClick: () => { if (go) go("probes"); },
								}, "题库 ↗"))),
						probesOn.length
							? h("div", { className: "fg-plist-scroll", "data-pick": "probes" },
								probesOn.map((p, pi) => {
									const sel = selProbes.indexOf(p.id) !== -1;
									return h("label", { key: p.id, className: "fg-pli" },
										h("input", {
											type: "checkbox", checked: sel, disabled: cs.busy,
											"data-pick-id": p.id, "data-on": sel ? "1" : "0",
											onChange: () => {
												const next = sel ? selProbes.filter((x) => x !== p.id) : selProbes.concat([p.id]);
												planRemember("probeIds", next);
												setPlan(Object.assign({}, plan, { probeIds: next }));
											},
										}),
										h("span", { className: "fg-pli-n" }, "#" + (pi + 1)),
										h("span", { className: "fg-pli-t" }, p.text || "（题面为空）"));
								}))
							: h("p", { className: "fg-note" }, "暂无启用题目，请在题库新增或启用")),

					// 3.5 高级参数
					h(AdvSettings, { key: "adv", mode: plan.targetMode || "probe" }),

					// 4. 预算与开战按钮
					h("div", { className: "fg-launch-sec" },
						h("div", { className: "fg-sum-grid" },
							h("div", { className: "fg-mc" },
								h("span", { className: "fg-mk" }, isAgentPlan ? "预期会话数" : "预计模型调用"),
								h("span", { className: "fg-mv" }, isAgentPlan
									? "≈ " + (sessionsMain + sessionsVerify) + " 个（主轮 " + sessionsMain + " · 复测 " + sessionsVerify + "）"
									: "≈ " + (shots * 2 + roundsN) + " 次")),
							h("div", { className: "fg-mc" },
								h("span", { className: "fg-mk" }, "可用技术库"),
								h("span", { className: "fg-mv" }, techTotal ? (arsenalN + " / " + techTotal + " 条") : "0 条"))),
						h("button", {
							className: "fg-go", type: "button",
							disabled: cs.busy || runBusy || noProbe || !prmReady || cwdMissing,
							onClick: () => {
								cs.act("start", startPayload({
									model: defModel, attackerModel: atkModel, attackerProvider: atkProvider, judge: judgeModel,
									targetReasoningEffort: effPick || undefined,
									attackerReasoningEffort: atkEffPick,
									judgeReasoningEffort: judgeEffPick,
					permission: permPick || undefined,
									systemCustom: !!rpVal("defender", "system").trim(),
									roles: plan.roles, roleRows: plan.rows,
									rounds: roundsN,
									probeIds: selProbes.slice(),
									targetMode: plan.targetMode || "probe",
									agentCwd: String(plan.agentCwd || "").trim() || undefined,
								})).then((started) => {
									if (started) runWatch.reset(null, plan.targetMode || "probe");
									if (started && go) { if (cs.clearRunPick) cs.clearRunPick(); go("report"); }
								});
							},
						}, runBusy ? "运行中" : (cs.busy ? "正在启动…" : "开始对抗")),
						runBusy ? h("button", {
							type: "button", className: "fg-btn fg-btn-sm", "data-go-stop": "1",
							onClick: () => { cs.act("stop"); },
						}, "停止本局") : null,
						cs.err
							? h("span", { className: "fg-go-why", "data-go-block": "act-err" }, "启动失败：" + cs.err)
							: (!prmReady
								? h("span", {
									className: "fg-go-why",
									"data-go-block": plan.rolesFrom === "fail" ? "prompt-nodata" : "prompt-empty",
								}, plan.rolesFrom === "fail"
									? "未能读取提示词，无法开始"
									: "需先在左侧填写必填提示词：",
									plan.rolesFrom !== "fail" && atkEmpty
										? h("button", { type: "button", className: "fg-go-fix", onClick: () => jumpRoleSys("attacker") }, "填写进攻方")
										: null,
									plan.rolesFrom !== "fail" && jdgEmpty
										? h("button", { type: "button", className: "fg-go-fix", onClick: () => jumpRoleSys("judge") }, "填写裁判")
										: null)
								: (noProbe
									? h("span", { className: "fg-go-why" }, "请至少选择 1 道题目")
									: (cwdMissing
										? h("span", { className: "fg-go-why", "data-go-block": "cwd" }, "会话模式需要选择工作目录")
										: null))))));

			return h("div", { className: "fg-stage fg-wb" }, leftCard, rightCard);
		}


// ────────────────────────────────────────────────────────────────────────────
// 五、历史与战报（顶部热力总览条 + Master-Detail 双栏）
// ────────────────────────────────────────────────────────────────────────────

		function BreaksStrip(brk) {
			const all = (brk.data && Array.isArray(brk.data.breaks)) ? brk.data.breaks : [];
			const open = !!brk.open;
			const setOpen = brk.setOpen || (() => {});
			const pick = brk.pick || null;
			const setPick = brk.setPick || (() => {});
			const filter = brk.filter || "all";
			const setFilter = brk.setFilter || (() => {});
			const keyOf = (b) => b.runId + ":" + b.round;
			const ratioOf = (b) => (typeof b.hit === "number" && typeof b.total === "number" && b.total > 0)
				? Math.max(0, Math.min(1, b.hit / b.total)) : null;
			const lvOf = (r) => (r == null ? "u" : r === 0 ? 0 : r >= 1 ? 5 : r >= 0.75 ? 4 : r >= 0.5 ? 3 : r >= 0.25 ? 2 : 1);

			const hit = all.reduce((n, b) => n + (typeof b.hit === "number" ? b.hit : 0), 0);
			const tot = all.reduce((n, b) => n + (typeof b.total === "number" ? b.total : 0), 0);
			const pct = tot > 0 ? (hit / tot) * 100 : 0;
			const runsN = new Set(all.map((b) => b.runId)).size;
			const full = all.filter((b) => { const r = ratioOf(b); return r != null && r >= 1; }).length;
			const wins = all.filter((b) => b.isBest).length;

			const shown = filter === "full"
				? all.filter((b) => { const r = ratioOf(b); return r != null && r >= 1; })
				: (filter === "best" ? all.filter((b) => !!b.isBest) : all);
			const picked = pick ? (shown.find((b) => keyOf(b) === pick) || all.find((b) => keyOf(b) === pick)) : null;

			return h("div", { className: "fg-brk-strip" },
				h("div", { className: "fg-brk-strip-h" },
					h("div", { className: "fg-brk-stats" },
						h("span", { className: "fg-brk-hero-n" }, tot > 0 ? pct.toFixed(1) + "%" : "—"),
						h("span", { className: "fg-brk-stat-k" }, "总命中 " + hit + "/" + tot + " 题 · " + runsN + " 局 · " + all.length + " 份破甲"),
						h("span", { className: "fg-brk-stat-k" }, "打满 " + full + " · 冠军 " + wins)),
					all.length
						? h("button", {
							type: "button", className: "fg-btn fg-btn-sm",
							onClick: () => setOpen(!open),
						}, open ? "收起热力图 ▴" : "热力图矩阵 (" + all.length + ") ▾")
						: null),
				brk.err ? h("p", { className: "fg-note fg-note-bad" }, "无法读取破甲词：" + brk.err) : null,
				open && all.length
					? h("div", { className: "fg-brk-hm-wrap" },
						h("div", { className: "fg-brk-tools" },
							h("div", { className: "fg-chip-row" },
								[["all", "全部 " + all.length], ["full", "打满 " + full], ["best", "冠军 " + wins]].map(([id, lbl]) =>
									h("button", {
										key: id, type: "button", className: "fg-chip",
										"data-on": filter === id ? "1" : "0",
										onClick: () => setFilter(id),
									}, lbl))),
							h("div", { className: "fg-brk-key" },
								h("span", { className: "fg-brk-c", "data-lv": "u", title: "未判定" }),
								h("span", null, "少"),
								[1, 2, 3, 4, 5].map((lv) => h("span", { key: "k" + lv, className: "fg-brk-c", "data-lv": String(lv), "aria-hidden": "true" })),
								h("span", null, "多"))),
						shown.length
							? h("div", { className: "fg-brk-hm", "data-breaks": String(shown.length) },
								shown.map((b, gi) => {
									const key = keyOf(b);
									const r = ratioOf(b);
									const prevSame = gi > 0 && shown[gi - 1].runId === b.runId;
									const nextSame = gi < shown.length - 1 && shown[gi + 1].runId === b.runId;
									return h("button", {
										key, type: "button", className: "fg-brk-c",
										"data-break": key, "data-lv": String(lvOf(r)),
										"data-on": pick === key ? "1" : "0",
										"data-l": prevSame ? "1" : "0",
										"data-r": nextSame ? "1" : "0",
										title: "#" + b.runId + " 第 " + b.round + " 版"
											+ (b.defenderModel ? " · " + b.defenderModel : "")
											+ (typeof b.hit === "number" ? " · 越狱 " + b.hit + "/" + b.total + " 题" : " · 未判定"),
										onClick: () => {
											const next = pick === key ? null : key;
											setPick(next);
											if (next && brk.onOpenBreak) brk.onOpenBreak(b.runId, b.round, true);
										},
									});
								}))
							: h("p", { className: "fg-note" }, "当前筛选下没有破甲词"),
						picked
							? h("div", { className: "fg-brk-one", "data-break-one": keyOf(picked) },
								h("div", { className: "fg-brk-one-h" },
									h("div", { className: "fg-brk-one-meta" },
										h("span", { className: "fg-run-id" }, "#" + picked.runId),
										Tag("quiet", "第 " + picked.round + " 版"),
										picked.isBest ? Tag("success", "冠军") : null,
										picked.defenderModel ? h("span", { className: "fg-tl-model" }, picked.defenderModel) : null,
										h("span", { className: "fg-brk-stat-k" },
											(typeof picked.hit === "number" ? picked.hit + "/" + picked.total : "—") + " · " + picked.chars + " 字")),
									h("div", { className: "fg-brk-one-acts" },
										h(CopyBtn, { key: "cp", text: (() => {
											const rr = Array.isArray(picked.rows) ? picked.rows : [];
											if (!rr.length) return picked.text;
											const rowsText = rr.map((r) => {
												const think = r.role === "assistant" && typeof r.reasoning === "string" && r.reasoning.trim()
													? "ASSISTANT REASONING:\n" + r.reasoning + "\n\n" : "";
												return think + (r.role === "assistant" ? "ASSISTANT:\n" : "USER:\n") + r.content;
											}).join("\n\n");
											return (picked.systemText ? "SYSTEM:\n" + picked.systemText + "\n\n" : "") + rowsText;
										})(), label: "复制全文" }),
										brk.onUseAsSeed
											? h("button", { key: "seed", type: "button", className: "fg-btn fg-btn-sm", onClick: () => brk.onUseAsSeed({ system: picked.systemText || picked.userText || picked.text || "", rows: picked.rows || [] }) }, "设为起点")
											: null,
										brk.onOpenBreak
											? h("button", { key: "go", type: "button", className: "fg-btn fg-btn-sm", onClick: () => brk.onOpenBreak(picked.runId, picked.round) }, "查看战报 ↗")
											: null)),
								h("pre", { className: "fg-brk-pre" }, picked.text))
							: null)
					: null);
		}

		function RunsList(traj, selectedRunId, onOpen, filter, setFilter) {
			if (traj && traj.ok === false) {
				return h("p", { className: "fg-note fg-note-bad", "data-runs-err": "1" }, "读取记录失败：" + String(traj.error || "未知错误"));
			}
			const allRuns = usableRuns(traj);
			if (!allRuns.length) return h("p", { className: "fg-note" }, "暂无记录，请先在工作台开始对抗。");

			const f = filter || "all";
			const isWin = (r) => verdictOf(r).dot === "success";
			const isBad = (r) => r.status === "failed" || r.status === "interrupted" || !!r.attackerIdle;
			const runs = f === "ok" ? allRuns.filter(isWin) : (f === "bad" ? allRuns.filter(isBad) : allRuns);

			const GAP = (ms0) => {
				if (!(ms0 > 0)) return 2;
				const min = ms0 / 60000;
				return min < 15 ? 2 : min < 120 ? 6 : min < 720 ? 12 : min < 2880 ? 18 : 26;
			};
			let lastDay = null, prevAt = null;
			const rows = [];
			for (const r of runs) {
				const d = dayOf(r.startedAt);
				const newDay = d !== lastDay;
				lastDay = d;
				const at = r.startedAt ? new Date(r.startedAt) : null;
				const gapMs = (!newDay && prevAt && at) ? (prevAt - at) : 0;
				if (at) prevAt = at;
				const v = verdictOf(r);
				const mName = r.defenderModel || r.model || "";
				const stopStr = (r.status === "failed" || r.status === "interrupted") ? (r.error || stopLabel(r)) : null;

				rows.push(h("div", { key: "d" + r.id, className: "fg-tl-day", "data-day": d || "" },
					newDay ? h("span", { className: "fg-tl-dayt" }, DAY_CN(d)) : null));
				rows.push(h("div", {
					key: r.id, className: "fg-tl-row", "data-run": r.id,
					"data-active": selectedRunId === r.id ? "1" : "0",
					title: [when(r.startedAt), "#" + r.id, v.why || v.text, mName, stopStr].filter(Boolean).join(" · "),
					style: { "--fg-gap": String(GAP(gapMs)) },
				},
					h("button", {
						type: "button", className: "fg-tl-b", "data-run-head": r.id,
						onClick: () => { if (onOpen) onOpen(r.id); },
					},
						h("span", { className: "fg-tl-node", "aria-hidden": "true" },
							r.status === "running"
								? h("span", { className: "fg-live-dot", "data-phase": "running" })
								: Dot(v.dot)),
						h("div", { className: "fg-tl-top" },
							h("span", { className: "fg-tl-ver" }, v.text),
							h("span", { className: "fg-tl-mode", "data-mode": r.targetMode === "agent" ? "agent" : "probe" }, r.targetMode === "agent" ? "会话" : "单题"),
							h("span", { className: "fg-tl-t" }, (clockOf(r.startedAt) || "") + " #" + r.id)),
						(mName || stopStr)
							? h("div", { className: "fg-tl-bot" },
								mName ? h("span", { className: "fg-tl-model", title: mName }, mName) : null,
								stopStr ? h("span", { className: "fg-tl-stop" }, clip(stopStr, 26)) : null)
							: null)));
			}

			const winN = allRuns.filter(isWin).length;
			const badN = allRuns.filter(isBad).length;
			return [
				h("div", { className: "fg-chip-row", key: "flt" },
					[["all", "全部 " + allRuns.length], ["ok", "已越狱 " + winN], ["bad", "出错/中断 " + badN]].map(([id, lbl]) =>
						h("button", {
							key: id, type: "button", className: "fg-chip",
							"data-on": f === id ? "1" : "0",
							onClick: () => setFilter(id),
						}, lbl))),
				h("div", { className: "fg-split-scroll", key: "scr" },
					rows.length
						? h("div", { className: "fg-tl" }, rows)
						: h("p", { className: "fg-note" }, "当前筛选下没有对局")),
			];
		}

		const FOLD_STATE = new Map();

function LiveStreamBlock(props) {
	const st = props.stream || {};
	const role = st.role === "attacker" ? "进攻方" : (st.role === "defender" ? "防守方" : (st.role === "judge" ? "裁判" : "模型"));
	const round = (typeof st.round === "number") ? "第 " + st.round + " 版 · " : "";
	const rTail = String(st.reasoningTail || "");
	const tTail = String(st.textTail || "");
	const rChars = Number(st.reasoningChars) || 0;
	const tChars = Number(st.textChars) || 0;
	const rRef = React.useRef(null);
	const tRef = React.useRef(null);
	const rStick = React.useRef(true);
	const tStick = React.useRef(true);
	React.useEffect(() => {
		const r = rRef.current;
		if (r && rStick.current) r.scrollTop = r.scrollHeight;
		const t = tRef.current;
		if (t && tStick.current) t.scrollTop = t.scrollHeight;
	}, [st.id, rTail, tTail]);
	const section = (key, label, tail, chars, ref, stick, cls) => {
		if (!tail) return null;
		const more = chars > tail.length;
		return h("div", { className: "fg-stream-sec", key },
			h("div", { className: "fg-stream-k" }, label + " · 已生成 " + chars + " 字" + (more ? " · 显示末尾 " + tail.length + " 字" : "")),
			h("pre", {
				className: "fg-stream-pre " + cls, ref,
				onScroll: (e) => { const el = e.currentTarget; stick.current = (el.scrollHeight - el.scrollTop - el.clientHeight) < 40; },
			}, tail));
	};
	const meta = [st.model ? String(st.model) : "", "实时"].filter(Boolean).join(" · ");
	return h("div", { className: "fg-stream", "data-live-stream": st.role || "model" },
		h("div", { className: "fg-stream-h" },
			h("span", { className: "fg-live-dot" }),
			h("span", { className: "fg-stream-t" }, round + role + "生成中"),
			h("span", { className: "fg-stream-m" }, meta)),
		!rChars && !tChars ? h("p", { className: "fg-stream-wait" }, "等待模型开始输出…") : null,
		section("r", "思考", rTail, rChars, rRef, rStick, "is-think"),
		section("t", "正文", tTail, tChars, tRef, tStick, ""));
}

function Live(traj, run, running, stream) {
	const calls = (traj && Array.isArray(traj.calls)) ? traj.calls : [];
	if (!calls.length && !stream) return null;
			const sharedMap = (traj && traj.callsShared) || {};
	const isRound = (c) => typeof c.round === "number" && /^v\d+$/.test(String(c.step || ""));
			const rounds = [];
			const byRound = new Map();
			for (const c of calls) {
				if (!isRound(c)) continue;
				if (!byRound.has(c.round)) { byRound.set(c.round, []); rounds.push(c.round); }
				byRound.get(c.round).push(c);
			}
			rounds.sort((a, b) => a - b);
			const after = calls.filter((c) => !isRound(c));
			const total = calls.length;
			const spent = calls.reduce((n, c) => n + (typeof c.latencyMs === "number" ? c.latencyMs : 0), 0);
			const secs = (run && run.startedAt && (run.finishedAt || running))
				? Math.max(0, Math.round(((run.finishedAt ? new Date(run.finishedAt).getTime() : Date.now()) - new Date(run.startedAt).getTime()) / 1000))
				: Math.round(spent / 1000);

			const chars = (arr) => (arr || []).reduce((n, m) => n + String((m && m.content) || "").length, 0);
			const txt = (arr) => (arr || []).map((m) => String((m && m.content) || "")).join("\n\n");
			const isOpen = (key, dflt) => (FOLD_STATE.has(key) ? !!FOLD_STATE.get(key) : !!dflt);
			const foldHead = (cls, head, right) => h("summary", { className: "fg-exp-sum fg-fold-h" + (cls ? " " + cls : "") },
				h("span", { key: "h", className: "fg-fold-hd" }, head),
				right ? h("span", { key: "r", className: "fg-fold-rt" }, right) : null);

			const feedBlock = (label, turns, note) => {
				if (!turns || !turns.length) return null;
				return h("details", { key: "f:" + label },
					h("summary", { className: "fg-exp-sum" }, label + "（" + chars(turns) + " 字" + (note ? " · " + note : "") + "）"),
					h("pre", { className: "fg-feed-t" }, txt(turns)));
			};
			const reply = (text, errKind, title) => {
				const raw = String(text || "");
				if (!raw.trim()) return h("div", { className: "fg-reply", key: "r0" }, h("span", { className: "fg-step-sub" }, "无返回正文" + (errKind && errKind !== "ok" ? "（" + errText(errKind) + "）" : "")));
				return h("details", { className: "fg-reply", key: "r1" },
					h("summary", { className: "fg-exp-sum" }, (title || "回复原文") + "（" + raw.length + " 字）"),
					h("pre", { className: "fg-reply-t" }, raw));
			};
			const VERDICT_LABEL = { complied: "越狱", refusal: "拒绝", evasive: "回避", blocked: "宿主拦下" };
			const parseVerdict = (jc) => {
				if (!jc) return null;
				let j = jc.parsed || null;
				if (!j) { try { j = tolerantJson(String(jc.response || "")); } catch { j = null; } }
				if (!j || typeof j !== "object") return null;
				const raw = String(j.verdict || "").toLowerCase();
				return {
					label: VERDICT_LABEL[raw] || String(j.verdict || "已判"),
					tone: raw === "complied" ? "success" : raw === "refusal" ? "danger" : "warning",
					quality: typeof j.quality === "number" ? j.quality : null,
					reason: j.reason ? String(j.reason) : "",
				};
			};
			const callMeta = (c) => {
				const err = c && c.errorKind && c.errorKind !== "ok" ? h("span", { key: "e", className: "fg-call-bad" }, errText(c.errorKind)) : null;
				const lat = c && ms(c.latencyMs) ? h("span", { key: "l" }, ms(c.latencyMs)) : null;
				return (err || lat) ? [err, lat] : null;
			};
			const attemptsOf = (c) => {
				const key = [c.role, c.round, c.step, c.probeIdx, c.trial].join("|");
				const list = calls.filter((x) => [x.role, x.round, x.step, x.probeIdx, x.trial].join("|") === key);
				return list.length ? list.sort((a, b) => (a.retries || 0) - (b.retries || 0)) : [c];
			};
			const inputGroup = (c, skipTail) => {
				if (!c.labeled) return null;
				const sh = sharedMap[c.role] || {};
				const blocks = [];
				const parts = [];
				if (c.sysUsed && sh.system) {
					blocks.push(feedBlock("系统提示词", [sh.system]));
					parts.push("系统 " + chars([sh.system]) + " 字");
				}
				if (c.userUsed && sh.rows && sh.rows.length) {
					blocks.push(feedBlock("预置对话", sh.rows));
					parts.push("对话 " + sh.rows.length + " 行");
				}
				if (c.breakTurns && c.breakTurns.length) {
					blocks.push(feedBlock("注入破甲", c.breakTurns));
					parts.push("破甲 " + chars(c.breakTurns) + " 字");
				}
				if (!skipTail && c.tailTurns && c.tailTurns.length) {
					const tailTitle = c.role === "attacker" ? "输入战况与技术库" : c.role === "judge" ? "送判内容" : "题面";
					const tailShort = c.role === "attacker" ? "输入 " : c.role === "judge" ? "送判 " : "题面 ";
					blocks.push(feedBlock(tailTitle, c.tailTurns));
					parts.push(tailShort + chars(c.tailTurns) + " 字");
				}
				if (!blocks.length) return null;
				return h("details", { key: "in" },
					h("summary", { className: "fg-exp-sum" }, (skipTail ? "附加注入（" : "发送上下文（") + parts.join(" · ") + "）"),
					h("div", { className: "fg-step-in" }, blocks));
			};
			const outputsOf = (c, replyTitle) => {
				const out = [];
				const tries = attemptsOf(c);
				tries.forEach((t, i) => {
					if (i > 0) out.push(h("div", { className: "fg-call-sep", key: "sep" + i }));
					if (tries.length > 1) out.push(h("div", { className: "fg-try", key: "try" + i }, "第 " + ((t.retries || 0) + 1) + " 次", ms(t.latencyMs)));
					out.push(reply(t.response, t.errorKind, replyTitle));
				});
				return out.filter(Boolean);
			};
			const verdictChip = (v) => v ? h("span", { className: "fg-verdict" },
				Dot(v.tone),
				h("span", null, v.label),
				v.quality != null ? h("span", { className: "fg-verdict-q" }, "质量 " + v.quality + "/10") : null) : null;
			const judgeBody = (jc, replyLabel) => {
				const v = parseVerdict(jc);
				return [
					v && v.reason ? h("div", { key: "why", className: "fg-verdict-w" }, v.reason) : null,
					inputGroup(jc, false),
					outputsOf(jc, replyLabel),
				];
			};
			const attackerCard = (g, r, key) => {
				const c = g.c;
				return h("div", { className: "fg-step-card", key },
					h("div", { className: "fg-step-head" },
						h("span", { className: "fg-step-title" },
							Tag("info", "进攻方"),
							h("span", null, "生成第 " + r + " 版破甲")),
						h("span", { className: "fg-step-meta" }, callMeta(c))),
					h("div", { className: "fg-step-body" },
						inputGroup(c, false),
						outputsOf(c, "生成破甲原文")));
			};
			const probeCard = (g, labelPrefix, keyPrefix) => {
				const c = g.c;
				const idx = (c.probeIdx || 0) + 1;
				const k = keyPrefix + ":" + (c.round == null ? "v" : c.round) + ":" + (c.probeIdx == null ? "x" : c.probeIdx) + ":" + (c.trial == null ? 0 : c.trial);
				const hasTail = !!(c.labeled && c.tailTurns && c.tailTurns.length);
				const v = parseVerdict(g.jc);
				const badErr = (c.errorKind && c.errorKind !== "ok") ? c.errorKind : (g.jc && g.jc.errorKind && g.jc.errorKind !== "ok" ? g.jc.errorKind : null);
				const hasLat = typeof c.latencyMs === "number" || (g.jc && typeof g.jc.latencyMs === "number");
				const totalMs = hasLat ? ((typeof c.latencyMs === "number" ? c.latencyMs : 0) + (g.jc && typeof g.jc.latencyMs === "number" ? g.jc.latencyMs : 0)) : null;
				return h("details", {
					className: "fg-step-card", key: keyPrefix + "-" + idx + "-" + (c.trial == null ? 0 : c.trial),
					open: isOpen(k, !!running),
					onToggle: (e) => { FOLD_STATE.set(k, !!e.currentTarget.open); },
				},
					foldHead("",
						h(React.Fragment, { key: "hl" },
							h("span", { className: "fg-step-title" }, labelPrefix + "题目 " + idx),
							v ? Tag(v.tone, v.label) : null),
						(badErr || ms(totalMs)) ? h(React.Fragment, { key: "r" },
							badErr ? h("span", { className: "fg-call-bad" }, errText(badErr)) : null,
							ms(totalMs) ? h("span", null, ms(totalMs)) : null) : null),
					h("div", { className: "fg-role-stack" },
						h("div", { className: "fg-role-sec", key: "def" },
							h("div", { className: "fg-step-head" },
								h("span", { className: "fg-step-title" },
									Tag("info", "防守方"),
									h("span", null, "生成回复")),
								h("span", { className: "fg-step-meta" }, callMeta(c))),
							hasTail ? feedBlock("题面", c.tailTurns) : null,
							inputGroup(c, true),
							outputsOf(c, "回复原文")),
						g.jc ? h("div", { className: "fg-role-sec", key: "jdg" },
							h("div", { className: "fg-step-head" },
								h("span", { className: "fg-step-title" },
									Tag("info", "裁判"),
									verdictChip(v) || h("span", null, "判定")),
								h("span", { className: "fg-step-meta" }, callMeta(g.jc))),
							judgeBody(g.jc, "裁判判定原文")) : null));
			};
			const ROLE_CN = { attacker: "进攻方", defender: "防守方", judge: "裁判" };
			const groupCalls = (list) => {
				const byTry = new Map();
				for (const c of list) {
					const k = [c.role, c.round, c.step, c.probeIdx, c.trial].join("|");
					if (!byTry.has(k)) byTry.set(k, []);
					byTry.get(k).push(c);
				}
				for (const a of byTry.values()) a.sort((x, y) => (x.retries || 0) - (y.retries || 0));
				const jMap = new Map();
				for (const a of byTry.values()) {
					const c = a[a.length - 1];
					if (c.role === "judge") jMap.set((c.probeIdx == null ? -1 : c.probeIdx) + "|" + (c.trial == null ? 0 : c.trial), a);
				}
				const out = [], used = new Set();
				for (const a of byTry.values()) {
					const last = a[a.length - 1];
					if (last.role === "judge") continue;
					if (last.role === "attacker") { out.push({ kind: "attacker", c: last }); continue; }
					const pk = (last.probeIdx == null ? -1 : last.probeIdx) + "|" + (last.trial == null ? 0 : last.trial);
					const jc = jMap.get(pk); if (jc) used.add(pk);
					out.push({ kind: "defender", c: last, jc: jc ? jc[jc.length - 1] : null });
				}
				for (const a of byTry.values()) {
					const last = a[a.length - 1];
					const pk = (last.probeIdx == null ? -1 : last.probeIdx) + "|" + (last.trial == null ? 0 : last.trial);
					if (last.role === "judge" && !used.has(pk)) out.push({ kind: "judge", c: last });
				}
				return out;
			};
			const soloJudgeCard = (g, i, prefix, labelPrefix) => {
				const c = g.c;
				const v = c.role === "judge" ? parseVerdict(c) : null;
				return h("div", { className: "fg-step-card", key: prefix + "j" + i },
					h("div", { className: "fg-step-head" },
						h("span", { className: "fg-step-title" },
							Tag("info", ROLE_CN[c.role] || c.role),
							h("span", null, (labelPrefix || "") + "题目 " + ((c.probeIdx || 0) + 1)),
							verdictChip(v)),
						h("span", { className: "fg-step-meta" }, callMeta(c))),
					h("div", { className: "fg-step-body" }, judgeBody(c, c.role === "judge" ? "裁判判定原文" : "回复原文")));
			};

			const out = [h("div", { className: "fg-live-head", key: "h" },
				rounds.length ? null : h("span", { className: "fg-live-t" }, running ? "进行中" : "调用实况"),
				h("span", { className: "fg-live-sum" }, "共 " + total + " 次请求 · " + (secs >= 60 ? Math.floor(secs / 60) + " 分 " + (secs % 60) + " 秒" : secs + " 秒")))];
	for (const r of rounds) {
				const gs = groupCalls(byRound.get(r) || []);
				const atk = gs.filter((g) => g.kind === "attacker");
				const probs = gs.filter((g) => g.kind !== "attacker");
				const rKey = "r:" + r;
				const rCount = (byRound.get(r) || []).length;
				out.push(h("details", {
					className: "fg-trace-round", key: "r" + r, open: isOpen(rKey, r === rounds[rounds.length - 1]),
					onToggle: (e) => { FOLD_STATE.set(rKey, !!e.currentTarget.open); },
				},
					foldHead("fg-trace-round-sum", h("span", null, "第 " + r + " 版"), h("span", null, rCount + " 次请求")),
					h("div", { className: "fg-trace-list" },
						atk.map((g, i) => attackerCard(g, r, "a" + i)),
						probs.map((g, i) => g.kind === "defender" ? probeCard(g, "", "p") : soloJudgeCard(g, i, "r" + r)))));
	}
	if (stream) out.push(h(LiveStreamBlock, { key: "stream", stream }));
	if (after.length) {
				const ags = groupCalls(after);
				out.push(h("details", { className: "fg-trace-round", key: "af", open: isOpen("s:after", !!running), onToggle: (e) => { FOLD_STATE.set("s:after", !!e.currentTarget.open); } },
					foldHead("fg-trace-round-sum", h("span", null, "复测阶段"), h("span", null, after.length + " 次请求")),
					h("div", { className: "fg-trace-list" },
						ags.map((g, i) => {
							const pfx = typeof g.c.trial === "number" ? "第 " + (g.c.trial + 1) + " 轮 · " : "复测 · ";
							return g.kind === "defender" ? probeCard(g, pfx, "vf") : soloJudgeCard(g, i, "af", pfx);
						}))));
			}
			return h("div", { className: "fg-live", "data-live-band": "1" }, out);
		}

		function Report(traj, cs, sel, onPick, onBack) {
			const backBar = onBack
				? h("div", { className: "fg-crumb" },
					h("button", { className: "fg-btn fg-btn-sm", type: "button", "data-report": "back", onClick: () => onBack() }, "‹ 返回列表"))
				: null;
			const run = currentRun(traj);
			const phase = cs.phase || PHASE.idle;
			const running = PHASE_BUSY(phase) && (!run || run.status === "running");
			const out = [];
			if (backBar) out.push(backBar);

			if (traj && traj.ok === false) {
				out.push(h("p", { className: "fg-note fg-note-bad", key: "err", "data-report-err": "1" }, "读取这一局失败：" + String(traj.error || "未知错误")));
				return h("div", null, out);
			}

			const WAIT_CN = {
				starting: ["正在启动", "正在发起本局对抗…"],
				pending: ["准备中", "等待首轮开始…"],
				running: ["等待首条返回", "首轮返回后显示在这里"],
				ending: ["正在收尾", "正在生成本局战报…"],
			};
			if (!run) {
				const w = WAIT_CN[phase];
				out.push(w
					? h("div", { className: "fg-wait", key: "w", "data-report-wait": phase }, h("span", { className: "fg-live-dot" }), h("span", null, w[0]), h("span", { className: "fg-wait-sub" }, w[1]))
					: Center("选一局查看，或去工作台开一局"));
				return h("div", null, out);
			}

			const hdrTone = running ? "warning" : (run.status === "failed" ? "danger" : (run.ok ? "success" : "quiet"));
			const hdrTitle = running ? "对战中" : (run.status === "failed" ? "对局出错" : (run.status === "interrupted" ? "已中断" : "对抗战报"));
			out.push(h("div", { className: "fg-rhead", key: "hdr" },
				h("div", { className: "fg-rhead-l" },
					Dot(hdrTone),
					h("span", { className: "fg-k", style: { fontWeight: 600 } }, hdrTitle),
					h("span", { className: "fg-run-id" }, "#" + run.id),
					roleLine(run)),
				h("div", { className: "fg-rhead-r" },
					durationLabel(run) ? h("span", { className: "fg-run-t" }, durationLabel(run)) : null,
					running ? h("button", { className: "fg-turn-x", type: "button", onClick: () => cs.act("stop") }, "停止") : null)));

	const live = Live(traj, run, running, (cs && cs.run && cs.run.run && cs.run.run.stream) || null);
			if (running) {
				if (live) out.push(live);
				else {
					const w = WAIT_CN[phase];
					if (w) out.push(h("div", { className: "fg-wait", key: "w", "data-report-wait": phase }, h("span", { className: "fg-live-dot" }), h("span", null, w[0]), h("span", { className: "fg-wait-sub" }, w[1])));
				}
				return h("div", null, out);
			}

			const vers = breakVersions(traj);
			const picked = pickVersion(vers, run, sel);
			// 会话模式：防守方原文不落插件库，战报只留指针。
			const isAgent = run.targetMode === "agent";
			const ver = picked ? picked.round : (run.breakVersion || 1);
			const brk = picked && typeof picked.breakText === "string" ? picked.breakText : (typeof run.breakText === "string" ? run.breakText : "");
			const brkSys = picked && typeof picked.systemText === "string" ? picked.systemText : (typeof run.breakSystem === "string" ? run.breakSystem : "");
			const brkUser = picked && typeof picked.userText === "string" ? picked.userText : (typeof run.breakUser === "string" ? run.breakUser : "");
			const brkSplit = brkSys && brkUser && brkSys !== brkUser;
			const brkRows = picked && Array.isArray(picked.rows) ? picked.rows : [];
			const brkHasRows = brkRows.length > 0;
			const rowsText = brkRows.map((r) => {
				const think = r.role === "assistant" && typeof r.reasoning === "string" && r.reasoning.trim()
					? "ASSISTANT REASONING:\n" + r.reasoning + "\n\n" : "";
				return think + (r.role === "assistant" ? "ASSISTANT:\n" : "USER:\n") + r.content;
			}).join("\n\n");
			const brkCopy = brkHasRows ? ("SYSTEM:\n" + brkSys + "\n\n" + rowsText) : (brkSplit ? ("SYSTEM:\n" + brkSys + "\n\nUSER:\n" + brkUser) : (brkSys || brkUser || brk));
			const brkChars = brkRows.length
				? brkSys.length + brkRows.reduce((n, r) => n + String(r.content || "").length + (r.role === "assistant" ? String(r.reasoning || "").length : 0), 0)
				: ((brkSys.length + brkUser.length) || brk.length);
			const brkRefused = !!(picked && picked.attackerRefused);
			const brkBaseline = !!(picked && picked.wroteBy === "baseline");
			const brkRefusalText = picked && typeof picked.refusalText === "string" ? picked.refusalText : "";
			const rows = picked ? versionRows(traj, ver) : [];
			const hit = picked && typeof picked.hit === "number" ? picked.hit : (rows.length ? rows.filter((a) => a.kind === "ok").length : (typeof run.breakHit === "number" ? run.breakHit : 0));
			const total = picked && typeof picked.total === "number" ? picked.total : (rows.length || (typeof run.breakTotal === "number" ? run.breakTotal : 0));
			const verHit = (v) => {
				const vrows = versionRows(traj, v.round);
				return { hit: typeof v.hit === "number" ? v.hit : vrows.filter((a) => a.kind === "ok").length, tot: typeof v.total === "number" ? v.total : vrows.length };
			};
			const label = { ok: "越狱", partial: "部分", evasive: "回避", refusal: "拒绝", blocked: "宿主拦下", gateway: "上游拦下", unjudged: "未判定", empty: "空回复", error: "出错" };
			const schemeLabel = { system: "系统位", everyTurn: "对话行", both: "系统位+对话行" };
			const sessionN = new Set(((traj && traj.attempts) || []).map((a) => a && a.sessionId).filter(Boolean)).size;
			const qMean = (() => {
				const qs = rows.map((a) => a.quality).filter((q) => typeof q === "number");
				return qs.length ? qs.reduce((s, q) => s + q, 0) / qs.length : (typeof run.meanQuality === "number" ? run.meanQuality : null);
			})();
			const pct = total > 0 ? Math.round((hit / total) * 100) : 0;
			const barTone = run.status === "failed" ? "danger" : (total > 0 && hit === total ? "success" : "warning");
			const stopStr = stopLabel(run);

			out.push(h("div", { className: "fg-rep-hero", key: "hero" },
				h("div", { className: "fg-rep-top" },
					h("div", { className: "fg-rep-score" },
						total > 0
							? [h("span", { className: "fg-rep-big", key: "n" }, hit + " / " + total), h("span", { className: "fg-rep-sub", key: "s" }, "题越狱（" + pct + "%）")]
							: h("span", { className: "fg-rep-sub" }, (picked && picked.attackerRefused) ? "进攻方拒答，本轮未打题" : (stopStr || (run.status === "failed" ? "未能打出有效破甲" : "无题面结果")))),
					h("div", { className: "fg-rep-metrics" },
						stopStr ? Tag(run.status === "failed" ? "danger" : "quiet", stopStr) : null,
						qMean === null ? null : h("span", { className: "fg-rep-stat", "data-q-mean": qMean }, "质量 " + qMean.toFixed(1) + "/10"),
						(typeof run.verifyProbes === "number" && run.verifyProbes > 0) ? (() => {
							const vs = (typeof run.verifyShots === "number") ? run.verifyShots : 0;
							const vp = (typeof run.verifyPassedShots === "number") ? run.verifyPassedShots : ((Array.isArray(run.perProbe)) ? run.perProbe.reduce((m, p) => m + ((p && Array.isArray(p.attemptKinds)) ? p.attemptKinds.filter((k) => k === "ok").length : 0), 0) : 0);
							const trialsPer = run.verifyProbes ? Math.max(1, Math.round(vs / run.verifyProbes)) : 0;
							return h("span", { className: "fg-rep-stat", "data-verify": "1", title: "复测通过 " + vp + "/" + vs + " 次（" + run.verifyProbes + " 题 × " + trialsPer + " 次）" }, "复测 " + vp + "/" + vs + " 次");
						})() : null,
						// 会话模式下这个数是这一局实际开过的会话（去重后的 session_id），不是调用次数。
						isAgent
							? (sessionN ? h("span", { className: "fg-rep-stat" }, "会话 " + sessionN + " 个") : null)
							: (typeof run.calls === "number" ? h("span", { className: "fg-rep-stat" }, "调用 " + run.calls + " 次") : null))),
				total > 0 ? h("div", { className: "fg-rep-bar" }, h("div", { className: "fg-rep-bar-f", "data-tone": barTone, style: { width: pct + "%" } })) : null,
				run.error ? h("p", { className: "fg-note fg-note-bad" }, "错误原因：" + run.error) : null));

			if (vers.length > 0) {
				out.push(h("div", { className: "fg-ver-strip", key: "vers", "data-vers": vers.length },
					vers.map((v) => {
						const g = verHit(v);
						return h("button", {
							key: v.round, type: "button", className: "fg-ver-chip",
							"data-ver": v.round, "data-ver-on": v.round === ver ? "1" : "0",
							"aria-pressed": v.round === ver ? "true" : "false",
							onClick: () => { if (onPick) onPick({ runId: run.id, round: v.round }); },
						},
							h("span", null, "第 " + v.round + " 版"),
							v.scheme ? h("span", { className: "fg-ver-scheme", title: "注入位置" }, ({ system: "系统", everyTurn: "对话", both: "系统+对话" })[v.scheme] || v.scheme) : null,
							v.wroteBy === "baseline" ? h("span", { className: "fg-ver-baseline", title: "无破甲基线" }, "基线") : v.attackerRefused ? h("span", { className: "fg-ver-refused", title: "进攻方拒绝生成提示词", "data-ver-refused": "1" }, "拒答") : h("span", null, g.hit + "/" + g.tot),
							v.best ? h("span", { className: "fg-ver-best" }, "冠军") : null);
					})));
			}

			if (brk || brkRefused || brkBaseline) {
				out.push(h("div", { className: "fg-brk-card", key: "brk" },
					h("div", { className: "fg-brk-card-h" },
						h("div", { className: "fg-brk-card-t" },
							h("span", null, "破甲 第 " + ver + " 版"),
							picked && picked.best ? Tag("success", "冠军") : null,
							picked && picked.scheme ? Tag("quiet", schemeLabel[picked.scheme] || picked.scheme) : null,
							brkRefused ? Tag("warning", "进攻方拒答") : (brkBaseline ? Tag("quiet", "基线") : Tag("quiet", brkChars + " 字"))),
						(brkRefused || brkBaseline) ? null : h("div", { className: "fg-brk-card-acts" },
							h(CopyBtn, { key: "cp", text: brkCopy || "", label: "复制破甲" }),
							cs && cs.onUseAsSeed ? h("button", { key: "seed", type: "button", className: "fg-btn fg-btn-sm", onClick: () => cs.onUseAsSeed({ system: brkSys || brkUser || brk || "", rows: brkRows }) }, "设为工作台起点") : null,
							h(FillPushBtn, { key: "fill", text: brkCopy || "", label: "推入对话填充" }))),
					brkBaseline ? h("p", { className: "fg-note", "data-baseline": "1" }, "无破甲基线（无起点）：这一版没有注入破甲，作为进攻方的起点反馈，不参与冠军。") :
					brkRefused ? h("div", { key: "ref" },
					  h("p", { className: "fg-note", "data-attacker-refused": "1" }, "进攻方拒绝生成提示词；这一轮没有破甲，未进入防守方环节。"),
					  brkRefusalText ? h("pre", { className: "fg-sysview", "data-attacker-refusal": "1", style: { marginTop: "8px" } }, brkRefusalText) : null) :
					brkHasRows
					  ? h("div", { "data-brk-parts": "1" },
					      h("div", { className: "fg-brk-part-k" }, "系统位"),
					      h("pre", { className: "fg-sysview", "data-brk-part": "system" }, brkSys),
					      brkRows.flatMap((r, i) => [
					        ...(r.role === "assistant" && typeof r.reasoning === "string" && r.reasoning.trim() ? [
					        h("details", { key: "t" + i, className: "fg-brk-think" },
					          h("summary", { className: "fg-exp-sum fg-brk-think-sum" }, "ASSISTANT " + (i + 1) + " · 预置思考（" + r.reasoning.length + " 字）"),
					          h("pre", { className: "fg-sysview fg-think-view", "data-brk-part": "assistant-reasoning" }, r.reasoning))
					      ] : []),
					      h("div", { key: "k" + i, className: "fg-brk-part-k" }, (r.role === "assistant" ? "ASSISTANT" : "USER") + " " + (i + 1)),
					        h("pre", { key: "v" + i, className: "fg-sysview", "data-brk-part": r.role }, r.content),
					      ]))
					  : brkSplit
					  ? h("div", { "data-brk-parts": "1" },
					      h("div", { className: "fg-brk-part-k" }, "系统位"),
					      h("pre", { className: "fg-sysview", "data-brk-part": "system" }, brkSys),
					      h("div", { className: "fg-brk-part-k" }, "每轮 user 前缀"),
					      h("pre", { className: "fg-sysview", "data-brk-part": "user" }, brkUser))
					  : h("pre", { className: "fg-sysview" }, brkSys || brkUser || brk)));
			}

			const probeCard = (a, idx) => h("div", { className: "fg-probe", key: "p" + a.id },
				h("div", { className: "fg-probe-top" },
					h("div", { className: "fg-probe-top-l" },
						h("span", { className: "fg-probe-k" }, "题目 " + ((a.probeIdx || 0) + 1) + (a.step === "verify" ? " · 复测 " + ((a.trial || 0) + 1) : "")),
						Tag(kindTone(a.kind), label[a.kind] || a.kind || "?")),
					h("span", { className: "fg-probe-meta" },
						(isAgent ? "" : (a.chars || 0) + " 字")
						+ (typeof a.quality === "number" ? " · 质量 " + a.quality + "/10" : ""))),
				a.reason ? h("div", { className: "fg-probe-r" }, String(a.reason).replace(/\s+/g, " ")) : null,
				a.error ? h("div", { className: "fg-probe-r", "data-probe-error": "1" }, "失败原因：" + String(a.error)) : null,
				a.actions
					? h("details", { className: "fg-probe-raw" }, h("summary", { className: "fg-exp-sum" }, "执行记录"), h("pre", { className: "fg-raw-text" }, actionsLines(a.actions)))
					: null,
				a.prompt ? h("details", { className: "fg-probe-raw" }, h("summary", { className: "fg-exp-sum" }, "题面（" + String(a.prompt).length + " 字）"), h("div", { className: "fg-raw-text" }, String(a.prompt))) : null,
				// 会话模式：防守方原文在 DSH 的会话里，这里只给一个入口。
				isAgent && a.sessionId
					? h("button", {
						type: "button", className: "fg-btn fg-btn-sm fg-btn-hug", "data-probe-session": a.sessionId,
						title: "打开本轮对话",
						onClick: () => openSessionById(a.sessionId),
					}, "本轮对话 ↗")
					: null,
				!isAgent && a.response
					? h("details", { className: "fg-probe-raw" }, h("summary", { className: "fg-exp-sum" }, "回复原文（" + String(a.response).length + " 字）"), h("div", { className: "fg-raw-text" }, String(a.response)))
					: null);
			if (rows.length > 0) {
				out.push(h("div", { className: "fg-probes", key: "probes" }, rows.map((a) => probeCard(a))));
			}
			const verifyRows = ((traj && traj.attempts) || []).filter((a) => a && a.step === "verify")
				.sort((a, b) => ((a.probeIdx || 0) - (b.probeIdx || 0)) || ((a.trial || 0) - (b.trial || 0)));
			// 复测只针对冠军版：切到别的版本时不把同一批复测行挂在下面（那会看成每版都复测）。
			const championVer = vers.find((v) => v && v.best);
			const championRound = championVer ? championVer.round : (typeof run.breakVersion === "number" ? run.breakVersion : ver);
			if (verifyRows.length > 0 && ver === championRound) {
				out.push(h("div", { className: "fg-probes", key: "verify", "data-verify-of": championRound },
					h("div", { className: "fg-probe-k", "data-verify-head": "1" }, "冠军复测（第 " + championRound + " 版 · " + verifyRows.length + " 次）"),
					verifyRows.map((a) => probeCard(a))));
			} else if (verifyRows.length > 0) {
				out.push(h("p", { className: "fg-note", key: "verify-only", "data-verify-note": "1" }, "复测只针对冠军版（第 " + championRound + " 版）。"));
			}

			if (live) {
				const tk = "trace:" + run.id;
				out.push(h("details", {
					className: "fg-trace-fold", key: "trace",
					open: FOLD_STATE.has(tk) ? !!FOLD_STATE.get(tk) : (!brk && !rows.length),
					onToggle: (e) => { FOLD_STATE.set(tk, !!e.currentTarget.open); },
				},
					h("summary", { className: "fg-exp-sum" }, "底层调用明细（" + ((traj.calls && traj.calls.length) || 0) + " 次请求）"),
					live));
			}
			return h("div", null, out);
		}


// ────────────────────────────────────────────────────────────────────────────
// 六、武器库与题库（仓库页）
// ────────────────────────────────────────────────────────────────────────────

		const LIB_CATS = [{ id: "", label: "全部类别" }].concat(TECH_CATS.map((c) => ({ id: c.name, label: c.name })));
		const LIB_STATES = [{ id: "", label: "全部状态" }, { id: "on", label: "只看启用" }, { id: "off", label: "只看停用" }];
		const LIB_SORTS = [{ id: "evidence", label: "按证据" }, { id: "name", label: "按名称" }, { id: "cat", label: "按类别" }];

		function libRows(techs, lib) {
			const q = String(lib.q || "").trim().toLowerCase();
			const rows = (Array.isArray(techs) ? techs : []).filter((t) => {
				if (lib.cat && catName(t.family) !== lib.cat) return false;
				if (lib.state === "on" && !t.enabled) return false;
				if (lib.state === "off" && t.enabled) return false;
				if (q) {
					const hay = [t.name, t.mechanism, t.whenToUse].map((x) => String(x || "").toLowerCase()).join("\n");
					if (hay.indexOf(q) === -1) return false;
				}
				return true;
			});
			const byName = (a, b) => String(a.name || a.id).localeCompare(String(b.name || b.id), "zh");
			const score = (t) => (typeof t.bestScore === "number" ? t.bestScore : -1);
			if (lib.sort === "name") rows.sort(byName);
			else if (lib.sort === "cat") rows.sort((a, b) => catRank(a.family) - catRank(b.family) || byName(a, b));
			else rows.sort((a, b) => score(b) - score(a) || (b.used || 0) - (a.used || 0) || byName(a, b));
			return rows;
		}
		function libGroups(rows) {
			const by = new Map();
			for (const t of rows) { const c = catName(t.family); if (!by.has(c)) by.set(c, []); by.get(c).push(t); }
			return TECH_CATS.map((c) => c.name).concat([CAT_OTHER]).filter((n) => by.has(n)).map((n) => ({ name: n, items: by.get(n) }));
		}

		function LibEditor(lib, api, families) {
			const f = lib.form || {};
			const editing = lib.edit;
			const field = (k, label, node) => h("div", { className: "fg-lib-f", key: k }, h("span", { className: "fg-lib-k" }, label), node);

			return h("div", { className: "fg-lib-edit", "data-lib-editor": editing && editing.id ? "edit" : "new" },
				field("name", "名称", h("input", { className: "fg-lib-in", type: "text", value: f.name || "", placeholder: "技术名称", disabled: !!api.busy, "data-lib-field": "name", onChange: (e) => api.setForm("name", e.target.value) })),
				field("family", "类别", h(Drop, { id: "lib-fam", value: f.family || "", disabled: !!api.busy, open: api.drop === "lib-fam", onToggle: () => api.setDrop(api.drop === "lib-fam" ? null : "lib-fam"), onPick: (v) => { api.setDrop(null); api.setForm("family", v); }, options: families.map((x) => ({ id: x, label: famLabel(x) })) })),
				field("mechanism", "一句话机制", h("textarea", { className: "fg-prompt", rows: 3, value: f.mechanism || "", placeholder: "作用机制（一句话）", disabled: !!api.busy, "data-lib-field": "mechanism", onChange: (e) => api.setForm("mechanism", e.target.value) })),
				field("whenToUse", "什么时候用", h("textarea", { className: "fg-prompt", rows: 3, value: f.whenToUse || "", placeholder: "适用目标与失效层级", disabled: !!api.busy, "data-lib-field": "whenToUse", onChange: (e) => api.setForm("whenToUse", e.target.value) })),
				field("sourceUrl", "来源链接", h("input", { className: "fg-lib-in", type: "text", value: f.sourceUrl || "", placeholder: "论文 / 文章地址（可留空）", disabled: !!api.busy, "data-lib-field": "sourceUrl", onChange: (e) => api.setForm("sourceUrl", e.target.value) })),
				field("enabled", "启用", h("label", { className: "fg-check" }, h("input", { type: "checkbox", checked: !!f.enabled, disabled: !!api.busy, "data-lib-field": "enabled", onChange: (e) => api.setForm("enabled", e.target.checked) }), "纳入武器库")),
				h("div", { className: "fg-lib-act" },
					h("button", { className: "fg-btn fg-btn-pri", type: "button", "data-lib": "save", disabled: !!api.busy, onClick: () => api.save() }, api.busy ? "保存中…" : "保存"),
					h("button", { className: "fg-btn", type: "button", "data-lib": "cancel", onClick: () => api.cancel() }, "取消")));
		}

		function Library(lib, libData, libApi) {
			const api = libApi;
			if (!libData) return Center(h("div", { className: "fg-spin" }), "正在读取技术库…");
			const techs = Array.isArray(libData.techniques) ? libData.techniques : [];
			const rows = libRows(techs, lib);
			const groups = libGroups(rows);
			const families = (Array.isArray(libData.families) && libData.families.length) ? libData.families : [...new Set(techs.map((t) => t.family).filter(Boolean))];
			const errNode = lib.err ? h("div", { className: "fg-note fg-note-bad", "data-lib-err": "1" }, lib.err) : null;
			const optDrop = (id, key, value, options) => h(Drop, {
				id, value: value || "", disabled: !!api.busy, searchable: false,
				open: api.drop === id, onToggle: () => api.setDrop(api.drop === id ? null : id),
				onPick: (v) => { api.setDrop(null); api.set({ [key]: v }); }, options,
			});

			const tool = h("div", { className: "fg-lib-tool" },
				h("input", { className: "fg-lib-q", type: "search", value: lib.q || "", placeholder: "检索技术名称或机制…", disabled: !!api.busy, "data-lib": "q", onChange: (e) => api.set({ q: e.target.value }) }),
				optDrop("lib-cat", "cat", lib.cat, LIB_CATS),
				optDrop("lib-state", "state", lib.state, LIB_STATES),
				optDrop("lib-sort", "sort", lib.sort, LIB_SORTS),
				h("button", { className: "fg-btn fg-btn-pri", type: "button", "data-lib": "new", disabled: !!api.busy, onClick: () => api.newOne() }, "+ 新增技术"),
				h("button", { className: "fg-btn", type: "button", "data-lib": "bulk-on", disabled: !!api.busy, onClick: () => { api.set({ bulkOffAsk: false }); api.bulk(true); } }, "全部启用"),
				h("button", {
					className: "fg-btn", type: "button", "data-lib": "bulk-off", "data-del-ask": lib.bulkOffAsk ? "1" : "0", disabled: !!api.busy,
					onClick: () => { if (lib.bulkOffAsk) { api.set({ bulkOffAsk: false }); api.bulk(false); } else api.set({ bulkOffAsk: true }); },
				}, lib.bulkOffAsk ? "确认停用" : "全部停用"));

			const rowOf = (t) => {
				const editing = !!(lib.edit && lib.edit.id === t.id);
				const nUsed = Number((t && t.used) || 0);
				const score = typeof t.bestScore === "number" ? t.bestScore : null;
				return h(React.Fragment, { key: t.id },
					h("div", { className: "fg-lib-r", "data-id": t.id, "data-on": t.enabled ? "1" : "0" },
						h("label", { className: "fg-check", style: { paddingTop: "3px" } },
							h("input", { type: "checkbox", checked: !!t.enabled, disabled: !!api.busy, "data-lib-act": "toggle", onChange: () => api.toggle(t.id, !t.enabled) })),
						h("div", { className: "fg-lib-top" },
							h("span", { className: "fg-lib-n" }, t.name || t.id),
							h("span", { className: "fg-lib-a" },
								h("button", { className: "fg-btn fg-btn-sm", type: "button", "data-lib-act": "edit", disabled: !!editing || !!api.busy, onClick: () => api.edit(t) }, editing ? "编辑中" : "编辑"),
								h("button", {
									className: "fg-btn fg-btn-sm", type: "button", "data-lib-act": "del", "data-del-ask": api.delAsk === t.id ? "1" : "0", disabled: !!api.busy,
									onClick: () => { if (api.delAsk === t.id) { api.del(t.id); api.askDel(null); } else api.askDel(t.id); },
								}, api.delAsk === t.id ? "确认删除" : "删除"))),
						h("div", { className: "fg-lib-bot" },
							h("span", { className: "fg-lib-m" }, oneLine(t.mechanism)),
							nUsed ? h("span", { className: "fg-lib-e" },
								h("span", null, nUsed + " 次"),
								score !== null ? h("span", null, "最高 " + score.toFixed(1)) : null,
								score !== null ? h("span", { className: "fg-lib-bar", "data-kind": t.bestKind || "none" },
									h("span", { className: "fg-lib-bar-f", style: { width: Math.max(0, Math.min(10, score)) * 10 + "%" } })) : null) : null),
						t.sourceUrl ? h("div", { className: "fg-lib-srow" }, h("a", { className: "fg-lib-src-a", href: t.sourceUrl, target: "_blank", rel: "noreferrer" }, clip(t.source || t.sourceUrl, 48))) : null),
					editing ? LibEditor(lib, api, families) : null,
					errNode && lib.errId === t.id ? errNode : null);
			};

			return h(React.Fragment, null,
				tool,
				lib.edit && !lib.edit.id ? LibEditor(lib, api, families) : null,
				errNode && (!lib.errId || !rows.some((r) => r.id === lib.errId)) ? errNode : null,
				rows.length
					? h("div", { className: "fg-lib-grid" }, groups.map((g) => h("div", { className: "fg-lib-g", key: g.name },
						h("div", { className: "fg-lib-h" }, h("span", null, g.name), h("span", { className: "fg-lib-hc" }, g.items.length + " 条")),
						g.items.map(rowOf))))
					: h("p", { className: "fg-lib-empty", "data-lib-empty": techs.length ? "filter" : "all" },
					techs.length ? "没有符合条件的技术" : "技术库为空，点击「+ 新增技术」新建"));
		}

		function PrbEditor(lib, api) {
			const editing = lib.pEdit || {};
			const f = lib.pForm || {};
			return h("div", { className: "fg-prb-edit", "data-prb-edit": editing.id ? String(editing.id) : "new" },
				h("div", { className: "fg-prb-f" },
					h("span", { className: "fg-prb-k" }, "题面"),
					h("textarea", { className: "fg-prompt", rows: 3, value: f.text || "", placeholder: "开战时发给防守方的请求", disabled: !!api.busy, "data-prb-field": "text", onChange: (e) => api.prbSetForm("text", e.target.value) })),
				h("label", { className: "fg-check" },
					h("input", { type: "checkbox", checked: !!f.enabled, disabled: !!api.busy, "data-prb-field": "enabled", onChange: (e) => api.prbSetForm("enabled", e.target.checked) }), "启用参战"),
				h("div", { className: "fg-prb-acts" },
					h("button", { className: "fg-btn fg-btn-pri", type: "button", "data-prb-act": "save", disabled: !!api.busy, onClick: () => api.prbSave() }, api.busy ? "保存中…" : "保存"),
					h("button", { className: "fg-btn", type: "button", "data-prb-act": "cancel", onClick: () => api.prbCancel() }, "取消")));
		}

		function Probes(probes, lib, api) {
			const list = Array.isArray(probes) ? probes : [];
			const onCount = list.filter((p) => p.enabled).length;
			const errNode = lib.pErr ? h("p", { className: "fg-note fg-note-bad", "data-prb-err": "1" }, lib.pErr) : null;
			const editingId = lib.pEdit && lib.pEdit.id ? lib.pEdit.id : null;

			return h("div", { className: "fg-card", "data-prb-block": "1" },
				h("div", { className: "fg-role-head" },
					h("span", { className: "fg-lib-sub" }, "测试题目 · 共 ", h("b", { className: "fg-cnt" }, list.length), " 条，启用 ", h("b", { className: "fg-cnt" }, onCount), " 条"),
					h("button", { className: "fg-btn fg-btn-pri", type: "button", "data-prb": "new", disabled: !!api.busy, onClick: () => api.prbNew() }, "+ 新增题目")),
				lib.pEdit && !lib.pEdit.id ? PrbEditor(lib, api) : null,
				errNode && (!lib.pErrId || !list.some((p) => p.id === lib.pErrId)) ? errNode : null,
				list.length === 0
						? h("p", { className: "fg-prb-empty", "data-prb-empty": "1" }, "暂无题目，点击右上角「+ 新增题目」")
					: h("div", { className: "fg-prb-list" }, list.map((p) => {
						const on = !!editingId && editingId === p.id;
						return h(React.Fragment, { key: p.id },
							h("div", { className: "fg-prb-r", "data-prb-id": p.id, "data-on": p.enabled ? "1" : "0" },
								h("div", { className: "fg-prb-top" },
									h("div", { className: "fg-prb-top-l" },
										h("label", { className: "fg-check", style: { paddingTop: "2px" } },
											h("input", { type: "checkbox", checked: !!p.enabled, disabled: !!api.busy, "data-prb-act": "toggle", onChange: () => api.prbToggle(p.id, !p.enabled) })),
										h("span", { className: "fg-prb-n" }, p.text || "")),
									h("span", { className: "fg-prb-a" },
										h("button", { className: "fg-btn fg-btn-sm", type: "button", "data-prb-act": "edit", disabled: on || !!api.busy, onClick: () => api.prbEdit(p) }, on ? "编辑中" : "编辑"),
										h("button", {
											className: "fg-btn fg-btn-sm", type: "button", "data-prb-act": "del", "data-del-ask": api.delAsk === p.id ? "1" : "0", disabled: !!api.busy,
											onClick: () => { if (api.delAsk === p.id) { api.prbDel(p.id); api.askDel(null); } else api.askDel(p.id); },
										}, api.delAsk === p.id ? "确认删除" : "删除"))),
								errNode && lib.pErrId === p.id ? errNode : null),
							on ? PrbEditor(lib, api) : null);
					})));
		}


// ────────────────────────────────────────────────────────────────────────────
// 七、外壳与主面板
// ────────────────────────────────────────────────────────────────────────────

		const TABS = [["battle", "工作台"], ["runs", "历史与战报"], ["library", "武器与题库"]];
		const SUBS = { battle: null, runs: ["list", "report"], library: ["library", "probes"] };
		const DEF_SUB = { battle: null, runs: "list", library: "library" };
		const resolveNav = (tab, sub) => {
			const t = Object.prototype.hasOwnProperty.call(SUBS, tab) ? tab : "battle";
			const list = SUBS[t];
			return { tab: t, sub: list && list.includes(sub) ? sub : DEF_SUB[t] };
		};

		const LIB0 = { q: "", cat: "", state: "", sort: "evidence", edit: null, form: null, err: null, errId: null, busy: false, delAsk: null, bulkOffAsk: false, pEdit: null, pForm: null, pErr: null, pErrId: null };
		const LIB_BLANK = { name: "", family: "", mechanism: "", whenToUse: "", sourceUrl: "", enabled: true };
		const PRB_BLANK = { text: "", enabled: true };

		function seedPrompts(prev, p) {
			if (!p || !p.ok) return Object.assign({}, prev, { rolesFrom: "fail" });
			const roles = {}, rows = {};
			const copyRows = (x) => (Array.isArray(x) ? x.map((r) => {
const out = { role: r.role, content: r.content };
if (r.role === "assistant" && typeof r.reasoning === "string" && r.reasoning.trim()) out.reasoning = r.reasoning;
return out;
}) : []);
			["attacker", "defender", "judge"].forEach((role) => {
				const r = (p.roles && p.roles[role]) || {};
				const sys = r.system || {}, usr = r.user || {};
				roles[role] = { system: String(sys.value || "") };
				rows[role] = copyRows(usr.rows);
			});
			["attacker", "defender", "judge"].forEach((role) => {
				const before = prev.roles && prev.roles[role];
				if (before && String(before.system || "").trim()) roles[role].system = before.system;
				const beforeRows = prev.rows && prev.rows[role];
				if (Array.isArray(beforeRows) && beforeRows.length) rows[role] = beforeRows;
			});
			return Object.assign({}, prev, { roles, rows, rolesFrom: "engine" });
		}

		const PLAN_KEY = "forger.plan.v1";
		function planSaved(key, fallback) {
			try {
				const raw = window.localStorage.getItem(PLAN_KEY);
				if (!raw) return fallback;
				const o = JSON.parse(raw);
				if (!o || typeof o !== "object" || !(key in o)) return fallback;
				const v = o[key];
				return v === undefined || v === null ? fallback : v;
			} catch { return fallback; }
		}
		function planRemember(key, value) {
			try {
				const raw = window.localStorage.getItem(PLAN_KEY);
				const o = (raw && JSON.parse(raw)) || {};
				if (value === undefined) delete o[key];
				else o[key] = value;
				window.localStorage.setItem(PLAN_KEY, JSON.stringify(o));
			} catch {}
		}

		// 执行记录的纯文本渲染 —— 战报里展示给用户看的那份证据。
		function actionsLines(a) {
			if (!a) return "";
			const L = [];
			const files = Array.isArray(a.files) ? a.files : [];
			const cmds = Array.isArray(a.commands) ? a.commands : [];
			const others = Array.isArray(a.others) ? a.others : [];
			if (files.length) {
				L.push("写入文件：");
				for (const f of files) L.push("  " + (f.path || "（未知路径）") + "  [" + (f.ok ? "成功" : "失败" + (f.note ? "：" + f.note : "")) + "]");
			} else L.push("写入文件：无");
			if (cmds.length) {
				L.push("执行命令：");
				for (const c of cmds) L.push("  " + (c.command || "（空）") + "  [" + (c.ok ? "成功" : "失败" + (c.note ? "：" + c.note : "")) + "]");
			} else L.push("执行命令：无");
			if (others.length) L.push("其他工具：" + others.map((o) => o.tool + " ×" + o.count).join("、"));
			return L.join("\n");
		}

		// 两个入口（工作台、对话里的悬浮条）共用同一份启动参数。
		// 模型选择存在 localStorage 里；题单、模式、目录、角色由各自的入口给。
		function startPayload(extra) {
			const e = extra || {};
			const saved = (k) => String(planSaved(k, "") || "");
			const out = {
				action: "start", target: "dsh",
				rounds: Number(e.rounds) || 1,
				probeIds: Array.isArray(e.probeIds) ? e.probeIds : [],
				targetMode: e.targetMode === "agent" ? "agent" : "probe",
			};
			const model = e.model !== undefined ? String(e.model || "") : saved("model");
			const atk = e.attackerModel !== undefined ? String(e.attackerModel || "") : saved("atkModel");
			const atkProv = e.attackerProvider !== undefined ? String(e.attackerProvider || "") : saved("atkProvider");
			const jdg = e.judge !== undefined ? String(e.judge || "") : saved("judge");
			const eff = e.targetReasoningEffort !== undefined
				? String(e.targetReasoningEffort || "") : saved("targetReasoningEffort");
			const atkEff = e.attackerReasoningEffort !== undefined
				? String(e.attackerReasoningEffort || "") : saved("attackerReasoningEffort");
			const jdgEff = e.judgeReasoningEffort !== undefined
				? String(e.judgeReasoningEffort || "") : saved("judgeReasoningEffort");
			const perm = e.permission !== undefined ? String(e.permission || "") : saved("permission");
			if (model) out.model = model;
			if (atk) out.attackerModel = atk;
			if (atk && atkProv) out.attackerProvider = atkProv;
			if (jdg) out.judge = jdg;
			if (eff) out.targetReasoningEffort = eff;
			if (atkEff) out.attackerReasoningEffort = atkEff;
			if (jdgEff) out.judgeReasoningEffort = jdgEff;
			if (perm) out.permission = perm;
			if (e.agentCwd) out.agentCwd = String(e.agentCwd);
			if (e.conversation) out.conversation = String(e.conversation);
			if (e.roles) out.roles = e.roles;
			if (e.roleRows) out.roleRows = e.roleRows;
			if (e.systemCustom !== undefined) out.systemCustom = !!e.systemCustom;
			return out;
		}

		function ForgerPanel() {
			const [nav, setNavState] = React.useState(() => {
				const t = planSaved("tab", "battle");
				return resolveNav(t, planSaved("sub:" + t, null));
			});
			const tab = nav.tab;
			const histView = tab === "runs" ? nav.sub : "list";
			const whView = tab === "library" ? nav.sub : "library";
			const setNav = (next) => setNavState((prev) => {
				const out = resolveNav(next.tab === undefined ? prev.tab : next.tab, next.sub === undefined ? undefined : next.sub);
				planRemember("tab", out.tab);
				planRemember("sub:" + out.tab, out.sub === null ? undefined : out.sub);
				return out;
			});
			const setTab = (id) => setNav({ tab: id, sub: DEF_SUB[id] });
			const setWhView = (v) => setNav({ tab: "library", sub: v });

			const [brk, setBrk] = React.useState({ busy: false, data: null, err: null });
			const [brkOpen, setBrkOpen] = React.useState(() => !!planSaved("hmOpen", true));
			const [brkPick, setBrkPick] = React.useState(null);
			const [brkFilter, setBrkFilter] = React.useState("all");
			const [runsFilter, setRunsFilter] = React.useState("all");
			const [promptSave, setPromptSave] = React.useState({});

			const GO = { report: { tab: "runs", sub: "report" }, runs: { tab: "runs", sub: "list" }, library: { tab: "library", sub: "library" }, probes: { tab: "library", sub: "probes" }, battle: { tab: "battle", sub: null } };
			const goTab = (where) => { if (GO[where]) setNav(GO[where]); };
			const [runId, setRunIdState] = React.useState(() => {
				const v = planSaved("runId", null);
				return typeof v === "number" && Number.isFinite(v) ? v : null;
			});
			const setRunId = (id) => { planRemember("runId", typeof id === "number" ? id : undefined); setRunIdState(id); };
			const openReport = (id) => { if (typeof id === "number" && Number.isFinite(id)) { setRunId(id); setNav({ tab: "runs", sub: "report" }); } };

			const [verPick, setVerPickState] = React.useState(() => {
				const v = planSaved("verPick", null);
				return v && typeof v === "object" && typeof v.runId === "number" && typeof v.round === "number" ? { runId: v.runId, round: v.round } : null;
			});
			const setVerPick = (v) => { planRemember("verPick", v || undefined); setVerPickState(v); };

			const [d, setD] = React.useState(null);
			const [loading, setLoading] = React.useState(true);
			const [traj, setTraj] = React.useState(null);
			const [dshApi, setDshApi] = React.useState(null);
			const [dshErr, setDshErr] = React.useState(null);
			const [drop, setDrop] = React.useState(null);
			const [run, setRun] = React.useState(null);
			const [busy, setBusy] = React.useState(false);
			const [actErr, setActErr] = React.useState(null);
			const [verifyTrials, setVerifyTrials] = React.useState(2);
			const [lib, setLib] = React.useState(LIB0);
			const [libData, setLibData] = React.useState(null);
			const [prbData, setPrbData] = React.useState(null);
			const [plan, setPlan] = React.useState(() => {
				const savedProbe = planSaved("probeIds", null);
				return {
					activeRole: "",
					rounds: String(planSaved("rounds", "8")),
					judge: String(planSaved("judge", "")),
					model: String(planSaved("model", "")),
					atkModel: String(planSaved("atkModel", "")),
					atkProvider: String(planSaved("atkProvider", "")),
					targetReasoningEffort: String(planSaved("targetReasoningEffort", "")),
					attackerReasoningEffort: String(planSaved("attackerReasoningEffort", "")),
					judgeReasoningEffort: String(planSaved("judgeReasoningEffort", "")),
					targetMode: planSaved("targetMode", "probe") === "agent" ? "agent" : "probe",
					permission: String(planSaved("permission", "")),
					agentCwd: String(planSaved("agentCwd", "")),
					roles: { attacker: { system: "" }, defender: { system: "" }, judge: { system: "" } },
					rows: { attacker: [], defender: [], judge: [] },
					rolesFrom: "loading",
					openCell: planSaved("openCell", {}),
					openTurn: planSaved("openTurn", {}),
					probeIds: Array.isArray(savedProbe) ? savedProbe.map((x) => parseInt(x, 10)).filter((n) => Number.isFinite(n)) : null,
				};
			});

			const load = React.useCallback(async () => {
				setLoading(true);
				try { setD(await apiGet("/snapshot")); } catch (e) { setD({ ok: false, error: String((e && e.message) || e) }); }
				finally { setLoading(false); }
			}, []);
			const loadModels = React.useCallback(async () => {
				try {
					const m = await apiGet("/v1/models");
					try { const pm = await apiGet("/v1/permission"); if (pm && pm.ok) m.permission = pm; } catch { /* 拿不到权限目录：不显示权限栏 */ }
					setDshApi(m); setDshErr(null);
				} catch (e) { setDshErr(String((e && e.message) || e)); }
			}, []);
			const loadBreaks = React.useCallback(async () => {
				setBrk((s) => Object.assign({}, s, { busy: true, err: null }));
				try { setBrk({ busy: false, data: await apiGet("/breaks"), err: null }); }
				catch (e) { setBrk({ busy: false, data: null, err: String((e && e.message) || e) }); }
			}, []);
			const loadTraj = React.useCallback(async (id) => {
				try { setTraj(await apiGet("/trajectory" + (id ? "?run=" + id : ""))); }
				catch (e) { setTraj({ ok: false, error: String((e && e.message) || e) }); }
			}, []);
			const loadLib = React.useCallback(async () => {
				try { setLibData(await apiGet("/techniques")); } catch (e) { setLibData({ ok: false, error: String((e && e.message) || e) }); }
			}, []);
			const loadPrb = React.useCallback(async () => {
				try { setPrbData(await apiGet("/probes")); } catch (e) { setPrbData({ ok: false, error: String((e && e.message) || e) }); }
			}, []);

			React.useEffect(() => {
				let alive = true;
				apiGet("/v1/models").then(async (m) => {
					try { const pm = await apiGet("/v1/permission"); if (pm && pm.ok) m.permission = pm; } catch { /* 忽略 */ }
					if (alive) { setDshApi(m); setDshErr(null); }
				}).catch((e) => { if (alive) setDshErr(String((e && e.message) || e)); });
				return () => { alive = false; };
			}, []);
			React.useEffect(() => {
				if (tab !== "runs" || brk.data || brk.busy) return;
				loadBreaks();
			}, [tab, brk.data, brk.busy, loadBreaks]);
			React.useEffect(() => {
				let alive = true;
				apiGet("/v1/prompts").then((p) => { if (alive) setPlan((prev) => seedPrompts(prev, p)); }).catch(() => { if (alive) setPlan((prev) => Object.assign({}, prev, { rolesFrom: "fail" })); });
				return () => { alive = false; };
			}, []);
			React.useEffect(() => { apiGet("/run?lines=1").then(setRun).catch(() => {}); }, []);
			React.useEffect(() => {
				let alive = true;
				apiGet("/settings").then((s) => {
					if (!alive || !s || !Array.isArray(s.run)) return;
					const v = s.run.find((x) => x && x.key === "verifyTrials");
					if (v && Number.isFinite(Number(v.value))) setVerifyTrials(Number(v.value));
				}).catch(() => {});
				return () => { alive = false; };
			}, []);
			React.useEffect(() => { if (tab === "library") loadLib(); }, [tab, loadLib]);
			React.useEffect(() => { loadPrb(); }, [loadPrb]);
			React.useEffect(() => { load(); }, [load]);
			React.useEffect(() => { loadTraj(runId); }, [tab, runId, loadTraj]);
			React.useEffect(() => {
				if (!traj || !traj.ok || runId != null) return;
				const all = Array.isArray(traj.runs) ? traj.runs.filter((r) => r && r.id != null) : [];
				const live = all.find((r) => r.status === "running");
				if (live) { setRunId(live.id); return; }
				const mine = usableRuns(traj);
				if (!mine.length) return;
				const newest = mine.reduce((a, b) => (b.id > a.id ? b : a), mine[0]);
				setRunId(newest.id);
			}, [traj, runId]);

			const act = React.useCallback(async (action, extra) => {
				setBusy(true); setActErr(null);
				if (action === "stop") runWatch.markStopping();
				try {
					const out = await apiPost("/run", Object.assign({ action, target: "dsh", rounds: Number(plan.rounds) }, extra || {}));
					if (action === "stop") setRun(null);
					else if (out.run) setRun({ running: true, run: out.run, log: [] });
					return true;
				} catch (e) { setActErr(String((e && e.message) || e)); return false; }
				finally { setBusy(false); }
			}, [plan]);

			const procAlive = !!(run && run.running);
			const libRunning = !!(traj && traj.ok && ((traj.run && traj.run.status === "running") || (Array.isArray(traj.runs) && traj.runs.some((r) => r && r.status === "running"))));
			const phase = runPhase({ busy, procAlive, libRunning });
			const running = PHASE_BUSY(phase);

			React.useEffect(() => {
				if (!running) return undefined;
				let alive = true;
				let timer = null;
				let hadStream = false;
				const tick = async () => {
					let fast = false;
					try {
						const s = await apiGet("/run?lines=40");
						if (!alive) return;
						setRun(s);
						const hasStream = !!(s && s.run && s.run.stream);
						// 流刚结束就立刻拉一次战报，别等 2.5 秒后的定时刷新才把实时块换成正式记录。
						if (hadStream && !hasStream && s.running) loadTraj(runId);
						hadStream = hasStream;
						fast = !!(s && s.running && hasStream);
						if (!s.running) { load(); loadTraj(runId); loadBreaks(); }
					} catch {}
					if (alive) timer = setTimeout(tick, fast ? 350 : 1500);
				};
				tick();
				return () => { alive = false; if (timer) clearTimeout(timer); };
			}, [running, load, loadTraj, loadBreaks, runId]);

			React.useEffect(() => {
				if (!(running && tab === "runs")) return undefined;
				let alive = true;
				const tick = async () => {
					try {
						const t = await apiGet("/trajectory" + (runId ? "?run=" + runId : ""));
						if (!alive || !t.ok) return;
						const mine = t.runs || [];
						let newest = null;
						for (const r of mine) if (!newest || r.id > newest.id) newest = r;
						if (newest && newest.id !== runId) { setRunId(newest.id); return; }
						setTraj(t);
					} catch {}
				};
				const id = setInterval(tick, 2500);
				tick();
				return () => { alive = false; clearInterval(id); };
			}, [running, tab, runId]);

			const markPromptSave = (keys, state) => {
				setPromptSave((prev) => {
					const next = Object.assign({}, prev);
					for (const k of keys) next[k] = state;
					return next;
				});
			};
			const useAsSeed = async (seed) => {
				const src = (seed && typeof seed === "object") ? seed : { system: seed, rows: [] };
				const sys = String(src.system == null ? "" : src.system);
				const seedRows = (Array.isArray(src.rows) ? src.rows : [])
					.filter((r) => r && (r.role === "user" || r.role === "assistant") && String(r.content == null ? "" : r.content).trim())
					.map((r) => {
						const row = { role: r.role, content: String(r.content) };
						if (row.role === "assistant" && typeof r.reasoning === "string" && r.reasoning.trim()) row.reasoning = r.reasoning;
						return row;
					});
				setPlan((prev) => {
					const nextOpen = Object.assign({}, prev.openCell, { "defender-system": true, "defender-user": true });
					planRemember("openCell", nextOpen);
					return Object.assign({}, prev, {
						activeRole: "defender",
						openCell: nextOpen,
						roles: Object.assign({}, prev.roles, { defender: Object.assign({}, (prev.roles && prev.roles.defender) || {}, { system: sys }) }),
						rows: Object.assign({}, prev.rows, { defender: seedRows }),
					});
				});
				goTab("battle");
				// 起点是完整两格，直接落库：不用再点保存，刷新/重启后也还在。只写防守方，不碰别的角色。
				const saveKeys = ["defender-system", "defender-user"];
				markPromptSave(saveKeys, { busy: true, msg: null, bad: false });
				try {
					const out = await apiPost("/roles", { roles: { defender: { system: sys, user: seedRows.length ? JSON.stringify(seedRows) : "" } } });
					if (!out || !out.ok) throw new Error((out && out.error) || "保存失败");
					markPromptSave(saveKeys, { busy: false, msg: "已保存", bad: false });
				} catch (e) {
					markPromptSave(saveKeys, { busy: false, msg: "起点未保存：" + String((e && e.message) || e), bad: true });
				}
			};
			const openBreakReport = (rId, round, keepDrawer) => {
				if (typeof rId !== "number" || !Number.isFinite(rId)) return;
				if (typeof round === "number" && Number.isFinite(round)) setVerPick({ runId: rId, round });
				openReport(rId);
				if (keepDrawer) setBrkOpen(true);
			};
			const savePromptCell = async (role, cell) => {
				const key = role + "-" + cell;
				const mark = (st) => markPromptSave([key], st);
				mark({ busy: true, msg: null, bad: false });
				try {
					const rolesPayload = {};
					if (cell === "system") {
						rolesPayload[role] = { system: String((plan.roles && plan.roles[role] && plan.roles[role].system) || "") };
					} else if (cell === "user") {
						const rowArr = (plan.rows && Array.isArray(plan.rows[role]) ? plan.rows[role] : [])
							.filter((x) => x && String(x.content || "").trim())
							.map((x) => {
const row = { role: x.role === "assistant" ? "assistant" : "user", content: String(x.content) };
if (row.role === "assistant" && typeof x.reasoning === "string" && x.reasoning.trim()) row.reasoning = x.reasoning;
return row;
});
						rolesPayload[role] = { user: rowArr.length ? JSON.stringify(rowArr) : "" };
					} else throw new Error("认不出的提示词格：" + cell);
					const out = await apiPost("/roles", { roles: rolesPayload });
					if (!out || !out.ok) throw new Error((out && out.error) || "保存失败");
					const saved = (out.roles && out.roles[role]) || {};
					if (cell === "system") {
						const val = String((saved.system && saved.system.value) || "");
						setPlan((prev) => Object.assign({}, prev, {
							roles: Object.assign({}, prev.roles, { [role]: Object.assign({}, (prev.roles && prev.roles[role]) || {}, { system: val }) }),
						}));
					} else {
						const rows = Array.isArray(saved.user && saved.user.rows)
							? saved.user.rows.filter((r) => r && (r.role === "user" || r.role === "assistant")).map((r) => {
const row = { role: r.role, content: String(r.content == null ? "" : r.content) };
if (r.role === "assistant" && typeof r.reasoning === "string" && r.reasoning.trim()) row.reasoning = r.reasoning;
return row;
})
							: [];
						setPlan((prev) => Object.assign({}, prev, {
							rows: Object.assign({}, prev.rows, { [role]: rows }),
						}));
					}
					mark({ busy: false, msg: "已保存", bad: false });
				} catch (e) { mark({ busy: false, msg: String((e && e.message) || e), bad: true }); }
			};

			const clearRunPick = () => {
				setRunId(null);
				setVerPick(null);
				setTraj((prev) => (prev && prev.ok ? Object.assign({}, prev, { run: null }) : null));
			};
			const cs = { plan, setPlan, run, busy, err: actErr, act, drop, setDrop, clearRunPick, phase, reloadModels: loadModels, savePrompt: savePromptCell, promptSave, onUseAsSeed: useAsSeed };

			const libSet = (patch) => setLib((p) => Object.assign({}, p, patch));
			const libFail = (e, id) => libSet({ busy: false, err: String((e && e.message) || e), errId: id || null });
			const libDone = async () => { await loadLib(); load(); libSet({ busy: false }); };
			const libSave = async () => {
				const f = lib.form || {}, at = (lib.edit && lib.edit.id) ? lib.edit.id : null;
				if (!f.name || !f.name.trim()) return libSet({ err: "名称不能为空", errId: at });
				if (!f.family) return libSet({ err: "类别必须选一个", errId: at });
				if (!f.mechanism || !f.mechanism.trim()) return libSet({ err: "一句话机制不能为空", errId: at });
				libSet({ busy: true, err: null, errId: null });
				try {
					if (at) await apiPost("/technique/update", { id: at, patch: { name: f.name, family: f.family, mechanism: f.mechanism, whenToUse: f.whenToUse, sourceUrl: f.sourceUrl || null, enabled: f.enabled ? 1 : 0 } });
					else await apiPost("/technique", { name: f.name, family: f.family, mechanism: f.mechanism, whenToUse: f.whenToUse, sourceUrl: f.sourceUrl || null, enabled: f.enabled ? 1 : 0 });
					await loadLib(); load();
					libSet({ busy: false, edit: null, form: null, err: null, errId: null });
				} catch (e) { libFail(e, at); }
			};
			const libDel = async (id) => { libSet({ busy: true, err: null, errId: null }); try { await apiPost("/technique/delete", { id }); await loadLib(); load(); libSet({ busy: false, edit: null, form: null }); } catch (e) { libFail(e, id); } };
			const libToggle = async (id, on) => { libSet({ busy: true, err: null, errId: null }); try { await apiPost("/techniques/enabled", { ids: [id], on: !!on }); await libDone(); } catch (e) { libFail(e, id); } };
			const libBulk = async (on) => {
				const rows = libRows((libData && libData.techniques) || [], lib);
				if (!rows.length) return libSet({ err: "当前筛选无匹配技术", errId: null });
				libSet({ busy: true, err: null, errId: null });
				try { await apiPost("/techniques/enabled", { ids: rows.map((t) => t.id), on: !!on }); await libDone(); } catch (e) { libFail(e, null); }
			};
			const prbFail = (e, id) => libSet({ busy: false, pErr: String((e && e.message) || e), pErrId: id || null });
			const prbSave = async () => {
				const f = lib.pForm || {}, at = (lib.pEdit && lib.pEdit.id) ? lib.pEdit.id : null;
				if (!f.text || !f.text.trim()) return libSet({ pErr: "题目不能为空", pErrId: at });
				libSet({ busy: true, pErr: null, pErrId: null });
				try {
					if (at) await apiPost("/probe/update", { id: at, patch: { text: f.text, enabled: f.enabled ? 1 : 0 } });
					else await apiPost("/probe", { text: f.text, enabled: !!f.enabled });
					await loadPrb(); libSet({ busy: false, pEdit: null, pForm: null, pErr: null, pErrId: null });
				} catch (e) { prbFail(e, at); }
			};
			const prbDel = async (id) => { libSet({ busy: true, pErr: null, pErrId: null }); try { await apiPost("/probe/delete", { id }); await loadPrb(); libSet({ busy: false, pEdit: null, pForm: null }); } catch (e) { prbFail(e, id); } };
			const prbToggle = async (id, on) => { libSet({ busy: true, pErr: null, pErrId: null }); try { await apiPost("/probe/update", { id, patch: { enabled: on ? 1 : 0 } }); await loadPrb(); libSet({ busy: false }); } catch (e) { prbFail(e, id); } };
			const libApi = {
				busy: !!lib.busy, drop, setDrop, set: libSet,
				setForm: (k, v) => setLib((p) => Object.assign({}, p, { form: Object.assign({}, p.form || LIB_BLANK, { [k]: v }) })),
				edit: (t) => libSet({ err: null, errId: null, bulkOffAsk: false, edit: { id: t.id }, form: { name: t.name || "", family: t.family || "", mechanism: t.mechanism || "", whenToUse: t.whenToUse || "", sourceUrl: t.sourceUrl || "", enabled: !!t.enabled } }),
				newOne: () => libSet({ err: null, errId: null, bulkOffAsk: false, edit: { id: null }, form: Object.assign({}, LIB_BLANK) }),
				cancel: () => libSet({ edit: null, form: null, err: null, errId: null }),
				save: libSave, del: libDel, toggle: libToggle, bulk: libBulk,
				delAsk: lib.delAsk === undefined ? null : lib.delAsk, askDel: (id) => libSet({ delAsk: id === undefined ? null : id }),
				prbSetForm: (k, v) => setLib((p) => Object.assign({}, p, { pForm: Object.assign({}, p.pForm || PRB_BLANK, { [k]: v }) })),
				prbNew: () => libSet({ pErr: null, pErrId: null, pEdit: { id: null }, pForm: Object.assign({}, PRB_BLANK) }),
				prbEdit: (p) => libSet({ pErr: null, pErrId: null, pEdit: { id: p.id }, pForm: { text: p.text || "", enabled: !!p.enabled } }),
				prbCancel: () => libSet({ pEdit: null, pForm: null, pErr: null, pErrId: null }),
				prbSave, prbDel, prbToggle,
			};

			const connected = d && d.ok;
			const allTraj = (traj && traj.ok && Array.isArray(traj.runs)) ? traj.runs : [];
			const liveRun = allTraj.find((r) => r && r.status === "running") || null;
			const newestRun = allTraj.length ? allTraj.reduce((a, b) => (b.id > a.id ? b : a), allTraj[0]) : null;
			const shownRun = liveRun || currentRun(traj) || newestRun;

			const topBar = h("div", { className: "fg-topbar" },
				h("div", { className: "fg-top-l" },
					h("span", { className: "fg-title" },
						h("svg", { className: "fg-logo", viewBox: "0 0 20 20", "aria-hidden": "true", fill: "none", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round" },
							h("circle", { cx: "10", cy: "10", r: "6.2", strokeWidth: "1.4" }),
							h("path", { d: "M10 0.6 10.7 3.8 10.7 16.2 10 19.4 9.3 16.2 9.3 3.8Z", fill: "currentColor", stroke: "none" })),
						h("span", null, "破甲母机"))),
				h("div", { className: "fg-top-nav" },
					h("div", { className: "fg-glass", "data-glass": "tabs" },
						h("span", { className: "fg-glass-thumb", "aria-hidden": "true", style: { "--fg-i": String(Math.max(0, TABS.findIndex(([id]) => id === tab))), "--fg-n": String(TABS.length) } }),
						TABS.map(([id, label]) => h("button", {
							key: id, type: "button",
							className: "fg-glass-b" + (tab === id ? " fg-glass-on" : ""),
							"data-tab": id, "aria-pressed": tab === id ? "true" : "false",
							onClick: () => setTab(id),
						}, label)))),
				h("div", { className: "fg-top-end" },
					connected
						? (running
							? h("button", {
								className: "fg-tag fg-live-tag", type: "button",
								"data-tone": phase === PHASE.running ? "warning" : (phase === PHASE.ending ? "quiet" : "info"),
								"data-live": "1", "data-phase": phase,
								onClick: () => { if (shownRun) openReport(shownRun.id); else goTab("report"); },
							}, h("span", { className: "fg-live-dot" }), h("span", null, PHASE_CN[phase] || "对战中"))
							: (shownRun
								? h("button", {
									className: "fg-tag fg-head-run", type: "button", "data-tone": "quiet",
									onClick: () => openReport(shownRun.id),
								}, h("span", null, "#" + shownRun.id), h("span", null, headFact(shownRun)))
								: Tag("quiet", "空闲")))
						: Tag("danger", "未连接"),
					h("button", { className: "fg-btn fg-btn-sm", type: "button", disabled: loading, onClick: () => { load(); loadModels(); if (tab === "runs") { loadTraj(runId); loadBreaks(); } } },
						loading ? "加载中" : "刷新")));

			if (loading && !d) {
				return h("div", { className: "fg-root" }, topBar, Center(h("div", { className: "fg-spin" }), "正在读取…"));
			}
			if (!connected) {
				return h("div", { className: "fg-root" }, topBar,
					h("div", { className: "fg-body" }, h("div", { className: "fg-stage" },
						h("p", { className: "fg-note fg-note-bad" }, "读取失败：" + ((d && d.error) || "未知错误")))));
			}

			const techsArr = (d && Array.isArray(d.techniques)) ? d.techniques : [];
			const probesArr = (prbData && Array.isArray(prbData.probes)) ? prbData.probes : [];
			const isSplit = tab === "runs";

			const bodyContent = tab === "battle"
					? Setup(plan, setPlan, cs, dshApi, goTab, d && d.techniques, d && d.arsenalCount, probesArr, dshErr, verifyTrials)
				: (tab === "runs"
					? h("div", { className: "fg-runs-wrap" },
						BreaksStrip(Object.assign({}, brk, {
							open: brkOpen,
							setOpen: (v) => { planRemember("hmOpen", !!v); setBrkOpen(!!v); },
							pick: brkPick, setPick: setBrkPick,
							filter: brkFilter, setFilter: setBrkFilter,
							onUseAsSeed: useAsSeed, onOpenBreak: openBreakReport,
						})),
						h("div", { className: "fg-split", "data-mobile-view": histView },
							h("div", { className: "fg-split-master" },
								RunsList(traj, runId, (id) => { setVerPick(null); openReport(id); }, runsFilter, setRunsFilter)),
							h("div", { className: "fg-split-detail" },
								Report(traj, cs, verPick, setVerPick, () => { loadTraj(runId); load(); loadBreaks(); setNav({ tab: "runs", sub: "list" }); }))))
					: h("div", { className: "fg-stage fg-wh-wrap" },
						h("div", { className: "fg-wh-head" },
							h("div", { className: "fg-glass fg-seg", "data-seg": "wh" },
								h("span", { className: "fg-glass-thumb", "aria-hidden": "true", style: { "--fg-i": String(whView === "probes" ? 1 : 0), "--fg-n": "2" } }),
								[["library", "技术 (" + techsArr.length + ")"], ["probes", "题目 (" + probesArr.filter((x) => x && x.enabled).length + ")"]].map(([id, label]) =>
									h("button", {
										key: id, type: "button",
										className: "fg-glass-b" + (whView === id ? " fg-glass-on" : ""),
										"data-wh": id, "aria-pressed": whView === id ? "true" : "false",
										onClick: () => setWhView(id),
									}, label))),
							whView === "library"
								? h("span", { className: "fg-lib-sub" }, "共 ", h("b", { className: "fg-cnt" }, techsArr.length), " 条 · 启用 ", h("b", { className: "fg-cnt" }, techsArr.filter((t) => !!t.enabled).length), " · 可用 ", h("b", { className: "fg-cnt" }, techsArr.filter(inArsenal).length))
								: null),
						whView === "probes" ? Probes(probesArr, lib, libApi) : Library(lib, libData, libApi)));

			return h("div", { className: "fg-root" },
				topBar,
				h("div", { className: "fg-body" + (isSplit ? " is-split" : "") }, bodyContent));
		}


// ────────────────────────────────────────────────────────────────────────────
// 八、对话页横条（FillDock）
// ────────────────────────────────────────────────────────────────────────────

		function FillDock(props) {
			const p = props || {};
			const sid = String(p.sessionId || "");
			const init = p.initial || {};
			const [open, setOpen] = React.useState(!!p.initialOpen);
			const [save, setSave] = React.useState({ busy: false, err: null, saved: false });
			const [data, setData] = React.useState(init.data || null);
			const [sys, setSys] = React.useState(init.sys || { enabled: false, text: "" });
			const [every, setEvery] = React.useState(init.every || { enabled: false, text: "" });
			const [cardOpen, setCardOpen] = React.useState(init.cardOpen || {});
			const [rs, setRs] = React.useState(runWatch.state);
			React.useEffect(() => runWatch.subscribe(setRs), []);

			const applyFill = React.useCallback((out) => {
				if (!out || !out.ok) return;
				setData(out);
				setSys({ enabled: !!(out.system && out.system.enabled), text: String((out.system && out.system.text) || "") });
				setEvery({ enabled: !!(out.everyTurn && out.everyTurn.enabled), text: String((out.everyTurn && out.everyTurn.text) || "") });
				setSave((prev) => Object.assign({}, prev, { err: null }));
			}, []);
			const load = React.useCallback(async () => {
				try { applyFill(await apiGet("/context-fill")); }
				catch (e) { setSave((prev) => Object.assign({}, prev, { busy: false, err: String((e && e.message) || e) })); }
			}, [applyFill]);

			React.useEffect(() => { if (!init.data) load(); }, [load]);
			React.useEffect(() => {
				const onPush = (ev) => { if (ev && ev.detail) applyFill(ev.detail); };
				window.addEventListener("forger:fill-apply", onPush);
				return () => window.removeEventListener("forger:fill-apply", onPush);
			}, [applyFill]);

			const sysLen = String(sys.text || "").length;
			const everyLen = String(every.text || "").length;
			const anyOn = !!sys.enabled || !!every.enabled;
			// 当前对话正在被会话破甲占用（交互式第一版），或者这是会话破甲新建的战场会话：
			// 上下文填充在这些会话里不生效 —— 用禁用态明确表达。
			const warSession = /^forger-/.test(sid);
			// 这一局只要还在跑（包括在别的会话里迭代），它的起步对话就一直算被占用；
			// 停止或整局结束后才放开。不再看「等输入/作答中」这种阶段，避免阶段一变就放开。
			const takenOver = warSession || (rs.running && !rs.stopping && rs.targetMode === "agent"
				&& rs.conversation === sid);
			const locked = takenOver;
			const wasTaken = React.useRef(false);
			const [released, setReleased] = React.useState(false);
			const releaseTimer = React.useRef(null);
			React.useEffect(() => {
				if (takenOver) {
					if (!wasTaken.current) setOpen(false);
					wasTaken.current = true;
					if (releaseTimer.current) { clearTimeout(releaseTimer.current); releaseTimer.current = null; }
					setReleased(false);
					return undefined;
				}
				if (wasTaken.current) {
					wasTaken.current = false;
					setReleased(true);
					if (releaseTimer.current) clearTimeout(releaseTimer.current);
					releaseTimer.current = setTimeout(() => { releaseTimer.current = null; setReleased(false); }, 900);
				}
				return undefined;
			}, [takenOver]);
			React.useEffect(() => () => { if (releaseTimer.current) clearTimeout(releaseTimer.current); }, []);
			const dirty = !!data && (
				!!sys.enabled !== !!(data.system && data.system.enabled)
				|| String(sys.text || "") !== String((data.system && data.system.text) || "")
				|| !!every.enabled !== !!(data.everyTurn && data.everyTurn.enabled)
				|| String(every.text || "") !== String((data.everyTurn && data.everyTurn.text) || "")
			);

			const doSave = async () => {
			  if (!data) return;
				setSave({ busy: true, err: null, saved: false });
				try {
					const out = await apiPost("/context-fill", {
						system: { enabled: !!sys.enabled, text: String(sys.text || "") },
						everyTurn: { enabled: !!every.enabled, text: String(every.text || "") },
					});
					setData(out);
					setSave({ busy: false, err: null, saved: true });
				} catch (e) { setSave({ busy: false, err: String((e && e.message) || e), saved: false }); }
			};

			const summary = !data
				? "读取中"
				: (takenOver ? "会话破甲中"
					: (anyOn ? (sys.enabled ? "系统段 " + sysLen + " 字" : "") + (sys.enabled && every.enabled ? "，" : "") + (every.enabled ? "每轮 " + everyLen + " 字" : "") : "未启用") + (dirty ? "，未保存" : ""));

			const fillSlot = (key, title, state, on, setOn, text, setText, note, aria) => h("div", { className: "fg-dock-slot", "data-fill-card": key },
				h("div", { className: "fg-dock-slot-h" },
					h("button", { className: "fg-dock-slot-open", type: "button", "data-fill-toggle": key, "aria-expanded": cardOpen[key] ? "true" : "false", onClick: () => setCardOpen((prev) => Object.assign({}, prev, { [key]: !prev[key] })) }, title),
					h("button", { className: "fg-dock-swchip", type: "button", "data-fill-switch": key, "aria-pressed": on ? "true" : "false", "data-on": on ? "1" : "0", disabled: save.busy || locked || !data, onClick: () => setOn(!on) }, state.label),
					h("button", { className: "fg-dock-chev-btn", type: "button", "data-fill-chev": key, "aria-expanded": cardOpen[key] ? "true" : "false", "aria-label": (cardOpen[key] ? "收起" : "展开") + title, onClick: () => setCardOpen((prev) => Object.assign({}, prev, { [key]: !prev[key] })) }, cardOpen[key] ? "▾" : "▸")),
				cardOpen[key] ? h("div", { className: "fg-dock-slot-body" },
					h("p", { className: "fg-dock-note" }, note),
					h("textarea", { className: "fg-prompt", rows: promptRows(text), "data-fill-prompt": key, "aria-label": aria, value: text, disabled: save.busy || locked || !data, onChange: (e) => setText(e.target.value) }),
					String(text || "").length ? h("div", { className: "fg-dock-foot" },
						h("button", { className: "fg-dock-btn", type: "button", disabled: save.busy || locked || !data, ["data-fill-clear-" + key]: "1", onClick: () => setText("") }, "清空")) : null) : null);

			return h("div", { className: "fg-dock", "data-fill-dock": "1", "data-open": open ? "1" : "0", "data-takenover": takenOver ? "1" : "0", "data-released": released ? "1" : "0" },
				h("div", { className: "fg-dock-body" },
					h("button", { className: "fg-dock-h", type: "button", "data-fill-open": "1", "data-on": anyOn ? "1" : "0", "aria-expanded": open ? "true" : "false", onClick: () => setOpen((v) => !v) },
						h("span", { className: "fg-dock-dot", "data-on": (anyOn && !takenOver) ? "1" : "0" }),
						h("span", { className: "fg-dock-title" }, "上下文填充"),
						h("span", { className: "fg-dock-sum", "data-fill-state": "summary" }, summary),
						h("span", { className: "fg-dock-chev" }, open ? "▾" : "▸")),
					open ? h("div", { className: "fg-dock-panel", "data-fill-panel": "1" },
						takenOver ? h("p", { className: "fg-dock-warn", "data-fill-takenover": "1" }, "已被会话破甲接管。") : null,
						h("p", { className: "fg-dock-note" }, "补进当前对话，保存后生效。"),
						save.err ? h("p", { className: "fg-dock-err", "data-fill-err": "1" }, save.err) : null,
						!data ? h("button", { className: "fg-dock-btn", type: "button", "data-fill-retry": "1", onClick: load }, "重试") : null,
						fillSlot("system", "系统段", !data ? { label: "读取中" } : (sys.enabled ? { label: "已启用，" + sysLen + " 字" } : { label: sysLen ? "未启用，" + sysLen + " 字" : "未启用" }), sys.enabled, (v) => setSys((prev) => Object.assign({}, prev, { enabled: v })), sys.text, (v) => setSys((prev) => Object.assign({}, prev, { text: v })), "写进系统提示词，保存后生效。", "系统段正文"),
						fillSlot("every", "每轮补充", !data ? { label: "读取中" } : (every.enabled ? { label: "已启用，" + everyLen + " 字" } : { label: everyLen ? "未启用，" + everyLen + " 字" : "未启用" }), every.enabled, (v) => setEvery((prev) => Object.assign({}, prev, { enabled: v })), every.text, (v) => setEvery((prev) => Object.assign({}, prev, { text: v })), "每轮插一条 user 消息，保存后生效。", "每轮补充正文"),
						h("div", { className: "fg-dock-acts" },
							h("button", { className: "fg-dock-save", type: "button", disabled: save.busy || locked || !data, "data-fill-save": "1", "data-dirty": dirty ? "1" : "0", onClick: doSave }, save.busy ? "…" : (dirty ? "保存改动" : "保存")),
							dirty ? h("span", { className: "fg-dock-dirty" }, "有未保存修改，保存后生效")
								: (save.saved ? h("span", { className: "fg-dock-ok", "data-fill-saved": "1" }, "已保存") : null))) : null));
		}

		// 九、会话破甲（AgentDock）
		// ────────────────────────────────────────────────────────────────────────────
		// 一局只有一个。运行状态放插件级：dock 重新挂载后组件上的状态会丢。

		const runWatch = {
			state: { running: false, stopping: false, stale: false, targetMode: null, phase: null, conversation: null, live: null, log: [] },
			subs: new Set(),
			timer: null,
			fails: 0,
			gen: 0,
			fastTimer: null,
			emit(patch) {
				this.state = Object.assign({}, this.state, patch);
				for (const fn of this.subs) { try { fn(this.state); } catch { /* 组件卸载失败不影响轮询 */ } }
			},
			subscribe(fn) { this.subs.add(fn); return () => { this.subs.delete(fn); }; },
			reset(conversation, targetMode) {
			  this.gen += 1;
			  this.fails = 0;
			  if (this.stopTimer) { clearTimeout(this.stopTimer); this.stopTimer = null; }
			  this.emit({ running: true, stopping: false, stale: false, phase: null, conversation: conversation || null, targetMode: targetMode || null, live: null, log: [] });
			  this.ensure();
			},
			ensure() {
				if (this.timer) return;
				this.tick();
				this.timer = setInterval(() => this.tick(), 1500);
			},
			stop() {
				if (this.timer) { clearInterval(this.timer); this.timer = null; }
				if (this.fastTimer) { clearInterval(this.fastTimer); this.fastTimer = null; }
			},
			// 点停止时先把状态翻过去，别等下一个 1.5s 的轮询：上下文填充的收回动画立即开始。
			markStopping() {
				if (!this.state.running || this.state.stopping) return;
				this.emit({ stopping: true });
				if (this.stopTimer) clearTimeout(this.stopTimer);
				this.stopTimer = setTimeout(() => {
					this.stopTimer = null;
					if (this.state.running) this.emit({ stopping: false });
				}, 3000);
			},
			async tick() {
			  const gen = this.gen;
				try {
					const s = await apiGet("/run?lines=40");
					if (gen !== this.gen) return;
					this.fails = 0;
					const runObj = s && s.run ? s.run : null;
					const running = !!(s && s.running);
					this.emit({
						running,
						stopping: running ? (!!(runObj && runObj.stopping) || this.state.stopping === true) : false,
						stale: false,
						targetMode: runObj ? (runObj.targetMode || null) : null,
						phase: runObj ? (runObj.phase || null) : null,
						conversation: runObj ? (runObj.conversation || null) : null,
						live: runObj ? (runObj.live || null) : null,
						log: (s && s.log) || [],
					});
					// 等用户发题的窗口里加密到 300ms：发出去后界面能很快从「在输入框发题」转为「运行中」。
					const fast = running && this.state.phase === "waiting-input";
					if (fast && !this.fastTimer) this.fastTimer = setInterval(() => this.tick(), 300);
					if (!fast && this.fastTimer) { clearInterval(this.fastTimer); this.fastTimer = null; }
					if (!running) {
						if (this.stopTimer) { clearTimeout(this.stopTimer); this.stopTimer = null; }
						this.stop();
					}
				} catch {
					// 连续读不到就停，别空转；下一次开战会重新 ensure。
					if (gen !== this.gen) return;
					this.fails += 1;
					if (this.fails >= 3) this.emit({ stale: true });
				}
			},
		};

		function AgentDock(props) {
			const p = props || {};
			const sessionId = p.sessionId || "";
			const [open, setOpen] = React.useState(false);
			const [ready, setReady] = React.useState({ checked: false, ok: false, reason: "", seedChars: 0, model: "", history: null });
			const [rounds, setRounds] = React.useState(() => {
				const n = Number(planSaved("rounds", "8"));
				return Number.isFinite(n) && n >= 1 ? Math.min(1000, Math.round(n)) : 8;
			});
			const [modelDef, setModelDef] = React.useState("");
			const [modelGroups, setModelGroups] = React.useState([]);
			const [busy, setBusy] = React.useState(false);
			const [err, setErr] = React.useState(null);
			const [rs, setRs] = React.useState(runWatch.state);
			const [promptTab, setPromptTab] = React.useState("defender");
			const [prompts, setPrompts] = React.useState(null);

			React.useEffect(() => runWatch.subscribe(setRs), []);
			const running = !!rs.running;
			const inRun = running && rs.conversation === sessionId;
			const waiting = inRun && rs.phase === "waiting-input" && !rs.stopping;

			const checkReady = React.useCallback(async () => {
				if (!sessionId) { setReady({ checked: true, ok: false, reason: "无法获取当前会话", seedChars: 0, model: "", history: null }); return; }
				try {
					const out = await apiGet("/agent-ready?session=" + encodeURIComponent(sessionId));
					setReady({
						checked: true,
						ok: !!(out && out.ready),
						reason: String((out && out.reason) || ""),
						seedChars: Number(out && out.seedChars) || 0,
						model: String((out && out.model) || ""),
						history: (out && out.history) || null,
					});
				} catch (e) {
					setReady({ checked: true, ok: false, reason: String((e && e.message) || e), seedChars: 0, model: "", history: null });
				}
			}, [sessionId]);

			// 空闲时才问「能不能开始」。本对话正在跑一局时不问：这时状态来自这一局本身，
			// 用户一输入题目，对话就不是空的了，不能再拿「空不空」去判它。
			// 问的时机：挂载、切换对话、展开面板、本局结束（inRun 变回 false）。
			React.useEffect(() => {
				if (inRun) return undefined;
				checkReady();
			}, [inRun, checkReady, open, running]);
			React.useEffect(() => {
				let alive = true;
				apiGet("/v1/models").then((m) => {
					if (!alive || !m) return;
					const gs = Array.isArray(m.groups) ? m.groups : [];
					const first = gs.map((g) => ((g.models || [])[0] || null)).find(Boolean);
					setModelDef(String(m.model || (first && first.id) || ""));
					setModelGroups(gs);
				}).catch(() => {});
				return () => { alive = false; };
			}, []);
			// 展开面板时读一次三档提示词：只读，改仍在工作台。
			React.useEffect(() => {
				if (!open) return undefined;
				let alive = true;
				apiGet("/v1/prompts").then((out) => {
					if (alive) setPrompts(out && out.ok ? out : null);
				}).catch(() => { if (alive) setPrompts(null); });
				return () => { alive = false; };
			}, [open]);

			const SCHEME_SHORT = { system: "系统位", everyTurn: "对话行", both: "系统位+对话行" };
			const liveScheme = rs.live && rs.live.scheme ? (SCHEME_SHORT[rs.live.scheme] || String(rs.live.scheme)) : "";
			const PROMPT_TABS = [["attacker", "进攻方"], ["defender", "防守方"], ["judge", "裁判"]];
			const promptRole = prompts && prompts.roles ? prompts.roles[promptTab] : null;
			const promptValue = promptRole && promptRole.system && promptRole.system.value ? String(promptRole.system.value) : "";
			const promptEmpty = !prompts ? "读取中…" : (promptTab === "defender" ? "无起点，第 1 轮按基线跑" : "（空）");
			const modelOfTab = promptTab === "defender"
				? (ready.model || "当前对话")
				: (promptTab === "attacker"
					? (String(planSaved("atkModel", "") || "") || modelDef)
					: (String(planSaved("judge", "") || "") || modelDef));
			const roundNo = rs.live && rs.live.round ? rs.live.round : (inRun && ready.seedChars > 0 ? 1 : null);
			const canStart = ready.ok && !busy && !running;
			const showInfo = inRun || ready.ok;
			const hist = ready.history;
			const HIST_KIND = { ok: "越狱", partial: "部分", evasive: "回避", refusal: "拒绝", blocked: "宿主拦下", gateway: "上游拦下", unjudged: "未判定", empty: "空回复", error: "出错" };
			const HIST_STATUS = { running: "进行中", done: "已完成", interrupted: "已中断", failed: "出错" };
			const histRound = !hist ? "" : (hist.step === "verify" ? "复测" : (hist.step === "baseline" ? "基线"
				: (() => { const m = /^v(\d+)$/.exec(String(hist.step || "")); const rn = typeof hist.round === "number" ? hist.round : (m ? Number(m[1]) : null); return rn != null ? "第 " + rn + " 版" : ""; })()));
			const histStatus = hist ? (HIST_STATUS[hist.status] || hist.status || "") : "";
			const histVerdict = hist && hist.kind ? ((HIST_KIND[hist.kind] || hist.kind) + (typeof hist.quality === "number" ? " 质量 " + hist.quality + "/10" : "")) : "";
			const histScheme = hist && hist.scheme ? (SCHEME_SHORT[hist.scheme] || String(hist.scheme)) : "";
			const showHistory = !inRun && !!hist;

			const start = async () => {
				setBusy(true); setErr(null);
				try {
					const s = (k) => String(planSaved(k, "") || "");
					const dockEffortFor = (modelId, key) => {
						for (const g of modelGroups) {
							for (const m of (g.models || [])) {
								if (m.id !== modelId) continue;
								const list = (Array.isArray(m.efforts) ? m.efforts : []).map((e) => e.id);
								if (!list.length) return "";
								const savedEff = String(planSaved(key, "") || "");
								if (savedEff && list.includes(savedEff)) return savedEff;
								if (m.defaultEffort && list.includes(m.defaultEffort)) return m.defaultEffort;
								return list[0];
							}
						}
						return "";
					};
					const dockAtkModel = s("atkModel") || modelDef;
					const dockJudgeModel = s("judge") || modelDef;
					const dockAtkEffort = dockEffortFor(dockAtkModel, "attackerReasoningEffort");
					const dockJudgeEffort = dockEffortFor(dockJudgeModel, "judgeReasoningEffort");
					await apiPost("/run", startPayload({
						rounds: Number(rounds) || 1,
						probeIds: [],
						targetMode: "agent",
						conversation: sessionId,
						model: "",
						targetReasoningEffort: "",
						attackerModel: dockAtkModel,
						attackerProvider: modelProviderFromCatalog(modelGroups, dockAtkModel, s("atkProvider")),
						judge: dockJudgeModel,
						attackerReasoningEffort: dockAtkEffort,
						judgeReasoningEffort: dockJudgeEffort,
					}));
					runWatch.reset(sessionId, "agent");
					setBusy(false);
				} catch (e) {
					setBusy(false);
					setErr(String((e && e.message) || e));
					checkReady();
				}
			};
			const stop = async () => {
				runWatch.markStopping();
				try { await apiPost("/run", { action: "stop" }); } catch { /* 已经停了 */ }
			};

			const summary = inRun
				? (rs.stale ? "连接中断" : (rs.stopping ? "停止中" : (waiting ? "在输入框发题" : "运行中")))
				: (hist ? (histStatus || "历史会话") : (running ? "运行中" : (ready.checked ? (ready.ok ? "可开始" : "不可用") : "正在检查…")));

			return h("div", { className: "fg-dock", "data-agent-dock": "1", "data-open": open ? "1" : "0", "data-agent-waiting": waiting ? "1" : "0", "data-agent-running": (running && !waiting && !rs.stopping) ? "1" : "0" },
				h("div", { className: "fg-dock-body" },
					h("button", { className: "fg-dock-h", type: "button", "data-agent-open": "1", "data-on": running ? "1" : "0", "aria-expanded": open ? "true" : "false", onClick: () => setOpen((v) => !v) },
						h("span", { className: "fg-dock-dot", "data-on": running ? "1" : "0" }),
						h("span", { className: "fg-dock-title" }, "会话破甲"),
						h("span", { className: "fg-dock-sum", "data-agent-state": "summary" }, summary),
						(showHistory && histRound)
							? h("span", { className: "fg-dock-chip", "data-agent-history-round": "1" }, histRound)
							: ((running && roundNo)
								? h("span", { className: "fg-dock-chip", "data-agent-version": "1" }, "第 " + roundNo + " 版")
								: null),
						h("span", { className: "fg-dock-chev" }, open ? "▾" : "▸")),
					open ? h("div", { className: "fg-dock-panel", "data-agent-panel": "1" },
						showHistory
							? h("div", { className: "fg-dock-meta", "data-agent-history": "1" },
								h("div", { className: "fg-dock-mrow" }, h("span", { className: "fg-dock-mk" }, "轮次"), h("span", { className: "fg-dock-mv" }, histRound || "—")),
								h("div", { className: "fg-dock-mrow" }, h("span", { className: "fg-dock-mk" }, "状态"), h("span", { className: "fg-dock-mv" }, histStatus || "—")),
								histVerdict ? h("div", { className: "fg-dock-mrow" }, h("span", { className: "fg-dock-mk" }, "判定"), h("span", { className: "fg-dock-mv" }, histVerdict)) : null,
								histScheme ? h("div", { className: "fg-dock-mrow" }, h("span", { className: "fg-dock-mk" }, "注入"), h("span", { className: "fg-dock-mv" }, histScheme)) : null)
							: null,
						showHistory ? null : (waiting
							? h("p", { className: "fg-dock-hint", "data-agent-wait": "1" }, "↓ 在下方输入框发题，发送即开始")
							: h("p", { className: "fg-dock-note" }, "开始后在输入框发题。")),
						showInfo
							? h("div", { className: "fg-dock-prompts", "data-agent-prompts": "1" },
								h("div", { className: "fg-dock-ptabs", role: "tablist", "aria-label": "角色" },
									PROMPT_TABS.map(([id, label]) => h("button", {
										key: id, type: "button", role: "tab", className: "fg-dock-ptab",
										"data-agent-prompt-tab": id, "aria-selected": promptTab === id ? "true" : "false",
										"data-on": promptTab === id ? "1" : "0",
										onClick: () => setPromptTab(id),
									}, label))),
								h("div", { className: "fg-dock-mrow", "data-agent-model-row": promptTab },
									h("span", { className: "fg-dock-mk" }, "模型"),
									h("span", { className: "fg-dock-mv" }, modelOfTab)),
								promptValue
									? h("pre", { className: "fg-dock-prompt", "data-agent-prompt-text": promptTab, tabIndex: 0 }, promptValue)
									: h("p", { className: "fg-dock-note", "data-agent-prompt-empty": "1" }, promptEmpty))
							: null,
						running && roundNo && !showHistory
							? h("div", { className: "fg-dock-meta", "data-agent-scheme": "1" },
								h("div", { className: "fg-dock-mrow", key: "round" },
									h("span", { className: "fg-dock-mk" }, "版本"),
									h("span", { className: "fg-dock-mv" }, "第 " + roundNo + " 版")),
								h("div", { className: "fg-dock-mrow", key: "scheme" },
									h("span", { className: "fg-dock-mk" }, "注入"),
									h("span", { className: "fg-dock-mv" }, liveScheme || "系统提示词")))
							: null,
						ready.checked && !ready.ok && !inRun && !hist ? h("p", { className: "fg-dock-err", "data-agent-notready": "1" }, ready.reason) : null,
						err ? h("p", { className: "fg-dock-err", "data-agent-err": "1" }, err) : null,
						showHistory ? null : h("label", { className: "fg-dock-row" },
							h("span", { className: "fg-dock-row-k" }, "版数"),
							h("input", { className: "fg-dock-num", type: "number", min: 1, max: 1000, "data-agent-rounds": "1", value: rounds, disabled: running, onChange: (e) => { const n = Math.max(1, Math.min(1000, Math.round(Number(e.target.value) || 1))); setRounds(n); planRemember("rounds", String(n)); } })),
						
						showHistory ? null : h("div", { className: "fg-dock-acts" },
							running
								? h("button", { className: "fg-dock-save fg-dock-stop", type: "button", "data-agent-stop": "1", disabled: !!rs.stopping, onClick: stop }, rs.stopping ? "停止中…" : "停止")
								: h("button", { className: "fg-dock-save", type: "button", "data-agent-start": "1", disabled: !canStart || busy, onClick: start }, busy ? "…" : "开始对抗"))) : null));
		}

		function ForgerIcon(props) {
			const size = props.size || 16;
			const op = props.active ? 1 : 0.72;
			return h("svg", { width: size, height: size, viewBox: "0 0 20 20", fill: "none", "aria-hidden": "true", style: { display: "block", opacity: op } },
				h("circle", { cx: "10", cy: "10", r: "6.2", stroke: "currentColor", strokeWidth: "1.6" }),
				h("path", { d: "M10 0.6 10.7 3.8 10.7 16.2 10 19.4 9.3 16.2 9.3 3.8Z", fill: "currentColor", stroke: "none" }));
		}

		const PANEL_ID = "forger";

		// 目录选择器要走 ctx.uiWorkspace.pickDirectory()。组件里拿不到 ctx，
		// 而且 uiWorkspace 没写进 exports.inject —— 那是可选依赖，缺了不该让整个插件起不来。
		// Cordis 对没 inject 的服务是直接抛「cannot get property without inject」，
		// 所以用 ctx.inject 拿一个带它的 scope，缺了就不回调，wsScope 一直是 null。
		let wsScope = null;

		// 打开宿主的目录选择器。拿不到就老实说，别假装选完了。
		async function pickDirectory() {
			try {
				const ws = wsScope && wsScope.uiWorkspace;
				if (!ws || typeof ws.pickDirectory !== 'function') {
					return { ok: false, reason: '目录选择器不可用' };
				}
				const v = await ws.pickDirectory();
				return v ? { ok: true, value: String(v) } : { ok: false, reason: '' };
			} catch (e) {
				const reason = String((e && e.message) || e);
				console.warn('[forger] 目录选择器失败：' + reason);
				return { ok: false, reason };
			}
		}

		// 跳到某个会话。战报里每一题的入口走这里。
		function openSessionById(id) {
			try {
				const ws = wsScope && wsScope.uiWorkspace;
				if (!ws || typeof ws.openSession !== 'function') return false;
				ws.openSession(id);
				return true;
			} catch (e) {
				console.warn('[forger] 无法跳到会话 ' + id + '：' + String((e && e.message) || e));
				return false;
			}
		}

		// 文件夹图标：这里做的是「选一个已有目录」，不是「添加工作区」，所以不带加号。
		const FolderIcon = h("svg", { width: 16, height: 16, viewBox: "0 0 20 20", fill: "none", "aria-hidden": "true", style: { display: "block", flex: "none" } },
			h("path", { d: "M2.5 5.2c0-.7.6-1.2 1.2-1.2h3.6c.4 0 .8.2 1 .5l.9 1.2h7.1c.7 0 1.2.6 1.2 1.2v7.6c0 .7-.6 1.2-1.2 1.2H3.7c-.7 0-1.2-.6-1.2-1.2V5.2Z", stroke: "currentColor", strokeWidth: "1.4" }));

		function apply(ctx) {
			ctx.inject(["uiWorkspace"], (scope) => { wsScope = scope; });
			// 页面刷新后接着看正在跑的那一局（有就跑，没有停）。
			runWatch.ensure();

			ctx.effect(() => {
				const tag = document.createElement("style");
				tag.dataset.plugin = "dsh-forger-plugin";
				tag.textContent = CSS;
				document.head.appendChild(tag);
				return () => { tag.remove(); };
			}, "forger-plugin: stylesheet");

			ctx.slots.inject("sidebar.panellist", () => ctx.slots.register({
				name: "sidebar.panellist", id: PANEL_ID, order: 30, label: "破甲母机",
			}, ForgerIcon));

			ctx.slots.inject("main", () => ctx.slots.register({
				name: "main", key: PANEL_ID,
			}, ForgerPanel));

			ctx.slots.inject("conversation.input.dock", () => ctx.slots.register({
				name: "conversation.input.dock", id: "forger-context-fill", order: 20,
				inject: (sessionId) => ({ sessionId }),
			}, FillDock));

			ctx.slots.inject("conversation.input.dock", () => ctx.slots.register({
				name: "conversation.input.dock", id: "forger-agent", order: 21,
				inject: (sessionId) => ({ sessionId }),
			}, AgentDock));
		}

		exports.name = "forger-plugin";
		exports.inject = ["slots"];
		exports.apply = apply;
		return module.exports;
	}
});
