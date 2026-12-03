import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './test',
  testMatch: '**/*.spec.ts',
  use: { baseURL: process.env.TEST_WEB_URL ?? 'http://127.0.0.1:8080', browserName: 'chromium' },
});
