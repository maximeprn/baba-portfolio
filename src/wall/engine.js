/**
 * Wall engine — the endless scrolling wall of project tiles.
 *
 * Plain DOM and one requestAnimationFrame loop, ported from the approved
 * mockup (S0). React only mounts it (src/pages/Wall.jsx).
 *
 *   - Scroll is eased: the wall closes 10% of the distance to the target per
 *     frame (frame-rate independent).
 *   - Tiles are drawn at y modulo the lap height, so going down never ends.
 *     Going up stops at the start of the current lap.
 *   - The cursor steers the wall a little (see motion.js).
 *   - Style writes only happen when a value changed, and tiles far off
 *     screen are hidden once and then skipped.
 */
import { computeWallLayout, clusterAt, mod, passesFilter } from './layout';
import { createTitle } from './title';
import { createMediaManager } from './media';
import { attachInput } from './input';
import { buildTile, easeRect, snapRect, setHidden, writeTile } from './tiles';
import { createMotion } from './motion';

const EASE_SCROLL = 0.1;
const EASE_LAYOUT = 0.14; // tiles moving to new places after a filter switch

export function createWall(stage, items, opts = {}) {
  const { reduceMotion = false, canHover = false, onOpen = null, initial = {} } = opts;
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
    vw: 0, vh: 0, L: null, filter: initial.filter || 'all',
    scroll: initial.scroll || 0, target: initial.scroll || 0,
    mouse: { x: 0, y: 0, on: false }, last: 0, raf: 0, inputOn: true,
  };
  const smooth = (f, dt) => (reduceMotion ? 1 : 1 - Math.pow(1 - f, dt * 60));
  const motion = createMotion({ reduceMotion, smooth });

  function layout(snap) {
    const oldH = S.L?.H;
    S.vw = window.innerWidth;
    S.vh = window.innerHeight;
    S.L = computeWallLayout(items, { vw: S.vw, vh: S.vh, filter: S.filter });
    for (const t of tiles) t.on = false;
    for (const r of S.L.tiles) {
      const t = byKey.get(`${r.item}:${r.tile}`);
      Object.assign(t, { lx: r.x, ly: r.y, lw: r.w, lh: r.h, layoutW: r.w, on: true });
    }
    for (const t of tiles) {
      t.el.classList.toggle('is-gone', !t.on);
      if (snap || t.fresh) { snapRect(t); t.fresh = false; }
    }
    if (oldH && snap) {
      // Keep the same place on the wall when the lap length changes.
      S.scroll = (S.scroll * S.L.H) / oldH;
      S.target = (S.target * S.L.H) / oldH;
    }
    title.place(S.vw, S.vh);
  }

  /** Move the scroll target; going up stops at the start of the lap. */
  function push(d) {
    if (!S.inputOn) return;
    const H = S.L.H;
    if (d < 0) {
      const base = Math.floor((S.target + 1) / H) * H;
      if (S.target + d < base) {
        S.target = base;
        return;
      }
    }
    S.target += d;
  }

  function drawTile(tl, dt, magnet) {
    easeRect(tl, smooth(EASE_LAYOUT, dt));
    const { H, M } = S.L;
    const y0 = mod(tl.cy - S.scroll + M, H) - M;
    const p = motion.drift(tl, tl.cx, y0, S, magnet, dt);
    const { vh, vw } = S;
    const onScreen = tl.on && p.y + tl.ch > 0 && p.y < vh && p.x + tl.cw > 0 && p.x < vw;
    const near = tl.on && p.y + tl.ch > -vh && p.y < 2 * vh;
    const drawn = p.y + tl.ch > -150 && p.y < vh + 150;
    media.update(tl, near, onScreen, drawn && tl.on);
    setHidden(tl, !drawn);
    if (!drawn) return;
    const r = motion.hover(tl, p.x, p.y, S, dt);
    writeTile(tl, r.x, r.y, r.w, r.h);
    const cross = tl.on && title.crosses(r.x, r.y, r.w, r.h);
    if (cross !== tl.copyOn) {
      tl.copyOn = cross;
      tl.copy.style.display = cross ? 'block' : 'none';
    }
    if (cross) title.alignCopy(tl.copy, r.x, r.y);
  }

  function frame(now) {
    const dt = Math.min(0.1, (now - (S.last || now)) / 1000);
    S.last = now;
    S.scroll += (S.target - S.scroll) * smooth(EASE_SCROLL, dt);
    if (Math.abs(S.target - S.scroll) < 0.05) S.scroll = S.target;
    const cl = clusterAt(S.L.clusters, S.L.H, S.scroll + S.vh / 2);
    const item = cl ? items[cl.item] : null;
    title.set(item && item.kind !== 'reel' ? item : null);
    const magnet = motion.updateDrift(S, dt);
    motion.beginFrame();
    for (const tl of tiles) drawTile(tl, dt, magnet);
    S.raf = requestAnimationFrame(frame);
  }

  /** Clicks on tiles open the project; a touch that dragged is not a click. */
  function onClick(e) {
    const a = e.target.closest('a.wall-tile');
    if (!a) return;
    e.preventDefault();
    if (input.dragged()) return;
    const tl = tiles.find((t) => t.el === a);
    if (tl && onOpen) onOpen(tl.item, tl.el.getBoundingClientRect(), tl.img.currentSrc || tl.img.src);
  }

  layout(true);
  const input = attachInput(stage, {
    push,
    viewportHeight: () => S.vh,
    onMouse: canHover ? (x, y, on) => Object.assign(S.mouse, { x, y, on }) : null,
    onResize: () => layout(true),
    enabled: () => S.inputOn,
  });
  stage.addEventListener('click', onClick);
  S.raf = requestAnimationFrame(frame);

  return {
    destroy() {
      cancelAnimationFrame(S.raf);
      input.detach();
      stage.removeEventListener('click', onClick);
      title.destroy();
      for (const tl of tiles) media.stop(tl);
      stage.textContent = '';
    },
    setFilter(f) {
      if (f === S.filter) return;
      S.filter = f;
      layout(false);
      S.scroll = S.target = 0;
    },
    setInputEnabled(on) { S.inputOn = on; },
    state: () => ({ scroll: S.target, filter: S.filter }),
    // For tests and debugging.
    debug: () => ({
      scroll: S.scroll, target: S.target, H: S.L.H, filter: S.filter,
      title: title.current()?.slug ?? null, playing: media.playingCount(),
      shown: items.filter((it) => passesFilter(it, S.filter)).length,
    }),
    scrollBy: push,
  };
}
