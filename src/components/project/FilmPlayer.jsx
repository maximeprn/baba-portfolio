/**
 * Film player on a project page.
 *
 * The film keeps its own shape and is never cropped. Until it is clicked it
 * is a silent loop from Mux; a click swaps in the Vimeo player, as on the
 * live site, so the full film plays with sound and its own controls.
 */
import { forwardRef, useEffect, useRef, useState } from 'react';

import { startClip, sizedImageUrl } from '../../wall/media';
import { toVimeoEmbedUrl } from '../../utils/vimeo';

const VIMEO_PARAMS = { autoplay: 1, title: 0, byline: 0, portrait: 0, dnt: 1 };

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
      {tile.poster && <img className="pj-fill" src={sizedImageUrl(tile.poster, 1400, window.devicePixelRatio || 1)} alt="" />}
      <video ref={videoRef} className={`pj-fill pj-loop${playing ? ' is-playing' : ''}`} muted loop playsInline aria-hidden="true" />
    </>
  );
}

const FilmPlayer = forwardRef(function FilmPlayer({ project, reduceMotion }, frameRef) {
  const [watching, setWatching] = useState(false);
  const tile = project.tiles[0];
  const embed = project.vimeoUrl ? toVimeoEmbedUrl(project.vimeoUrl, VIMEO_PARAMS) : null;
  const buttonRef = useRef(null);

  const stop = () => {
    setWatching(false);
    buttonRef.current?.focus({ preventScroll: true });
  };

  // Escape stops the film (Close is the header's job).
  useEffect(() => {
    if (!watching) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') stop(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [watching]);

  return (
    <div className="pj-player" style={{ '--ar': tile.aspectRatio }}>
      <div className="pj-frame" ref={frameRef} data-header-media>
        {watching && embed ? (
          <iframe
            className="pj-fill"
            src={embed}
            title={project.title}
            allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
            allowFullScreen
          />
        ) : (
          <>
            <SilentLoop tile={tile} reduceMotion={reduceMotion} />
            {embed && (
              <button type="button" className="pj-hit" aria-label={`Play ${project.title} with sound`} onClick={() => setWatching(true)} />
            )}
          </>
        )}
      </div>
      {embed && (
        <div className="pj-row">
          <button type="button" ref={buttonRef} onClick={() => (watching ? stop() : setWatching(true))}>
            {watching ? 'Stop' : 'Play with sound'}
          </button>
          <span className="pj-muted">{watching ? 'Playing from Vimeo' : ''}</span>
        </div>
      )}
    </div>
  );
});

export default FilmPlayer;
