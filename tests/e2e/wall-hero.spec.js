/**
 * The showreel opening (S3): the wall starts on a full-screen showreel with
 * the bio over it; scrolling closes it into a tile, pushing up at the top
 * opens it again.
 */
import { test, expect } from '@playwright/test';

const heroValue = (page) => page.evaluate(() => window.__wall.debug().hero);
const waitHero = (page, v) => page.waitForFunction((want) => window.__wall?.debug().hero === want, v);

test.describe('Wall showreel opening', () => {
  test.beforeEach(async ({ page }) => {
    // The loader has its own tests; start as if it already played.
    await page.addInitScript(() => sessionStorage.setItem('wall:intro-played', '1'));
    await page.goto('/wall');
    await page.waitForFunction(() => !!window.__wall);
  });

  test('opens on the full-screen showreel with the bio in white', async ({ page }) => {
    await waitHero(page, 1);
    const reel = await page.locator('.wall-tile-reel').first().boundingBox();
    const vp = page.viewportSize();
    expect(Math.round(reel.width)).toBe(vp.width);
    expect(Math.round(reel.height)).toBe(vp.height);
    await expect(page.locator('.wall-bio-over .wall-bio p').first()).toBeVisible();
    await expect(page.locator('.wall-stage')).toHaveClass(/is-hero/);
    // The centre title gives way to the bio.
    expect(await page.evaluate(() => window.__wall.debug().title)).toBeNull();
  });

  test('scrolling down closes it into a tile without moving the wall', async ({ page }) => {
    await waitHero(page, 1);
    await page.mouse.wheel(0, 1200);
    await waitHero(page, 0);
    expect(await page.evaluate(() => window.__wall.debug().target)).toBe(0);
    const reel = await page.locator('.wall-tile-reel').first().boundingBox();
    expect(reel.width).toBeLessThan(page.viewportSize().width / 2);
    await expect(page.locator('.wall-stage')).not.toHaveClass(/is-hero/);
  });

  test('pushing up at the top of the wall opens it again', async ({ page }) => {
    await page.mouse.wheel(0, 1200);
    await waitHero(page, 0);
    await page.mouse.wheel(0, -1200);
    await waitHero(page, 1);
  });

  test('a half-way push settles back open', async ({ page }) => {
    await waitHero(page, 1);
    await page.mouse.wheel(0, 150);
    await page.waitForFunction(() => window.__wall.debug().hero < 1);
    await waitHero(page, 1);
    expect(await heroValue(page)).toBe(1);
  });

  test('the sound button unmutes the reel and closing mutes it again', async ({ page }) => {
    await waitHero(page, 1);
    const sound = page.getByRole('button', { name: 'Sound on' });
    await expect(sound).toBeVisible();
    await sound.click();
    expect(await page.locator('.wall-tile-reel video').first().evaluate((v) => v.muted)).toBe(false);
    await page.mouse.wheel(0, 1200);
    await waitHero(page, 0);
    expect(await page.locator('.wall-tile-reel video').first().evaluate((v) => v.muted)).toBe(true);
    await expect(page.locator('.wall-sound')).toBeHidden();
  });

  test('coming back keeps the showreel closed and the same place', async ({ page }) => {
    await page.mouse.wheel(0, 1200);
    await waitHero(page, 0);
    await page.evaluate(() => window.__wall.scrollBy(1500));
    await page.waitForFunction(() => Math.abs(window.__wall.debug().scroll - 1500) < 1);
    await page.evaluate(() => {
      window.history.pushState({}, '', '/photos');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await page.waitForFunction(() => !window.__wall);
    await page.goBack();
    await page.waitForFunction(() => !!window.__wall);
    const d = await page.evaluate(() => window.__wall.debug());
    expect(d.hero).toBe(0);
    expect(d.target).toBe(1500);
  });
});
