/**
 * Hero — the full-screen showreel at the top of the wall (S3).
 *
 * `e` runs from 1 (the reel fills the screen) to 0 (the reel is a tile on the
 * wall). Scrolling down closes it, scrolling up past the top of the wall
 * opens it again. A half-open hero settles to open or closed once the hand
 * stops. The reel is muted, with a sound button while it fills the screen.
 *
 * The bio rides at the top of the wall: one black copy, plus a white copy
 * clipped to the tiles behind it, so it reads white over pictures. While the
 * hero is open the reel covers everything and the bio is all white. As the
 * hero closes the bio shrinks toward the top-left until it clears the reel.
 */
import { mod } from './layout';

const EASE_INTRO = 0.06;
const EASE_INTRO_MOBILE = 0.095;
const HERO_SCROLL_SPAN = 1.45;
const HERO_SCROLL_SPAN_MOBILE = 0.45;
const SETTLE_MS = 280;
const SETTLE_MS_MOBILE = 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;

function bioNode(lines, extraClass) {
  const d = document.createElement('div');
  d.className = `wall-bio${extraClass}`;
  for (const line of lines) {
    const p = document.createElement('p');
    p.textContent = line;
    d.appendChild(p);
  }
  return d;
}

function soundButton(onToggle) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'wall-sound';
  b.setAttribute('aria-pressed', 'false');
  b.textContent = 'Sound on';
  b.addEventListener('click', onToggle);
  return b;
}

export function createHero(stage, { bio, open, reduceMotion, getReelVideo }) {
  const H = {
    e: open ? 1 : 0, target: open ? 1 : 0, lastInput: 0, box: null, clip: '', t: '',
    mobile: false, closing: true,
  };
  const black = bioNode(bio, '');
  const whiteWrap = document.createElement('div');
  whiteWrap.className = 'wall-bio-over';
  whiteWrap.setAttribute('aria-hidden', 'true');
  const white = bioNode(bio, '');
  whiteWrap.appendChild(white);
  stage.appendChild(black);
  stage.appendChild(whiteWrap);

  let soundOn = false;
  const sound = soundButton(() => {
    const v = getReelVideo();
    soundOn = !soundOn;
    if (v) {
      v.muted = !soundOn;
      if (soundOn && v.paused) v.play().catch(() => {});
    }
    sound.textContent = soundOn ? 'Sound off' : 'Sound on';
    sound.setAttribute('aria-pressed', String(soundOn));
  });
  stage.appendChild(sound);

  /** Measure the bio and work out how far it shrinks beside the small reel. */
  function layout(S, reel) {
    H.mobile = !!S.mobile;
    const ps = black.children;
    if (!ps.length) return;
    const first = ps[0];
    const last = ps[ps.length - 1];
    const box = { x0: first.offsetLeft, y0: first.offsetTop, w: first.offsetWidth };
    box.h = last.offsetTop + last.offsetHeight - box.y0;
    box.top = S.mobile ? 64 : 96;
    const gap = S.mobile ? 32 : 64;
    box.s = reel ? clamp(Math.max((reel.ly - gap - box.top) / box.h, (reel.lx - gap - box.x0) / box.w), 0.4, 0.62) : 0.6;
    const origin = `${box.x0}px ${box.y0}px`;
    black.style.transformOrigin = origin;
    white.style.transformOrigin = origin;
    H.box = box;
  }

  /** Scroll input. Returns true when the hero took it. */
  function consume(d, S, lapBase) {
    H.lastInput = performance.now();
    const span = S.mobile ? HERO_SCROLL_SPAN_MOBILE : HERO_SCROLL_SPAN;
    if (H.target > 0) {
      if (d !== 0) H.closing = d > 0;
      H.target = clamp(H.target - d / (S.vh * span), 0, 1);
      return true;
    }
    // Pushing up at the very top of the wall opens the hero again.
    if (d < 0 && S.target + d < lapBase && Math.abs(S.scroll - lapBase) < 60) {
      H.closing = false;
      H.target = clamp((lapBase - (S.target + d)) / (S.vh * span), 0, 1);
      return true;
    }
    return false;
  }

  function update(dt, now) {
    const settleMs = H.mobile ? SETTLE_MS_MOBILE : SETTLE_MS;
    if (H.target > 0 && H.target < 1 && now - H.lastInput > settleMs) {
      const snapOpenAt = H.mobile ? (H.closing ? 0.76 : 0.24) : 0.5;
      H.target = H.target >= snapOpenAt ? 1 : 0;
    }
    const ease = H.mobile ? EASE_INTRO_MOBILE : EASE_INTRO;
    H.e += (H.target - H.e) * (reduceMotion ? 1 : 1 - Math.pow(1 - ease, dt * 60));
    if (Math.abs(H.target - H.e) < 0.0008) H.e = H.target;
    return applyState();
  }

  function applyState() {
    const big = H.e > 0.5;
    stage.classList.toggle('is-hero', big);
    sound.hidden = !big || !getReelVideo(); // the photo reel has no sound
    if (!big && soundOn) sound.click(); // closing the hero mutes the reel again
    return H.e;
  }

  /** Drive the hero from outside (the loader's final grow). */
  function set(e) {
    H.e = e;
    H.target = e;
    return applyState();
  }

  /** The reel's rectangle, between its tile and the full screen. */
  function reelRect(x, y, w, h, S) {
    const e = H.e;
    return { x: lerp(x, 0, e), y: lerp(y, 0, e), w: lerp(w, S.vw, e), h: lerp(h, S.vh, e) };
  }

  /** Bio position and its white clip, from the tiles drawn this frame. */
  function drawBio(S, rects, visible) {
    const box = H.box;
    if (!box) return;
    const e = H.e;
    const bioOff = mod(S.scroll + S.vh, S.L.H) - S.vh;
    const seen = visible && bioOff < S.vh;
    const bsc = lerp(box.s, 1, e);
    const bty = -bioOff + (box.top - box.y0) * (1 - e);
    const by0 = box.y0 + bty;
    const by1 = by0 + box.h * bsc;
    const bx1 = box.x0 + box.w * bsc;
    let path = '';
    if (seen) {
      for (const r of rects) {
        if (r.y < by1 && r.y + r.h > by0 && r.x < bx1 && r.x + r.w > box.x0) path += r.path;
      }
    }
    const t = `translate3d(0,${bty.toFixed(1)}px,0) scale(${bsc.toFixed(4)})`;
    if (t !== H.t) {
      H.t = t;
      black.style.transform = t;
      white.style.transform = t;
    }
    black.classList.toggle('is-on', seen);
    white.classList.toggle('is-on', seen);
    const clip = !seen || !path ? 'off' : `path('${path}')`;
    if (clip !== H.clip) {
      H.clip = clip;
      whiteWrap.style.display = clip === 'off' ? 'none' : '';
      if (clip !== 'off') whiteWrap.style.clipPath = clip;
    }
  }

  return {
    get e() { return H.e; },
    isOpen: () => H.target > 0,
    open() { H.target = 1; },
    close() { H.target = 0; H.e = 0; },
    layout, consume, update, set, reelRect, drawBio,
    destroy() { /* DOM is removed with the stage */ },
  };
}
