/**
 * Photos on a project page: the first one large as the cover, the rest in
 * two staggered columns. Every photo is a button that opens the focus
 * gallery at that photo.
 */
import { forwardRef } from 'react';

import { sizedImageUrl } from '../../wall/media';
import { splitColumns } from './projectMeta';

const dpr = () => window.devicePixelRatio || 1;

function Photo({ tile, index, count, width, onOpen, className = '', imgRef }) {
  return (
    <button
      type="button"
      className={`pj-ph ${className}`}
      style={{ '--ar': tile.aspectRatio }}
      aria-label={`Open photo ${index + 1} of ${count}`}
      onClick={(e) => onOpen?.(index, e.currentTarget)}
      data-header-media
      ref={imgRef}
    >
      <img src={sizedImageUrl(tile.src, width, dpr())} alt={tile.alt || ''} loading={index < 3 ? 'eager' : 'lazy'} />
    </button>
  );
}

const PhotoMedia = forwardRef(function PhotoMedia({ project, tiles: tilesProp, onOpenPhoto }, coverRef) {
  const tiles = tilesProp || project?.tiles || [];
  const [colA, colB] = splitColumns(tiles);
  const col = (list) => list.map(({ tile, index }) => (
    <Photo key={tile.id} tile={tile} index={index} count={tiles.length} width={700} onOpen={onOpenPhoto} />
  ));
  return (
    <>
      <Photo tile={tiles[0]} index={0} count={tiles.length} width={1400} onOpen={onOpenPhoto} className="pj-cover" imgRef={coverRef} />
      {tiles.length > 1 && (
        <div className="pj-grid">
          <div className="pj-col">{col(colA)}</div>
          <div className="pj-col">{col(colB)}</div>
        </div>
      )}
    </>
  );
});

export default PhotoMedia;
