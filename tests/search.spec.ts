import { expect, test } from '@playwright/test';
import { allCountries } from './data.ts';

test.describe('Search', { tag: ['@phase2', '@search'] }, () => {
  const countries = allCountries();
  const rows = (page: import('@playwright/test').Page) => page.getByRole('table').getByRole('row');

  test('shows the title, heading, search box and every country', async ({ page }) => {
    const response = await page.goto('/search');
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle('Search – Countries');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Search');
    await expect(page.getByRole('searchbox', { name: 'Search countries' })).toBeVisible();
    await expect(rows(page)).toHaveCount(countries.length + 1);
  });

  test('filters by name as you type, ignoring case, and keeps ?q= in step', async ({ page }) => {
    await page.goto('/search');
    await page.getByRole('searchbox', { name: 'Search countries' }).fill('SWE');
    const expected = countries.filter((c) => c.name.toLowerCase().includes('swe'));
    await expect(rows(page)).toHaveCount(expected.length + 1);
    await expect(rows(page).nth(1).getByRole('cell').nth(1)).toHaveText(expected[0]?.name ?? '');
    await expect(page).toHaveURL(/[?&]q=SWE\b/);
  });

  test('fills in the box from ?q=', async ({ page }) => {
    await page.goto('/search?q=swe');
    await expect(page.getByRole('searchbox', { name: 'Search countries' })).toHaveValue('swe');
    await expect(page.getByRole('link', { name: 'Sweden', exact: true })).toBeVisible();
  });

  test('says when nothing matches', async ({ page }) => {
    await page.goto('/search?q=zzzz');
    await expect(page.getByText('No countries match.', { exact: true })).toBeVisible();
    await expect(page.getByRole('table')).toHaveCount(0);
  });

  test('serves the country list at /api/countries', async ({ request }) => {
    const response = await request.get('/api/countries');
    expect(response.status()).toBe(200);
    const body = (await response.json()) as typeof countries;
    expect(body.map((c) => ({ ...c, flag: c.flag.alt }))).toEqual(
      countries.map((c) => ({ ...c, flag: c.flag.alt })),
    );
    expect(body[0]?.flag.url).toMatch(new RegExp(`/flags/${countries[0]?.code ?? ''}\\.svg$`));
  });
});
