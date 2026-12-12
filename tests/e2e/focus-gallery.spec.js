/**
 * Focus gallery (S13) on a photo project page.
 */
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { buildProjects } from '../../src/utils/projects.js';

const cms = JSON.parse(readFileSync(new URL('../../src/data/cms.json', import.meta.url), 'utf8'));
const projects = buildProjects({ films: cms.films, photoProjects: cms.photoProjects, wallOrder: cms.wall?.order ?? null });
const photo = projects.find((p) => p.type === 'photo' && p.tiles.length >= 5);
const N = photo.tiles.length;

const state = (page) => page.evaluate(() => window.__focus.debug());
const settled = (page) => page.waitForFunction(() => {
  const d = window.__focus.debug();
  return Math.abs(d.cur - d.tgt) < 0.06;
});

test.describe('Focus gallery', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(photo.url);
    await page.waitForFunction(() => !!window.__focus);
  });

  test('opens at the photo that was clicked, with focus on Close', async ({ page }) => {
    await page.getByRole('button', { name: `Open photo 3 of ${N}` }).click();
    const dialog = page.getByRole('dialog', { name: 'Focus gallery' });
    await expect(dialog).toBeVisible();
    expect((await state(page)).active).toBe(2);
    await expect(page.locator('.fx-fig img')).toHaveAttribute('alt', `${photo.title}, photo 3 of ${N}`);
    await expect(page.getByRole('button', { name: 'Close' })).toBeFocused();
    await expect(page.locator('.fx-th')).toHaveCount(N);
    // The page behind cannot be reached while the gallery is open.
    expect(await page.locator('.pj-sc').evaluate((e) => e.inert)).toBe(true);
  });

  test('arrow keys step one photo and stop at the ends', async ({ page }) => {
    await page.getByRole('button', { name: `Open photo 1 of ${N}` }).click();
    await page.keyboard.press('ArrowDown');
    await settled(page);
    expect((await state(page)).active).toBe(1);
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    await settled(page);
    expect((await state(page)).active).toBe(0);
    expect((await state(page)).tgt).toBe(0);
  });

  test('the wheel moves the strip with a hard stop at the end, no snap', async ({ page }) => {
    await page.getByRole('button', { name: `Open photo 1 of ${N}` }).click();
    await page.mouse.move(600, 400);
    for (let i = 0; i < 20; i++) await page.mouse.wheel(0, 400);
    await settled(page);
    const d = await state(page);
    expect(d.tgt).toBe(d.max);
    expect(d.active).toBe(N - 1);
    // A small push leaves the strip where it lands (between photos is fine).
    await page.mouse.wheel(0, -30);
    await settled(page);
    expect((await state(page)).tgt).toBeCloseTo(d.max - 24, 5);
  });

  test('clicking a thumbnail brings it to the centre', async ({ page }) => {
    await page.getByRole('button', { name: `Open photo 1 of ${N}` }).click();
    await page.getByRole('button', { name: `Photo 4 of ${N}`, exact: true }).click();
    await settled(page);
    expect((await state(page)).active).toBe(3);
  });

  test('Escape closes the gallery but stays on the project; focus returns to the photo', async ({ page }) => {
    const opener = page.getByRole('button', { name: `Open photo 2 of ${N}` });
    await opener.click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Focus gallery' })).toBeHidden();
    await expect(page).toHaveURL(new RegExp(`${photo.url}$`));
    await expect(opener).toBeFocused();
    expect(await page.locator('.pj-sc').evaluate((e) => e.inert)).toBe(false);
    // A second Escape, with the gallery closed, goes back to the wall.
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/\/wall$/);
  });

  test('Close and clicking outside the photo close it', async ({ page }) => {
    await page.getByRole('button', { name: `Open photo 1 of ${N}` }).click();
    await page.getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('dialog', { name: 'Focus gallery' })).toBeHidden();

    await page.getByRole('button', { name: `Open photo 1 of ${N}` }).click();
    await page.mouse.click(page.viewportSize().width - 30, page.viewportSize().height - 30);
    await expect(page.getByRole('dialog', { name: 'Focus gallery' })).toBeHidden();
  });

  test('a drag on a phone moves the strip sideways', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.goto(photo.url);
    await page.waitForFunction(() => !!window.__focus);
    await page.evaluate(() => window.__focus.open(0));
    // Pointer drag from right to left along the strip.
    await page.mouse.move(300, 780);
    await page.mouse.down();
    for (let x = 300; x >= 100; x -= 20) await page.mouse.move(x, 780);
    await page.mouse.up();
    await settled(page);
    expect((await state(page)).tgt).toBeGreaterThan(100);
    await context.close();
  });
});
