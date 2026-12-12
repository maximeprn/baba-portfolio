/**
 * Project pages (S8): /:slug, opened from the wall or directly.
 */
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { buildProjects } from '../../src/utils/projects.js';

const cms = JSON.parse(readFileSync(new URL('../../src/data/cms.json', import.meta.url), 'utf8'));
const projects = buildProjects({ films: cms.films, photoProjects: cms.photoProjects, wallOrder: cms.wall?.order ?? null });
const photo = projects.find((p) => p.type === 'photo' && p.tiles.length > 3);
const film = projects.find((p) => p.type === 'film' && p.vimeoUrl);
const indexOf = (slug) => projects.findIndex((p) => p.slug === slug);

const h1 = (page) => page.locator('[data-testid="project-page"] h1');

test.describe('Project page', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('wall:intro-played', '1'));
  });

  test('a photo project opens directly from its URL', async ({ page }) => {
    await page.goto(photo.url);
    await expect(h1(page)).toHaveText(photo.title);
    await expect(page.locator('.pj-ph')).toHaveCount(photo.tiles.length);
    await expect(page.locator('.pj-meta')).toContainText(`${photo.tiles.length} photographs`);
    await expect(page).toHaveTitle(new RegExp(photo.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  });

  test('/photos is still the live Photos page, not a project', async ({ page }) => {
    await page.goto('/photos');
    await expect(page.locator('[data-testid="project-page"]')).toHaveCount(0);
    await expect(page.locator('nav, header').first()).toBeVisible();
  });

  test('an unknown slug shows the 404', async ({ page }) => {
    await page.goto('/no-such-project-here');
    await expect(page.getByText('Page not found')).toBeVisible();
  });

  test('clicking a tile on the wall opens its project with the morph, once', async ({ page }) => {
    await page.goto('/wall');
    await page.waitForFunction(() => !!window.__wall);
    await page.mouse.wheel(0, 1200); // close the showreel
    await page.waitForFunction(() => window.__wall.debug().hero === 0);
    await page.evaluate(() => window.__wall.scrollBy(700));
    await page.waitForFunction(() => Math.abs(window.__wall.debug().scroll - 700) < 1);
    const target = await page.evaluate(() => {
      const el = [...document.querySelectorAll('a.wall-tile')].find((e) => {
        const r = e.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        return r.width > 40 && cy > 80 && cy < innerHeight - 40 && cx > 0 && cx < innerWidth;
      });
      const r = el.getBoundingClientRect();
      return { slug: el.dataset.project, x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    await page.mouse.click(target.x, target.y);
    await expect(page).toHaveURL(new RegExp(`/${target.slug}$`));
    await expect(page.locator('.pj')).toHaveClass(/is-morph/);
    await expect(page.locator('.pj-ghost')).toHaveCount(1);
    await expect(page.locator('.pj-ghost')).toHaveCount(0, { timeout: 3000 });
    // Resizing (or fullscreen toggling) after opening from the wall keeps the title visible.
    await page.setViewportSize({ width: 980, height: 760 });
    await expect(h1(page)).toBeVisible();
    await expect(h1(page)).not.toHaveClass(/pj-lines-measuring/);
    // A reload of the same entry does not play it again.
    await page.reload();
    await expect(h1(page)).toBeVisible();
    await expect(page.locator('.pj')).not.toHaveClass(/is-morph/);
    await expect(page.locator('.pj-ghost')).toHaveCount(0);
  });

  test('Close goes back to the wall where it was left', async ({ page }) => {
    await page.goto('/wall');
    await page.waitForFunction(() => !!window.__wall);
    await page.mouse.wheel(0, 1200);
    await page.waitForFunction(() => window.__wall.debug().hero === 0);
    await page.evaluate(() => window.__wall.scrollBy(2400));
    await page.waitForFunction(() => Math.abs(window.__wall.debug().scroll - 2400) < 1);
    const before = await page.evaluate(() => window.__wall.debug());
    await page.evaluate((url) => {
      window.history.pushState({}, '', url);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }, photo.url);
    await expect(h1(page)).toHaveText(photo.title);
    await page.getByRole('link', { name: 'Close' }).click();
    await expect(page).toHaveURL(/\/wall$/);
    // The title is set on the wall's first frame.
    await page.waitForFunction(() => !!window.__wall && window.__wall.debug().title !== null);
    const after = await page.evaluate(() => window.__wall.debug());
    expect(after.target).toBe(before.target);
    expect(after.title).toBe(before.title);
    expect(after.hero).toBe(0);
  });

  test('Next project follows wall order, and Close after a chain still goes to the wall', async ({ page }) => {
    const start = projects[0];
    await page.goto(start.url);
    for (let i = 1; i <= 3; i++) {
      await page.locator('.pj-next').click();
      await expect(h1(page)).toHaveText(projects[i % projects.length].title);
    }
    await expect(page.locator('.pj-sc')).toHaveJSProperty('scrollTop', 0);
    await page.getByRole('link', { name: 'Close' }).click();
    await expect(page).toHaveURL(/\/wall$/);
  });

  test('a film starts Vimeo immediately, stops to silent loop, and restarts via play button or Play with sound', async ({ page }) => {
    await page.goto(film.url);
    await expect(page.locator('[data-testid="project-page"]')).toHaveAttribute('data-type', 'film');
    const iframe = page.locator('.pj-frame iframe');
    await expect(iframe).toHaveCount(1);
    const src = await iframe.getAttribute('src');
    expect(src).toContain('player.vimeo.com/video/');
    expect(src).toContain('autoplay=1');

    // Stopping returns to the silent loop with both restart controls.
    await page.getByRole('button', { name: 'Stop' }).click();
    await expect(iframe).toHaveCount(0);
    await expect(page.locator('.pj-frame video')).toHaveJSProperty('muted', true);
    await expect(page.getByRole('button', { name: 'Play with sound' })).toBeFocused();

    // Restart via the play button over the video frame.
    const playOverlay = page.locator('.pj-frame button.pj-hit');
    await expect(playOverlay).toBeVisible();
    await playOverlay.click();
    await expect(iframe).toHaveCount(1);

    // Stop via Escape, then restart via the small "Play with sound" control.
    await page.keyboard.press('Escape');
    await expect(iframe).toHaveCount(0);
    await page.getByRole('button', { name: 'Play with sound' }).click();
    await expect(iframe).toHaveCount(1);
  });

  test('the header turns white over a photo scrolled under it', async ({ page }) => {
    await page.goto(photo.url);
    await page.locator('.pj-cover img').evaluate((img) => img.decode().catch(() => {}));
    const clipAtTop = await page.locator('.pj-hd-over').evaluate((e) => e.style.clipPath);
    await page.locator('.pj-sc').evaluate((sc) => {
      const cover = sc.querySelector('.pj-cover');
      sc.scrollTop = cover.offsetTop + 10;
    });
    await expect.poll(() => page.locator('.pj-hd-over').evaluate((e) => e.style.clipPath)).toContain('path(');
    expect(clipAtTop).not.toBe('');
    expect(indexOf(photo.slug)).toBeGreaterThanOrEqual(0);
  });
});
