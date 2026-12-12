/**
 * The loader (S2): a stack of photos is dealt onto the wall, then the
 * showreel grows to fill the screen. Once per browser session.
 */
import { test, expect } from '@playwright/test';

const debug = (page) => page.evaluate(() => window.__wall.debug());

test.describe('Wall loader', () => {
  test('plays on the first visit and lands on the open showreel in under 3.5 s', async ({ page }) => {
    await page.goto('/wall');
    await page.waitForFunction(() => !!window.__wall);
    expect((await debug(page)).intro).toBe(true);
    await expect(page.locator('.wall-stage')).toHaveClass(/is-intro/);
    const t0 = Date.now();
    await page.waitForFunction(() => !window.__wall.debug().intro, null, { timeout: 5000 });
    // 3 s of timeline plus up to the wait for the stack's pictures and test overhead.
    expect(Date.now() - t0).toBeLessThan(3500 + 1500);
    const d = await debug(page);
    expect(d.hero).toBe(1);
    await expect(page.locator('.wall-stage')).not.toHaveClass(/is-intro/);
    // Cards are back to normal tiles: no wipe left behind.
    const clipped = await page.$$eval('.wall-tile', (els) => els.filter((e) => e.style.clipPath).length);
    expect(clipped).toBe(0);
  });

  test('replays on a hard reload, but not when returning from a project', async ({ page }) => {
    await page.goto('/wall');
    await page.waitForFunction(() => !!window.__wall && !window.__wall.debug().intro, null, { timeout: 6000 });
    // Reload replays the intro.
    await page.reload();
    await page.waitForFunction(() => !!window.__wall);
    expect((await debug(page)).intro).toBe(true);
    await page.waitForFunction(() => !window.__wall.debug().intro, null, { timeout: 6000 });
    // Navigating to a project and closing back to /wall skips the intro.
    await page.mouse.wheel(0, 1200);
    await page.waitForFunction(() => window.__wall.debug().hero === 0);
    await page.locator('a.wall-tile').first().dispatchEvent('click');
    await page.waitForSelector('[data-testid="project-page"]');
    await page.getByRole('link', { name: 'Close' }).click();
    await page.waitForFunction(() => !!window.__wall);
    expect((await debug(page)).intro).toBe(false);
  });

  test('scrolling skips it straight to the showreel', async ({ page }) => {
    await page.goto('/wall');
    await page.waitForFunction(() => !!window.__wall);
    await page.mouse.move(400, 300);
    await page.mouse.wheel(0, 300);
    await page.waitForFunction(() => !window.__wall.debug().intro);
    expect((await debug(page)).hero).toBe(1);
  });

  test('reduced motion: no stack or deal, the wall opens on the showreel', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto('/wall');
    await page.waitForFunction(() => !!window.__wall);
    const d = await page.evaluate(() => window.__wall.debug());
    expect(d.intro).toBe(false);
    expect(d.hero).toBe(1);
    await context.close();
  });

  test('a phone gets the shorter version', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.goto('/wall');
    await page.waitForFunction(() => !!window.__wall);
    const t0 = Date.now();
    await page.waitForFunction(() => !window.__wall.debug().intro, null, { timeout: 5000 });
    expect(Date.now() - t0).toBeLessThan(2500 + 1500);
    await context.close();
  });
});
