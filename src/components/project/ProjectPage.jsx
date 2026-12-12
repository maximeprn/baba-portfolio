/**
 * Project page (S8) — the split page from the approved mockups.
 *
 * Text pinned on the left (title, meta, description, credits for films),
 * the pictures or the film on the right, then the next project. The header
 * reads "Close"; it turns white where a picture is behind it. Close (or
 * Escape) goes back to the wall, which comes back where it was left.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { sizedImageUrl } from '../../wall/media';
import { WALL_PATH } from '../../wall/paths';
import FilmPlayer from './FilmPlayer';
import MaskedLines from './MaskedLines';
import PhotoMedia from './PhotoMedia';
import { metaLine, projectCopy, projectSpecs, reorderHeroTiles } from './projectMeta';
import { useHeaderClip } from './useHeaderClip';
import { useMorph } from './useMorph';
import { createFocusGallery } from './focusGallery';
import './project.css';

const TAP_OPEN_DELAY_MS = 300;
const isTouchTapViewport = () =>
  window.innerWidth <= 699 || !window.matchMedia('(hover: hover) and (pointer: fine)').matches;

function Header({ overRef, onClose }) {
  const bar = <span aria-hidden="true">Close</span>;
  return (
    <>
      <div className="pj-hd">{bar}</div>
      <div className="pj-hd-over" ref={overRef} aria-hidden="true"><div className="pj-hd">{bar}</div></div>
      <Link className="pj-close" to={WALL_PATH} onClick={onClose}>Close</Link>
    </>
  );
}

function Text({ project, position, total, morph, reduceMotion }) {
  const { description, credits } = projectCopy(project);
  const specs = projectSpecs(project, position, total);
  return (
    <div className="pj-tx">
      <div className="pj-tx-top">
        <div className="pj-tx-head" data-slip>
          <MaskedLines text={project.title} className="pj-lg" animate={!!morph} reduceMotion={reduceMotion} />
          <p className="pj-meta">{metaLine(project)}</p>
        </div>
        {description && (
          <div className="pj-tx-body" data-slip>
            <p className="pj-desc">{description}</p>
          </div>
        )}
      </div>
      <div className="pj-tx-foot" data-slip>
        {credits.length > 0 && (
          <dl className="pj-cr">
            {credits.map(([role, name], i) => (
              <div key={`${role}-${i}`}><dt>{role}</dt><dd>{name}</dd></div>
            ))}
          </dl>
        )}
        {specs.length > 0 && (
          <dl className="pj-specs">
            {specs.map(([label, value]) => (
              <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
            ))}
          </dl>
        )}
      </div>
    </div>
  );
}

function Next({ next, tapped, onClick }) {
  if (!next) return null;
  const t = next.tiles[0];
  return (
    <Link className={`pj-next${tapped ? ' is-tapped' : ''}`} to={next.url} onClick={onClick}>
      <span className="pj-next-t">
        <span className="pj-muted pj-next-l">Next project</span>
        <strong className="pj-lg"><span className="pj-next-chip">{next.title}</span></strong>
      </span>
      <img
        className="pj-next-i"
        src={sizedImageUrl(t.src || t.poster, 260, window.devicePixelRatio || 1)}
        alt=""
        style={{ aspectRatio: t.aspectRatio }}
      />
    </Link>
  );
}

/** The focus gallery for a photo project, mounted over the page. */
function useFocusGallery(rootRef, project, orderedTiles, reduceMotion) {
  const galleryRef = useRef(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root || project.type !== 'photo') return undefined;
    const g = createFocusGallery(root, {
      photos: orderedTiles.map((t) => ({ src: t.src, ar: t.aspectRatio, alt: t.alt })),
      caption: [project.title, project.year].filter(Boolean).join(', '),
      title: project.title,
      reduceMotion,
      inertTargets: () => root.querySelectorAll('.pj-sc, .pj-close'),
    });
    galleryRef.current = g;
    window.__focus = g; // for the browser tests
    return () => {
      g.destroy();
      if (window.__focus === g) delete window.__focus;
      galleryRef.current = null;
    };
  }, [rootRef, project, orderedTiles, reduceMotion]);
  return useCallback((i, from) => galleryRef.current?.open(i, from), []);
}

export default function ProjectPage({ project, next, position, total, morph, heroIndex = 0, reduceMotion }) {
  const rootRef = useRef(null);
  const scrollerRef = useRef(null);
  const overRef = useRef(null);
  const targetRef = useRef(null);
  const nextTimerRef = useRef(0);
  const [nextTapped, setNextTapped] = useState(false);
  const [morphActive, setMorphActive] = useState(Boolean(morph));
  const navigate = useNavigate();
  const orderedTiles = useMemo(
    () => (project.type === 'photo' ? reorderHeroTiles(project.tiles, heroIndex) : project.tiles),
    [project.type, project.tiles, heroIndex],
  );

  useEffect(() => {
    if (!morph) {
      setMorphActive(false);
      return undefined;
    }
    setMorphActive(true);
    const t = window.setTimeout(() => setMorphActive(false), 1250);
    return () => clearTimeout(t);
  }, [morph]);

  useHeaderClip(scrollerRef, overRef, [project.slug, heroIndex]);
  useMorph(targetRef, morph, reduceMotion);
  const onOpenPhoto = useFocusGallery(rootRef, project, orderedTiles, reduceMotion);

  const onNextClick = useCallback((e) => {
    if (!next || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (!isTouchTapViewport()) return;
    e.preventDefault();
    if (nextTimerRef.current) return;
    setNextTapped(true);
    nextTimerRef.current = window.setTimeout(() => {
      nextTimerRef.current = 0;
      setNextTapped(false);
      navigate(next.url);
    }, TAP_OPEN_DELAY_MS);
  }, [navigate, next]);

  useEffect(() => () => {
    if (nextTimerRef.current) {
      clearTimeout(nextTimerRef.current);
      nextTimerRef.current = 0;
    }
  }, [project.slug]);

  const goBackToWall = useCallback(() => {
    const el = targetRef.current;
    let returnMorph = null;
    if (el && !reduceMotion) {
      const r = el.getBoundingClientRect();
      const img = el.tagName === 'IMG' ? el : el.querySelector('img');
      const loadedSrc = img && img.complete && img.naturalWidth > 0 ? (img.currentSrc || img.src) : '';
      const src = loadedSrc || morph?.src || img?.currentSrc || img?.src || '';
      if (src && r.width > 20 && r.height > 20 && r.bottom > 0 && r.top < window.innerHeight) {
        returnMorph = {
          slug: project.slug,
          tileIndex: heroIndex,
          rect: { left: r.left, top: r.top, width: r.width, height: r.height },
          src,
        };
      }
    }
    navigate(WALL_PATH, returnMorph ? { state: { returnMorph } } : undefined);
  }, [navigate, project.slug, reduceMotion, morph, heroIndex]);

  const onCloseLink = useCallback((e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    goBackToWall();
  }, [goBackToWall]);

  // Clicking anywhere on the project page outside interactive controls closes it back to the wall.
  const onStageClick = useCallback((e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const t = e.target;
    if (!(t instanceof Element)) return;
    if (t.closest('a, button, iframe, input, textarea, select, [role="dialog"], .fx, .pj-player')) return;
    if (window.getSelection?.()?.toString()) return;
    goBackToWall();
  }, [goBackToWall]);

  // A new project starts at the top; Escape goes back to the wall.
  useEffect(() => { scrollerRef.current?.scrollTo(0, 0); }, [project.slug]);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('.pj-player iframe')) return;
      goBackToWall();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goBackToWall]);

  return (
    <main ref={rootRef} className={`pj${morphActive ? ' is-morph' : ''}`} data-testid="project-page" data-type={project.type}>
      <div className="pj-sc" ref={scrollerRef} onClick={onStageClick}>
        <div className="pj-a">
          <Text project={project} position={position} total={total} morph={morph} reduceMotion={reduceMotion} />
          <div className="pj-media">
            {project.type === 'film'
              ? <FilmPlayer project={project} reduceMotion={reduceMotion} ref={targetRef} />
              : <PhotoMedia tiles={orderedTiles} onOpenPhoto={onOpenPhoto} ref={targetRef} />}
            <Next next={next} tapped={nextTapped} onClick={onNextClick} />
          </div>
        </div>
      </div>
      <Header overRef={overRef} onClose={onCloseLink} />
    </main>
  );
}
