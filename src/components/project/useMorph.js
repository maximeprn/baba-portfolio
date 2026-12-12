/**
 * Tile-to-page morph: the picture clicked on the wall travels smoothly from
 * its grid slot into the project's cover while the surrounding wall tiles
 * fade away behind it (FLIP, 580 ms, exponential ease-out).
 *
 * The starting rectangle (and optional visible sibling tile snapshots) comes
 * through router state. It is read once and then removed from the history
 * entry, so a reload or a Back to this page does not replay the morph.
 */
import { useEffect, useLayoutEffect, useRef } from 'react';

const DURATION = 580;
const SIBLING_DURATION = 320;
const EASING = 'cubic-bezier(0.16, 1, 0.3, 1)';
const SIBLING_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';

/** Read a one-shot state key from router state once, and drop it from history. */
export function useOneShotState(locationState, key) {
  const ref = useRef(undefined);
  if (ref.current === undefined) {
    ref.current = locationState?.[key] || null;
  }
  useEffect(() => {
    if (!ref.current) return;
    try {
      const st = window.history.state || {};
      if (st.usr?.[key]) {
        const nextUsr = { ...st.usr };
        delete nextUsr[key];
        window.history.replaceState(
          { ...st, usr: Object.keys(nextUsr).length ? nextUsr : null },
          '',
        );
      }
    } catch (err) {
      console.warn('[morph] could not clear one-shot state', err);
    }
  }, [key]);
  return ref.current;
}

/** Read the morph from router state once, and drop it from history. */
export function useMorphState(locationState) {
  return useOneShotState(locationState, 'morph');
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

/** Transient snapshot of surrounding wall tiles that fades out as the hero image opens. */
function siblingVeil(siblings) {
  if (!siblings?.length) return null;
  const veil = document.createElement('div');
  veil.className = 'pj-veil';
  veil.setAttribute('aria-hidden', 'true');
  for (const s of siblings) {
    const img = document.createElement('img');
    img.src = s.src;
    img.alt = '';
    img.className = 'pj-veil-tile';
    Object.assign(img.style, {
      left: `${s.left}px`, top: `${s.top}px`, width: `${s.width}px`, height: `${s.height}px`,
    });
    veil.appendChild(img);
  }
  document.body.appendChild(veil);
  return veil;
}

export function useMorph(targetRef, morph, reduceMotion) {
  useLayoutEffect(() => {
    const el = targetRef.current;
    if (!morph?.rect || !morph.src || !el || reduceMotion) return undefined;
    const to = el.getBoundingClientRect();
    if (!to.width || !to.height) return undefined;
    const from = morph.rect;
    // Keep the already-decoded wall image behind the hi-res cover so slow networks never flash blank.
    el.style.backgroundImage = `url("${morph.src.replace(/"/g, '\\"')}")`;
    el.style.backgroundSize = 'cover';
    el.style.backgroundPosition = 'center';
    const veil = siblingVeil(morph.siblings);
    const ghost = ghostAt(morph.src, to);
    el.style.visibility = 'hidden';
    const sx = from.width / to.width;
    const sy = from.height / to.height;
    const anim = ghost.animate(
      [
        { transform: `translate3d(${from.left - to.left}px, ${from.top - to.top}px, 0) scale(${sx}, ${sy})` },
        { transform: 'translate3d(0, 0, 0) scale(1, 1)' },
      ],
      { duration: DURATION, easing: EASING, fill: 'forwards' },
    );
    let veilAnim = null;
    if (veil) {
      veilAnim = veil.animate(
        [
          { opacity: 1, transform: 'scale(1)' },
          { opacity: 0, transform: 'scale(0.985)' },
        ],
        { duration: SIBLING_DURATION, easing: SIBLING_EASING, fill: 'forwards' },
      );
      veilAnim.finished.then(() => veil.remove()).catch(() => { /* cancelled */ });
    }
    const done = () => {
      el.style.visibility = '';
      ghost.remove();
      veil?.remove();
    };
    anim.finished.then(done).catch(() => { /* cancelled on unmount */ });
    return () => {
      anim.cancel();
      veilAnim?.cancel();
      done();
    };
  }, [targetRef, morph, reduceMotion]);
}
