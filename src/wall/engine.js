/**
 * Wall engine — the endless scrolling wall of project tiles.
 *
 * Plain DOM and one requestAnimationFrame loop, ported from the approved
 * mockup (S0). React only mounts it (src/pages/Wall.jsx).
 *
 *   - Scroll is eased: the wall closes 10% of the distance to the target per
 *     frame (frame-rate independent).
 *   - Tiles are drawn at y modulo the lap height, so going down never ends.
 *     Going up stops at the top of the wall, and pushing further opens the
 *     full-screen showreel again (hero.js).
 *   - The cursor steers the wall a little (motion.js).
 *   - Style writes only happen when a value changed, and tiles far off
 *     screen are hidden once and then skipped.
 */
import { computeWallLayout, clusterAt, mod, passesFilter } from './layout';
import { createTitle } from './title';
import { createMediaManager } from './media';
import { attachInput } from './input';
import { buildTile, easeRect, snapRect, setHidden, writeTile, rectPath } from './tiles';
import { createMotion } from './motion';
import { createHero } from './hero';
import { createSlideshow } from './slideshow';
import { createIntro } from './intro';

const EASE_SCROLL = 0.1;
const EASE_LAYOUT = 0.14; // tiles moving to new places after a filter switch

export function createWall(stage, content, opts = {}) {
  const { items, bio = [] } = content;
  const {
    reduceMotion = false, canHover = false, onOpen = null, initial = {},
    intro: playIntro = false, onIntroEnd = null, chrome = null,
  } = opts;
  const title = createTitle(stage);
  const media = createMediaManager({ dpr: window.devicePixelRatio || 1, reduceMotion });
  const tiles = [];
  items.forEach((item, ii) => item.tiles.forEach((t, ti) => {
    const tile = buildTile(item, ii, t, ti, title);
    stage.appendChild(tile.el);
    tiles.push(tile);
  }));
  const byKey = new Map(tiles.map((t) => [`${t.ii}:${t.ti}`, t]));

  const S = {
    vw: 0, vh: 0, mobile: false, L: null, filter: initial.filter || 'all',
    scroll: initial.scroll || 0, target: initial.scroll || 0, reel: null,
    mouse: { x: 0, y: 0, on: false }, last: 0, raf: 0, inputOn: true, rects: [],
  };
  const smooth = (f, dt) => (reduceMotion ? 1 : 1 - Math.pow(1 - f, dt * 60));
  const motion = createMotion({ reduceMotion, smooth });
  const hasReel = items.some((it) => it.kind === 'reel');
  const hero = createHero(stage, {
    bio, reduceMotion, open: hasReel && !initial.heroClosed && !(playIntro && !reduceMotion),
    getReelVideo: () => S.reel?.video || null,
  });
  const slideshow = createSlideshow({ reduceMotion });
  // Bars and contact (S12), rendered by React into `chrome`; white copy clipped here.
  if (chrome) stage.appendChild(chrome);
  const barsOver = () => chrome?.querySelector('.wall-bars-over');
  let barsClip = '';
  let intro = null; // the loader, while it runs (S2)

  function layout(snap) {
    const oldH = S.L?.H;
    S.vw = window.innerWidth;
    S.vh = window.innerHeight;
    S.L = computeWallLayout(items, { vw: S.vw, vh: S.vh, filter: S.filter });
    S.mobile = S.L.mobile;
    S.posterOnly = S.mobile && !canHover;
    for (const t of tiles) t.on = false;
    for (const r of S.L.tiles) {
      const t = byKey.get(`${r.item}:${r.tile}`);
      Object.assign(t, { lx: r.x, ly: r.y, lw: r.w, lh: r.h, layoutW: r.w, on: true });
    }
    for (const t of tiles) {
      t.el.classList.toggle('is-gone', !t.on);
      if (snap || t.fresh) { snapRect(t); t.fresh = false; }
    }
    // The reel at the top of this view, if any, is the one the hero opens.
    const first = S.L.clusters[0];
    S.reel = first && items[first.item].kind === 'reel' ? byKey.get(`${first.item}:0`) : null;
    if (oldH && snap) {
      // Keep the same place on the wall when the lap length changes.
      S.scroll = (S.scroll * S.L.H) / oldH;
      S.target = (S.target * S.L.H) / oldH;
    }
    title.place(S.vw, S.vh);
    hero.layout(S, S.reel);
  }

  const lapBase = () => Math.floor((S.target + 1) / S.L.H) * S.L.H;

  /** Move the scroll target; the top of the wall stops it (or opens the hero). */
  function push(d) {
    if (!S.inputOn) return;
    if (intro?.on) { intro.end(); return; } // any input skips the loader
    const base = lapBase();
    if (S.reel && hero.consume(d, S, base)) {
      if (hero.isOpen()) S.target = base;
      return;
    }
    if (d < 0 && S.target + d < base) {
      S.target = base;
      return;
    }
    S.target += d;
  }

  /** Where a tile is drawn this frame. */
  function tileRect(tl, dt, magnet) {
    easeRect(tl, smooth(EASE_LAYOUT, dt));
    const { H, M } = S.L;
    const y0 = mod(tl.cy - S.scroll + M, H) - M;
    const p = motion.drift(tl, tl.cx, y0, S, magnet, dt);
    let r = { x: p.x, y: p.y, w: tl.cw, h: tl.ch, opacity: 1 };
    if (intro?.on) r = intro.tile(tl, r, S.now);
    if (tl === S.reel && hero.e > 0) {
      r = { ...hero.reelRect(r.x, r.y, r.w, r.h, S), opacity: r.opacity };
      tl.el.style.zIndex = '20';
    } else if (tl.item.kind === 'reel' && !intro?.on) {
      tl.el.style.zIndex = '';
    }
    return r;
  }

  function drawTile(tl, dt, magnet) {
    let r = tileRect(tl, dt, magnet);
    const { vh, vw } = S;
    const onScreen = tl.on && r.y + r.h > 0 && r.y < vh && r.x + r.w > 0 && r.x < vw;
    const near = tl.on && r.y + r.h > -vh && r.y < 2 * vh;
    const drawn = r.y + r.h > -150 && r.y < vh + 150;
    // Phones show posters on the wall (data and battery); the showreel still plays.
    const mayPlay = onScreen && (!S.posterOnly || tl.item.kind === 'reel');
    media.update(tl, near, mayPlay, drawn && tl.on);
    if (tl.item.slides) slideshow.update(tl, onScreen && tl.on);
    setHidden(tl, !drawn);
    if (!drawn) return;
    const opacity = r.opacity;
    r = motion.hover(tl, r, S, dt);
    writeTile(tl, r.x, r.y, r.w, r.h, opacity);
    // Only tiles you can actually see turn the bars and the bio white.
    if (tl.on && onScreen && opacity > 0.5 && !tl.el.style.clipPath) S.rects.push({ ...r, path: rectPath(r.x, r.y, r.w, r.h) });
    const cross = tl.on && title.visible() && title.crosses(r.x, r.y, r.w, r.h);
    if (cross !== tl.copyOn) {
      tl.copyOn = cross;
      tl.copy.style.display = cross ? 'block' : 'none';
    }
    if (cross) title.alignCopy(tl.copy, r.x, r.y);
  }

  function frame(now) {
    const dt = Math.min(0.1, (now - (S.last || now)) / 1000);
    S.last = now;
    S.now = now;
    S.scroll += (S.target - S.scroll) * smooth(EASE_SCROLL, dt);
    if (Math.abs(S.target - S.scroll) < 0.05) S.scroll = S.target;
    const introOn = !!intro?.on;
    const e = introOn ? hero.set(intro.heroAt(now)) : hero.update(dt, now);
    const cl = clusterAt(S.L.clusters, S.L.H, S.scroll + S.vh / 2);
    const item = cl && !introOn ? items[cl.item] : null;
    title.set(item && item.kind !== 'reel' ? item : null);
    // The title gives way to the bio while the showreel fills the screen.
    title.setOpacity(introOn ? 0 : Math.max(0, Math.min(1, 1 - e * 3)));
    motion.setEnabled(e < 0.01 && !introOn);
    const magnet = motion.updateDrift(S, dt);
    motion.beginFrame();
    S.rects = [];
    for (const tl of tiles) drawTile(tl, dt, magnet);
    hero.drawBio(S, S.rects, !introOn || intro.bioVisible(now));
    clipBars();
    S.raf = requestAnimationFrame(frame);
  }

  /** White bars only over the tiles under the top and bottom bars. */
  function clipBars() {
    const over = barsOver();
    if (!over) return;
    const edgeTop = S.mobile ? 60 : 90;
    const edgeBot = S.vh - (S.mobile ? 90 : 130);
    let path = '';
    for (const r of S.rects) if (r.y < edgeTop || r.y + r.h > edgeBot) path += r.path;
    const clip = path ? `path('${path}')` : 'inset(50%)';
    if (clip !== barsClip) {
      barsClip = clip;
      over.style.clipPath = clip;
    }
  }

  /** Clicks: a project tile opens the project; the small reel reopens the hero. */
  function onClick(e) {
    const el = e.target.closest('.wall-tile');
    if (!el) return;
    e.preventDefault();
    if (intro?.on) { intro.end(); return; }
    if (input.dragged()) return;
    const tl = tiles.find((t) => t.el === el);
    if (!tl) return;
    if (tl.item.kind === 'reel') {
      if (tl === S.reel && !hero.isOpen()) { S.target = lapBase(); hero.open(); }
      return;
    }
    if (onOpen) onOpen(tl.item, tl.el.getBoundingClientRect(), tl.img.currentSrc || tl.img.src);
  }

  layout(true);
  const input = attachInput(stage, {
    push,
    viewportHeight: () => S.vh,
    onMouse: canHover ? (x, y, on) => Object.assign(S.mouse, { x, y, on }) : null,
    onResize: () => { intro?.end(); layout(true); },
    enabled: () => S.inputOn,
  });
  stage.addEventListener('click', onClick);
  if (playIntro && !reduceMotion && S.reel) {
    intro = createIntro({
      tiles, S,
      preload: (tl) => media.update(tl, true, false, false),
      onEnd: () => { hero.set(1); stage.classList.remove('is-intro'); onIntroEnd?.(); },
    });
    stage.classList.add('is-intro');
  } else if (playIntro) {
    onIntroEnd?.(); // reduced motion: the wall just fades in (CSS), nothing to deal
  }
  S.raf = requestAnimationFrame(frame);

  return {
    destroy() {
      cancelAnimationFrame(S.raf);
      intro?.cancel();
      input.detach();
      stage.removeEventListener('click', onClick);
      title.destroy();
      slideshow.destroy();
      for (const tl of tiles) media.stop(tl);
      stage.textContent = '';
    },
    /** Switch All / Film / Photo; lands on that view's showreel. */
    setFilter(f) {
      if (f === S.filter) return;
      intro?.end();
      S.filter = f;
      layout(false);
      S.scroll = S.target = 0;
      if (S.reel) hero.open(); else hero.close();
    },
    setInputEnabled(on) { S.inputOn = on; },
    state: () => ({ scroll: S.target, filter: S.filter, heroClosed: !hero.isOpen() }),
    // For tests and debugging.
    debug: () => ({
      scroll: S.scroll, target: S.target, H: S.L.H, filter: S.filter, hero: hero.e, intro: !!intro?.on,
      title: title.current()?.slug ?? null, playing: media.playingCount(),
      shown: items.filter((it) => it.kind !== 'reel' && passesFilter(it, S.filter)).length,
    }),
    scrollBy: push,
  };
}
