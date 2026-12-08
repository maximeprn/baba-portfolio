/**
 * Project page (S8) — the split page from the approved mockups.
 *
 * Text pinned on the left (title, meta, description, credits for films),
 * the pictures or the film on the right, then the next project. The header
 * reads "Basile Deschamps" and "Close"; it turns white where a picture is
 * behind it. Close (or Escape) goes back to the wall, which comes back
 * where it was left.
 */
import { useCallback, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { sizedImageUrl } from '../../wall/media';
import { WALL_PATH } from '../../wall/paths';
import FilmPlayer from './FilmPlayer';
import PhotoMedia from './PhotoMedia';
import { metaLine, creditRows } from './projectMeta';
import { useHeaderClip } from './useHeaderClip';
import { useMorph } from './useMorph';
import { createFocusGallery } from './focusGallery';
import './project.css';

function Header({ overRef }) {
  const bar = (
    <>
      <span>Basile Deschamps</span>
      <span aria-hidden="true">Close</span>
    </>
  );
  return (
    <>
      <div className="pj-hd">{bar}</div>
      <div className="pj-hd-over" ref={overRef} aria-hidden="true"><div className="pj-hd">{bar}</div></div>
      <Link className="pj-home" to={WALL_PATH}>Basile Deschamps</Link>
      <Link className="pj-close" to={WALL_PATH}>Close</Link>
    </>
  );
}

function Text({ project }) {
  const credits = project.type === 'film' ? creditRows(project.credits) : [];
  return (
    <div className="pj-tx">
      <div className="pj-tx-head" data-slip>
        <h1 className="pj-lg">{project.title}</h1>
        <p className="pj-meta">{metaLine(project)}</p>
      </div>
      <div className="pj-tx-body" data-slip>
        {project.description && <p className="pj-desc">{project.description}</p>}
        {credits.length > 0 && (
          <dl className="pj-cr">
            {credits.map(([role, name], i) => (
              <div key={`${role}-${i}`}><dt>{role}</dt><dd>{name}</dd></div>
            ))}
          </dl>
        )}
      </div>
    </div>
  );
}

function Next({ next }) {
  if (!next) return null;
  const t = next.tiles[0];
  return (
    <Link className="pj-next" to={next.url}>
      <span className="pj-next-t">
        <span className="pj-muted pj-next-l">Next project</span>
        <strong className="pj-lg">{next.title}</strong>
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
function useFocusGallery(rootRef, project, reduceMotion) {
  const galleryRef = useRef(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root || project.type !== 'photo') return undefined;
    const g = createFocusGallery(root, {
      photos: project.tiles.map((t) => ({ src: t.src, ar: t.aspectRatio, alt: t.alt })),
      caption: [project.title, project.year].filter(Boolean).join(', '),
      title: project.title,
      reduceMotion,
      inertTargets: () => root.querySelectorAll('.pj-sc, .pj-home, .pj-close'),
    });
    galleryRef.current = g;
    window.__focus = g; // for the browser tests
    return () => {
      g.destroy();
      if (window.__focus === g) delete window.__focus;
      galleryRef.current = null;
    };
  }, [rootRef, project, reduceMotion]);
  return useCallback((i, from) => galleryRef.current?.open(i, from), []);
}

export default function ProjectPage({ project, next, morph, reduceMotion }) {
  const rootRef = useRef(null);
  const scrollerRef = useRef(null);
  const overRef = useRef(null);
  const targetRef = useRef(null);
  const navigate = useNavigate();

  useHeaderClip(scrollerRef, overRef, [project.slug]);
  useMorph(targetRef, morph, reduceMotion);
  const onOpenPhoto = useFocusGallery(rootRef, project, reduceMotion);

  // A new project starts at the top; Escape goes back to the wall.
  useEffect(() => { scrollerRef.current?.scrollTo(0, 0); }, [project.slug]);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('.pj-player iframe')) return;
      navigate(WALL_PATH);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);

  return (
    <main ref={rootRef} className={`pj${morph ? ' is-morph' : ''}`} data-testid="project-page" data-type={project.type}>
      <div className="pj-sc" ref={scrollerRef}>
        <div className="pj-a">
          <Text project={project} />
          <div className="pj-media">
            {project.type === 'film'
              ? <FilmPlayer project={project} reduceMotion={reduceMotion} ref={targetRef} />
              : <PhotoMedia project={project} onOpenPhoto={onOpenPhoto} ref={targetRef} />}
            <Next next={next} />
          </div>
        </div>
      </div>
      <Header overRef={overRef} />
    </main>
  );
}
