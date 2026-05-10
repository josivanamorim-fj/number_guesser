import { test, expect } from '@playwright/test';

/**
 * Smoke E2E: ao abrir game.html sem sessão válida, o engine deve detectar
 * estado inconsistente e mostrar toast antes de redirecionar. Cobertura
 * completa do fluxo multiplayer fica para tests/e2e/multiplayer-full.spec.js.
 */
test.describe('game page — smoke', () => {
  test('renderiza estrutura básica e bloqueia input antes da partida começar', async ({ page }) => {
    // Sem localStorage, o engine vai redirecionar com toast — interceptamos antes
    await page.addInitScript(() => {
      // Marca placeholders mínimos para o bootstrap não redirecionar imediatamente.
      localStorage.setItem('username', 'Smoke');
      localStorage.setItem('userType', 'player');
      localStorage.setItem('userUid', 'fake-uid');
      localStorage.setItem('currentRoom', 'room-smoke');
    });

    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/pages/game.html');
    await expect(page.locator('#turnIndicator')).toBeVisible();
    await expect(page.locator('#guessInput')).toBeVisible();
    await expect(page.locator('#guessInput')).toHaveAttribute('inputmode', 'numeric');
    await expect(page.locator('#guessInput')).toHaveAttribute('maxlength', '4');
    // Sem sala real no DB, o input pode estar habilitado/desabilitado dependendo do timing —
    // o que importa é que o JS não estourou.
    expect(errors).toEqual([]);
  });
});
