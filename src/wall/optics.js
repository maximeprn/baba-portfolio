/**
 * Wall optics — progressive top/bottom lens blur + magnifying-glass chromatic
 * aberration restricted strictly to the blurred rim areas.
 *
 * Instead of filtering whole `.wall-tile` elements (which would fringe sharp
 * pixels outside the blur), each rim holds two smoothly masked dispersion
 * planes directly beneath `.wall-edge-blur` (z-index 11 < 12). Only tiles
 * overlapping the top or bottom rim are mirrored into a small reusable pool
 * of `<img>` slots, so pixels outside the blur remain 100% untouched and the
 * chromatic onset ramps smoothly from 0% at the blur boundary to the rim.
 */

const RIM_DESKTOP = 180;
const RIM_MOBILE = 120;
const PAD = 6; // paper-tone halo around each slot so dark photo borders disperse cleanly
const POOL_SIZE = 7;

const SVG_NS = 'http://www.w3.org/2000/svg';

// WebKit/Safari rasterizes SVG feColorMatrix/feBlend filters on the CPU every
// frame, causing visible scroll jank over large film tiles. Skip the SVG CA
// mirror strips on WebKit while keeping the GPU-accelerated edge blur.
const isWebKit = () =>
  typeof navigator !== 'undefined'
  && /AppleWebKit/i.test(navigator.userAgent)
  && !/Chrome|Chromium|CriOS|FxiOS|Edg|OPR/i.test(navigator.userAgent);

function buildSvgDefs(stage) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'wall-svg-defs');
  svg.setAttribute('aria-hidden', 'true');
  const defs = document.createElementNS(SVG_NS, 'defs');
  // One balanced dispersion filter per rim (red shifts subtly outward toward the
  // glass edge, blue inward, green stays put) — half the GPU filter passes while
  // preserving the smooth magnifying-glass fringing inside the blurred rim.
  const specs = [
    ['wall-ca-top', 0.4, -1.9],
    ['wall-ca-bot', -0.4, 1.9],
  ];
  for (const [id, dx, dy] of specs) {
    const f = document.createElementNS(SVG_NS, 'filter');
    f.setAttribute('id', id);
    f.setAttribute('x', '-4%');
    f.setAttribute('y', '-4%');
    f.setAttribute('width', '108%');
    f.setAttribute('height', '108%');
    f.setAttribute('color-interpolation-filters', 'sRGB');
    f.innerHTML = '<feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r"/>'
      + `<feOffset in="r" dx="${dx}" dy="${dy}" result="rOff"/>`
      + '<feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g"/>'
      + '<feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b"/>'
      + `<feOffset in="b" dx="${-dx}" dy="${-dy}" result="bOff"/>`
      + '<feBlend in="rOff" in2="g" mode="screen" result="rg"/>'
      + '<feBlend in="rg" in2="bOff" mode="screen"/>';
    defs.appendChild(f);
  }
  svg.appendChild(defs);
  stage.appendChild(svg);
}

function makePool(parent, filterId) {
  const slots = [];
  for (let i = 0; i < POOL_SIZE; i += 1) {
    const slot = document.createElement('div');
    slot.className = 'wall-ca-slot';
    slot.style.display = 'none';
    const inner = document.createElement('div');
    inner.className = 'wall-ca-inner';
    inner.style.filter = `url(#${filterId})`;
    const img = document.createElement('img');
    img.alt = '';
    img.decoding = 'async';
    inner.appendChild(img);
    slot.appendChild(inner);
    parent.appendChild(slot);
    slots.push({ slot, img, shown: false, src: '', sw: '', sh: '', st: '', used: false });
  }
  return slots;
}

function buildCaStrip(stage, side) {
  const strip = document.createElement('div');
  strip.className = `wall-ca-strip wall-ca-strip-${side}`;
  strip.setAttribute('aria-hidden', 'true');
  const band = document.createElement('div');
  band.className = 'wall-ca-band';
  const filterId = side === 'top' ? 'wall-ca-top' : 'wall-ca-bot';
  const pool = makePool(band, filterId);
  strip.appendChild(band);
  stage.appendChild(strip);
  return { strip, pool };
}

function buildBlurStrip(stage, side) {
  const wrap = document.createElement('div');
  wrap.className = `wall-edge-blur wall-edge-blur-${side}`;
  wrap.setAttribute('aria-hidden', 'true');
  // 2 overlapping masked backdrop-filter ramps (instead of 4) keep the smooth
  // lens-bevel defocus while cutting full-width GPU backdrop passes in half.
  wrap.innerHTML = '<div class="wall-blur-1"></div><div class="wall-blur-2"></div>';
  stage.appendChild(wrap);
}

/**
 * Sync active rim tiles to the reusable slot pool while keeping each `item.src`
 * pinned to its existing slot so tiles entering/leaving never thrash `img.src`
 * or invalidate SVG filter caches.
 */
function syncPool(pool, list, yOffset) {
  for (const s of pool) s.used = false;
  const pending = [];

  for (let i = 0; i < list.length && i < pool.length; i += 1) {
    const item = list[i];
    const existing = pool.find((s) => !s.used && s.src === item.src);
    if (existing) {
      existing.used = true;
      writeSlot(existing, item, yOffset);
    } else {
      pending.push(item);
    }
  }

  for (const item of pending) {
    const free = pool.find((s) => !s.used && !s.shown) || pool.find((s) => !s.used);
    if (!free) break;
    free.used = true;
    if (item.src !== free.src) {
      free.src = item.src;
      free.img.src = item.src;
    }
    writeSlot(free, item, yOffset);
  }

  for (const s of pool) {
    if (!s.used && s.shown) {
      s.shown = false;
      s.slot.style.display = 'none';
    }
  }
}

function writeSlot(s, item, yOffset) {
  if (!s.shown) { s.shown = true; s.slot.style.display = ''; }
  const sw = (item.w + PAD * 2).toFixed(1);
  const sh = (item.h + PAD * 2).toFixed(1);
  // Omit 3D rotateX inside the blurred rim: the 2–6px optical defocus hides
  // sub-degree tilt while avoiding per-frame 3D SVG filter re-rasterization.
  const st = `translate3d(${(item.x - PAD).toFixed(1)}px,${(item.y - yOffset - PAD).toFixed(1)}px,0)`;
  if (sw !== s.sw) { s.sw = sw; s.slot.style.width = `${sw}px`; }
  if (sh !== s.sh) { s.sh = sh; s.slot.style.height = `${sh}px`; }
  if (st !== s.st) { s.st = st; s.slot.style.transform = st; }
}

export function createOptics(stage) {
  const useCa = !isWebKit();
  let topCa = null;
  let botCa = null;
  if (useCa) {
    buildSvgDefs(stage);
    topCa = buildCaStrip(stage, 'top');
    botCa = buildCaStrip(stage, 'bottom');
  }
  buildBlurStrip(stage, 'top');
  buildBlurStrip(stage, 'bottom');

  return {
    rimHeight: (mobile) => (mobile ? RIM_MOBILE : RIM_DESKTOP),
    update(topList, botList, { vh, mobile, active }) {
      if (!useCa) return;
      const rim = mobile ? RIM_MOBILE : RIM_DESKTOP;
      const t = active ? topList : [];
      const b = active ? botList : [];
      syncPool(topCa.pool, t, 0);
      syncPool(botCa.pool, b, vh - rim);
    },
  };
}
