import { defineConfig, devices } from '@playwright/test';

/**
 * Config dedicada à smoke pós-deploy. Não sobe webServer/emulator —
 * aponta diretamente para a URL de produção via SMOKE_URL.
 */
export default defineConfig({
  testDir: './tests/smoke',
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    trace: 'on-first-retry',
    screenshot: 'only-on-failure'
  },
  projects: [
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'] } }
  ]
});
