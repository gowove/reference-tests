import { expect, test } from '@playwright/test';

const notFoundUrls = [
  ['a URL that matches no route', '/no-such-page'],
  ['an unknown country code', '/countries/xyz'],
] as const;

test.describe('Not found', { tag: ['@phase1', '@errors'] }, () => {
  for (const [what, url] of notFoundUrls) {
    test(`shows the not found page for ${what}`, async ({ page }) => {
      const response = await page.goto(url);
      expect(response?.status()).toBe(404);
      await expect(page).toHaveTitle('Page not found – Countries');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
      await expect(page.getByText("The page you asked for doesn't exist.")).toBeVisible();
      await expect(page.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute(
        'href',
        '/',
      );
    });
  }
});
