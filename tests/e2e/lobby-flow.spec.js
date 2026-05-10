import { test, expect } from '@playwright/test';
import { resetEmulatorDatabase, loginAsPlayer, readDbPath } from './helpers.js';

test.describe('lobby flow', () => {
  test.beforeEach(async ({ request, page }) => {
    await resetEmulatorDatabase(request);
    await page.addInitScript(() => localStorage.clear());
  });

  test('jogador cria uma sala e cai em waiting', async ({ page }) => {
    await loginAsPlayer(page, 'Anfitriao');
    await page.fill('#roomName', 'Mesa A');
    await page.click('#createRoomForm button[type="submit"]');
    await page.waitForURL('**/waiting.html');
    await expect(page.locator('#roomName')).toContainText('Mesa A');
  });

  test('lista de salas vazia exibe estado neutro', async ({ page }) => {
    await loginAsPlayer(page, 'Solo');
    await expect(page.locator('#roomsList')).toContainText('Nenhuma sala disponível');
  });

  test('regression: hardcoded "João/Maria" foi removido do markup estático', async ({ page }) => {
    await loginAsPlayer(page, 'Auditor');
    await expect(page.locator('#roomsList')).not.toContainText('João');
    await expect(page.locator('#roomsList')).not.toContainText('Maria');
  });

  test('createRoom grava sala no DB com creator correto', async ({ page, request }) => {
    await loginAsPlayer(page, 'Criador');
    await page.fill('#roomName', 'Salinha');
    await page.click('#createRoomForm button[type="submit"]');
    await page.waitForURL('**/waiting.html');
    const rooms = await readDbPath(request, 'rooms');
    expect(rooms).not.toBeNull();
    const room = Object.values(rooms)[0];
    expect(room.name).toBe('Salinha');
    expect(room.status).toBe('waiting');
    expect(room.players['0']).toBeDefined();
  });
});
