// The reading pages (explainers, campaigns, organizer library) and how they
// join the intro and record: one header, links that resolve, nothing loaded
// from another host, and no statement that the record now contradicts.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { PAGES, ROOT } from '../scripts/site.mjs';
import { join } from 'node:path';

const READING = PAGES.filter((p) => p !== 'index.html');
const NAV = ['Record', 'Explainers', 'Campaigns', 'Organizer library'];

for (const path of READING) {
  test.describe(path, () => {
    test('loads clean, with the site header and no third-party requests', async ({ page, baseURL }) => {
      const problems = [];
      const foreign = [];
      page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
      page.on('pageerror', (e) => problems.push(String(e)));
      page.on('requestfailed', (r) => problems.push(`failed: ${r.url()}`));
      page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()}: ${r.url()}`));
      page.on('request', (r) => !r.url().startsWith(baseURL) && foreign.push(r.url()));
      await page.goto(`/${path}`);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('.site-nav a')).toHaveText(NAV);
      await expect(page.locator('.site-nav a[aria-current="page"]')).toHaveCount(1);
      expect(problems).toEqual([]);
      expect(foreign).toEqual([]);
    });

    test('every internal link resolves, fragment included', async ({ page, request }) => {
      await page.goto(`/${path}`);
      const links = await page.locator('a[href]').evaluateAll((els) => els.map((a) => ({ raw: a.getAttribute('href'), abs: a.href })));
      for (const { raw, abs } of links) {
        if (/^(https?:|mailto:)/.test(raw)) continue;
        const url = new URL(abs);
        const res = await request.get(url.pathname);
        expect(res.status(), `${path} -> ${raw}`).toBe(200);
        if (url.hash) expect(await res.text(), `${path} -> ${raw}`).toContain(`id="${url.hash.slice(1)}"`);
      }
    });

    test('does not scroll sideways on a phone', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`/${path}`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    });
  });
}

test('no reading page still calls a decided case open or points at the old addresses', () => {
  for (const path of READING) {
    const html = readFileSync(join(ROOT, path), 'utf8');
    expect(html, path).not.toMatch(/as of September 1, 2026\.<\/span>/);
    expect(html, path).not.toContain('comment window open through');
    expect(html, path).not.toContain('github.io/headwaters');
    expect(html, path).not.toContain('dashboard.html');
  }
});

test('a link from a reading page opens the record without playing the intro, which stays one link away', async ({ page }) => {
  await page.goto('/campaigns.html');
  await page.locator('.site-nav').getByRole('link', { name: 'Record' }).click();
  await expect(page.locator('#dashboard[data-ready="true"]')).toBeVisible();
  await expect(page.locator('body')).toHaveClass(/dashboard-mode/);
  await expect(page.locator('#intro')).toBeHidden();
  await expect(page.getByRole('link', { name: 'Replay intro' })).toHaveAttribute('href', '?replay=1');
  await expect(page.locator('.dash-nav a')).toHaveText(NAV);
});
