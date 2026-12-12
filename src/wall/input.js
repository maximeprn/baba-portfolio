/**
 * Wall input: wheel, touch, keys, pointer and resize.
 *
 * The wall is not a scrolling page; every gesture moves the engine's scroll
 * target through `push(distance)`. `detach()` removes every listener, so
 * leaving the wall gives normal page scrolling back.
 *
 * Keys are left alone while a button, link or field has focus, so Space
 * presses the button instead of scrolling the wall.
 */

const LINE_HEIGHT_PX = 32; // wheel events in "lines" (Firefox) become pixels
const TOUCH_GAIN = 1.05;
const FLICK_MIN_SPEED = 0.28; // px per ms
const FLICK_MAX_SPEED = 2.2; // cap high-frequency touch velocity spikes
const FLICK_GAIN = 210;
const FLICK_MAX_AGE_MS = 75; // lifting a stationary finger must not jump the wall
const TAP_SLOP = 8; // a finger that moves more than this is a drag, not a tap

function attachTouch(stage, on, push) {
  let ty = 0;
  let tv = 0;
  let tt = 0;
  let moved = 0;
  let endAt = 0;
  let active = false;
  on(stage, 'touchstart', (e) => {
    if (e.touches.length !== 1) return;
    active = true;
    ty = e.touches[0].clientY;
    tv = 0;
    moved = 0;
    tt = performance.now();
  }, { passive: true });
  on(stage, 'touchmove', (e) => {
    if (!active || e.touches.length !== 1) return;
    e.preventDefault();
    const y = e.touches[0].clientY;
    const now = performance.now();
    const d = ty - y;
    moved += Math.abs(d);
    const instV = d / Math.max(8, now - tt);
    tv = tv * 0.35 + instV * 0.65;
    ty = y;
    tt = now;
    push(d * TOUCH_GAIN);
  }, { passive: false });
  on(stage, 'touchend', () => {
    if (!active) return;
    active = false;
    endAt = performance.now();
    if (moved > TAP_SLOP && endAt - tt < FLICK_MAX_AGE_MS && Math.abs(tv) > FLICK_MIN_SPEED) {
      const v = Math.max(-FLICK_MAX_SPEED, Math.min(FLICK_MAX_SPEED, tv));
      push(v * FLICK_GAIN);
    }
    tv = 0;
  }, { passive: true });
  on(stage, 'touchcancel', () => {
    active = false;
    tv = 0;
  }, { passive: true });
  // The click that ends a drag is not a choice.
  return () => moved > TAP_SLOP && performance.now() - endAt < 500;
}

function attachKeys(on, push, viewportHeight) {
  on(window, 'keydown', (e) => {
    const t = e.target;
    if (t instanceof HTMLElement && t.closest('input, textarea, select, button, a, [contenteditable], [role="dialog"]')) return;
    const vh = viewportHeight();
    const k = e.key;
    if (k === 'ArrowDown' || k === 'PageDown' || k === ' ') {
      e.preventDefault();
      push(k === 'ArrowDown' ? vh * 0.35 : vh * 0.9);
    } else if (k === 'ArrowUp' || k === 'PageUp') {
      e.preventDefault();
      push(k === 'ArrowUp' ? -vh * 0.35 : -vh * 0.9);
    }
  });
}

export function attachInput(stage, { push, viewportHeight, onMouse, onResize, enabled = () => true }) {
  const offs = [];
  const on = (target, type, fn, opts) => {
    target.addEventListener(type, fn, opts);
    offs.push(() => target.removeEventListener(type, fn, opts));
  };
  let curX = null;
  let curY = null;
  let anchorX = null;
  let anchorY = null;
  let lastScrollAt = -Infinity;

  const noteScroll = () => {
    lastScrollAt = performance.now();
    if (curX !== null) {
      anchorX = curX;
      anchorY = curY;
    }
  };
  const scrollPush = (d) => {
    noteScroll();
    push(d);
  };
  const gated = (fn) => (...args) => (enabled() ? fn(...args) : undefined);

  on(window, 'wheel', (e) => {
    if (!enabled()) return; // e.g. the Index is open and scrolls natively
    e.preventDefault();
    scrollPush(e.deltaMode === 1 ? e.deltaY * LINE_HEIGHT_PX : e.deltaY);
  }, { passive: false });
  const dragged = attachTouch(stage, on, gated(scrollPush));
  attachKeys(on, gated(scrollPush), viewportHeight);

  if (onMouse) {
    on(window, 'mousemove', (e) => {
      curX = e.clientX;
      curY = e.clientY;
      // Ignore synthetic 0px hit-test mousemove events fired by browsers when
      // tiles animate under a still cursor, plus tiny trackpad tremor mid-wheel.
      if (anchorX === null) {
        anchorX = curX;
        anchorY = curY;
        const realMove = Boolean(e.movementX || e.movementY) && performance.now() - lastScrollAt > 140;
        onMouse(curX, curY, true, realMove);
        return;
      }
      const dist = Math.hypot(curX - anchorX, curY - anchorY);
      const inScroll = performance.now() - lastScrollAt < 140;
      const moved = dist >= (inScroll ? 6 : 2.5);
      if (moved) {
        anchorX = curX;
        anchorY = curY;
      }
      onMouse(curX, curY, true, moved);
    }, { passive: true });
    on(document.documentElement, 'mouseleave', () => {
      curX = null;
      curY = null;
      anchorX = null;
      anchorY = null;
      onMouse(0, 0, false, false);
    });
  }

  let resizeRaf = 0;
  on(window, 'resize', () => {
    cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(onResize);
  });

  return {
    dragged,
    detach() {
      cancelAnimationFrame(resizeRaf);
      offs.forEach((off) => off());
    },
  };
}
