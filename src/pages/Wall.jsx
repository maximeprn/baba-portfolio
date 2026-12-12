/**
 * Wall page — the new home of the site, mounted at /wall until the
 * switch-over (S11). The live homepage at / is untouched.
 *
 * React only mounts the stage; the wall itself is plain DOM driven by one
 * animation loop (src/wall/engine.js), because 127 tiles moved every frame
 * through React state would stutter. React does render what changes rarely:
 * the bars (S12), the All / Film / Photo switch (S6) and the Index (S7).
 *
 * The loader (S2) plays on every page load / hard reload, and skips when
 * returning from a project page inside the same app session.
 * `?skipIntro=1` opens the wall with the showreel closed and no loader
 * (used by the browser tests, and handy when working on the wall).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';

import { projects, showreel, heroPhotos, heroOverlay } from '../sanity/loader';
import { useOneShotState } from '../components/project/useMorph';
import { createWall } from '../wall/engine';
import { buildWallContent } from '../wall/items';
import { loadWallState, saveWallState, introPlayed, markIntroPlayed } from '../wall/state';
import WallBars from '../wall/WallBars';
import WallIndex from '../wall/WallIndex';
import '../wall/wall.css';
import '../wall/wall-bars.css';

const CONTENT = buildWallContent({ projects, showreel, heroPhotos, heroOverlay });

/** How this visit starts: decided once per mount. */
function bootState() {
  const params = new URLSearchParams(window.location.search);
  const skip = params.get('skipIntro') === '1';
  // Optional A/B query params for testing:
  //   ?titleMode=over|behind      ?titleSwitch=midpoint|after
  const titleMode = params.get('titleMode');
  const titleBehindMedia = titleMode === 'over' ? false : titleMode === 'behind' ? true : undefined;
  const titleSwitch = params.get('titleSwitch');
  const titleSwitchAfterLastImage = titleSwitch === 'midpoint' ? false : titleSwitch === 'after' ? true : undefined;
  // Marked as played when it ends (not here: React's dev double mount
  // would otherwise mark it before it ever runs).
  const playIntro = !skip && !introPlayed();
  const initial = skip ? { heroClosed: true } : playIntro ? {} : loadWallState();
  return { skip, playIntro, initial, titleBehindMedia, titleSwitchAfterLastImage };
}

function openProjectState(rect, src, siblings = [], tileIndex = 0) {
  const state = { heroIndex: Number.isInteger(tileIndex) ? tileIndex : 0 };
  if (rect && src) {
    state.morph = {
      rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      src,
      siblings,
      tileIndex: state.heroIndex,
    };
  }
  return state;
}

function useWallEngine(stageRef, chrome, boot, returnMorph) {
  const wallRef = useRef(null);
  const navigate = useNavigate();
  // The wall is created once; it reaches the latest navigate through a ref.
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const returnMorphRef = useRef(returnMorph);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = 'hidden';
    let wall = null;
    try {
      wall = createWall(stage, CONTENT, {
        reduceMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        canHover: window.matchMedia('(hover: hover) and (pointer: fine)').matches,
        initial: boot.initial,
        intro: boot.playIntro,
        onIntroEnd: markIntroPlayed,
        chrome,
        returnMorph: returnMorphRef.current,
        titleBehindMedia: boot.titleBehindMedia,
        titleSwitchAfterLastImage: boot.titleSwitchAfterLastImage,
        // A tile or title opens its project; a visible tile morphs into the page (S8)
        // and stays promoted as the hero photo on the project page.
        onOpen: (item, rect, src, siblings, tileIndex) => navigateRef.current(
          item.url,
          { state: openProjectState(rect, src, siblings, tileIndex) },
        ),
      });
      wallRef.current = wall;
      window.__wall = wall; // for the browser tests and the console
    } catch (err) {
      console.error('[wall] failed to start', err);
    }
    return () => {
      if (wall && !boot.skip) saveWallState(wall.state());
      wall?.destroy();
      wallRef.current = null;
      if (window.__wall === wall) delete window.__wall;
      html.style.overflow = prevOverflow;
    };
  }, [stageRef, chrome, boot]);

  return wallRef;
}

export default function Wall() {
  const stageRef = useRef(null);
  const location = useLocation();
  const returnMorph = useOneShotState(location.state, 'returnMorph');
  const [boot] = useState(bootState);
  // React draws the bars into this node; the engine puts it inside the stage.
  const [chrome] = useState(() => Object.assign(document.createElement('div'), { className: 'wall-chrome' }));
  const [view, setView] = useState('wall');
  const [filter, setFilterState] = useState(boot.initial.filter || 'all');
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const wallRef = useWallEngine(stageRef, chrome, boot, returnMorph);

  const onFilter = useCallback((f) => {
    wallRef.current?.setFilter(f);
    setFilterState(f);
  }, [wallRef]);

  // Preload the project route chunk so clicking a tile morphs with zero Suspense flash.
  useEffect(() => { import('./Project').catch(() => {}); }, []);

  // The wall takes no input while the Index is over it; Escape closes the Index.
  useEffect(() => {
    wallRef.current?.setInputEnabled(view === 'wall');
    if (view !== 'index') return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setView('wall'); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, wallRef]);

  return (
    <>
      <Helmet>
        <title>Basile Deschamps — Film &amp; Photography</title>
      </Helmet>
      {/* <main> gives screen readers a landmark; the stage inside is fixed, so it adds no layout. */}
      <main>
        <h1 className="wall-sr-only">Basile Deschamps — film and photography projects</h1>
        <div ref={stageRef} className="wall-stage" data-testid="wall-stage" inert={view === 'index' ? '' : undefined} />
        {view === 'index' && (
          <WallIndex items={CONTENT.items} filter={filter} onView={setView} onFilter={onFilter} canHover={canHover} />
        )}
      </main>
      {createPortal(
        <WallBars view={view} filter={filter} onView={setView} onFilter={onFilter} contact={CONTENT.contact} />,
        chrome,
      )}
    </>
  );
}
