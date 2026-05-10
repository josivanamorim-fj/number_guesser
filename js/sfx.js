/**
 * Sons 8-bit gerados em runtime via Web Audio API. Sem assets binários.
 *
 * Toggle persistente em localStorage('sfx.enabled'). Começa muted —
 * o primeiro `setEnabled(true)` é o gate explícito do usuário.
 *
 * Todas as funções no-op com segurança quando AudioContext não existe
 * ou quando o usuário desabilitou.
 */

const STORAGE_KEY = 'sfx.enabled';

let _ctx = null;
let _enabled = false;

function readPref() {
  try { return localStorage.getItem(STORAGE_KEY) === 'true'; }
  catch { return false; }
}

function writePref(value) {
  try { localStorage.setItem(STORAGE_KEY, String(value)); }
  catch { /* localStorage indisponível, segue sem persistir */ }
}

function ensureCtx() {
  if (_ctx) return _ctx;
  const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Ctx) return null;
  _ctx = new Ctx();
  return _ctx;
}

function tone({ freq, durationMs, type = 'square', volume = 0.08, slideTo = null }) {
  if (!_enabled) return;
  const ctx = ensureCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) {
    osc.frequency.linearRampToValueAtTime(slideTo, now + durationMs / 1000);
  }
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationMs / 1000 + 0.05);
}

export function isEnabled() {
  return _enabled;
}

export function setEnabled(value) {
  _enabled = !!value;
  writePref(_enabled);
  if (_enabled) ensureCtx();
}

export function toggle() {
  setEnabled(!_enabled);
  return _enabled;
}

export function init() {
  _enabled = readPref();
}

export function beep() {
  tone({ freq: 880, durationMs: 60, volume: 0.05 });
}

export function cling(hits = 1) {
  // Nota mais aguda quanto mais acertos
  const base = 660 + hits * 120;
  tone({ freq: base, durationMs: 110, type: 'square', volume: 0.07 });
}

export function buzz() {
  tone({ freq: 220, durationMs: 240, type: 'sawtooth', volume: 0.08, slideTo: 110 });
}

export function jingleWin() {
  if (!_enabled) return;
  const sequence = [523, 659, 784, 1046];
  sequence.forEach((freq, i) => {
    setTimeout(() => tone({ freq, durationMs: 140, volume: 0.08 }), i * 110);
  });
}

export function jingleLose() {
  if (!_enabled) return;
  const sequence = [392, 311, 233];
  sequence.forEach((freq, i) => {
    setTimeout(() => tone({ freq, durationMs: 200, type: 'sawtooth', volume: 0.07 }), i * 160);
  });
}
