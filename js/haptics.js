/**
 * Wrapper sobre navigator.vibrate. Silencioso quando indisponível.
 * Padrões em ms; arrays alternam vibrate/pause/vibrate/...
 */

const has = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

export function tap() {
  if (has) navigator.vibrate(15);
}

export function hit() {
  if (has) navigator.vibrate([20, 30, 20]);
}

export function win() {
  if (has) navigator.vibrate([60, 40, 60, 40, 200]);
}

export function lose() {
  if (has) navigator.vibrate([200, 100, 200]);
}
