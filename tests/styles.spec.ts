import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

// Decision 0051: every page links the shared stylesheet, served as it is, and no other CSS.
const shared = readFileSync(path.join(import.meta.dirname, '..', 'styles', 'styles.css'), 'utf8');

const pages = ['/', '/countries', '/countries/swe', '/no-such-page'];

test.describe('Shared stylesheet', { tag: ['@phase1', '@styles'] }, () => {
  for (const url of pages) {
    test(`${url} links the shared stylesheet and no other CSS`, async ({ page }) => {
      await page.goto(url);
      const stylesheets = page.locator('link[rel="stylesheet"]');
      await expect(stylesheets).toHaveCount(1);
      await expect(stylesheets).toHaveAttribute('href', '/styles.css');
      await expect(page.locator('style')).toHaveCount(0);
    });
  }

  test('serves the shared stylesheet unchanged', async ({ request }) => {
    const response = await request.get('/styles.css');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/css');
    expect(await response.text()).toBe(shared);
  });
});
