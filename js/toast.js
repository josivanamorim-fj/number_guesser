/**
 * Toast unificado, acessível, com aria-live. Substitui `alert()` em todas
 * as páginas. Toasts ficam em `.toast-host` (criado on-demand) e somem
 * sozinhos após `durationMs`.
 */

const HOST_ID = 'toast-host';

function ensureHost() {
  let host = document.getElementById(HOST_ID);
  if (!host) {
    host = document.createElement('div');
    host.id = HOST_ID;
    host.className = 'toast-host';
    host.setAttribute('aria-live', 'polite');
    host.setAttribute('aria-atomic', 'true');
    document.body.appendChild(host);
  }
  return host;
}

/**
 * @param {string} message
 * @param {{ tone?: 'success' | 'warn' | 'danger', durationMs?: number }} [options]
 */
export function toast(message, { tone = 'success', durationMs = 3000 } = {}) {
  const host = ensureHost();
  const el = document.createElement('div');
  el.className = `toast toast--${tone}`;
  el.setAttribute('role', tone === 'danger' ? 'alert' : 'status');
  el.textContent = message;
  host.appendChild(el);

  // Forçar reflow antes de animar para garantir transição
  requestAnimationFrame(() => {
    el.dataset.visible = 'true';
  });

  setTimeout(() => {
    el.dataset.visible = 'false';
    setTimeout(() => el.remove(), 300);
  }, durationMs);
}
