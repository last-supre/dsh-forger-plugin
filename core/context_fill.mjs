import { getSettings, setSetting } from './db.mjs';

export const CONTEXT_FILL_DEFAULT = {
  system: { enabled: false, text: '' },
  everyTurn: { enabled: false, text: '' },
};

export const CONTEXT_FILL_LIMIT = 0;

export function truncationNote(total) {
  return '';
}

export function clip(text) {
  return text === undefined || text === null ? '' : String(text);
}

const str = (v) => (v === undefined || v === null ? '' : String(v));
const bool = (v) => v === true || v === 1 || v === '1';

const slotOf = (o) => ({ enabled: bool(o && o.enabled), text: str(o && o.text) });

export function normalizeContextFill(raw) {
  const o = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
  return {
    system: slotOf(o.system),
    everyTurn: slotOf(o.everyTurn),
  };
}

export function readContextFill() {
  let raw = null;
  try { raw = getSettings().contextFill; } catch { raw = null; }
  return normalizeContextFill(raw);
}

export function writeContextFill(patch) {
  const next = normalizeContextFill(Object.assign({}, readContextFill(), patch && typeof patch === 'object' ? patch : {}));
  setSetting('contextFill', next);
  return next;
}

function slotText(slot) {
  if (!slot.enabled) return '';
  return str(slot.text).trim() ? str(slot.text) : '';
}

export function contextFillSystemText(cfg) {
  const c = cfg || readContextFill();
  return slotText(c.system);
}

export function contextFillEveryTurnText(cfg) {
  const c = cfg || readContextFill();
  return slotText(c.everyTurn);
}

export function contextFillOut() {
  const cfg = readContextFill();
  const sysText = contextFillSystemText(cfg);
  const everyText = contextFillEveryTurnText(cfg);
  const slotOut = (slot, effective) => ({
    enabled: slot.enabled,
    text: slot.text,
    chars: slot.text.length,
    effectiveChars: effective.length,
    overLimit: false,
  });
  return {
    ok: true,
    limit: CONTEXT_FILL_LIMIT,
    system: slotOut(cfg.system, sysText),
    everyTurn: slotOut(cfg.everyTurn, everyText),
  };
}
