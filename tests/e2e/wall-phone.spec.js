/**
 * The wall on a phone (S9).
 */
import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test.describe('Wall on a phone', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('wall:intro-played', '1'));
    await page.goto('/wall?skipIntro=1');
    await page.waitForFunction(() => !!window.__wall);
  });

  test('photos sit in two columns', async ({ page }) => {
    await page.evaluate(() => window.__wall.scrollBy(2500));
    await page.waitForFunction(() => Math.abs(window.__wall.debug().scroll - 2500) < 1);
    const lefts = await page.$$eval('.wall-tile[data-project]:not(.wall-tile-film)', (els) => els
      .filter((e) => e.style.visibility !== 'hidden')
      .map((e) => Math.round(e.getBoundingClientRect().left)));
    // Group lefts that are within 20 px of each other (the drift is off on touch).
    const groups = [];
    for (const x of lefts.sort((a, b) => a - b)) {
      if (!groups.length || x - groups[groups.length - 1] > 20) groups.push(x);
    }
    expect(groups.length).toBeLessThanOrEqual(2);
  });

  test('film tiles stay as posters on the wall; nothing streams', async ({ page }) => {
    for (let i = 0; i < 10; i++) {
      await page.evaluate(() => window.__wall.scrollBy(600));
      await page.waitForTimeout(80);
      // The showreel may play as it passes; project clips never do.
      const streaming = await page.$$eval('.wall-tile-film[data-project] video', (vs) => vs.filter((v) => v.src).length);
      expect(streaming).toBe(0);
    }
  });

  test('the switch is at the bottom, within thumb reach, and never covers the contact', async ({ page }) => {
    const seg = await page.getByRole('group', { name: 'Show' }).boundingBox();
    expect(seg.y).toBeGreaterThan(844 * 0.85);
    const contact = await page.locator('.wall-bars .wall-contact').boundingBox();
    expect(contact.x + contact.width).toBeLessThanOrEqual(seg.x);
    // Tap targets of at least 30 px tall.
    const btn = await page.getByRole('button', { name: 'Photo', exact: true }).first().boundingBox();
    expect(btn.height).toBeGreaterThanOrEqual(30);
  });

  test('a tap opens a project; a drag does not', async ({ page }) => {
    await page.evaluate(() => window.__wall.scrollBy(1200));
    await page.waitForFunction(() => Math.abs(window.__wall.debug().scroll - 1200) < 1);
    const target = await page.evaluate(() => {
      const el = [...document.querySelectorAll('a.wall-tile')].find((e) => {
        const r = e.getBoundingClientRect();
        return r.width > 40 && r.top > 100 && r.bottom < innerHeight - 140;
      });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    // A drag that starts on a tile: the wall scrolls and no page opens.
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, y) => cdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: type === 'touchEnd' ? [] : [{ x: target.x, y }],
    });
    await touch('touchStart', target.y);
    for (let d = 10; d <= 120; d += 10) await touch('touchMove', target.y - d);
    await touch('touchEnd');
    await page.waitForTimeout(300);
    await expect(page).toHaveURL(/\/wall/);

    await page.waitForTimeout(600); // past the drag guard
    const tap = await page.evaluate(() => {
      const el = [...document.querySelectorAll('a.wall-tile')].find((e) => {
        const r = e.getBoundingClientRect();
        return r.width > 40 && r.top > 100 && r.bottom < innerHeight - 140;
      });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    await page.touchscreen.tap(tap.x, tap.y);
    await expect(page.getByTestId('project-page')).toBeVisible();
  });
});
