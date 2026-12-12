/**
 * Cursor motion on the wall, from the approved mockup:
 *
 *   - Drift: every tile slides the same way on one shared, eased drift
 *     (cursor right, wall left; a little up and down too), but tiles near the
 *     cursor travel the full distance and far ones under half of it. One
 *     direction and one timing keep it flowing; the weighting keeps it from
 *     moving as a slab.
 *   - Hover: the tile under the pointer grows 4% and comes forward. Worked
 *     out from the pointer position every frame, so it stays right while the
 *     wall scrolls under a still mouse.
 */
import { WEIGHT_FAR } from './tiles';

const DRIFT_X = 0.032; // share of the screen width the wall drifts sideways
const DRIFT_Y = 0.015; // the same drift up and down, just under half
const EASE_DRIFT = 0.07;
const EASE_WEIGHT = 0.06;
const EASE_HOVER = 0.12;
const HOVER_SCALE = 1.04;

export function createMotion({ reduceMotion, smooth }) {
  let pan = 0;
  let panY = 0;
  let hover = null;
  let hoverNext = null;
  let enabled = true;

  /** Ease the shared drift toward the cursor. Returns whether it is active. */
  function updateDrift(S, dt) {
    const magnet = enabled && S.mouse.on && !reduceMotion;
    const panT = magnet ? -(S.mouse.x / S.vw - 0.5) * 2 * S.vw * DRIFT_X : 0;
    const panYT = magnet ? -(S.mouse.y / S.vh - 0.5) * 2 * S.vw * DRIFT_Y : 0;
    pan += (panT - pan) * smooth(EASE_DRIFT, dt);
    panY += (panYT - panY) * smooth(EASE_DRIFT, dt);
    if (!magnet && Math.abs(pan) < 0.05) pan = 0;
    if (!magnet && Math.abs(panY) < 0.05) panY = 0;
    return magnet;
  }

  function beginFrame() {
    hover = hoverNext;
    hoverNext = null;
  }

  /** A tile's drifted position. */
  function drift(tl, x, y, S, magnet, dt) {
    if (!pan && !panY && !magnet) return { x, y };
    let tw = WEIGHT_FAR;
    if (magnet && tl.on && y + tl.ch > -80 && y < S.vh + 80) {
      const gx = S.mouse.x - (x + tl.cw / 2);
      const gy = S.mouse.y - (y + tl.ch / 2);
      const mR = S.vw * 0.4;
      tw = WEIGHT_FAR + (1 - WEIGHT_FAR) * Math.exp(-(gx * gx + gy * gy) / (mR * mR));
    }
    tl.wt += (tw - tl.wt) * smooth(EASE_WEIGHT, dt);
    return { x: x + pan * tl.wt, y: y + panY * tl.wt };
  }

  /** Grow the tile under the pointer and flag it as hovered (only when hover is armed by real mouse movement). */
  function hoverRect(tl, r, S, dt) {
    let { x, y, w, h } = r;
    if (enabled && tl.on && S.mouse.on && S.mouse.hoverOn) {
      const m = S.mouse;
      if (m.x >= x && m.x <= x + w && m.y >= y && m.y <= y + h) hoverNext = tl;
    }
    tl.hovered = hover === tl;
    const want = tl.hovered && !reduceMotion ? HOVER_SCALE : 1;
    tl.hs += (want - tl.hs) * smooth(EASE_HOVER, dt);
    if (Math.abs(tl.hs - 1) < 0.0005) tl.hs = 1;
    if (tl.hs !== 1) {
      x -= (w * (tl.hs - 1)) / 2;
      y -= (h * (tl.hs - 1)) / 2;
      w *= tl.hs;
      h *= tl.hs;
    }
    const hz = tl.hovered || tl.hs > 1.004;
    if (hz !== tl.hz) {
      tl.hz = hz;
      if (tl.item.kind !== 'reel') tl.el.style.zIndex = hz ? '6' : '';
    }
    return { x, y, w, h };
  }

  return {
    updateDrift, beginFrame, drift, hover: hoverRect,
    setEnabled(on) { enabled = on; },
  };
}
