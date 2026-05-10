/**
 * Helpers para specs E2E. Concentra a configuração do emulator e operações
 * comuns (login, criar sala, ler estado do DB) para evitar duplicação.
 */

import { emulatorPorts } from '../fixtures/firebase-config.test.js';

const DB_BASE = `http://localhost:${emulatorPorts.database}`;
const NS = 'number-guesser-emulator';

/**
 * Limpa todo o conteúdo do Realtime DB no emulator. Usar em beforeEach para
 * garantir teste isolado.
 */
export async function resetEmulatorDatabase(request) {
  await request.delete(`${DB_BASE}/.json?ns=${NS}`);
}

/**
 * Lê um caminho do RTDB diretamente (REST), útil para asserções.
 */
export async function readDbPath(request, path) {
  const response = await request.get(`${DB_BASE}/${path}.json?ns=${NS}`);
  if (!response.ok()) return null;
  return response.json();
}

/**
 * Faz login anônimo via UI. `page` deve estar em `/`.
 */
export async function loginAsPlayer(page, username) {
  await page.goto('/');
  await page.fill('#username', username);
  await page.click('#userForm button[type="submit"]');
  await page.waitForURL('**/lobby.html');
}
