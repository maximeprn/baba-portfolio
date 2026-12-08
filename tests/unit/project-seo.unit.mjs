import test from 'node:test';
import assert from 'node:assert/strict';

import {
  shortDescription,
  shareImage,
  projectSeo,
  renderProjectHtml,
  renderSitemap,
} from '../../src/utils/projectSeo.js';

const TEMPLATE = `<head>
<title>Site</title>
<meta name="description" content="site text" />
<link rel="canonical" href="https://basiledeschamps.com/" />
<meta property="og:title" content="Site" />
<meta property="og:description" content="site" />
<meta property="og:type" content="website" />
<meta property="og:url" content="https://basiledeschamps.com/" />
<meta name="twitter:title" content="Site" />
<meta name="twitter:description" content="site" />
</head><body><div id="root"></div></body>`;

const film = {
  slug: 'portal',
  url: '/portal',
  title: 'Protea Dreams',
  client: 'Portal',
  category: 'Branded Documentary',
  year: 2026,
  description: 'Directed by Basile.\n\nDOP : Someone',
  tiles: [{ poster: 'https://image.mux.com/abc/thumbnail.jpg?time=0.5' }],
};

test('shortDescription keeps only the first paragraph and cuts on a word', () => {
  assert.equal(shortDescription('One.\n\nTwo.'), 'One.');
  const long = 'word '.repeat(60);
  const out = shortDescription(long, 50);
  assert.ok(out.length <= 50, `too long: ${out.length}`);
  assert.ok(out.endsWith('…'));
  assert.equal(shortDescription(''), '');
});

test('shareImage asks Mux and Sanity for a 1200px image', () => {
  assert.equal(shareImage(film), 'https://image.mux.com/abc/thumbnail.jpg?time=0.5&width=1200');
  const photo = { tiles: [{ src: 'https://cdn.sanity.io/images/p/d/a-1080x1350.jpg' }] };
  assert.equal(shareImage(photo), 'https://cdn.sanity.io/images/p/d/a-1080x1350.jpg?w=1200&fm=jpg&q=80');
  assert.equal(shareImage({ tiles: [] }), null);
});

test('projectSeo builds title, text and link; falls back when there is no text', () => {
  const seo = projectSeo(film);
  assert.equal(seo.title, 'Protea Dreams — Portal | Basile Deschamps');
  assert.equal(seo.description, 'Directed by Basile.');
  assert.equal(seo.url, 'https://basiledeschamps.com/portal');
  const bare = projectSeo({ ...film, description: '' });
  assert.equal(bare.description, 'Protea Dreams — Portal (Branded Documentary, 2026), by Basile Deschamps.');
});

test('renderProjectHtml swaps every site tag and adds the image, escaping quotes', () => {
  const html = renderProjectHtml(TEMPLATE, projectSeo({ ...film, title: 'Say "hi" & <go>' }));
  assert.match(html, /<title>Say &quot;hi&quot; &amp; &lt;go&gt; — Portal \| Basile Deschamps<\/title>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/basiledeschamps.com\/portal"/);
  assert.match(html, /og:type" content="article"/);
  assert.match(html, /og:image" content="https:\/\/image.mux.com\/abc\/thumbnail.jpg\?time=0.5&amp;width=1200"/);
  assert.match(html, /twitter:image/);
  assert.doesNotMatch(html, /content="site/);
  assert.match(html, /<div id="root"><\/div>/);
});

test('renderProjectHtml inserts "$1" and "$&" from the CMS literally', () => {
  const html = renderProjectHtml(TEMPLATE, projectSeo({ ...film, description: 'Budget $1 and $& and $\'' }));
  assert.match(html, /<meta name="description" content="Budget \$1 and \$&amp; and \$'" \/>/);
  assert.match(html, /<div id="root"><\/div>/);
});

test('shareImage resolves a relative path and survives junk', () => {
  assert.equal(shareImage({ tiles: [{ src: '/posters/a.jpg' }] }), 'https://basiledeschamps.com/posters/a.jpg');
  assert.equal(shareImage({ tiles: [{ src: 'http://[bad' }] }), null);
});

test('renderProjectHtml refuses a template that lost a tag', () => {
  assert.throws(() => renderProjectHtml('<head></head>', projectSeo(film)), /missing/);
});

test('renderSitemap lists fixed pages then projects', () => {
  const xml = renderSitemap([film], ['/']);
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual(locs, ['https://basiledeschamps.com/', 'https://basiledeschamps.com/portal']);
});
