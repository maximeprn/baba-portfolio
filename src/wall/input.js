/**
 * Wall input: wheel, touch, keys, pointer and resize.
 *
 * The wall is not a scrolling page; every gesture moves the engine's scroll
 * target through `push(distance)`. All listeners are removed by the returned
 * function, so leaving the wall gives normal page scrolling back.
 */

const LINE_HEIGHT_PX = 32; // wheel events in "lines" (Firefox) become pixels
const TOUCH_GAIN = 1.25;
const FLICK_MIN_SPEED = 0.25; // px per ms
const FLICK_GAIN = 260;

export function attachInput(stage, { push, viewportHeight, onMouse, onResize }) {
  const offs = [];
  const on = (target, type, fn, opts) => {
    target.addEventListener(type, fn, opts);
    offs.push(() => target.removeEventListener(type, fn, opts));
  };

  on(window, 'wheel', (e) => {
    e.preventDefault();
    push(e.deltaMode === 1 ? e.deltaY * LINE_HEIGHT_PX : e.deltaY);
  }, { passive: false });

  // Touch: follow the finger, then carry a flick on.
  let ty = 0;
  let tv = 0;
  let tt = 0;
  on(stage, 'touchstart', (e) => {
    ty = e.touches[0].clientY;
    tv = 0;
    tt = performance.now();
  }, { passive: true });
  on(stage, 'touchmove', (e) => {
    e.preventDefault();
    const y = e.touches[0].clientY;
    const now = performance.now();
    const d = ty - y;
    tv = d / Math.max(1, now - tt);
    ty = y;
    tt = now;
    push(d * TOUCH_GAIN);
  }, { passive: false });
  on(stage, 'touchend', () => {
    if (Math.abs(tv) > FLICK_MIN_SPEED) push(tv * FLICK_GAIN);
  }, { passive: true });

  on(window, 'keydown', (e) => {
    if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select, [contenteditable]')) return;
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

  if (onMouse) {
    on(window, 'mousemove', (e) => onMouse(e.clientX, e.clientY, true), { passive: true });
    on(document.documentElement, 'mouseleave', () => onMouse(0, 0, false));
  }

  let resizeRaf = 0;
  on(window, 'resize', () => {
    cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(onResize);
  });

  return () => {
    cancelAnimationFrame(resizeRaf);
    offs.forEach((off) => off());
  };
}
