/**
 * Wall layout — pure geometry, no DOM.
 *
 * Ported from the approved wall mockup (S0). The wall is a list of items:
 * reels (the showreel, the photo slideshow) and projects. Every item that
 * passes the filter becomes one cluster, stacked top to bottom:
 *   - a reel is one centred tile; the first cluster sits mid-screen;
 *   - a film is one large tile, toward the left or the right. In the
 *     Film-only view films are larger still and alternate left and right;
 *   - a photo project is a brick stagger of one-column-wide photos. On
 *     desktop there are five columns, wider than the screen, so the two outer
 *     columns hang off its edges.
 *
 * The result is one "lap" of height H. The engine draws tile y positions
 * modulo H, which is what makes the wall loop endlessly.
 *
 * Deterministic: the same input always gives the same layout (the scatter
 * comes from a seeded hash, not Math.random).
 */

export const MOBILE_MAX = 699;
export const FILTERS = ['all', 'film', 'photo'];

/** Deterministic pseudo-random number in [0, 1) for a seed. */
export function rnd(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Modulo that is always positive. */
export function mod(a, n) {
  return ((a % n) + n) % n;
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Does an item show under a filter? The photo reel only shows in Photo. */
export function passesFilter(item, filter) {
  if (item.kind === 'reel') return item.reelOf === 'photo' ? filter === 'photo' : filter !== 'photo';
  return filter === 'all' || item.type === filter;
}

/** Spacing and sizes for one viewport. */
function metrics(vw, vh) {
  const mobile = vw <= MOBILE_MAX;
  const cols = mobile ? 2 : 5;
  const gut = mobile ? 14 : Math.max(24, vw * 0.035);
  const colW = (vw - 2 * gut) / cols;
  const pw = mobile ? colW * 0.84 : Math.min(colW * 0.8, 260);
  return {
    mobile, cols, gut, colW,
    filmW: mobile ? vw - 2 * gut : Math.min(pw * 2.8, vw * 0.46),
    // Film-only view: films larger still.
    bigFilmW: mobile ? vw - 2 * gut : Math.min(vw * 0.5, vh * 0.62 * (16 / 9)),
    reelW: mobile ? vw * 0.62 : Math.min(vw * 0.3, 460),
    photoW: mobile ? colW * 0.88 : vw * 0.175,
    clusterGap: mobile ? vh * 0.26 : vh * 0.34,
    photoGap: mobile ? vh * 0.07 : vh * 0.17,
  };
}

function placeReel(tile, y, vw, m) {
  const w = m.reelW;
  return [{ x: (vw - w) / 2, y, w, h: w / tile.aspectRatio }];
}

/** One film tile. `nth` counts films, for the left/right alternation. */
function placeFilm(tile, seed, y, vw, m, big, nth) {
  if (big) {
    const w = m.bigFilmW * (0.88 + rnd(seed + 6) * 0.12);
    const room = vw - 2 * m.gut - w;
    const x = m.mobile ? m.gut : m.gut + room * (nth % 2 ? 0.03 + rnd(seed) * 0.1 : 0.87 + rnd(seed) * 0.1);
    return [{ x, y, w, h: w / tile.aspectRatio }];
  }
  const w = m.filmW;
  const x = m.mobile
    ? m.gut
    : clamp(m.gut + (rnd(seed) > 0.5 ? 0.07 : 0.6) * (vw - 2 * m.gut - w), m.gut, vw - m.gut - w);
  return [{ x, y, w, h: w / tile.aspectRatio }];
}

/**
 * Photo tiles in columns: each photo goes to the column with the most room,
 * and neighbouring columns start half a step apart (the brick stagger).
 */
function placePhotos(tiles, pi, y, vw, vh, m) {
  const { cols, mobile, colW, photoW: w } = m;
  const x0 = mobile ? m.gut : -w * 0.085;
  const pitch = mobile ? colW : (vw - w - 2 * x0) / (cols - 1);
  const flip = pi % 2;
  const step = (w / tiles[0].aspectRatio + m.photoGap) / 2;
  const cur = [];
  for (let c = 0; c < cols; c++) cur[c] = y + ((c + flip) % 2 ? step : 0) + rnd(pi * 11 + c) * vh * 0.05;

  return tiles.map((tile, ti) => {
    const seed = pi * 17 + ti * 5 + 3;
    let best = 0;
    for (let c = 1; c < cols; c++) if (cur[c] < cur[best]) best = c;
    const h = w / tile.aspectRatio;
    let x = x0 + best * pitch + (mobile ? (colW - w) / 2 : 0) + (rnd(seed + 1) - 0.5) * pitch * 0.04;
    // Outer columns: each photo hangs 5 to 12% of its width off the screen.
    if (!mobile && (best === 0 || best === cols - 1)) {
      const off = w * (0.05 + rnd(seed + 3) * 0.07);
      x = best === 0 ? -off : vw - w + off;
    }
    const rect = { x, y: cur[best], w, h };
    cur[best] += h + m.photoGap * (0.85 + rnd(seed + 2) * 0.4);
    return rect;
  });
}

function placeItem(item, ii, y, vw, vh, m, filter, nth) {
  if (item.kind === 'reel') return placeReel(item.tiles[0], y, vw, m);
  if (item.type === 'film') return placeFilm(item.tiles[0], ii * 17 + 3, y, vw, m, filter === 'film', nth);
  return placePhotos(item.tiles, ii, y, vw, vh, m);
}

/**
 * @param {Array<{kind?:string, type:string, reelOf?:string, tiles:Array<{aspectRatio:number}>}>} items
 * @param {{vw:number, vh:number, filter?:string}} options
 * @returns {{
 *   mobile:boolean,
 *   tiles:Array<{item:number, tile:number, x:number, y:number, w:number, h:number}>,
 *   clusters:Array<{item:number, top:number, bottom:number}>,
 *   H:number,   // height of one lap
 *   M:number,   // margin: how far above the screen a tile is still drawn
 * }}
 */
export function computeWallLayout(items, { vw, vh, filter = 'all' }) {
  const m = metrics(vw, vh);
  const tiles = [];
  const clusters = [];
  let y = vh * 0.2;
  let firstTop = y;
  let maxH = 0;
  let films = 0;

  items.forEach((item, ii) => {
    if (!item.tiles?.length || !passesFilter(item, filter)) return;
    if (item.kind !== 'reel' && item.type === 'film') films++;
    let rects = placeItem(item, ii, y, vw, vh, m, filter, films);
    // The first cluster, when it is a reel, sits in the middle of the screen.
    if (!clusters.length && item.kind === 'reel') {
      const dy = (vh - rects[0].h) / 2 - y;
      rects = rects.map((r) => ({ ...r, y: r.y + dy }));
      y += dy;
      firstTop = y;
    }
    let bottom = y;
    rects.forEach((r, ti) => {
      tiles.push({ item: ii, tile: ti, ...r });
      bottom = Math.max(bottom, r.y + r.h);
      maxH = Math.max(maxH, r.h);
    });
    clusters.push({ item: ii, top: y, bottom });
    y = bottom + m.clusterGap;
  });

  const M = maxH + 120;
  const lastBottom = clusters.length ? clusters[clusters.length - 1].bottom : 0;
  // The gap across the loop seam equals the gap between any two clusters.
  // A lap is never shorter than a screen plus the margin, or a tile would
  // show twice at once.
  const H = Math.max(lastBottom + m.clusterGap - firstTop, vh + M + 160);
  return { mobile: m.mobile, tiles, clusters, H, M };
}

/**
 * The cluster crossing the line at `lineY` (wall coordinates, any lap).
 * Between two clusters it returns the nearest one, so the title never blanks.
 */
export function clusterAt(clusters, H, lineY) {
  if (!clusters.length) return null;
  const c = mod(lineY, H);
  let best = null;
  let bestD = Infinity;
  for (const cl of clusters) {
    if (c >= cl.top && c <= cl.bottom) return cl;
    let d = Math.abs(c - (cl.top + cl.bottom) / 2);
    d = Math.min(d, H - d);
    if (d < bestD) {
      bestD = d;
      best = cl;
    }
  }
  return best;
}

/** The small line above the title: "Veja · Film · 2025", "Photo · Editorial". */
export function titleSmallLine(p) {
  const type = p.type === 'film' ? 'Film' : 'Photo';
  return [p.client, type, p.year || p.category].filter(Boolean).join(' · ');
}
