import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests (production plan 0.6 walkthrough, automated). They start the backend against
 * a migrated test database and the Vite dev server. Required env: E2E_DB_HOST, E2E_DB_PORT,
 * E2E_DB_NAME, E2E_DB_USER, E2E_DB_PASSWORD, E2E_REDIS_PORT, E2E_REDIS_PASSWORD.
 */
const API_PORT = 58035;
const WEB_PORT = 18080;
const env = (k: string, d = '') => process.env[k] ?? d;

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${WEB_PORT}`, trace: 'retain-on-failure', ...devices['Desktop Chrome'] },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /public\.spec/ },
  ],
  webServer: [
    {
      command: 'npm run dev',
      cwd: './backend',
      port: API_PORT,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        PORT: String(API_PORT), NODE_ENV: 'test', FRONTEND_URL: `http://localhost:${WEB_PORT}`,
        DB_HOST: env('E2E_DB_HOST', '127.0.0.1'), DB_PORT: env('E2E_DB_PORT', '5432'), DB_NAME: env('E2E_DB_NAME', 'ecobserve_test'),
        DB_USER: env('E2E_DB_USER', 'postgres'), DB_PASSWORD: env('E2E_DB_PASSWORD', 'postgres'),
        REDIS_HOST: '127.0.0.1', REDIS_PORT: env('E2E_REDIS_PORT', '6379'), REDIS_PASSWORD: env('E2E_REDIS_PASSWORD', ''),
        RATE_LIMIT_AUTH_MAX: '1000', JWT_ACCESS_SECRET: 'e2e-access-secret-e2e-access-secret-01', JWT_REFRESH_SECRET: 'e2e-refresh-secret-e2e-refresh-secret-2',
      },
    },
    {
      command: `npx vite --port ${WEB_PORT} --strictPort`,
      port: WEB_PORT,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { VITE_API_URL: `http://localhost:${API_PORT}/api` },
    },
  ],
});
