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
  return {
    mobile, cols, gut, colW,
    // Commanding alternating cinema width on desktop (~61vw, capped for ultrawide + viewport height).
    filmW: mobile ? vw - 2 * gut : Math.min(vw * 0.61, 960),
    filmMaxH: mobile ? vh * 0.65 : vh * 0.72,
    reelW: mobile ? vw * 0.62 : Math.min(vw * 0.3, 460),
    photoW: mobile ? colW * 0.88 : vw * 0.175,
    clusterGap: mobile ? vh * 0.24 : vh * 0.31,
    filmGap: mobile ? vh * 0.42 : vh * 0.31,
    photoGap: mobile ? vh * 0.065 : vh * 0.12,
  };
}

function placeReel(tile, y, vw, m) {
  const w = m.reelW;
  return [{ x: (vw - w) / 2, y, w, h: w / tile.aspectRatio }];
}

/** One film tile. `nth` counts films, alternating cleanly left / right on desktop. */
function placeFilm(tile, y, vw, m, nth) {
  const ar = tile.aspectRatio;
  if (m.mobile) {
    const w = m.filmW;
    return [{ x: m.gut, y, w, h: w / ar }];
  }
  const h = Math.min(m.filmMaxH, m.filmW / ar);
  const w = h * ar;
  const sidePad = Math.max(28, vw * 0.032);
  const side = nth % 2 === 1 ? 'left' : 'right';
  const x = side === 'left' ? sidePad : vw - sidePad - w;
  return [{ x, y, w, h, side, filmIndex: nth - 1 }];
}

/**
 * Column assignment plan for desktop photo clusters (5 columns: 0..4).
 * Full rows span all 5 columns; small series (1–4) and trailing partial rows
 * (e.g. the 6th photo of a 6-photo set) stay centred around the middle column
 * instead of dangling off the left or right edge.
 */
function desktopColumnPlan(count, pi) {
  const plan = [];
  let left = count;
  while (left >= 5) {
    plan.push(0, 1, 2, 3, 4);
    left -= 5;
  }
  if (left === 4) plan.push(1, 2, 3, 2);
  else if (left === 3) plan.push(1, 2, 3);
  else if (left === 2) {
    if (count > 2) plan.push(1, 3);
    else plan.push(...(pi % 2 === 0 ? [1, 2] : [2, 3]));
  } else if (left === 1) plan.push(2);
  return plan;
}

/**
 * Photo tiles in columns with brick stagger. On desktop, each tile follows a
 * centred column plan so partial rows never stick to the outer edges; on
 * mobile (2 columns), each photo takes the shorter column.
 */
function placePhotos(tiles, pi, y, vw, vh, m) {
  const { cols, mobile, colW, photoW: w } = m;
  const x0 = mobile ? m.gut : -w * 0.085;
  const pitch = mobile ? colW : (vw - w - 2 * x0) / (cols - 1);
  const plan = mobile ? null : desktopColumnPlan(tiles.length, pi);
  const rem = tiles.length % cols;
  // Choose stagger parity so trailing centred tiles tuck neatly into the niche above them.
  let flip = pi % 2;
  if (!mobile) {
    if (rem === 1 || rem === 4) flip = 0; // col 2 starts higher so its 2nd tile nestles between cols 1 & 3
    else if (rem === 2 && tiles.length > 2) flip = 1; // cols 1 & 3 start higher so their 2nd tiles flank col 2
  }
  const singleRow = mobile ? tiles.length <= cols : tiles.length <= 3 || tiles.length === 5;
  const avgH = tiles.reduce((sum, t) => sum + w / t.aspectRatio, 0) / tiles.length;
  const step = (avgH + m.photoGap) * (singleRow ? 0.24 : 0.34);
  const jitter = vh * (singleRow ? 0.03 : 0.035);
  const cur = [];
  for (let c = 0; c < cols; c++) {
    cur[c] = y + ((c + flip) % 2 ? step : 0) + rnd(pi * 11 + c) * jitter;
  }

  const rects = tiles.map((tile, ti) => {
    const seed = pi * 17 + ti * 5 + 3;
    let best;
    if (plan) {
      best = plan[ti];
    } else {
      best = 0;
      for (let c = 1; c < cols; c++) if (cur[c] < cur[best]) best = c;
    }
    const h = w / tile.aspectRatio;
    let x = x0 + best * pitch + (mobile ? (colW - w) / 2 : 0) + (rnd(seed + 1) - 0.5) * pitch * 0.04;
    // Outer columns: each photo hangs 5 to 12% of its width off the screen.
    if (!mobile && (best === 0 || best === cols - 1)) {
      const off = w * (0.05 + rnd(seed + 3) * 0.07);
      x = best === 0 ? -off : vw - w + off;
    }
    const rect = { x, y: cur[best], w, h };
    if (!mobile && cols % 2 === 1 && best === (cols - 1) / 2) rect.centerCol = true;
    cur[best] += h + m.photoGap * (0.85 + rnd(seed + 2) * 0.3);
    return rect;
  });

  // Pull the cluster flush to `y` so alternating stagger never adds phantom top space.
  const minY = Math.min(...rects.map((r) => r.y));
  const dy = y - minY;
  return dy ? rects.map((r) => ({ ...r, y: r.y + dy })) : rects;
}

function placeItem(item, ii, y, vw, vh, m, nth) {
  if (item.kind === 'reel') return placeReel(item.tiles[0], y, vw, m);
  if (item.type === 'film') return placeFilm(item.tiles[0], y, vw, m, nth);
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
  let sheetAnchorY = null;
  let firstFilmTop = null;
  let firstFilmH = null;

  // On desktop with a hero reel and 2+ visible films, reserve a clean viewport
  // band after the showreel for the 4×3 film contact sheet showing ALL films
  // together before they unfold sequentially into large alternating cuts.
  const visible = items
    .map((item, ii) => ({ item, ii }))
    .filter(({ item }) => item.tiles?.length && passesFilter(item, filter));
  const startsWithHeroReel = visible.length > 0 && visible[0].item.kind === 'reel';
  const totalVisibleFilms = visible.filter(({ item }) => item.kind !== 'reel' && item.type === 'film').length;
  const hasFilmSheet = !m.mobile && startsWithHeroReel && totalVisibleFilms >= 2;

  items.forEach((item, ii) => {
    if (!item.tiles?.length || !passesFilter(item, filter)) return;
    if (item.kind !== 'reel' && item.type === 'film') films++;
    let rects = placeItem(item, ii, y, vw, vh, m, films);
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
    if (item.kind !== 'reel' && item.type === 'film' && firstFilmTop === null) {
      firstFilmTop = y;
      firstFilmH = bottom - y;
    }
    clusters.push({ item: ii, top: y, bottom });
    if (clusters.length === 1 && hasFilmSheet) {
      // Reserve a clean viewport band + brief sticky dwell below the showreel for the 4×3 contact sheet.
      sheetAnchorY = Math.round(vh * 0.86);
      y = bottom + Math.max(m.clusterGap, Math.round(vh * 1.48));
    } else {
      const gap = m.mobile && item.type === 'film' ? m.filmGap : m.clusterGap;
      y = bottom + gap;
    }
  });

  const M = maxH + 120;
  const lastBottom = clusters.length ? clusters[clusters.length - 1].bottom : 0;
  // When the wall starts with a hero reel, leave at least a full viewport
  // (plus drift/hover margin) above it across the loop seam so no photo or
  // video from the end of the lap ever appears above the hero — neither at
  // scroll = 0 nor while scrolling through the infinite loop.
  const hasHeroReel = clusters.length > 0 && items[clusters[0].item].kind === 'reel';
  const seamGap = hasHeroReel
    ? Math.max(m.clusterGap, vh + Math.ceil(vw * 0.03) + 40)
    : m.clusterGap;
  // A lap is never shorter than a screen plus the margin, or a tile would
  // show twice at once.
  const H = Math.max(lastBottom + seamGap - firstTop, vh + M + 160);
  const dwellEnd = sheetAnchorY !== null ? sheetAnchorY + Math.round(vh * 0.42) : null;
  const filmSheet = hasFilmSheet && firstFilmTop !== null
    ? {
      count: totalVisibleFilms,
      anchorY: sheetAnchorY,
      dwellEnd,
      unfoldEnd: Math.max(dwellEnd + Math.round(vh * 0.52), Math.round(firstFilmTop - (vh - firstFilmH) / 2)),
    }
    : null;
  return { mobile: m.mobile, tiles, clusters, H, M, filmSheet };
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

/**
 * Alternative cluster lookup (test toggle): stays on a cluster up to its last
 * image (`cl.bottom`), then immediately switches to the next cluster as soon
 * as `lineY` passes below `cl.bottom` (wrapping cleanly across the loop seam).
 */
export function clusterAtBottomSwitch(clusters, H, lineY) {
  if (!clusters.length) return null;
  let best = null;
  let bestD = Infinity;
  for (const cl of clusters) {
    const d = mod(cl.bottom - lineY, H);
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
