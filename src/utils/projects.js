/**
 * Projects — the one ordered list the new wall reads (plan spec S1).
 *
 * Films and photo projects stay two separate Sanity collections, and the
 * current site keeps reading them as before. This module merges them into a
 * single list of "projects", each with the fields the wall, the Index and
 * the project pages need, and the tiles it puts on the wall:
 *
 *   { id, type: 'film' | 'photo', slug, url, title, client, year, category,
 *     description, tiles: [...], credits?, vimeoUrl? }
 *
 * Order:
 *   1. The `wall` singleton's list, as Basile dragged it in Studio.
 *   2. Every visible project that list leaves out, newest first — with sparse
 *      photo projects (3 photos or fewer) placed at the end. With no wall
 *      document at all (today's state) this is the whole order.
 *
 * Pure on purpose: no imports, no JSON, no `@/` alias, so the Vite build
 * (via src/sanity/loader.js) and the Node unit tests load the same code.
 * It never throws: bad or missing data drops the item and calls `warn`,
 * because a throw here would break every page of the site.
 */

// First path segments the site already uses or will use. A project slug
// equal to one of these would shadow a route, so it gets a suffix instead.
export const RESERVED_SLUGS = [
  'admin',
  'films',
  'film',
  'photos',
  'photo',
  'index',
  'about',
  'contact',
  'api',
  'assets',
  'img',
  'videos',
  'posters',
  'fonts',
  'wall', // temporary home of the new wall until the switch-over (S11)
];

const DEFAULT_FILM_RATIO = 16 / 9;

const norm = (s) => (typeof s === 'string' ? s.trim().toLowerCase() : '');

const PLACEHOLDER_DESC = /placeholder description|replace with editorial copy/i;

export function cleanDescription(text) {
  const s = typeof text === 'string' ? text.trim() : '';
  return !s || PLACEHOLDER_DESC.test(s) ? '' : s;
}

/**
 * Client shown for a project.
 * The client picked from the Clients list wins over the old free-text field.
 * A client that only repeats the project title is dropped (true of all 22
 * photo projects today), so the wall never prints the same word twice.
 */
export function resolveClient(item) {
  const name = (item.clientName || item.client || '').trim();
  if (!name || norm(name) === norm(item.title)) return '';
  return name;
}

function filmToProject(film) {
  const ratio = Number(film.aspectRatio) > 0 ? Number(film.aspectRatio) : DEFAULT_FILM_RATIO;
  const credits = film.credits && typeof film.credits === 'object' ? film.credits : {};
  return {
    id: film.id,
    type: 'film',
    slug: film.slug,
    title: film.title,
    client: resolveClient(film),
    year: film.year ?? null,
    category: film.category || '',
    description: cleanDescription(film.description),
    credits: {
      left: Array.isArray(credits.left) ? credits.left : [],
      right: Array.isArray(credits.right) ? credits.right : [],
    },
    vimeoUrl: film.videoUrl || null,
    // A film is one looping clip tile on the wall.
    tiles: [
      {
        id: `${film.id}:clip`,
        kind: 'film',
        aspectRatio: ratio,
        poster: film.thumbnail || film.muxPosterUrl || null,
        stream: film.muxStreamUrl || null,
        alt: film.title || '',
      },
    ],
  };
}

function photoProjectToProject(project) {
  const photos = Array.isArray(project.photos) ? project.photos : [];
  return {
    id: project.id,
    type: 'photo',
    slug: project.slug,
    title: project.title,
    client: resolveClient(project),
    year: project.year ?? null,
    category: project.category || '',
    description: cleanDescription(project.description),
    // Every photo of the series is a tile.
    tiles: photos
      .filter((p) => p && p.src)
      .map((p, i) => ({
        id: `${project.id}:${i}`,
        kind: 'photo',
        aspectRatio: Number(p.aspectRatio) > 0 ? Number(p.aspectRatio) : 1,
        src: p.src,
        alt: p.alt || '',
      })),
  };
}

// Turn one source list into projects, dropping anything the wall can't show.
function collect(items, toProject, label, warn) {
  const out = [];
  for (const item of Array.isArray(items) ? items : []) {
    if (!item || item.visible === false) continue;
    if (!item.id || !item.title) {
      warn(`Skipped a ${label} with no id or title.`);
      continue;
    }
    const project = toProject(item);
    if (project.tiles.length === 0) {
      warn(`Skipped ${label} "${item.title}": it has no photos.`);
      continue;
    }
    out.push(project);
  }
  return out;
}

const SPARSE_PHOTO_MAX = 3;
const isSparsePhoto = (p) => p.type === 'photo' && p.tiles.length <= SPARSE_PHOTO_MAX;

/**
 * Default order when not pinned by Studio's `wall` list: newest first, with
 * sparse photo projects (<= 3 photos) moved to the end (larger count first,
 * then newest first). Ties keep their Studio order, films before photo
 * projects (Array.prototype.sort is stable). Projects with no year go last.
 */
function defaultOrder(list) {
  return list
    .map((p, i) => ({ p, i, sparse: isSparsePhoto(p) ? 1 : 0 }))
    .sort(
      (a, b) =>
        a.sparse - b.sparse ||
        (a.sparse ? b.p.tiles.length - a.p.tiles.length : 0) ||
        (b.p.year ?? -Infinity) - (a.p.year ?? -Infinity) ||
        a.i - b.i,
    )
    .map(({ p }) => p);
}

/**
 * Wall order first, then whatever it leaves out. Unknown ids (a deleted or
 * hidden project, a weak reference to nothing) and repeats are skipped.
 */
function applyWallOrder(projects, order, warn) {
  if (!Array.isArray(order) || order.length === 0) return defaultOrder(projects);
  const byId = new Map(projects.map((p) => [p.id, p]));
  const placed = new Set();
  const head = [];
  for (const id of order) {
    if (placed.has(id)) {
      warn(`Wall order lists ${id} twice; kept the first.`);
      continue;
    }
    const project = byId.get(id);
    if (!project) {
      warn(`Wall order points to ${id}, which is hidden, deleted or has no media.`);
      continue;
    }
    placed.add(id);
    head.push(project);
  }
  return head.concat(defaultOrder(projects.filter((p) => !placed.has(p.id))));
}

/**
 * Give every project a URL of its own: /slug.
 * Reserved or repeated slugs (Studio blocks repeats from now on, but old
 * data or a draft could still carry one) get a type suffix, then a number.
 */
function assignUrls(projects, warn) {
  const taken = new Set(RESERVED_SLUGS);
  for (const p of projects) {
    const base = norm(p.slug) || norm(p.id);
    let slug = base;
    if (taken.has(slug)) {
      slug = `${base}-${p.type === 'film' ? 'film' : 'photos'}`;
      for (let n = 2; taken.has(slug); n += 1) slug = `${base}-${n}`;
      warn(`Slug "${base}" is already used; "${p.title}" gets /${slug}.`);
    }
    taken.add(slug);
    p.slug = slug;
    p.url = `/${slug}`;
  }
  return projects;
}

/**
 * @param {object} input
 * @param {object[]} [input.films]          films in the cms.json shape
 * @param {object[]} [input.photoProjects]  photo projects in the cms.json shape
 * @param {string[]|null} [input.wallOrder] document ids from the `wall` singleton
 * @param {object} [options]
 * @param {(message: string) => void} [options.warn]
 * @returns {object[]} visible projects in wall order
 */
export function buildProjects(input = {}, { warn = () => {} } = {}) {
  const { films = [], photoProjects = [], wallOrder = null } = input || {};
  const all = [
    ...collect(films, filmToProject, 'film', warn),
    ...collect(photoProjects, photoProjectToProject, 'photo project', warn),
  ];
  return assignUrls(applyWallOrder(all, wallOrder, warn), warn);
}

export const findProjectBySlug = (projects, slug) =>
  projects.find((p) => p.slug === norm(slug)) || null;
