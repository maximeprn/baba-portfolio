/**
 * Wall bars and contact (S12), the All / Film / Photo switch (S6) and the
 * Index (S7).
 */
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { buildProjects } from '../../src/utils/projects.js';

const cms = JSON.parse(readFileSync(new URL('../../src/data/cms.json', import.meta.url), 'utf8'));
const projects = buildProjects({ films: cms.films, photoProjects: cms.photoProjects, wallOrder: cms.wall?.order ?? null });
const films = projects.filter((p) => p.type === 'film');
const photos = projects.filter((p) => p.type === 'photo');

const debug = (page) => page.evaluate(() => window.__wall.debug());
const bars = (page) => page.getByRole('navigation', { name: 'Wall' });

test.describe('Wall bars, switch and Index', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('wall:intro-played', '1'));
    await page.goto('/wall?skipIntro=1');
    await page.waitForFunction(() => !!window.__wall);
  });

  test('bars show the views, the switch and the contact links', async ({ page }) => {
    await expect(bars(page).getByRole('button', { name: 'Wall', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(bars(page).getByRole('button', { name: 'All', exact: true })).toHaveAttribute('aria-pressed', 'true');
    const hrefs = await bars(page).locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
    expect(hrefs.some((h) => h.startsWith('tel:'))).toBe(true);
    expect(hrefs.some((h) => h.startsWith('mailto:'))).toBe(true);
    // The white copy is for the eyes only.
    const over = page.locator('.wall-bars-over');
    await expect(over).toHaveAttribute('aria-hidden', 'true');
    expect(await over.locator('button, a').evaluateAll((ns) => ns.every((n) => n.tabIndex === -1))).toBe(true);
  });

  test('the white copy of the bars is clipped to the tiles under them', async ({ page }) => {
    for (let i = 0; i < 30; i++) {
      await page.evaluate(() => window.__wall.scrollBy(120));
      await page.waitForTimeout(40);
      const clip = await page.locator('.wall-bars-over').evaluate((e) => e.style.clipPath);
      if (clip.startsWith('path(')) return;
    }
    throw new Error('no tile ever passed under a bar');
  });

  test('Film shows only films and opens the showreel; Photo only photo projects', async ({ page }) => {
    await bars(page).getByRole('button', { name: 'Film', exact: true }).click();
    await expect(bars(page).getByRole('button', { name: 'Film', exact: true })).toHaveAttribute('aria-pressed', 'true');
    let d = await debug(page);
    expect(d.filter).toBe('film');
    expect(d.shown).toBe(films.length);
    await page.waitForFunction(() => window.__wall.debug().hero === 1);
    const photoTilesShown = await page.$$eval('.wall-tile[data-project]:not(.wall-tile-film):not(.is-gone)', (e) => e.length);
    expect(photoTilesShown).toBe(0);

    await page.mouse.wheel(0, 1200); // close the showreel so the bars are clickable on paper
    await page.waitForFunction(() => window.__wall.debug().hero === 0);
    await bars(page).getByRole('button', { name: 'Photo', exact: true }).click();
    d = await debug(page);
    expect(d.filter).toBe('photo');
    expect(d.shown).toBe(photos.length);
    expect(d.target).toBe(0);
    const filmTilesShown = await page.$$eval('.wall-tile-film[data-project]:not(.is-gone)', (e) => e.length);
    expect(filmTilesShown).toBe(0);
  });

  test('the switch is kept when you come back', async ({ page }) => {
    await page.goto('/wall');
    await page.waitForFunction(() => !!window.__wall);
    // The showreel is open over the black bars; the click lands on their
    // white copy above it, as it does for a visitor.
    await bars(page).getByRole('button', { name: 'Photo', exact: true }).click({ force: true });
    await page.evaluate((url) => {
      window.history.pushState({}, '', url);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }, photos[0].url);
    await page.waitForFunction(() => !window.__wall);
    await page.goBack();
    await page.waitForFunction(() => !!window.__wall);
    expect((await debug(page)).filter).toBe('photo');
    await expect(bars(page).getByRole('button', { name: 'Photo', exact: true })).toHaveAttribute('aria-pressed', 'true');
  });

  test('Index lists every project, follows the switch and sorts by year', async ({ page }) => {
    await bars(page).getByRole('button', { name: 'Index', exact: true }).click();
    const index = page.getByTestId('wall-index');
    await expect(index).toBeVisible();
    await expect(index.locator('tbody tr')).toHaveCount(projects.length);
    await index.getByRole('button', { name: 'Film', exact: true }).click();
    await expect(index.locator('tbody tr')).toHaveCount(films.length);
    await index.getByRole('button', { name: /Year/ }).click();
    await expect(index.locator('th', { hasText: 'Year' })).toHaveAttribute('aria-sort', 'ascending');
    const years = await index.locator('tbody td.is-year').allInnerTexts();
    const known = years.filter(Boolean).map(Number);
    expect(known).toEqual([...known].sort((a, b) => a - b));
    await index.getByRole('button', { name: /Year/ }).click();
    await expect(index.locator('th', { hasText: 'Year' })).toHaveAttribute('aria-sort', 'descending');
  });

  test('the wall takes no scrolling while the Index is open; Escape closes it', async ({ page }) => {
    await bars(page).getByRole('button', { name: 'Index', exact: true }).click();
    const before = (await debug(page)).target;
    await page.keyboard.press('PageDown');
    await page.evaluate(() => window.__wall.scrollBy(500));
    expect((await debug(page)).target).toBe(before);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('wall-index')).toHaveCount(0);
    await page.evaluate(() => window.__wall.scrollBy(500));
    expect((await debug(page)).target).toBe(before + 500);
  });

  test('a row opens its project, from the keyboard too', async ({ page }) => {
    await bars(page).getByRole('button', { name: 'Index', exact: true }).click();
    const first = page.getByTestId('wall-index').locator('tbody tr').first().locator('a').first();
    await first.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('project-page')).toBeVisible();
  });
});
