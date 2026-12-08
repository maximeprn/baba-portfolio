/**
 * Focus gallery math (S13) — pure, unit-tested.
 *
 * One scroller: a strip of thumbnails runs past the centre and the one at
 * the centre is shown large. Desktop: the strip runs down the left edge and
 * thumbnails bulge right as they pass. Phone: the strip runs along the
 * bottom and bulges up.
 *
 * Confirmed values (mockup review): no snap, a hard stop at both ends.
 */
export const EASE = 0.075; // the strip, per frame at 60 fps
export const EASE_BULGE = 0.16; // each thumbnail's bulge, per frame at 60 fps
export const EASE_DRAG = 0.2; // under a finger the strip keeps closer to the hand
export const GAIN = 0.8; // wheel distance kept, so trackpad inertia carries less far
export const MOBILE_MAX = 699;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** The same ease at any frame rate: a per-frame factor f at 60 fps over dt seconds. */
export const kf = (f, dt) => 1 - Math.pow(1 - f, dt * 60);

/**
 * Thumbnail sizes and centres along the strip.
 * c = how far the strip travels to bring that thumbnail to the centre.
 */
export function layoutStrip(ratios, { vw, vh }) {
  const mobile = vw <= MOBILE_MAX;
  const size = mobile ? 64 : clamp(vw * 0.078, 56, 110);
  const gap = mobile ? 12 : 16;
  let pos = 0;
  let prev = 0;
  const items = ratios.map((ar, i) => {
    const w = mobile ? size * ar : size;
    const h = mobile ? size : size / ar;
    const main = mobile ? w : h;
    if (i > 0) pos += prev / 2 + gap + main / 2;
    prev = main;
    return { ar, w, h, c: pos };
  });
  return { mobile, size, vw, vh, items, max: pos };
}

/** How far a thumbnail at distance d from the centre bulges out. */
export function bulgeFor(d, mobile) {
  const radius = mobile ? 220 : 280;
  const peak = mobile ? 24 : 64;
  const f = Math.max(0, 1 - Math.abs(d) / radius);
  return f * f * peak;
}

/** Where a thumbnail is drawn, given the strip position s and its bulge b. */
export function thumbPos(item, s, b, L) {
  if (L.mobile) return { x: L.vw / 2 + item.c - s - item.w / 2, y: L.vh - 12 - item.h - b };
  return { x: 16 + b, y: L.vh / 2 + item.c - s - item.h / 2 };
}

/** The thumbnail closest to strip position x. */
export function nearest(items, x) {
  let best = 0;
  let bd = Infinity;
  items.forEach((t, i) => {
    const d = Math.abs(t.c - x);
    if (d < bd) { bd = d; best = i; }
  });
  return best;
}

/** The large photo's box: as big as fits, never cropped. */
export function mainRect(ar, L) {
  const top = L.mobile ? 62 : 64;
  const bw = L.mobile ? L.vw - 32 - 22 : L.vw * 0.656;
  const bh = L.vh - top - (L.mobile ? 116 : 64);
  const w = Math.min(bw, bh * ar);
  const h = w / ar;
  return { x: (L.vw - w) / 2, y: top + (bh - h) / 2, w, h };
}

/** Strip target after a wheel step (hard stop at both ends). */
export function wheelTarget(target, delta, max) {
  return clamp(target + delta * GAIN, 0, max);
}

/** Strip target when a drag ends; a fast flick carries on, a still hand does not. */
export function flickTarget(target, velocity, heldMs, max) {
  const v = heldMs > 80 ? 0 : velocity;
  return clamp(target - v * 220, 0, max);
}
