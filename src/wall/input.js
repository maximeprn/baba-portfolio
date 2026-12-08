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
const TOUCH_GAIN = 1.25;
const FLICK_MIN_SPEED = 0.25; // px per ms
const FLICK_GAIN = 260;
const TAP_SLOP = 8; // a finger that moves more than this is a drag, not a tap

function attachTouch(stage, on, push) {
  let ty = 0;
  let tv = 0;
  let tt = 0;
  let moved = 0;
  let endAt = 0;
  on(stage, 'touchstart', (e) => {
    ty = e.touches[0].clientY;
    tv = 0;
    moved = 0;
    tt = performance.now();
  }, { passive: true });
  on(stage, 'touchmove', (e) => {
    e.preventDefault();
    const y = e.touches[0].clientY;
    const now = performance.now();
    const d = ty - y;
    moved += Math.abs(d);
    tv = d / Math.max(1, now - tt);
    ty = y;
    tt = now;
    push(d * TOUCH_GAIN);
  }, { passive: false });
  on(stage, 'touchend', () => {
    endAt = performance.now();
    if (Math.abs(tv) > FLICK_MIN_SPEED) push(tv * FLICK_GAIN);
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
  const gated = (fn) => (...args) => (enabled() ? fn(...args) : undefined);

  on(window, 'wheel', (e) => {
    if (!enabled()) return; // e.g. the Index is open and scrolls natively
    e.preventDefault();
    push(e.deltaMode === 1 ? e.deltaY * LINE_HEIGHT_PX : e.deltaY);
  }, { passive: false });
  const dragged = attachTouch(stage, on, gated(push));
  attachKeys(on, gated(push), viewportHeight);

  if (onMouse) {
    on(window, 'mousemove', (e) => onMouse(e.clientX, e.clientY, true), { passive: true });
    on(document.documentElement, 'mouseleave', () => onMouse(0, 0, false));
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
