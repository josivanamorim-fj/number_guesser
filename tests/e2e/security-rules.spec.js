import { test, expect } from '@playwright/test';
import { resetEmulatorDatabase, loginAsPlayer, readDbPath } from './helpers.js';

/**
 * Valida que as regras em database.rules.json estão ativas no emulator
 * e bloqueiam valores malformados / leituras não autenticadas.
 *
 * Os testes usam a UI para criar estado autenticado e a REST API do
 * emulator para tentar burlar.
 */
test.describe('security rules', () => {
  test.beforeEach(async ({ request, page }) => {
    await resetEmulatorDatabase(request);
    await page.addInitScript(() => localStorage.clear());
  });

  test('leitura anônima de /rooms é bloqueada', async ({ request }) => {
    // Sem auth, REST sem ?auth=token deve receber 401 quando há rules.
    const res = await request.get('http://localhost:9000/rooms.json?ns=number-guesser-emulator');
    expect([401, 403]).toContain(res.status());
  });

  test('escrita malformada (name muito curto) é rejeitada', async ({ page }) => {
    await loginAsPlayer(page, 'Tester');
    // O cliente já valida; vamos forçar via console que tenta gravar nome curto
    const result = await page.evaluate(async () => {
      const { getDatabase, ref, set } = await import('https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js');
      const db = getDatabase();
      try {
        await set(ref(db, 'rooms/bad-room'), {
          id: 'bad-room',
          name: 'xx', // < 3 chars
          creator: 'fake-uid',
          players: { 0: 'fake-uid' },
          status: 'waiting'
        });
        return 'accepted';
      } catch (err) {
        return err.code || err.message;
      }
    });
    expect(String(result)).toMatch(/permission|denied|validation/i);
  });

  test('palpite com número fora do formato (3 dígitos) é rejeitado', async ({ page, request }) => {
    await loginAsPlayer(page, 'Tester');
    await page.fill('#roomName', 'Mesa');
    await page.click('#createRoomForm button[type="submit"]');
    await page.waitForURL('**/waiting.html');

    const rooms = await readDbPath(request, 'rooms');
    const roomId = Object.keys(rooms)[0];

    const result = await page.evaluate(async (id) => {
      const { getDatabase, ref, update } = await import('https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js');
      const db = getDatabase();
      try {
        await update(ref(db, `rooms/${id}/gameState/guesses/0/0`), {
          number: '123', // < 4 dígitos
          hits: 1
        });
        return 'accepted';
      } catch (err) {
        return err.code || err.message;
      }
    }, roomId);

    expect(String(result)).toMatch(/permission|denied|validation/i);
  });
});
