import { test, expect } from '@playwright/test';
import { resetEmulatorDatabase } from './helpers.js';

test.describe('login page', () => {
  test.beforeEach(async ({ request, page }) => {
    await resetEmulatorDatabase(request);
    await page.addInitScript(() => localStorage.clear());
  });

  test('mostra abas Jogador / Dev e formulário do jogador', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#tab-player')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#username')).toBeVisible();
  });

  test('valida nome curto antes de chamar Firebase', async ({ page }) => {
    await page.goto('/');
    await page.fill('#username', 'ab');
    await page.click('#userForm button[type="submit"]');
    await expect(page.locator('#userError')).toContainText('curto');
  });

  test('aceita nome válido e redireciona para lobby', async ({ page }) => {
    await page.goto('/');
    await page.fill('#username', 'Jogador1');
    await page.click('#userForm button[type="submit"]');
    await page.waitForURL('**/lobby.html', { timeout: 10_000 });
    await expect(page.locator('#userBadge')).toContainText('Jogador1');
  });

  test('regression: redirect para lobby só acontece se Firebase confirma sessão', async ({ page }) => {
    // Coloca apenas localStorage stale, sem auth Firebase.
    await page.addInitScript(() => {
      localStorage.setItem('username', 'Stale');
      localStorage.setItem('userType', 'player');
      localStorage.setItem('userUid', 'fake-uid-without-firebase');
    });
    await page.goto('/');
    // Como não há sessão real, deve mostrar o login (sem redirect em loop).
    await expect(page.locator('#userForm')).toBeVisible({ timeout: 5_000 });
  });

  test('alterna para aba Dev e exige usuário/senha', async ({ page }) => {
    await page.goto('/');
    await page.click('#tab-dev');
    await expect(page.locator('#tab-dev')).toHaveAttribute('aria-selected', 'true');
    await page.click('#devForm button[type="submit"]');
    await expect(page.locator('#devError')).toContainText('Preencha');
  });
});
