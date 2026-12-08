/**
 * Wall page — the new home of the site, mounted at /wall until the
 * switch-over (S11). The live homepage at / is untouched.
 *
 * React only mounts the stage; the wall itself is plain DOM driven by one
 * animation loop (src/wall/engine.js), because 127 tiles moved every frame
 * through React state would stutter.
 *
 * The loader (S2) plays on the first visit of a browser session.
 * `?skipIntro=1` opens the wall with the showreel closed and no loader
 * (used by the browser tests, and handy when working on the wall).
 */
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';

import { projects, showreel, heroPhotos, heroOverlay } from '../sanity/loader';
import { createWall } from '../wall/engine';
import { buildWallContent } from '../wall/items';
import { loadWallState, saveWallState, introPlayed, markIntroPlayed } from '../wall/state';
import '../wall/wall.css';

const CONTENT = buildWallContent({ projects, showreel, heroPhotos, heroOverlay });

function skipIntroRequested() {
  return new URLSearchParams(window.location.search).get('skipIntro') === '1';
}

export default function Wall() {
  const stageRef = useRef(null);
  const navigate = useNavigate();
  // The wall is created once; it reaches the latest navigate through a ref.
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = 'hidden';

    const skip = skipIntroRequested();
    // The loader plays once per browser session, on the first visit.
    // Marked as played when it ends (not here: React's dev double mount
    // would otherwise mark it before it ever runs).
    const playIntro = !skip && !introPlayed();
    const initial = skip ? { heroClosed: true } : playIntro ? {} : loadWallState();

    let wall = null;
    try {
      wall = createWall(stage, CONTENT, {
        reduceMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        canHover: window.matchMedia('(hover: hover) and (pointer: fine)').matches,
        initial,
        intro: playIntro,
        onIntroEnd: markIntroPlayed,
        // A tile opens its project; the picture morphs into the page (S8).
        onOpen: (item, rect, src) => navigateRef.current(item.url, {
          state: { morph: { rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height }, src } },
        }),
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
