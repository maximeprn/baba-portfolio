/**
 * Tile-to-page morph: the picture clicked on the wall grows from where it
 * was into the project's first picture. Same motion as the live photo cards
 * (FLIP, 1200 ms, cubic-bezier(0.4, 0, 0.2, 1)).
 *
 * The starting rectangle comes through router state. It is read once and
 * then removed from the history entry, so a reload or a Back to this page
 * does not play the morph again.
 */
import { useLayoutEffect, useRef } from 'react';

const DURATION = 1200;
const EASING = 'cubic-bezier(0.4, 0, 0.2, 1)';

/** Read the morph from router state once, and drop it from history. */
export function useMorphState(locationState) {
  const ref = useRef(undefined);
  if (ref.current === undefined) {
    ref.current = locationState?.morph || null;
    if (ref.current) {
      try {
        const st = window.history.state || {};
        window.history.replaceState({ ...st, usr: null }, '');
      } catch (err) {
        console.warn('[project] could not clear the morph state', err);
      }
    }
  }
  return ref.current;
}

function ghostAt(src, to) {
  const g = document.createElement('img');
  g.src = src;
  g.alt = '';
  g.className = 'pj-ghost';
  Object.assign(g.style, {
    left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px`,
  });
  document.body.appendChild(g);
  return g;
}

export function useMorph(targetRef, morph, reduceMotion) {
  useLayoutEffect(() => {
    const el = targetRef.current;
    if (!morph?.rect || !morph.src || !el || reduceMotion) return undefined;
    const to = el.getBoundingClientRect();
    if (!to.width || !to.height) return undefined;
    const from = morph.rect;
    const ghost = ghostAt(morph.src, to);
    el.style.visibility = 'hidden';
    const sx = from.width / to.width;
    const sy = from.height / to.height;
    const anim = ghost.animate(
      [
        { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${sx}, ${sy})` },
        { transform: 'none' },
      ],
      { duration: DURATION, easing: EASING, fill: 'forwards' },
    );
    const done = () => {
      el.style.visibility = '';
      ghost.remove();
    };
    anim.finished.then(done).catch(() => { /* cancelled on unmount */ });
    return () => {
      anim.cancel();
      done();
    };
  }, [targetRef, morph, reduceMotion]);
}
