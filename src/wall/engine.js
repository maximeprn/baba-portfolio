/**
 * Wall engine — the endless scrolling wall of project tiles.
 *
 * Plain DOM and one requestAnimationFrame loop, ported from the approved
 * mockup (S0). React only mounts it (src/pages/Wall.jsx).
 *
 *   - Scroll is eased: the wall closes 10% of the distance to the target per
 *     frame (frame-rate independent).
 *   - Tiles are drawn at y modulo the lap height, so going down never ends.
 *     Going up stops at the start of the current lap (where the showreel
 *     will sit, S3).
 *   - The cursor steers the wall a little: every tile drifts the same way
 *     (cursor right, wall left), tiles near the cursor the full distance and
 *     far ones under half of it. The tile under the pointer grows 4%.
 *   - Style writes only happen when a value changed, and tiles far off
 *     screen are hidden once and then skipped.
 */
import { computeWallLayout, clusterAt, mod } from './layout';
import { createTitle } from './title';
import { createMediaManager } from './media';
import { attachInput } from './input';

const EASE_SCROLL = 0.1;
const EASE_HOVER = 0.12;
const HOVER_SCALE = 1.04;
const DRIFT_X = 0.032; // share of the screen width the wall drifts sideways
const DRIFT_Y = 0.015; // the same drift up and down, just under half
const EASE_DRIFT = 0.07;
const EASE_WEIGHT = 0.06;
const WEIGHT_FAR = 0.42; // how much of the drift a far tile takes

function buildTile(p, pi, t, ti, title) {
  const el = document.createElement('div');
  el.className = `wall-tile${p.type === 'film' ? ' wall-tile-film' : ''}`;
  el.dataset.project = p.slug;
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', [p.client, p.title].filter(Boolean).join(', '));
  const img = document.createElement('img');
  img.alt = '';
  img.decoding = 'async';
  img.draggable = false;
  el.appendChild(img);
  let video = null;
  if (p.type === 'film') {
    video = document.createElement('video');
    Object.assign(video, { muted: true, loop: true, playsInline: true, preload: 'none' });
    video.setAttribute('aria-hidden', 'true');
    el.appendChild(video);
  }
  const copy = title.makeCopy();
  el.appendChild(copy);
  return {
    el, img, video, copy, data: t, project: p, pi, ti,
    lx: 0, ly: 0, lw: 10, lh: 10, layoutW: 10,
    wt: WEIGHT_FAR, hs: 1, hz: false, copyOn: false, hidden: false,
    sw: '', sh: '', st: '', imgSet: false, stopClip: null, clipUnsupported: false,
  };
}

export function createWall(stage, projects, { reduceMotion = false, canHover = false } = {}) {
  const title = createTitle(stage);
  const media = createMediaManager({ dpr: window.devicePixelRatio || 1, reduceMotion });
  const tiles = [];
  projects.forEach((p, pi) => p.tiles.forEach((t, ti) => {
    const tile = buildTile(p, pi, t, ti, title);
    stage.appendChild(tile.el);
    tiles.push(tile);
  }));
  const byKey = new Map(tiles.map((t) => [`${t.pi}:${t.ti}`, t]));

  const S = {
    vw: 0, vh: 0, L: null, scroll: 0, target: 0, pan: 0, panY: 0,
    mouse: { x: 0, y: 0, on: false }, hover: null, hoverNext: null, last: 0, raf: 0,
  };

  function layout() {
    const oldH = S.L?.H;
    S.vw = window.innerWidth;
    S.vh = window.innerHeight;
    S.L = computeWallLayout(projects, { vw: S.vw, vh: S.vh });
    for (const r of S.L.tiles) {
      const t = byKey.get(`${r.project}:${r.tile}`);
      Object.assign(t, { lx: r.x, ly: r.y, lw: r.w, lh: r.h, layoutW: r.w });
    }
    if (oldH) {
      // Keep the same place on the wall when the lap length changes.
      S.scroll = (S.scroll * S.L.H) / oldH;
      S.target = (S.target * S.L.H) / oldH;
    }
    title.place(S.vw, S.vh);
  }

  /** Move the scroll target; going up stops at the start of the lap. */
  function push(d) {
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

  const smooth = (f, dt) => (reduceMotion ? 1 : 1 - Math.pow(1 - f, dt * 60));

  function updateDrift(dt) {
    const magnet = S.mouse.on && !reduceMotion;
    const panT = magnet ? -(S.mouse.x / S.vw - 0.5) * 2 * S.vw * DRIFT_X : 0;
    const panYT = magnet ? -(S.mouse.y / S.vh - 0.5) * 2 * S.vw * DRIFT_Y : 0;
    S.pan += (panT - S.pan) * smooth(EASE_DRIFT, dt);
    S.panY += (panYT - S.panY) * smooth(EASE_DRIFT, dt);
    if (!magnet && Math.abs(S.pan) < 0.05) S.pan = 0;
    if (!magnet && Math.abs(S.panY) < 0.05) S.panY = 0;
    return magnet;
  }

  /** Where a tile is drawn this frame, before hover. */
  function position(tl, magnet, dt) {
    const { H, M } = S.L;
    let x = tl.lx;
    let y = mod(tl.ly - S.scroll + M, H) - M;
    if (S.pan || S.panY || magnet) {
      let tw = WEIGHT_FAR;
      if (magnet && y + tl.lh > -80 && y < S.vh + 80) {
        const gx = S.mouse.x - (x + tl.lw / 2);
        const gy = S.mouse.y - (y + tl.lh / 2);
        const mR = S.vw * 0.4;
        tw = WEIGHT_FAR + (1 - WEIGHT_FAR) * Math.exp(-(gx * gx + gy * gy) / (mR * mR));
      }
      tl.wt += (tw - tl.wt) * smooth(EASE_WEIGHT, dt);
      x += S.pan * tl.wt;
      y += S.panY * tl.wt;
    }
    return { x, y };
  }

  function hide(tl, hidden) {
    if (tl.hidden === hidden) return;
    tl.hidden = hidden;
    tl.el.style.visibility = hidden ? 'hidden' : '';
  }

  /** Grow the tile under the pointer; worked out from the pointer every frame. */
  function applyHover(tl, x, y, dt) {
    let { lw: w, lh: h } = tl;
    if (S.mouse.on && !reduceMotion) {
      const m = S.mouse;
      if (m.x >= x && m.x <= x + w && m.y >= y && m.y <= y + h) S.hoverNext = tl;
    }
    const want = S.hover === tl ? HOVER_SCALE : 1;
    tl.hs += (want - tl.hs) * smooth(EASE_HOVER, dt);
    if (Math.abs(tl.hs - 1) < 0.0005) tl.hs = 1;
    if (tl.hs !== 1) {
      x -= (w * (tl.hs - 1)) / 2;
      y -= (h * (tl.hs - 1)) / 2;
      w *= tl.hs;
      h *= tl.hs;
    }
    const hz = tl.hs > 1.004;
    if (hz !== tl.hz) {
      tl.hz = hz;
      tl.el.style.zIndex = hz ? '6' : '';
    }
    return { x, y, w, h };
  }

  function write(tl, x, y, w, h) {
    const sw = w.toFixed(1);
    const sh = h.toFixed(1);
    const st = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
    if (sw !== tl.sw) { tl.sw = sw; tl.el.style.width = `${sw}px`; }
    if (sh !== tl.sh) { tl.sh = sh; tl.el.style.height = `${sh}px`; }
    if (st !== tl.st) { tl.st = st; tl.el.style.transform = st; }
    const cross = title.crosses(x, y, w, h);
    if (cross !== tl.copyOn) {
      tl.copyOn = cross;
      tl.copy.style.display = cross ? 'block' : 'none';
    }
    if (cross) title.alignCopy(tl.copy, x, y);
  }

  function drawTile(tl, magnet, dt) {
    const p = position(tl, magnet, dt);
    const { vh, vw } = S;
    const onScreen = p.y + tl.lh > 0 && p.y < vh && p.x + tl.lw > 0 && p.x < vw;
    const near = p.y + tl.lh > -vh && p.y < 2 * vh;
    const drawn = p.y + tl.lh > -150 && p.y < vh + 150;
    media.update(tl, near, onScreen, drawn);
    hide(tl, !drawn);
    if (!drawn) return;
    const r = applyHover(tl, p.x, p.y, dt);
    write(tl, r.x, r.y, r.w, r.h);
  }

  function frame(now) {
    const dt = Math.min(0.1, (now - (S.last || now)) / 1000);
    S.last = now;
    S.scroll += (S.target - S.scroll) * smooth(EASE_SCROLL, dt);
    if (Math.abs(S.target - S.scroll) < 0.05) S.scroll = S.target;
    const cl = clusterAt(S.L.clusters, S.L.H, S.scroll + S.vh / 2);
    title.set(cl ? projects[cl.project] : null);
    const magnet = updateDrift(dt);
    S.hover = S.hoverNext;
    S.hoverNext = null;
    for (const tl of tiles) drawTile(tl, magnet, dt);
    S.raf = requestAnimationFrame(frame);
  }

  layout();
  const detachInput = attachInput(stage, {
    push,
    viewportHeight: () => S.vh,
    onMouse: canHover ? (x, y, on) => Object.assign(S.mouse, { x, y, on }) : null,
    onResize: layout,
  });
  S.raf = requestAnimationFrame(frame);

  return {
    destroy() {
      cancelAnimationFrame(S.raf);
      detachInput();
      title.destroy();
      for (const tl of tiles) media.stop(tl);
      stage.textContent = '';
    },
    // For tests and debugging.
    debug: () => ({ scroll: S.scroll, target: S.target, H: S.L.H, title: title.current()?.slug ?? null, playing: media.playingCount() }),
    scrollBy: push,
  };
}
