import { expect, test } from '@playwright/test';

const pages = [
  {
    url: '/about',
    heading: 'About',
    text: 'This app is the reference app for Wove, built twice: in Nuxt and in Wove.',
    link: { name: 'About the data', href: '/about/data' },
  },
  {
    url: '/about/data',
    heading: 'About the data',
    text: 'Country data comes from the mledoze/countries dataset.',
    link: { name: 'Sources', href: '/about/data/sources' },
  },
  {
    url: '/about/data/sources',
    heading: 'Sources',
    text: 'The mledoze/countries dataset is open data under the Open Database License.',
    link: undefined,
  },
];

test.describe('About', { tag: ['@phase2', '@catch-all'] }, () => {
  for (const about of pages) {
    test(`shows ${about.url}`, async ({ page }) => {
      const response = await page.goto(about.url);
      expect(response?.status()).toBe(200);
      await expect(page).toHaveTitle(`${about.heading} – Countries`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(about.heading);
      await expect(page.getByText(about.text, { exact: true })).toBeVisible();
    });
  }

  for (const about of pages.filter((p) => p.link)) {
    test(`links from ${about.url} to ${about.link?.href ?? ''}`, async ({ page }) => {
      await page.goto(about.url);
      await expect(page.getByRole('link', { name: about.link?.name })).toHaveAttribute(
        'href',
        about.link?.href ?? '',
      );
    });
  }
});
