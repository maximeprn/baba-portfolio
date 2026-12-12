/**
 * Loader (S2) — editorial contact-sheet intro on the wall's own tiles.
 *
 * 1. A curated stack of photographs wipes in rapidly at centre with a subtle
 *    light-table scatter angle and a live frame counter.
 * 2. The stack blooms radially outward into an airy gallery mosaic framing
 *    the centred 16:9 showreel.
 * 3. The showreel expands cinematically to fill the screen as the framing
 *    prints drift outward and the white bio illuminates across its edge.
 *
 * Any wheel, key, touch, click or resize ends the intro at once on the open
 * showreel.
 */
import { planIntro, pickStack, cardDealAt, easeOut, easeOutExpo, easeInOut } from './intro-plan';

const WAIT_MAX_MS = 550;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;

// Balanced editorial constellation slots framing the centre showreel with clean breathing room:
// [centerX (0..1), centerY (0..1), widthFactor, stackTiltDeg]
const DESKTOP_SLOTS = [
  [0.12, 0.19, 0.68, -2.5],
  [0.88, 0.18, 0.70,  2.1],
  [0.14, 0.82, 0.70, -1.9],
  [0.86, 0.81, 0.70,  2.6],
  [0.44, 0.15, 0.62, -1.2],
  [0.10, 0.50, 0.64,  1.8],
  [0.90, 0.50, 0.64, -2.2],
  [0.37, 0.84, 0.64,  1.5],
  [0.64, 0.84, 0.64, -1.7],
  [0.67, 0.16, 0.60,  1.1],
];

const MOBILE_SLOTS = [
  [0.20, 0.19, 0.64, -2.4],
  [0.81, 0.20, 0.62,  2.1],
  [0.19, 0.81, 0.66, -1.8],
  [0.81, 0.80, 0.64,  2.4],
  [0.50, 0.13, 0.56, -1.1],
  [0.50, 0.87, 0.58,  1.4],
];

function createHud(stage, photoCount, sw, sh) {
  const hud = document.createElement('div');
  hud.className = 'wall-intro-hud';
  hud.setAttribute('aria-hidden', 'true');
  hud.style.setProperty('--sw', `${Math.round(sw)}px`);
  hud.style.setProperty('--sh', `${Math.round(sh)}px`);
  const pad = (n) => String(n).padStart(2, '0');
  hud.innerHTML =
    '<div class="wall-intro-top">Basile Deschamps</div>' +
    '<div class="wall-intro-bot">' +
      '<div class="wall-intro-bar"><span class="wall-intro-fill"></span></div>' +
      `<div class="wall-intro-meta"><span>Selected Archive</span><span class="wall-intro-count">01 / ${pad(photoCount)}</span></div>` +
    '</div>';
  stage.appendChild(hud);
  return {
    el: hud,
    fill: hud.querySelector('.wall-intro-fill'),
    count: hud.querySelector('.wall-intro-count'),
    pad,
    lastStep: -1,
    hidden: false,
  };
}

export function createIntro({ stage, tiles, S, preload, onEnd }) {
  // Stack: the first tile of each photo project (capped), the showreel on top.
  const firstPhotoTiles = [];
  const seen = new Set();
  for (const t of tiles) {
    if (!t.on || t.item.kind !== 'project' || t.item.type !== 'photo' || seen.has(t.ii)) continue;
    seen.add(t.ii);
    firstPhotoTiles.push(t);
  }
  const photos = pickStack(firstPhotoTiles, S.mobile);
  const stack = photos.slice();
  if (S.reel) stack.push(S.reel);
  const plan = planIntro(stack.length, { mobile: S.mobile });
  const sw = S.mobile ? Math.min(S.vw * 0.48, 220) : Math.min(S.vw * 0.21, 290);
  const sh = sw * 1.25;
  const slots = S.mobile ? MOBILE_SLOTS : DESKTOP_SLOTS;
  const photoCount = Math.max(1, photos.length);

  // Per tile: stack index, deal start, and editorial constellation target.
  for (const t of tiles) {
    t.stack = stack.indexOf(t);
    t.introSlot = null;
    if (t.stack >= 0) {
      const isReel = t === S.reel;
      t.introAt = cardDealAt(plan, t.stack, isReel);
      if (!isReel) {
        const [nx, ny, wf, rot] = slots[t.stack % slots.length];
        const ar = Number(t.data?.aspectRatio) > 0 ? t.data.aspectRatio : 0.8;
        const tw = sw * wf;
        const th = clamp(tw / ar, sw * 0.46, sh * 0.9);
        const padX = S.mobile ? 12 : 24;
        const padY = S.mobile ? 16 : 24;
        const x = clamp(nx * S.vw - tw / 2, padX, Math.max(padX, S.vw - tw - padX));
        const y = clamp(ny * S.vh - th / 2, padY, Math.max(padY, S.vh - th - padY));
        t.introSlot = { x, y, w: tw, h: th, rot };
      }
    }
  }

  const hud = stage ? createHud(stage, photoCount, sw, sh) : null;

  const I = { on: true, t0: Infinity, done: false };
  const start = () => { if (I.t0 === Infinity) I.t0 = performance.now() + 40; };
  // Wait for most of the stack prints (or 550ms max) so cards wipe in crisp and decoded.
  const readyTarget = Math.min(7, stack.length);
  let loaded = 0;
  const oneReady = () => { if (++loaded >= readyTarget) start(); };
  for (const t of stack) {
    preload(t, t === S.reel);
    if (t.img.complete && t.img.naturalWidth) oneReady();
    else {
      t.img.addEventListener('load', oneReady, { once: true });
      t.img.addEventListener('error', oneReady, { once: true });
    }
  }
  const waitTimer = setTimeout(start, WAIT_MAX_MS);

  const time = (now) => Math.max(0, (now - I.t0) / 1000);

  function updateHud(t) {
    if (!hud) return;
    const stackEnd = plan.dealStart;
    const prog = clamp01(t / Math.max(0.001, stackEnd));
    hud.fill.style.transform = `scaleX(${prog.toFixed(4)})`;
    const step = clamp(Math.floor(t / Math.max(0.001, plan.cadence)) + 1, 1, photoCount);
    if (step !== hud.lastStep) {
      hud.lastStep = step;
      hud.count.textContent = `${hud.pad(step)} / ${hud.pad(photoCount)}`;
    }
    const hide = t >= plan.dealStart - 0.04;
    if (hide !== hud.hidden) {
      hud.hidden = hide;
      hud.el.classList.toggle('is-out', hide);
    }
  }

  /** Hero openness while the intro runs: closed, then growing at the end. */
  function heroAt(now) {
    const t = time(now);
    updateHud(t);
    if (t < plan.expandStart) return 0;
    const q = clamp01((t - plan.expandStart) / plan.expandDur);
    if (q >= 1) end();
    return easeInOut(q);
  }

  /**
   * Where a tile is drawn during the intro, and its opacity / extra transform.
   * r is the tile's real place on the wall this frame.
   */
  function tile(tl, r, now) {
    const t = time(now);
    if (tl.stack < 0) {
      // Keep non-stack wall tiles cleanly out of the way until the showreel covers the screen.
      return { x: r.x, y: r.y, w: r.w, h: r.h, opacity: 0 };
    }

    const isReel = tl === S.reel;
    const shownAt = tl.stack * plan.cadence;
    const wipe = easeOut(clamp01((t - shownAt) / plan.reveal));
    const dRaw = clamp01((t - tl.introAt) / plan.dealDur);
    const d = isReel ? easeInOut(dRaw) : easeOutExpo(dRaw);
    const expandRaw = clamp01((t - plan.expandStart) / plan.expandDur);
    const expandE = easeInOut(expandRaw);

    tl.el.style.zIndex = String(isReel ? 50 : 30 + tl.stack);
    tl.el.style.clipPath = wipe < 1 ? `inset(${((1 - wipe) * 100).toFixed(2)}% 0 0 0)` : '';

    const cx = (S.vw - sw) / 2;
    const cy = (S.vh - sh) / 2 + 10 * (1 - wipe);

    if (isReel) {
      const scale = 1 + 0.03 * (1 - wipe);
      return {
        x: lerp(cx, r.x, d),
        y: lerp(cy, r.y, d),
        w: lerp(sw, r.w, d),
        h: lerp(sh, r.h, d),
        opacity: t >= shownAt ? 1 : 0,
        extra: scale > 1.001 ? ` scale(${scale.toFixed(4)})` : '',
      };
    }

    const slot = tl.introSlot;
    let x = lerp(cx, slot.x, d);
    let y = lerp(cy, slot.y, d);
    const w = lerp(sw, slot.w, d);
    const h = lerp(sh, slot.h, d);

    // Subtle outward radial drift as the showreel sweeps to full screen.
    if (expandE > 0) {
      const dx = slot.x + slot.w / 2 - S.vw / 2;
      const dy = slot.y + slot.h / 2 - S.vh / 2;
      x += dx * 0.12 * expandE;
      y += dy * 0.12 * expandE;
    }

    const rot = slot.rot * (1 - d);
    const scale = (1 + 0.04 * (1 - wipe)) * (1 - 0.06 * expandE);
    const parts = [];
    if (Math.abs(rot) > 0.05) parts.push(`rotate(${rot.toFixed(2)}deg)`);
    if (Math.abs(scale - 1) > 0.001) parts.push(`scale(${scale.toFixed(4)})`);

    return {
      x,
      y,
      w,
      h,
      opacity: t >= shownAt ? 1 - 0.72 * expandE : 0,
      extra: parts.length ? ` ${parts.join(' ')}` : '',
    };
  }

  function cleanupDom() {
    clearTimeout(waitTimer);
    hud?.el.remove();
    for (const t of tiles) {
      t.el.style.clipPath = '';
      if (t !== S.reel) t.el.style.zIndex = '';
      t.stack = -1;
      t.introSlot = null;
    }
  }

  function end() {
    if (I.done) return;
    I.done = true;
    I.on = false;
    cleanupDom();
    onEnd();
  }

  /** Stop without counting as played (the wall is being torn down). */
  function cancel() {
    I.on = false;
    I.done = true;
    clearTimeout(waitTimer);
    hud?.el.remove();
  }

  return {
    get on() { return I.on; },
    cancel,
    // Reveal the bio once the showreel has nearly filled the viewport so white text always lands on cinema.
    bioVisible: (now) => time(now) >= plan.expandStart + plan.expandDur * 0.72,
    heroAt, tile, end, plan,
  };
}
