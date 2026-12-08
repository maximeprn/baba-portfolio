/**
 * Wall content — pure, no DOM.
 *
 * Turns CMS data into what the wall shows:
 *   - items: the showreel and the photo slideshow ("reels"), then every
 *     project from buildProjects, in wall order;
 *   - bio: the hero text lines (the hero overlay items that are not contact
 *     details), editable in the CMS as today;
 *   - contact: phone and email for the fixed corner, with their links.
 */

const CONTACT_KEYS = new Set(['phone', 'email']);

function ratioFromMux(aspect) {
  const m = typeof aspect === 'string' ? aspect.match(/^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/) : null;
  return m ? Number(m[1]) / Number(m[2]) : 16 / 9;
}

function hrefFor(link) {
  if (!link?.value) return null;
  if (link.type === 'phone') return `tel:${String(link.value).replace(/[^\d+]/g, '')}`;
  if (link.type === 'email') return `mailto:${link.value}`;
  if (link.type === 'url') return link.value;
  return null;
}

function isContact(item) {
  return CONTACT_KEYS.has(item._key) || item.size === 'contact' || ['phone', 'email'].includes(item.link?.type);
}

/** The film showreel tile, or null when there is no stream or poster. */
function filmReel(showreel) {
  if (!showreel?.muxStreamUrl && !showreel?.muxPosterUrl) return null;
  return {
    kind: 'reel',
    reelOf: 'film',
    type: 'film',
    slug: 'showreel',
    label: 'Showreel',
    vimeoUrl: showreel.vimeoUrl || null,
    tiles: [{
      id: 'reel:film',
      kind: 'film',
      aspectRatio: ratioFromMux(showreel.mux?.aspect),
      poster: showreel.muxPosterUrl || '',
      stream: showreel.muxStreamUrl || '',
      alt: 'Showreel',
    }],
  };
}

/** The photo slideshow tile (hard cuts between hero photos), or null. */
function photoReel(heroPhotos) {
  const slides = (heroPhotos || []).filter((s) => typeof s === 'string' && s);
  if (!slides.length) return null;
  return {
    kind: 'reel',
    reelOf: 'photo',
    type: 'photo',
    slug: 'photo-reel',
    label: 'Photographs',
    slides,
    tiles: [{ id: 'reel:photo', kind: 'photo', aspectRatio: 4 / 3, src: slides[0], alt: 'Photographs' }],
  };
}

export function buildWallContent({ projects = [], showreel = null, heroPhotos = [], heroOverlay = null } = {}) {
  const reels = [filmReel(showreel), photoReel(heroPhotos)].filter(Boolean);
  const items = [...reels, ...projects.map((p) => ({ ...p, kind: 'project' }))];
  const overlay = Array.isArray(heroOverlay?.items) ? heroOverlay.items : [];
  const bio = overlay.filter((it) => !isContact(it) && it.text).map((it) => String(it.text));
  const contact = overlay
    .filter((it) => isContact(it) && it.text)
    .map((it) => ({ text: String(it.text), href: hrefFor(it.link) }));
  return { items, bio, contact };
}
