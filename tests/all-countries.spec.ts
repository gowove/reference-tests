import { expect, test } from '@playwright/test';
import { allCountries, country, formatArea } from './data.ts';

test.describe('All countries', { tag: ['@phase1', '@list'] }, () => {
  const countries = allCountries();

  test('shows the title and heading', async ({ page }) => {
    const response = await page.goto('/countries');
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle('All countries – Countries');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('All countries');
  });

  test('shows the country table with every country, in order', async ({ page }) => {
    await page.goto('/countries');
    const table = page.getByRole('table');
    await expect(table.getByRole('columnheader')).toHaveText(['Flag', 'Country', 'Region', 'Area']);
    // One header row, then one row per country.
    await expect(table.getByRole('row')).toHaveCount(countries.length + 1);
    await expect(table.getByRole('row').nth(1).getByRole('cell').nth(1)).toHaveText(
      countries[0]?.name ?? '',
    );
    await expect(table.getByRole('row').last().getByRole('cell').nth(1)).toHaveText(
      countries.at(-1)?.name ?? '',
    );
  });

  test('shows a country row as the spec says', async ({ page }) => {
    await page.goto('/countries');
    const sweden = country('swe');
    const row = page
      .getByRole('row')
      .filter({ has: page.getByRole('link', { name: 'Sweden', exact: true }) });
    await expect(row.getByRole('img', { name: sweden.flag.alt })).toBeVisible();
    await expect(row.getByRole('link', { name: 'Sweden', exact: true })).toHaveAttribute(
      'href',
      '/countries/swe',
    );
    await expect(row.getByRole('link', { name: 'Europe', exact: true })).toHaveAttribute(
      'href',
      '/regions/europe',
    );
    await expect(row.getByRole('cell').nth(3)).toHaveText(formatArea(sweden.area));
  });

  test('links to a country page', async ({ page }) => {
    await page.goto('/countries');
    await page.getByRole('link', { name: 'Sweden', exact: true }).click();
    await expect(page).toHaveURL('/countries/swe');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sweden');
  });
});
