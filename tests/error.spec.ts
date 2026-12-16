import { expect, test } from '@playwright/test';

test.describe('Error', { tag: ['@phase1', '@errors'] }, () => {
  test('shows the error page when a required loader fails', async ({ page }) => {
    const response = await page.goto('/countries/err');
    expect(response?.status()).toBe(500);
    await expect(page).toHaveTitle('Something went wrong – Countries');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Something went wrong');
    await expect(
      page.getByText("We couldn't load this page. Please try again later."),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute(
      'href',
      '/',
    );
  });
});
