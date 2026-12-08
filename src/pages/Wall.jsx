/**
 * Wall page — the new home of the site, mounted at /wall until the
 * switch-over (S11). The live homepage at / is untouched.
 *
 * React only mounts the stage; the wall itself is plain DOM driven by one
 * animation loop (src/wall/engine.js), because 127 tiles moved every frame
 * through React state would stutter.
 *
 * `?skipIntro=1` opens the wall with the showreel closed and no loader
 * (used by the browser tests, and handy when working on the wall).
 */
import { useEffect, useRef } from 'react';
import { Helmet } from 'react-helmet-async';

import { projects, showreel, heroPhotos, heroOverlay } from '../sanity/loader';
import { createWall } from '../wall/engine';
import { buildWallContent } from '../wall/items';
import { loadWallState, saveWallState } from '../wall/state';
import '../wall/wall.css';

const CONTENT = buildWallContent({ projects, showreel, heroPhotos, heroOverlay });

function skipIntroRequested() {
  return new URLSearchParams(window.location.search).get('skipIntro') === '1';
}

export default function Wall() {
  const stageRef = useRef(null);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = 'hidden';

    const skip = skipIntroRequested();
    const saved = skip ? null : loadWallState();
    const initial = skip ? { heroClosed: true } : saved || {};

    let wall = null;
    try {
      wall = createWall(stage, CONTENT, {
        reduceMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        canHover: window.matchMedia('(hover: hover) and (pointer: fine)').matches,
        initial,
      });
      // Exposed for the browser tests and for debugging in the console.
      window.__wall = wall;
    } catch (err) {
      console.error('[wall] failed to start', err);
    }

    return () => {
      if (wall && !skip) saveWallState(wall.state());
      wall?.destroy();
      if (window.__wall === wall) delete window.__wall;
      html.style.overflow = prevOverflow;
    };
  }, []);

  return (
    <>
      <Helmet>
        <title>Basile Deschamps — Film &amp; Photography</title>
      </Helmet>
      <h1 className="wall-sr-only">Basile Deschamps — film and photography projects</h1>
      <div ref={stageRef} className="wall-stage" data-testid="wall-stage" />
    </>
  );
}
