/**
 * Film player on a project page.
 *
 * The film keeps its own shape and is never cropped. When a Vimeo URL is set,
 * the Vimeo player starts immediately on open. Stopping it returns to the
 * silent preview loop with both a play button over the frame and the
 * "Play with sound" control below to restart playback.
 */
import { forwardRef, useEffect, useRef, useState } from 'react';

import { startClip, sizedImageUrl } from '../../wall/media';
import { toVimeoEmbedUrl } from '../../utils/vimeo';

const VIMEO_PARAMS = { autoplay: 1, title: 0, byline: 0, portrait: 0, dnt: 1 };

function Poster({ tile }) {
  if (!tile.poster) return null;
  return (
    <img
      className="pj-fill"
      src={sizedImageUrl(tile.poster, 1400, window.devicePixelRatio || 1)}
      alt=""
    />
  );
}

function SilentLoop({ tile, reduceMotion }) {
  const videoRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !tile.stream || reduceMotion) return undefined;
    const stop = startClip(v, tile.stream, () => setPlaying(true));
    return () => stop?.();
  }, [tile.stream, reduceMotion]);
  return (
    <>
      <Poster tile={tile} />
      <video ref={videoRef} className={`pj-fill pj-loop${playing ? ' is-playing' : ''}`} muted loop playsInline aria-hidden="true" />
    </>
  );
}

const FilmPlayer = forwardRef(function FilmPlayer({ project, reduceMotion }, frameRef) {
  const tile = project.tiles[0];
  const embed = project.vimeoUrl ? toVimeoEmbedUrl(project.vimeoUrl, VIMEO_PARAMS) : null;
  const [watching, setWatching] = useState(Boolean(embed));
  const buttonRef = useRef(null);

  useEffect(() => {
    setWatching(Boolean(embed));
  }, [embed]);

  const play = () => setWatching(true);

  const stop = () => {
    setWatching(false);
    buttonRef.current?.focus({ preventScroll: true });
  };

  // Escape stops the film (Close is the header's job).
  useEffect(() => {
    if (!watching) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        stop();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [watching]);

  return (
    <div className="pj-player" style={{ '--ar': tile.aspectRatio }}>
      <div className="pj-frame" ref={frameRef} data-header-media>
        {watching && embed ? (
          <>
            <Poster tile={tile} />
            <iframe
              className="pj-fill"
              src={embed}
              title={project.title}
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
              allowFullScreen
            />
          </>
        ) : (
          <>
            <SilentLoop tile={tile} reduceMotion={reduceMotion} />
            {embed && (
              <button
                type="button"
                className="pj-hit"
                aria-label={`Play ${project.title}`}
                onClick={play}
              >
                <span className="pj-play" aria-hidden="true">
                  <svg width="34" height="40" viewBox="0 0 24 28" fill="currentColor">
                    <polygon points="3,2 22,14 3,26" />
                  </svg>
                </span>
              </button>
            )}
          </>
        )}
      </div>
      {embed && (
        <div className="pj-row">
          <button type="button" ref={buttonRef} onClick={() => (watching ? stop() : play())}>
            {watching ? 'Stop' : 'Play with sound'}
          </button>
        </div>
      )}
    </div>
  );
});

export default FilmPlayer;
