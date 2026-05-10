import { test, expect } from '@playwright/test';

/**
 * Smoke pós-deploy. Roda contra a URL pública (env SMOKE_URL ou Firebase Hosting padrão).
 * Não usa Firebase Emulator — apenas verifica que o app monta sem erros e
 * que assets críticos respondem 200.
 */
const TARGET = process.env.SMOKE_URL || 'https://number-guesser-63f12.web.app';

test.describe.configure({ mode: 'serial' });

test('home responde 200 e renderiza login', async ({ page, request }) => {
  const res = await request.get(TARGET);
  expect(res.status()).toBe(200);

  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(TARGET);
  await expect(page.locator('#userForm')).toBeVisible();
  expect(errors, 'JS errors no console em produção').toEqual([]);
});

test('manifest.json é válido', async ({ request }) => {
  const res = await request.get(`${TARGET}/manifest.json`);
  expect(res.status()).toBe(200);
  const manifest = await res.json();
  expect(manifest.name).toBeTruthy();
  expect(manifest.icons.length).toBeGreaterThan(0);
});

test('ícone PWA 192 e 512 carregam', async ({ request }) => {
  for (const size of [192, 512]) {
    const res = await request.get(`${TARGET}/icons/icon-${size}x${size}.png`);
    expect(res.status(), `icon-${size}x${size}.png deve responder 200`).toBe(200);
  }
});
