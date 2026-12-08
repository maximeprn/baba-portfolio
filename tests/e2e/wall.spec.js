/**
 * The wall (S4) and its centre title (S5), at /wall.
 * Opened with ?skipIntro=1: showreel closed, no loader (those have their own tests).
 */
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { buildProjects } from '../../src/utils/projects.js';

const cms = JSON.parse(readFileSync(new URL('../../src/data/cms.json', import.meta.url), 'utf8'));
const projects = buildProjects({ films: cms.films, photoProjects: cms.photoProjects, wallOrder: cms.wall?.order ?? null });
const TILE_COUNT = projects.reduce((n, p) => n + p.tiles.length, 0);

/** Wait until the eased scroll has caught up with its target. */
async function settle(page) {
  await page.waitForFunction(() => {
    const d = window.__wall?.debug();
    return d && Math.abs(d.scroll - d.target) < 0.5;
  });
}

test.describe('Wall', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/wall?skipIntro=1');
    await page.waitForFunction(() => !!window.__wall);
  });

  test('shows every tile of every visible project', async ({ page }) => {
    await expect(page.locator('.wall-tile[data-project]')).toHaveCount(TILE_COUNT);
    const slugs = await page.$$eval('.wall-tile[data-project]', (els) => new Set(els.map((e) => e.dataset.project)).size);
    expect(slugs).toBe(projects.length);
  });

  test('only tiles near the screen load a picture', async ({ page }) => {
    const withSrc = await page.$$eval('.wall-tile img', (imgs) => imgs.filter((i) => i.getAttribute('src')).length);
    expect(withSrc).toBeGreaterThan(0);
    expect(withSrc).toBeLessThan(TILE_COUNT / 3);
  });

  test('the showreel sits in the middle first, then the title names the first project', async ({ page }) => {
    expect(await page.evaluate(() => window.__wall.debug().title)).toBeNull();
    let first = null;
    for (let i = 0; i < 40 && !first; i++) {
      await page.evaluate(() => window.__wall.scrollBy(40));
      await settle(page);
      first = await page.evaluate(() => window.__wall.debug().title);
    }
    expect(first).toBe(projects[0].slug);
    await expect(page.locator('.wall-title:not(.wall-title-copy) .wall-title-lg')).toHaveText(projects[0].title);
  });

  test('scrolling changes the title and loads more pictures', async ({ page }) => {
    const before = await page.evaluate(() => window.__wall.debug().title);
    const srcBefore = await page.$$eval('.wall-tile img[src]', (i) => i.length);
    for (let i = 0; i < 12; i++) await page.mouse.wheel(0, 600);
    await settle(page);
    const after = await page.evaluate(() => window.__wall.debug().title);
    expect(after).not.toBe(before);
    expect(await page.$$eval('.wall-tile img[src]', (i) => i.length)).toBeGreaterThan(srcBefore);
  });

  test('going up from the start does not move the wall', async ({ page }) => {
    await page.mouse.wheel(0, -800);
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => window.__wall.debug().target)).toBe(0);
  });

  test('scrolling exactly one lap shows the same screen (endless loop)', async ({ page }) => {
    // Visible tiles as "slug@x,y", rounded to whole pixels (the lap length
    // is not a whole number, so positions can differ by a fraction).
    const visible = () => page.$$eval('.wall-tile', (els) => els
      .filter((e) => e.style.visibility !== 'hidden')
      .map((e) => {
        const [x, y] = (e.style.transform.match(/-?[\d.]+/g) || []).map(Number);
        return `${e.dataset.project}@${Math.round(x)},${Math.round(y)}`;
      })
      .sort());
    await page.evaluate(() => window.__wall.scrollBy(300));
    await settle(page);
    const a = await visible();
    await page.evaluate(() => window.__wall.scrollBy(window.__wall.debug().H));
    await settle(page);
    expect(await visible()).toEqual(a);
    expect(await page.evaluate(() => window.__wall.debug().title)).toBeTruthy();
  });

  test('no more than 3 clips play at once', async ({ page }) => {
    for (let i = 0; i < 6; i++) {
      await page.mouse.wheel(0, 900);
      await page.waitForTimeout(150);
      expect(await page.evaluate(() => window.__wall.debug().playing)).toBeLessThanOrEqual(3);
    }
  });

  test('leaving the wall gives normal page scrolling back', async ({ page }) => {
    // Which scroll events the page blocks. The Photos page has its own smooth
    // scroll that takes the wheel on desktop, so compare against a fresh load
    // instead of expecting "nothing blocked".
    const blocked = () => page.evaluate(() => {
      const wheel = new WheelEvent('wheel', { deltaY: 100, cancelable: true });
      const key = new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true });
      window.dispatchEvent(wheel);
      window.dispatchEvent(key);
      return { wheel: wheel.defaultPrevented, key: key.defaultPrevented };
    });
    await page.goto('/photos');
    await page.waitForTimeout(800);
    const fresh = await blocked();

    await page.goto('/wall?skipIntro=1');
    await page.waitForFunction(() => !!window.__wall);
    expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe('hidden');
    // Client-side navigation, as a link inside the app would do.
    await page.evaluate(() => {
      window.history.pushState({}, '', '/photos');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await page.waitForFunction(() => !window.__wall);
    await page.waitForTimeout(800);
    expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe('');
    expect(await blocked()).toEqual(fresh);
  });

  test('loads without console errors', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto('/wall');
    await page.waitForFunction(() => !!window.__wall);
    await page.mouse.wheel(0, 1200);
    await page.mouse.wheel(0, 1200);
    await settle(page);
    expect(errors).toEqual([]);
  });
});
