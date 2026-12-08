import { defineConfig } from '@playwright/test';

export const E2E_PORT = 4310;

export default defineConfig({
  testDir: 'tests/e2e',
  globalSetup: './tests/e2e/global-setup.ts',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${E2E_PORT}`,
    // Локально — установленный Edge (браузер не скачивается), в CI — Chromium Playwright.
    ...(process.env.CI ? {} : { channel: process.env.E2E_BROWSER ?? 'msedge' }),
    viewport: { width: 1366, height: 850 },
    // Проверки контраста не должны попадать на середину анимации появления.
    contextOptions: { reducedMotion: 'reduce' },
    trace: 'retain-on-failure',
  },
});
