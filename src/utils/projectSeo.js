/**
 * Search and share tags for one project page (plan spec S10).
 *
 * Pure on purpose (no imports, no Vite aliases): the same function feeds the
 * React <Helmet> tags at runtime and scripts/project-pages.mjs, which writes a
 * static HTML file per project after `vite build` so link previews and
 * crawlers see the right title, text and image without running JavaScript.
 */

export const SITE_URL = 'https://basiledeschamps.com';
export const SITE_NAME = 'Basile Deschamps';
const MAX_DESCRIPTION = 160;
const OG_WIDTH = 1200;

/** First paragraph of the CMS text, cut on a word boundary. */
export function shortDescription(text, max = MAX_DESCRIPTION) {
  const first = String(text || '').split(/\n\s*\n/)[0].replace(/\s+/g, ' ').trim();
  if (first.length <= max) return first;
  const cut = first.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 60 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.—-]+$/, '')}…`;
}

/** A 1200px-wide share image from the project's first tile. */
export function shareImage(project) {
  const tile = (project?.tiles || [])[0];
  const src = tile?.poster || tile?.src || null;
  if (!src) return null;
  const url = new URL(src);
  if (url.hostname === 'image.mux.com') url.searchParams.set('width', String(OG_WIDTH));
  if (url.hostname === 'cdn.sanity.io') {
    url.searchParams.set('w', String(OG_WIDTH));
    url.searchParams.set('fm', 'jpg');
    url.searchParams.set('q', '80');
  }
  return url.toString();
}

/**
 * @param {object} project  one entry from buildProjects()
 * @returns {{title: string, description: string, url: string, image: string|null}}
 */
export function projectSeo(project) {
  const name = [project.title, project.client].filter(Boolean).join(' — ');
  const fallback = [project.category, project.year].filter(Boolean).join(', ');
  const description =
    shortDescription(project.description) ||
    `${name}${fallback ? ` (${fallback})` : ''}, by ${SITE_NAME}.`;
  return {
    title: `${name} | ${SITE_NAME}`,
    description,
    url: `${SITE_URL}${project.url}`,
    image: shareImage(project),
  };
}

const escapeHtml = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Swap the site-wide tags in the built index.html for this project's.
 * Each tag is replaced in place, so the order in <head> stays the same.
 */
export function renderProjectHtml(template, seo) {
  const e = {
    title: escapeHtml(seo.title),
    description: escapeHtml(seo.description),
    url: escapeHtml(seo.url),
  };
  const swaps = [
    [/<title>[^<]*<\/title>/, `<title>${e.title}</title>`],
    [/(<meta name="description" content=")[^"]*(")/, `$1${e.description}$2`],
    [/(<link rel="canonical" href=")[^"]*(")/, `$1${e.url}$2`],
    [/(<meta property="og:title" content=")[^"]*(")/, `$1${e.title}$2`],
    [/(<meta property="og:description" content=")[^"]*(")/, `$1${e.description}$2`],
    [/(<meta property="og:type" content=")[^"]*(")/, '$1article$2'],
    [/(<meta property="og:url" content=")[^"]*(")/, `$1${e.url}$2`],
    [/(<meta name="twitter:title" content=")[^"]*(")/, `$1${e.title}$2`],
    [/(<meta name="twitter:description" content=")[^"]*(")/, `$1${e.description}$2`],
  ];
  let html = template;
  for (const [pattern, replacement] of swaps) {
    if (!pattern.test(html)) throw new Error(`project page template is missing ${pattern}`);
    html = html.replace(pattern, replacement);
  }
  if (seo.image) {
    const img = escapeHtml(seo.image);
    const tags = `<meta property="og:image" content="${img}" />\n    <meta name="twitter:image" content="${img}" />\n  </head>`;
    html = html.replace('</head>', tags);
  }
  return html;
}

/** sitemap.xml: the fixed pages plus one entry per project. */
export function renderSitemap(projects, fixedPaths = ['/']) {
  const urls = [...fixedPaths, ...projects.map((p) => p.url)];
  const body = urls
    .map((path) => `  <url>\n    <loc>${escapeHtml(SITE_URL + path)}</loc>\n  </url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}
