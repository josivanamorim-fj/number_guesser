import { test, expect } from '@playwright/test';
import { resetEmulatorDatabase, loginAsPlayer } from './helpers.js';

/**
 * Catálogo de bugs já encontrados durante o redesign. Cada caso aqui
 * documenta o sintoma, a falha e prova que a regressão não voltou.
 */
test.describe('regression suite', () => {
  test.beforeEach(async ({ request, page }) => {
    await resetEmulatorDatabase(request);
    await page.addInitScript(() => localStorage.clear());
  });

  test('Firebase SDK uniforme — apenas 10.8.0 carrega', async ({ page }) => {
    const requests = [];
    page.on('request', (req) => {
      const url = req.url();
      if (url.includes('gstatic.com/firebasejs')) requests.push(url);
    });
    await loginAsPlayer(page, 'SDKAudit');
    // Pelo menos um app/auth/database carregado e nenhum referenciando 10.7.x
    expect(requests.length).toBeGreaterThan(0);
    expect(requests.every((url) => !/firebasejs\/10\.7\./.test(url))).toBe(true);
  });

  test('Service worker não referencia /script.js inexistente', async ({ request }) => {
    const sw = await request.get('/service-worker.js');
    expect(sw.ok()).toBe(true);
    const body = await sw.text();
    expect(body).not.toContain('/script.js');
    expect(body).toContain("CACHE_NAME = 'number-guesser-v");
  });

  test('manifest.json é JSON válido com ícones existentes', async ({ request }) => {
    const manifestRes = await request.get('/manifest.json');
    expect(manifestRes.ok()).toBe(true);
    const manifest = await manifestRes.json();
    expect(manifest.name).toBeTruthy();
    expect(Array.isArray(manifest.icons)).toBe(true);
    for (const icon of manifest.icons) {
      const iconRes = await request.get(`/${icon.src}`);
      expect(iconRes.ok(), `ícone ${icon.src} deve existir`).toBe(true);
    }
  });

  test('redirect prematuro para lobby exige Firebase auth coerente', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('username', 'Stale');
      localStorage.setItem('userType', 'player');
      localStorage.setItem('userUid', 'invalid');
    });
    await page.goto('/');
    // Sem auth Firebase real, deve mostrar login (não redirecionar)
    await expect(page.locator('#userForm')).toBeVisible({ timeout: 5_000 });
  });
});
