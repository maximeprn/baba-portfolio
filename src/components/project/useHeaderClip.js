/**
 * The project page header reads black on the page and white where a photo
 * or the film is behind it: a white copy of the header is clipped to the
 * media under the header band. The text column is also clipped so it slips
 * away under the header instead of running into it.
 */
import { useEffect } from 'react';

export const HEADER_H = 56;

const r1 = (v) => Math.round(v * 10) / 10;
const rectPath = (x, y, w, h) => `M${r1(x)} ${r1(y)}h${r1(w)}v${r1(h)}h${r1(-w)}Z`;

function clipFrame(scroller, over) {
  if (document.fullscreenElement || document.webkitFullscreenElement) return;
  const headerH = over.firstElementChild?.offsetHeight || HEADER_H;
  let path = '';
  for (const el of scroller.querySelectorAll('[data-header-media]')) {
    const r = el.getBoundingClientRect();
    if (r.top < headerH && r.bottom > 0) path += rectPath(r.left, r.top, r.width, r.height);
  }
  over.style.clipPath = path ? `path("${path}")` : 'inset(50%)';
  for (const el of scroller.querySelectorAll('[data-slip]')) {
    const top = el.getBoundingClientRect().top;
    el.style.clipPath = `inset(${r1(Math.max(0, headerH + 6 - top))}px 0 0 0)`;
  }
}

export function useHeaderClip(scrollerRef, overRef, deps) {
  useEffect(() => {
    const scroller = scrollerRef.current;
    const over = overRef.current;
    if (!scroller || !over) return undefined;
    let raf = 0;
    const soon = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = 0; clipFrame(scroller, over); });
    };
    soon();
    scroller.addEventListener('scroll', soon, { passive: true });
    window.addEventListener('resize', soon);
    document.addEventListener('fullscreenchange', soon);
    document.addEventListener('webkitfullscreenchange', soon);
    // Pictures change size as they load; re-clip then too.
    scroller.addEventListener('load', soon, true);
    return () => {
      cancelAnimationFrame(raf);
      scroller.removeEventListener('scroll', soon);
      window.removeEventListener('resize', soon);
      document.removeEventListener('fullscreenchange', soon);
      document.removeEventListener('webkitfullscreenchange', soon);
      scroller.removeEventListener('load', soon, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
