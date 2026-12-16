import { expect, test } from '@playwright/test';

test.describe('Home', { tag: ['@phase1', '@home'] }, () => {
  test('shows the title, intro and links', async ({ page }) => {
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle('Countries of the world – Countries');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Countries of the world');
    await expect(
      page.getByText('Browse every country, with open data from mledoze/countries.'),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'All countries' })).toHaveAttribute(
      'href',
      '/countries',
    );
  });

  test('lists the six regions in order', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 2, name: 'Regions' })).toBeVisible();
    const regions = ['Africa', 'Americas', 'Antarctic', 'Asia', 'Europe', 'Oceania'];
    const links = page.getByRole('list').getByRole('link');
    await expect(links).toHaveText(regions);
    for (const region of regions) {
      await expect(page.getByRole('link', { name: region, exact: true })).toHaveAttribute(
        'href',
        `/regions/${region.toLowerCase()}`,
      );
    }
  });

  test('links to all countries', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'All countries' }).click();
    await expect(page).toHaveURL('/countries');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('All countries');
  });
});
