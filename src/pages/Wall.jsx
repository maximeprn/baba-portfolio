/**
 * Wall page — the new home of the site (S4 + S5), mounted at /wall until
 * the switch-over (S11). The live homepage at / is untouched.
 *
 * React only mounts the stage; the wall itself is plain DOM driven by one
 * animation loop (src/wall/engine.js), because 127 tiles moved every frame
 * through React state would stutter.
 */
import { useEffect, useRef } from 'react';
import { Helmet } from 'react-helmet-async';

import { projects } from '../sanity/loader';
import { createWall } from '../wall/engine';
import '../wall/wall.css';

// Every project as a wall item. Reels (showreel, photo slideshow) join in S3.
const WALL_ITEMS = projects.map((p) => ({ ...p, kind: 'project' }));

export default function Wall() {
  const stageRef = useRef(null);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = 'hidden';

    let wall = null;
    try {
      wall = createWall(stage, WALL_ITEMS, {
        reduceMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        canHover: window.matchMedia('(hover: hover) and (pointer: fine)').matches,
      });
      // Exposed for the browser tests and for debugging in the console.
      window.__wall = wall;
    } catch (err) {
      console.error('[wall] failed to start', err);
    }

    return () => {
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
