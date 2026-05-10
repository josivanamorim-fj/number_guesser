/**
 * Easter eggs. Tudo opcional, com gates de acessibilidade e sem
 * impacto em quem não os usa.
 *
 * - Konami (↑↑↓↓←→←→BA) intensifica o modo CRT (classe `crt--intense`)
 *   no body. Outro Konami desliga. Persistido em localStorage.
 * - `/cheat <número>` digitado num input revela o número do oponente
 *   por 2s, mas APENAS quando userType === 'developer'.
 * - `gameOverAscii()` devolve uma stringona ASCII para usar em modais.
 */

const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
const STORAGE_KEY = 'crt.intense';

export function registerKonami({ onActivate, onDeactivate } = {}) {
  let buffer = [];
  let active = false;

  try {
    if (localStorage.getItem(STORAGE_KEY) === 'true') {
      document.body.classList.add('crt--intense');
      active = true;
    }
  } catch { /* ignore */ }

  document.addEventListener('keydown', (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    buffer.push(key);
    if (buffer.length > KONAMI.length) buffer = buffer.slice(-KONAMI.length);
    if (buffer.length === KONAMI.length && KONAMI.every((k, i) => k === buffer[i])) {
      buffer = [];
      active = !active;
      document.body.classList.toggle('crt--intense', active);
      try { localStorage.setItem(STORAGE_KEY, String(active)); } catch { /* ignore */ }
      if (active) onActivate?.();
      else onDeactivate?.();
    }
  });
}

/**
 * Habilita comando "/cheat" em um <input> para usuários do tipo developer.
 * @param {HTMLInputElement} input
 * @param {() => string|null} getOpponentNumber
 */
export function registerCheatCode(input, getOpponentNumber) {
  if (localStorage.getItem('userType') !== 'developer') return;
  input.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    const value = input.value.trim();
    const match = value.match(/^\/cheat$/i);
    if (!match) return;
    event.preventDefault();
    const num = getOpponentNumber();
    if (!num) return;
    input.value = num;
    setTimeout(() => { input.value = ''; }, 2000);
  });
}

export function gameOverAscii() {
  return [
    '  ____    _    __  __ _____    ',
    ' / ___|  / \\  |  \\/  | ____|   ',
    '| |  _  / _ \\ | |\\/| |  _|     ',
    '| |_| |/ ___ \\| |  | | |___    ',
    ' \\____/_/   \\_\\_|  |_|_____|   ',
    '   ___  __     __ ___ ___      ',
    '  / _ \\ \\ \\   / // _ \\ _ \\     ',
    ' | | | | \\ \\ / /| (_) /  __|   ',
    '  \\___/   \\_/   \\___/_|\\__|    '
  ].join('\n');
}
