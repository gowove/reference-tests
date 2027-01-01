import { expect, test } from '@playwright/test';
import { regionAnswer } from './data.ts';

const regions = ['africa', 'americas', 'antarctic', 'asia', 'europe', 'oceania'] as const;

test.describe('One region', { tag: ['@phase2', '@dynamic'] }, () => {
  for (const slug of regions) {
    const region = regionAnswer(slug);

    test(`shows ${region.name}`, async ({ page }) => {
      const response = await page.goto(`/regions/${slug}`);
      expect(response?.status()).toBe(200);
      await expect(page).toHaveTitle(`${region.name} – Countries`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(region.name);
      const table = page.getByRole('table');
      await expect(table.getByRole('row')).toHaveCount(region.countries.length + 1);
      await expect(table.getByRole('row').nth(1).getByRole('cell').nth(1)).toHaveText(
        region.countries[0]?.name ?? '',
      );
    });
  }

  test('links from the home page', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Europe', exact: true }).click();
    await expect(page).toHaveURL('/regions/europe');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Europe');
  });
});
