/**
 * Wall layout — pure geometry, no DOM.
 *
 * Ported from the approved wall mockup (S0). Every project becomes one
 * cluster, stacked top to bottom:
 *   - a film is one large tile, placed toward the left or the right;
 *   - a photo project is a brick stagger of one-column-wide photos. On
 *     desktop there are five columns, wider than the screen, so the two outer
 *     columns hang off its edges.
 *
 * The result is one "lap" of height H. The engine draws tile y positions
 * modulo H, which is what makes the wall loop endlessly.
 *
 * Deterministic: the same projects and viewport always give the same layout
 * (the scatter comes from a seeded hash, not Math.random).
 */

export const MOBILE_MAX = 699;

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

/** Spacing and sizes for one viewport. */
function metrics(vw, vh) {
  const mobile = vw <= MOBILE_MAX;
  const cols = mobile ? 2 : 5;
  const gut = mobile ? 14 : Math.max(24, vw * 0.035);
  const colW = (vw - 2 * gut) / cols;
  const pw = mobile ? colW * 0.84 : Math.min(colW * 0.8, 260);
  return {
    mobile,
    cols,
    gut,
    colW,
    filmW: mobile ? vw - 2 * gut : Math.min(pw * 2.8, vw * 0.46),
    photoW: mobile ? colW * 0.88 : vw * 0.175,
    // Clear space between two clusters.
    clusterGap: mobile ? vh * 0.26 : vh * 0.34,
    // Air between two photos in the same column.
    photoGap: mobile ? vh * 0.07 : vh * 0.17,
  };
}

/** One film tile, toward the left or the right of the screen. */
function placeFilm(tile, seed, y, vw, m) {
  const w = m.filmW;
  const h = w / tile.aspectRatio;
  const x = m.mobile
    ? m.gut
    : clamp(m.gut + (rnd(seed) > 0.5 ? 0.07 : 0.6) * (vw - 2 * m.gut - w), m.gut, vw - m.gut - w);
  return [{ x, y, w, h }];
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

/**
 * @param {Array<{type:string, tiles:Array<{aspectRatio:number}>}>} projects
 * @param {{vw:number, vh:number}} viewport
 * @returns {{
 *   mobile:boolean,
 *   tiles:Array<{project:number, tile:number, x:number, y:number, w:number, h:number}>,
 *   clusters:Array<{project:number, top:number, bottom:number}>,
 *   H:number,   // height of one lap
 *   M:number,   // margin: how far above the screen a tile is still drawn
 * }}
 */
export function computeWallLayout(projects, { vw, vh }) {
  const m = metrics(vw, vh);
  const tiles = [];
  const clusters = [];
  const firstTop = vh * 0.2;
  let y = firstTop;
  let maxH = 0;

  projects.forEach((p, pi) => {
    if (!p.tiles?.length) return;
    const rects = p.type === 'film'
      ? placeFilm(p.tiles[0], pi * 17 + 3, y, vw, m)
      : placePhotos(p.tiles, pi, y, vw, vh, m);
    let bottom = y;
    rects.forEach((r, ti) => {
      tiles.push({ project: pi, tile: ti, ...r });
      bottom = Math.max(bottom, r.y + r.h);
      maxH = Math.max(maxH, r.h);
    });
    clusters.push({ project: pi, top: y, bottom });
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
