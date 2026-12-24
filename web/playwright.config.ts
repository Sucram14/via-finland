import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests', timeout: 30000, fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  workers: 2,
  outputDir: '../test-results/pages',
  use: { baseURL: 'http://127.0.0.1:4173', channel: process.env.CI ? 'chromium' : 'chrome', serviceWorkers: 'block', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
  ],
  webServer: { command: 'node node_modules/vite/bin/vite.js preview --config web/vite.config.ts --host 127.0.0.1 --port 4173', cwd: '..', url: 'http://127.0.0.1:4173', reuseExistingServer: !process.env.CI, timeout: 30000 },
});
