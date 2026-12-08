/**
 * Loader (S2) — runs the intro timeline from intro-plan.js on the wall's own
 * tiles, so the cards that are dealt are the real tiles landing in their
 * real places (no hand-over at the end).
 *
 * The clock is parked until the stack's pictures have loaded (or 1.5 s have
 * passed), so the cards never wipe in empty. Any wheel, key, touch, click or
 * resize ends the intro at once on the open showreel.
 */
import { mod } from './layout';
import { planIntro, pickStack, cardDealAt, restFadeAt, easeOut, easeInOut } from './intro-plan';

const WAIT_MAX_MS = 1500;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;

export function createIntro({ tiles, S, preload, onEnd }) {
  // Stack: the first tile of each photo project (capped), the showreel on top.
  const firstPhotoTiles = [];
  const seen = new Set();
  for (const t of tiles) {
    if (!t.on || t.item.kind !== 'project' || t.item.type !== 'photo' || seen.has(t.ii)) continue;
    seen.add(t.ii);
    firstPhotoTiles.push(t);
  }
  const stack = pickStack(firstPhotoTiles, S.mobile);
  if (S.reel) stack.push(S.reel);
  const plan = planIntro(stack.length, { mobile: S.mobile });
  const sw = S.mobile ? S.vw * 0.5 : Math.min(S.vw * 0.2, 280);
  const sh = sw * 1.25;

  // Per tile: its place in the stack and when it starts moving or fading.
  const cxm = S.vw / 2;
  const cym = S.vh / 2;
  const far = Math.hypot(cxm, cym);
  for (const t of tiles) {
    t.stack = stack.indexOf(t);
    if (t.stack >= 0) {
      t.introAt = cardDealAt(plan, t.stack, t === S.reel);
    } else {
      const { H, M } = S.L;
      const dx = t.lx + t.lw / 2 - cxm;
      const dy = mod(t.ly + M, H) - M + t.lh / 2 - cym;
      t.introAt = restFadeAt(plan, Math.hypot(dx, dy) / far);
    }
  }

  const I = { on: true, t0: Infinity, done: false };
  const start = () => { if (I.t0 === Infinity) I.t0 = performance.now() + 120; };
  let left = stack.length;
  const oneReady = () => { if (--left <= 0) start(); };
  for (const t of stack) {
    preload(t);
    if (t.img.complete && t.img.naturalWidth) oneReady();
    else {
      t.img.addEventListener('load', oneReady, { once: true });
      t.img.addEventListener('error', oneReady, { once: true });
    }
  }
  const waitTimer = setTimeout(start, WAIT_MAX_MS);

  const time = (now) => Math.max(0, (now - I.t0) / 1000);

  /** Hero openness while the intro runs: closed, then growing at the end. */
  function heroAt(now) {
    const t = time(now);
    if (t < plan.expandStart) return 0;
    const q = clamp01((t - plan.expandStart) / plan.expandDur);
    if (q >= 1) end();
    return easeInOut(q);
  }

  /**
   * Where a tile is drawn during the intro, and its opacity.
   * r is the tile's place on the wall this frame.
   */
  function tile(tl, r, now) {
    const t = time(now);
    if (tl.stack >= 0) {
      const shownAt = tl.stack * plan.cadence;
      const wipe = easeOut(clamp01((t - shownAt) / plan.reveal));
      const d = easeInOut(clamp01((t - tl.introAt) / plan.dealDur));
      tl.el.style.zIndex = String(30 + tl.stack);
      tl.el.style.clipPath = wipe < 1 ? `inset(${((1 - wipe) * 100).toFixed(2)}% 0 0 0)` : '';
      return {
        x: lerp((S.vw - sw) / 2, r.x, d), y: lerp((S.vh - sh) / 2, r.y, d),
        w: lerp(sw, r.w, d), h: lerp(sh, r.h, d),
        opacity: t >= shownAt ? 1 : 0,
      };
    }
    const o = easeOut(clamp01((t - tl.introAt) / plan.fadeDur));
    const s = 0.95 + 0.05 * o;
    return { x: r.x + (r.w * (1 - s)) / 2, y: r.y + (r.h * (1 - s)) / 2, w: r.w * s, h: r.h * s, opacity: o };
  }

  function end() {
    if (I.done) return;
    I.done = true;
    I.on = false;
    clearTimeout(waitTimer);
    for (const t of tiles) {
      t.el.style.clipPath = '';
      if (t !== S.reel) t.el.style.zIndex = '';
      t.stack = -1;
    }
    onEnd();
  }

  /** Stop without counting as played (the wall is being torn down). */
  function cancel() {
    I.on = false;
    I.done = true;
    clearTimeout(waitTimer);
  }

  return {
    get on() { return I.on; },
    cancel,
    bioVisible: (now) => time(now) >= plan.titleAt,
    heroAt, tile, end, plan,
  };
}
