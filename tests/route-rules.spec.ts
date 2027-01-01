import { expect, test } from '@playwright/test';
import { apiRequestCount } from './data.ts';

test.describe('Route rules', { tag: ['@phase3', '@route-rules'] }, () => {
  test('All countries is cached: repeated requests reach the countries API at most once', async ({
    request,
  }) => {
    // Warm the cache, then count.
    expect((await request.get('/countries')).status()).toBe(200);
    const before = await apiRequestCount('/countries');
    for (let i = 0; i < 3; i++) {
      expect((await request.get('/countries')).status()).toBe(200);
    }
    // At most one background refresh within the 60-second cache window.
    expect((await apiRequestCount('/countries')) - before).toBeLessThanOrEqual(1);
  });

  test('About is static: served the same on every request', async ({ request }) => {
    const first = await request.get('/about/data');
    const second = await request.get('/about/data');
    expect(first.status()).toBe(200);
    expect(await second.text()).toBe(await first.text());
  });

  test('Search is client-only: the server HTML holds no results', async ({ request, page }) => {
    const html = await (await request.get('/search?q=swe')).text();
    expect(html).not.toContain('<table');
    expect(html).not.toContain('Sweden');
    await page.goto('/search?q=swe');
    await expect(page.getByRole('link', { name: 'Sweden', exact: true })).toBeVisible();
  });
});
