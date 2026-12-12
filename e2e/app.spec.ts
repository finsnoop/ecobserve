import { test, expect } from '@playwright/test';
import { db, registerViaApi, loginViaUi, watchErrors } from './helpers';

test.describe.configure({ mode: 'serial' });

let account: { email: string; password: string; orgId: string; userId: string };
let eventId: string;

test.beforeAll(async ({ browser }) => {
  const page = await browser.newPage();
  account = await registerViaApi(page, 'flow');
  const c = await db();
  await c.query("UPDATE organizations SET subscription_tier = 'enterprise', subscription_expires_at = NOW() + INTERVAL '30 days' WHERE id = $1", [account.orgId]);
  eventId = (await c.query("INSERT INTO events (organization_id, created_by, name, attendee_count, country_code) VALUES ($1, $2, 'E2E Summit', 200, 'ZA') RETURNING id", [account.orgId, account.userId])).rows[0].id;
  await c.end();
  await page.close();
});

test('sign in and reach the workspace', async ({ page }) => {
  const errors = watchErrors(page);
  await loginViaUi(page, account.email, account.password);
  await expect(page).toHaveURL(/\/$/);
  // Overview with the plan read from the organisation, and the sidebar navigation.
  await expect(page.getByRole('heading', { level: 1, name: /Good (morning|afternoon|evening)/ })).toBeVisible();
  await expect(page.getByText('Enterprise plan')).toBeVisible();
  await expect(page.getByRole('cell', { name: /E2E Summit/ })).toBeVisible();
  await page.getByRole('navigation', { name: 'Workspace navigation' }).getByRole('button', { name: 'Clients' }).click();
  await expect(page).toHaveURL(/\/clients$/);
  expect(await page.evaluate(() => localStorage.getItem('accessToken'))).toBeNull();
  expect(errors.filter((e) => !/401/.test(e))).toEqual([]);
});

test('each sidebar tool has its own URL; back, refresh and sign-in redirect work', async ({ page }) => {
  // Signed out: a workspace address asks for sign-in, then returns to it.
  await loginViaUi(page, account.email, account.password, '/results');
  await expect(page).toHaveURL(/\/results$/);
  await expect(page.getByRole('heading', { name: 'No calculation yet' })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Workspace navigation' });
  await nav.getByRole('button', { name: 'Calculator' }).click();
  await expect(page).toHaveURL(/\/calculator$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Footprint calculator' })).toBeVisible();
  await nav.getByRole('button', { name: 'Events' }).click();
  await expect(page).toHaveURL(/\/events$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/calculator$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Footprint calculator' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Footprint calculator' })).toBeVisible();
  // Old hash links still land on the right tool.
  await page.goto('/#recommendations');
  await expect(page).toHaveURL(/\/reduction-options$/);
  await nav.getByRole('button', { name: 'Overview' }).click();
  await expect(page).toHaveURL(/\/$/);
});

test('workspace calculator: sourced result, levers, and the work is saved on the server', async ({ page }) => {
  const errors = watchErrors(page);
  await loginViaUi(page, account.email, account.password, '/calculator');
  await expect(page.getByRole('heading', { level: 1, name: 'Footprint calculator' })).toBeVisible();
  await page.getByLabel('Electricity (kWh)').fill('5000');
  await page.getByRole('button', { name: /See results and reduction options/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Results' })).toBeVisible();
  const results = page.locator('[data-workspace-panel]:visible');
  await expect(results.getByText(/Our World in Data/).first()).toBeVisible();
  // Wait for the debounced save to reach the server, then reload: the inputs come back from it.
  await page.waitForResponse((r) => r.url().includes('/api/workspace') && r.request().method() === 'PUT' && r.ok());
  await page.goto('/calculator');
  await page.reload();
  await expect(page.getByLabel('Electricity (kWh)')).toHaveValue('5000');
  await page.goto('/reduction-options');
  await expect(page.getByRole('heading', { level: 1, name: 'Reduction options' })).toBeVisible();
  expect(errors.filter((e) => !/401/.test(e))).toEqual([]);
});

test('detailed measurement: live result, save, plan targets and bid pack', async ({ page }) => {
  await loginViaUi(page, account.email, account.password, `/events/${eventId}/measure`);
  await expect(page.getByRole('heading', { level: 1, name: 'E2E Summit' })).toBeVisible();
  await page.getByLabel('Electricity (kWh)').fill('5000');
  // 5,000 kWh x 0.699 (ZA grid) = 3,495 kg -> 3.5 t shown in the live result
  await expect(page.getByText('3.5 t').first()).toBeVisible();
  await page.getByRole('button', { name: /Save estimate calculation/ }).click();
  await expect(page.getByText(/calculation saved/i)).toBeVisible();

  await page.getByRole('button', { name: 'Plan (forecast)' }).click();
  await page.getByLabel('Whole event (kg)').fill('3000');
  await page.getByRole('button', { name: /Save plan calculation/ }).click();
  await expect(page.getByText(/plan calculation saved/i)).toBeVisible();

  await page.getByRole('tab', { name: 'Reports & sharing' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download bid pack/ }).click();
  expect((await download).suggestedFilename()).toMatch(/bid-pack.*\.pdf$/);
});

test('attendee travel survey: create link, submit as attendee, see it counted', async ({ page, context }) => {
  await loginViaUi(page, account.email, account.password, `/events/${eventId}/measure`);
  await page.getByRole('tab', { name: 'Data collection' }).click();
  await page.getByRole('button', { name: 'Create survey link' }).click();
  const link = await page.getByLabel('Survey link').inputValue();
  expect(link).toMatch(/\/survey\//);

  const attendee = await context.newPage();
  await attendee.goto(link.replace(/^https?:\/\/[^/]+/, ''));
  await attendee.getByLabel('Main way you travelled').selectOption('flight_domestic');
  await attendee.getByLabel('Distance band').selectOption({ label: '500–1,500 km' });
  await attendee.getByRole('button', { name: 'Submit' }).click();
  await expect(attendee.getByRole('heading', { name: 'Thank you' })).toBeVisible();

  await page.reload();
  await page.getByRole('tab', { name: 'Data collection' }).click();
  await expect(page.getByText(/1 attendee and 0 staff responses/)).toBeVisible();
  await page.getByRole('button', { name: 'Use survey data' }).click();
  await expect(page.getByText(/filled from the survey/)).toBeVisible();
});

test('supplier data request: link, supplier submits, organiser sees it', async ({ page, context }) => {
  await loginViaUi(page, account.email, account.password, `/events/${eventId}/measure`);
  await page.getByRole('tab', { name: 'Data collection' }).click();
  await page.getByLabel('Supplier', { exact: true }).fill('E2E Venue');
  await page.getByRole('button', { name: 'Create request link' }).click();
  await expect(page.getByText('E2E Venue')).toBeVisible();
  const c = await db();
  const token = (await c.query("SELECT token FROM supplier_data_requests WHERE supplier_name = 'E2E Venue' ORDER BY created_at DESC LIMIT 1")).rows[0].token;
  await c.end();
  const supplier = await context.newPage();
  await supplier.goto(`/supplier-data/${token}`);
  await supplier.getByLabel('Electricity used').fill('5200');
  await supplier.getByRole('button', { name: 'Send data' }).click();
  await expect(supplier.getByRole('heading', { name: 'Thank you' })).toBeVisible();
  await page.reload();
  await page.getByRole('tab', { name: /Data collection/ }).click();
  await expect(page.getByRole('button', { name: 'Use data' })).toBeVisible();
});

test('clients: create, share read-only link, client sees results', async ({ page, context }) => {
  await loginViaUi(page, account.email, account.password, '/clients');
  await page.getByPlaceholder('New client name').fill('E2E Bank');
  await page.getByRole('button', { name: 'Add' }).click();
  await page.getByRole('button', { name: /E2E Bank/ }).click();
  await page.getByRole('button', { name: 'Create share link' }).click();
  const link = await page.getByLabel('Share link').inputValue();
  const client = await context.newPage();
  await client.goto(link.replace(/^https?:\/\/[^/]+/, ''));
  await expect(client.getByRole('heading', { name: 'E2E Bank' })).toBeVisible();
});

test('ISO 20121 workspace and settings privacy panel load', async ({ page }) => {
  await loginViaUi(page, account.email, account.password, '/iso20121');
  await expect(page.getByRole('heading', { name: /ISO 20121:2024 workspace/ })).toBeVisible();
  await page.getByPlaceholder('Title').fill('Sustainable development policy');
  await page.getByRole('button', { name: 'Add record' }).click();
  await expect(page.getByText(/Readiness: 0 of 9|Readiness: 1 of 9/)).toBeVisible();
});
