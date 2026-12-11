import { Page, expect } from '@playwright/test';
import { Client } from 'pg';

export const db = async () => {
  const c = new Client({
    host: process.env.E2E_DB_HOST || '127.0.0.1', port: Number(process.env.E2E_DB_PORT || 5432),
    database: process.env.E2E_DB_NAME || 'ecobserve_test', user: process.env.E2E_DB_USER || 'postgres', password: process.env.E2E_DB_PASSWORD || 'postgres',
  });
  await c.connect();
  return c;
};

/** Collect console errors and failed requests so tests can assert a page loaded cleanly. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|Download the React DevTools/.test(m.text())) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('response', (r) => { if (r.status() >= 400 && r.status() !== 401) errors.push(`HTTP ${r.status()} ${r.request().method()} ${r.url()}`); });
  return errors;
}

export async function acceptNecessaryCookies(page: Page) {
  const btn = page.getByRole('button', { name: 'Necessary only' });
  if (await btn.isVisible().catch(() => false)) await btn.click();
}

export async function registerViaApi(page: Page, tag: string) {
  const email = `${tag}-${Date.now()}@example.test`;
  const res = await page.request.post('http://localhost:58035/api/auth/register', {
    data: { email, password: 'Correct-Horse-9-Battery!', firstName: 'E2E', lastName: tag, organizationName: `E2E ${tag}` },
  });
  expect(res.status()).toBe(201);
  const body = await res.json();
  return { email, password: 'Correct-Horse-9-Battery!', orgId: body.organization.id as string, userId: body.user.id as string };
}

export async function loginViaUi(page: Page, email: string, password: string, redirect = '/') {
  await page.goto(`/login?redirect=${encodeURIComponent(redirect)}`);
  await acceptNecessaryCookies(page);
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}
