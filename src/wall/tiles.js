/**
 * Wall tiles: building the DOM for one tile and writing its position.
 *
 * Each tile keeps two rectangles: its place in the current layout (lx…) and
 * where it is drawn now (cx…). The drawn one eases toward the layout one, so
 * switching the filter moves tiles to their new places instead of jumping.
 */

export const WEIGHT_FAR = 0.42; // how much of the cursor drift a far tile takes

export function buildTile(item, ii, data, ti, title) {
  const isFilm = item.type === 'film';
  const el = document.createElement(item.kind === 'reel' ? 'div' : 'a');
  el.className = `wall-tile${isFilm ? ' wall-tile-film' : ''}${item.kind === 'reel' ? ' wall-tile-reel' : ''}`;
  if (item.kind !== 'reel') {
    el.href = item.url;
    el.tabIndex = -1; // keyboard users reach projects through the Index
    el.dataset.project = item.slug;
  } else {
    el.dataset.reel = item.reelOf;
  }
  el.setAttribute('aria-label', item.kind === 'reel' ? item.label : [item.client, item.title].filter(Boolean).join(', '));
  el.draggable = false;
  const img = document.createElement('img');
  img.alt = '';
  img.decoding = 'async';
  img.draggable = false;
  el.appendChild(img);
  let video = null;
  if (isFilm) {
    video = document.createElement('video');
    Object.assign(video, { muted: true, loop: true, playsInline: true, preload: 'none' });
    video.setAttribute('aria-hidden', 'true');
    el.appendChild(video);
  }
  const copy = title.makeCopy();
  el.appendChild(copy);
  return {
    el, img, video, copy, data, item, ii, ti,
    on: true, fresh: true,
    lx: 0, ly: 0, lw: 10, lh: 10, layoutW: 10,
    cx: 0, cy: 0, cw: 10, ch: 10,
    wt: WEIGHT_FAR, hs: 1, hz: false, copyOn: false, hidden: false,
    sw: '', sh: '', st: '', op: '', imgSet: false, stopClip: null, clipUnsupported: false,
  };
}

/** Ease the drawn rectangle toward the layout one (k = 1 snaps). */
export function easeRect(tl, k) {
  tl.cx += (tl.lx - tl.cx) * k;
  tl.cy += (tl.ly - tl.cy) * k;
  tl.cw += (tl.lw - tl.cw) * k;
  tl.ch += (tl.lh - tl.ch) * k;
}

export function snapRect(tl) {
  tl.cx = tl.lx;
  tl.cy = tl.ly;
  tl.cw = tl.lw;
  tl.ch = tl.lh;
}

/** Show or hide a tile; only touches the DOM when it changes. */
export function setHidden(tl, hidden) {
  if (tl.hidden === hidden) return;
  tl.hidden = hidden;
  tl.el.classList.toggle('is-hidden', hidden);
}

/**
 * Write size, position and opacity; only when a value changed.
 * When `w/h` is a uniform scale of the tile's layout box (film contact-sheet
 * unfold, hover zoom), animate purely via GPU `scale()` so Safari/WebKit never
 * triggers per-frame layout or video-surface reallocation.
 */
export function writeTile(tl, x, y, w, h, opacity = 1, extra = '') {
  const baseW = tl.lw > 0 ? tl.lw : w;
  const baseH = tl.lh > 0 ? tl.lh : h;
  const sx = w / baseW;
  const sy = h / baseH;
  const uniform = (!tl.copyOn || tl.covered) && Math.abs(sx - sy) < 0.02;
  let sw;
  let sh;
  let st;
  if (uniform) {
    sw = baseW.toFixed(1);
    sh = baseH.toFixed(1);
    if (Math.abs(sx - 1) < 0.001) {
      st = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)${extra}`;
    } else {
      const tx = x + (w - baseW) / 2;
      const ty = y + (h - baseH) / 2;
      st = `translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,0)${extra} scale(${sx.toFixed(4)})`;
    }
  } else {
    sw = w.toFixed(1);
    sh = h.toFixed(1);
    st = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)${extra}`;
  }
  const op = opacity >= 1 ? '' : opacity.toFixed(3);
  if (sw !== tl.sw) { tl.sw = sw; tl.el.style.width = `${sw}px`; }
  if (sh !== tl.sh) { tl.sh = sh; tl.el.style.height = `${sh}px`; }
  if (st !== tl.st) { tl.st = st; tl.el.style.transform = st; }
  if (op !== tl.op) { tl.op = op; tl.el.style.opacity = op; }
}

/** SVG path for a rectangle, for clip paths built from tiles. */
export function rectPath(x, y, w, h) {
  return `M${x.toFixed(1)} ${y.toFixed(1)}h${w.toFixed(1)}v${h.toFixed(1)}h${(-w).toFixed(1)}Z`;
}
