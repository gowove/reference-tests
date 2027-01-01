import { expect, test, type Page } from '@playwright/test';
import { country, DETAIL_COUNTRIES, formatArea, formatNumber } from './data.ts';

// The value shown next to a term in the description list.
const detail = (page: Page, term: string) =>
  page
    .locator('dl dt', { hasText: new RegExp(`^${term}$`) })
    .locator('xpath=following-sibling::dd[1]');

test.describe('One country', { tag: ['@phase1', '@loaders'] }, () => {
  for (const code of DETAIL_COUNTRIES) {
    const c = country(code);

    test(`shows ${c.name} (${code})`, { tag: '@head' }, async ({ page }) => {
      const response = await page.goto(`/countries/${code}`);
      expect(response?.status()).toBe(200);
      await expect(page).toHaveTitle(`${c.name} – Countries`);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute(
        'content',
        `${c.name}: capital, area, languages and neighbours.`,
      );
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(c.name);
      await expect(page.getByRole('img', { name: c.flag.alt })).toBeVisible();

      await expect(page.locator('dl dt')).toHaveText([
        'Official name',
        'Capital',
        'Region',
        'Subregion',
        'Area',
        'Languages',
        'Currencies',
      ]);
      await expect(detail(page, 'Official name')).toHaveText(c.officialName);
      await expect(detail(page, 'Capital')).toHaveText(
        c.capital.length > 0 ? c.capital.join(', ') : 'None',
      );
      await expect(detail(page, 'Region').getByRole('link', { name: c.region })).toHaveAttribute(
        'href',
        `/regions/${c.region.toLowerCase()}`,
      );
      await expect(detail(page, 'Subregion')).toHaveText(c.subregion ?? 'None');
      await expect(detail(page, 'Area')).toHaveText(formatArea(c.area));
      await expect(detail(page, 'Languages')).toHaveText(
        c.languages.length > 0 ? c.languages.join(', ') : 'None',
      );
      await expect(detail(page, 'Currencies')).toHaveText(
        c.currencies.length > 0
          ? c.currencies.map((cur) => `${cur.name} (${cur.code})`).join(', ')
          : 'None',
      );
    });

    if (c.borders.length === 0) {
      test(`shows that ${c.name} (${code}) has no neighbours`, async ({ page }) => {
        await page.goto(`/countries/${code}`);
        await expect(page.getByRole('heading', { level: 2, name: 'Neighbours' })).toBeVisible();
        await expect(page.getByText('No neighbours', { exact: true })).toBeVisible();
      });
    } else {
      test(`shows the neighbours of ${c.name} (${code})`, async ({ page }) => {
        await page.goto(`/countries/${code}`);
        await expect(page.getByRole('heading', { level: 2, name: 'Neighbours' })).toBeVisible();
        const neighbours = c.borders.map((b) => country(b));
        const names = neighbours.map((n) => n.name).sort((a, b) => a.localeCompare(b, 'en'));
        const list = page
          .getByRole('list')
          .filter({ has: page.getByRole('link', { name: names[0] ?? '', exact: true }) });
        await expect(list.getByRole('link')).toHaveText(names);
        for (const n of neighbours) {
          await expect(list.getByRole('link', { name: n.name, exact: true })).toHaveAttribute(
            'href',
            `/countries/${n.code}`,
          );
        }
      });
    }
  }

  test("says when the neighbours couldn't be loaded, and still shows the page", async ({
    page,
  }) => {
    const response = await page.goto('/countries/nbr');
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Testland');
    await expect(page.getByRole('heading', { level: 2, name: 'Neighbours' })).toBeVisible();
    await expect(page.getByText("Neighbours couldn't be loaded.", { exact: true })).toBeVisible();
  });

  test('numbers use en-US formatting', async ({ page }) => {
    const c = country('ata');
    await page.goto('/countries/ata');
    await expect(detail(page, 'Area')).toHaveText(`${formatNumber(c.area)} km²`);
    expect(formatNumber(c.area)).toContain(',');
  });
});
