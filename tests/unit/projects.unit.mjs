/**
 * Unit tests for src/utils/projects.js (plan spec S1).
 * Run: npm run test:unit
 *
 * Named *.unit.mjs so Playwright (testDir ./tests, *.spec / *.test) leaves
 * them alone. The first block runs against the real committed cms.json, so
 * its numbers change when the content does: update them on purpose.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  buildProjects,
  resolveClient,
  findProjectBySlug,
  RESERVED_SLUGS,
} from '../../src/utils/projects.js';

const cms = JSON.parse(
  readFileSync(fileURLToPath(new URL('../../src/data/cms.json', import.meta.url)), 'utf8'),
);
const fromCms = (extra = {}) =>
  buildProjects({ films: cms.films, photoProjects: cms.photoProjects, ...extra });

// ---------- small fixtures ----------
const film = (id, over = {}) => ({
  id,
  slug: id,
  title: `Film ${id}`,
  year: 2024,
  visible: true,
  aspectRatio: 1.78,
  muxStreamUrl: `https://stream.mux.com/${id}.m3u8`,
  muxPosterUrl: `https://image.mux.com/${id}/thumbnail.jpg`,
  credits: { left: [], right: [] },
  ...over,
});
const photoProject = (id, over = {}) => ({
  id,
  slug: id,
  title: `Photos ${id}`,
  year: 2024,
  visible: true,
  photos: Array.from({ length: 4 }, (_, i) => ({ src: `https://cdn/${id}-${i}.jpg`, alt: '', aspectRatio: 0.8 })),
  ...over,
});

describe('with the real content snapshot', () => {
  const projects = fromCms();

  test('every visible project is there, hidden films are not', () => {
    const visibleFilms = cms.films.filter((f) => f.visible !== false);
    const visiblePhotos = cms.photoProjects.filter((p) => p.visible !== false);
    assert.equal(visibleFilms.length, 11);
    assert.equal(visiblePhotos.length, 22);
    assert.equal(projects.length, 33);
    assert.equal(projects.filter((p) => p.type === 'film').length, 11);
    assert.equal(projects.filter((p) => p.type === 'photo').length, 22);
    const hidden = new Set(cms.films.filter((f) => f.visible === false).map((f) => f.id));
    assert.equal(hidden.size, 6);
    assert.ok(projects.every((p) => !hidden.has(p.id)));
  });

  test('one tile per film and one per photo: 127 in all', () => {
    const tiles = projects.flatMap((p) => p.tiles);
    assert.equal(tiles.filter((t) => t.kind === 'film').length, 11);
    assert.equal(tiles.filter((t) => t.kind === 'photo').length, 116);
    assert.equal(tiles.length, 127);
    assert.equal(new Set(tiles.map((t) => t.id)).size, 127, 'tile ids are unique');
  });

  test('every project has a type, title, url and at least one tile with a shape', () => {
    for (const p of projects) {
      assert.ok(['film', 'photo'].includes(p.type), p.id);
      assert.ok(p.title, p.id);
      assert.match(p.url, /^\/[a-z0-9-]+$/, p.id);
      assert.ok(p.tiles.length >= 1, p.id);
      for (const t of p.tiles) assert.ok(t.aspectRatio > 0, t.id);
    }
  });

  test('every film tile has something to show', () => {
    for (const p of projects.filter((x) => x.type === 'film')) {
      assert.ok(p.tiles[0].poster || p.tiles[0].stream, p.title);
    }
  });

  test('urls are unique and never a reserved route', () => {
    const urls = projects.map((p) => p.url);
    assert.equal(new Set(urls).size, urls.length);
    for (const u of urls) assert.ok(!RESERVED_SLUGS.includes(u.slice(1)), u);
  });

  test('a client that only repeats the title is dropped', () => {
    const photos = projects.filter((p) => p.type === 'photo');
    assert.ok(photos.every((p) => p.client === ''), 'all 22 photo clients equal their title today');
    const saucony = projects.find((p) => p.id === '9cd36103-5158-4d59-a944-803184f513f9');
    assert.equal(saucony.client, 'Saucony');
  });

  test('a snapshot from before S1 (no wall, no clientName) still gives 33', () => {
    assert.equal(fromCms({ wallOrder: undefined }).length, 33);
  });

  test('with no wall order, newest first with sparse photo projects (<= 3 photos) at the end', () => {
    const isSparse = (p) => p.type === 'photo' && p.tiles.length <= 3;
    const firstSparse = projects.findIndex(isSparse);
    assert.ok(firstSparse > 0, 'sparse photo projects exist');
    const main = projects.slice(0, firstSparse);
    const trailing = projects.slice(firstSparse);
    assert.ok(main.every((p) => !isSparse(p)));
    assert.ok(trailing.every(isSparse));
    // Main list is newest first.
    for (let i = 1; i < main.length; i += 1) {
      assert.ok((main[i - 1].year ?? -Infinity) >= (main[i].year ?? -Infinity));
    }
    // Trailing sparse photo projects are ordered larger count first (3 before 2).
    for (let i = 1; i < trailing.length; i += 1) {
      assert.ok(trailing[i - 1].tiles.length >= trailing[i].tiles.length);
    }
  });
});

describe('wall order', () => {
  const films = [film('f1', { year: 2020 }), film('f2', { year: 2026 })];
  const photos = [photoProject('p1', { year: 2023 }), photoProject('p2', { year: 2021 })];

  test('follows the wall list, then appends the rest newest first', () => {
    const out = buildProjects({ films, photoProjects: photos, wallOrder: ['p2', 'f1'] });
    assert.deepEqual(out.map((p) => p.id), ['p2', 'f1', 'f2', 'p1']);
  });

  test('skips unknown, hidden and repeated ids, and says so', () => {
    const warnings = [];
    const out = buildProjects(
      {
        films: [...films, film('f3', { visible: false })],
        photoProjects: photos,
        wallOrder: ['ghost', 'f3', 'p1', 'p1'],
      },
      { warn: (m) => warnings.push(m) },
    );
    assert.deepEqual(out.map((p) => p.id), ['p1', 'f2', 'p2', 'f1']);
    assert.equal(warnings.length, 3);
  });

  test('ties keep Studio order, films first; no year goes last', () => {
    const out = buildProjects({
      films: [film('a', { year: 2024 }), film('b', { year: null })],
      photoProjects: [photoProject('c', { year: 2024 })],
    });
    assert.deepEqual(out.map((p) => p.id), ['a', 'c', 'b']);
  });

  test('photo projects with <= 3 photos move to the end unless pinned in wallOrder', () => {
    const makePhotos = (id, n) =>
      photoProject(id, {
        year: 2025,
        photos: Array.from({ length: n }, (_, i) => ({ src: `https://cdn/${id}-${i}.jpg`, alt: '', aspectRatio: 0.8 })),
      });
    const out = buildProjects({
      films: [film('f1', { year: 2021 })],
      photoProjects: [makePhotos('two', 2), makePhotos('six', 6), makePhotos('three', 3)],
    });
    assert.deepEqual(out.map((p) => p.id), ['six', 'f1', 'three', 'two']);

    const pinned = buildProjects({
      films: [film('f1', { year: 2021 })],
      photoProjects: [makePhotos('two', 2), makePhotos('six', 6), makePhotos('three', 3)],
      wallOrder: ['two'],
    });
    assert.deepEqual(pinned.map((p) => p.id), ['two', 'six', 'f1', 'three']);
  });
});

describe('urls', () => {
  test('a film and a photo project with the same slug get two urls', () => {
    const warnings = [];
    const out = buildProjects(
      {
        films: [film('f', { slug: 'veja', year: 2025 })],
        photoProjects: [photoProject('p', { slug: 'veja', year: 2024 })],
      },
      { warn: (m) => warnings.push(m) },
    );
    assert.deepEqual(out.map((p) => p.url), ['/veja', '/veja-photos']);
    assert.equal(warnings.length, 1);
  });

  test('a reserved slug never shadows a route', () => {
    const out = buildProjects({ photoProjects: [photoProject('p', { slug: 'photos' })] });
    assert.equal(out[0].url, '/photos-photos');
  });

  test('a third clash gets a number', () => {
    const out = buildProjects({
      photoProjects: [
        photoProject('a', { slug: 'x' }),
        photoProject('b', { slug: 'x' }),
        photoProject('c', { slug: 'x' }),
      ],
    });
    assert.deepEqual(out.map((p) => p.url), ['/x', '/x-photos', '/x-2']);
  });

  test('findProjectBySlug finds by the final slug', () => {
    const out = buildProjects({ photoProjects: [photoProject('p', { slug: 'Judo' })] });
    assert.equal(findProjectBySlug(out, 'judo').id, 'p');
    assert.equal(findProjectBySlug(out, 'nope'), null);
  });
});

describe('clients and bad data', () => {
  test('the Clients-list name wins over the old text field', () => {
    assert.equal(resolveClient({ title: 'X', client: 'veja', clientName: 'Veja' }), 'Veja');
    assert.equal(resolveClient({ title: 'X', client: ' Veja ' }), 'Veja');
    assert.equal(resolveClient({ title: 'Veja', client: 'VEJA' }), '');
    assert.equal(resolveClient({ title: 'X' }), '');
  });

  test('a photo project with no photos is skipped, not thrown', () => {
    const warnings = [];
    const out = buildProjects(
      { photoProjects: [photoProject('p', { photos: [] }), { title: 'no id' }, null] },
      { warn: (m) => warnings.push(m) },
    );
    assert.equal(out.length, 0);
    assert.equal(warnings.length, 2);
  });

  test('missing or garbage input gives an empty list', () => {
    assert.deepEqual(buildProjects(), []);
    assert.deepEqual(buildProjects(null), []);
    assert.deepEqual(buildProjects({ films: 'nope', photoProjects: {} }), []);
  });

  test('a film with no ratio falls back to 16:9', () => {
    const [p] = buildProjects({ films: [film('f', { aspectRatio: null })] });
    assert.ok(Math.abs(p.tiles[0].aspectRatio - 16 / 9) < 1e-9);
  });
});
