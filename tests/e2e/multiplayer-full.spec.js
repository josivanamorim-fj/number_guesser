import { test, expect } from '@playwright/test';
import { resetEmulatorDatabase, readDbPath } from './helpers.js';

/**
 * Fluxo completo de duas pessoas. Cada jogador roda em um browser context
 * isolado para que cookies/localStorage/Auth não vazem entre eles.
 */
test.describe('multiplayer full flow', () => {
  test.beforeEach(async ({ request }) => {
    await resetEmulatorDatabase(request);
  });

  test('A cria sala, B entra, ambos definem número, partida começa', async ({ browser, request }) => {
    const ctxA = await browser.newContext();
    const ctxB = await browser.newContext();
    const pageA = await ctxA.newPage();
    const pageB = await ctxB.newPage();

    // Login A
    await pageA.goto('/');
    await pageA.fill('#username', 'Alice');
    await pageA.click('#userForm button[type="submit"]');
    await pageA.waitForURL('**/lobby.html');

    // A cria sala
    await pageA.fill('#roomName', 'Duelo');
    await pageA.click('#createRoomForm button[type="submit"]');
    await pageA.waitForURL('**/waiting.html');

    // Login B
    await pageB.goto('/');
    await pageB.fill('#username', 'Bruno');
    await pageB.click('#userForm button[type="submit"]');
    await pageB.waitForURL('**/lobby.html');

    // B vê e entra na sala
    await expect(pageB.locator('#roomsList')).toContainText('Duelo');
    await pageB.locator('#roomsList button:has-text("Entrar nesta sala")').click();
    await pageB.waitForURL('**/waiting.html');

    // Ambos preenchem número e confirmam
    for (const page of [pageA, pageB]) {
      const value = page === pageA ? '1234' : '5678';
      const inputs = page.locator('#digitGrid input');
      for (let i = 0; i < 4; i++) {
        await inputs.nth(i).fill(value[i]);
      }
      await page.click('#numberForm button[type="submit"]');
    }

    // Ambos vão para game.html
    await pageA.waitForURL('**/game.html', { timeout: 15_000 });
    await pageB.waitForURL('**/game.html', { timeout: 15_000 });

    // Confere status no DB
    const rooms = await readDbPath(request, 'rooms');
    const room = Object.values(rooms)[0];
    expect(room.status).toBe('playing');
    expect(room.playerNumbers['0']).toBe('1234');
    expect(room.playerNumbers['1']).toBe('5678');

    await ctxA.close();
    await ctxB.close();
  });
});
