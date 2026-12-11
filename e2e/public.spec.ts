import { test, expect } from '@playwright/test';
import { watchErrors, acceptNecessaryCookies } from './helpers';

const PAGES = ['/', '/methodology', '/benchmarks', '/faq', '/about', '/pricing', '/privacy', '/cookies', '/terms', '/certifications', '/contact'];

for (const path of PAGES) {
  test(`${path} renders without errors or horizontal scroll`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    await expect(page.locator('body')).not.toBeEmpty();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, 'horizontal scroll').toBeLessThanOrEqual(1);
    const text = await page.locator('body').innerText();
    expect(text).not.toMatch(/ISO 27001 Information Security|SOC 2 Type II Compliance|99\.9% uptime|Event Industry Council|\$29\/month|Trees Planted|San Francisco/i);
    expect(errors, errors.join('\n')).toEqual([]);
  });
}

test('consent banner appears once and remembers the choice', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('dialog', { name: 'Cookie preferences' })).toBeVisible();
  await acceptNecessaryCookies(page);
  await page.reload();
  await expect(page.getByRole('dialog', { name: 'Cookie preferences' })).toHaveCount(0);
});

test('contact form really sends', async ({ page }) => {
  await page.goto('/contact');
  await acceptNecessaryCookies(page);
  await page.getByLabel(/Your Name/).fill('E2E Tester');
  await page.getByLabel(/Email Address/).fill('e2e@example.test');
  await page.getByLabel(/Subject/).fill('Hello');
  await page.getByLabel(/Message/).fill('Testing the contact form.');
  await page.getByRole('button', { name: /Send Message/ }).click();
  await expect(page.getByText(/sent successfully/)).toBeVisible();
});
