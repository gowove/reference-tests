import { defineConfig, devices } from '@playwright/test';

// The app under test. Each reference app's CI starts the app and sets this.
const baseURL = process.env.REFERENCE_APP_URL ?? 'http://localhost:3000';

// Tags are cumulative (decision 0045): PHASE=2 runs every test tagged @phase1 or @phase2.
// Without PHASE, every test runs, as the Nuxt app does.
const rawPhase = process.env.PHASE;
const phase = rawPhase ? Number(rawPhase) : undefined;
if (phase !== undefined && !(Number.isInteger(phase) && phase >= 1 && phase <= 4)) {
  throw new Error(`PHASE must be a whole number from 1 to 4, got "${rawPhase ?? ''}"`);
}
const grep = phase === undefined ? undefined : new RegExp(`@phase[1-${String(phase)}]\\b`);

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  ...(grep ? { grep } : {}),
  use: {
    baseURL,
    trace: 'retain-on-failure',
  },
  // Chromium on every pull request; all three browsers nightly (testing.md).
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
