/**
 * Unit tests for wall content (src/wall/items.js), run with `node --test`.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { buildProjects } from '../../src/utils/projects.js';
import { buildWallContent } from '../../src/wall/items.js';

const cms = JSON.parse(readFileSync(new URL('../../src/data/cms.json', import.meta.url), 'utf8'));
const projects = buildProjects({ films: cms.films, photoProjects: cms.photoProjects, wallOrder: cms.wall?.order ?? null });
const heroPhotos = (cms.heroPhotos?.photoUrls || []).map((p) => p.url);

describe('buildWallContent — real content', () => {
  const c = buildWallContent({ projects, showreel: cms.showreel, heroPhotos, heroOverlay: cms.heroOverlay });

  test('the film reel comes first, the photo reel second, then every project', () => {
    assert.equal(c.items[0].kind, 'reel');
    assert.equal(c.items[0].reelOf, 'film');
    assert.equal(c.items[1].reelOf, 'photo');
    assert.equal(c.items.length, projects.length + 2);
    assert.deepEqual(c.items.slice(2).map((i) => i.slug), projects.map((p) => p.slug));
  });

  test('the film reel streams the showreel from Mux, in its own shape', () => {
    const t = c.items[0].tiles[0];
    assert.match(t.stream, /^https:\/\/stream\.mux\.com\/.+\.m3u8$/);
    assert.match(t.poster, /^https:\/\/image\.mux\.com\//);
    assert.ok(Math.abs(t.aspectRatio - 16 / 9) < 0.001);
  });

  test('the photo reel carries every hero photo as a slide', () => {
    assert.equal(c.items[1].slides.length, heroPhotos.length);
  });

  test('bio is the non-contact hero text, in CMS order', () => {
    assert.equal(c.bio.length, 2);
    assert.match(c.bio[0], /film director and photographer/);
    assert.match(c.bio[1], /Selected clients/);
  });

  test('contact lines carry working links', () => {
    assert.equal(c.contact.length, 2);
    assert.match(c.contact[0].href, /^tel:\+33\d+$/);
    assert.match(c.contact[1].href, /^mailto:.+@.+/);
  });
});

describe('buildWallContent — missing data', () => {
  test('no showreel and no hero photos: projects only, no crash', () => {
    const c = buildWallContent({ projects });
    assert.equal(c.items.length, projects.length);
    assert.deepEqual(c.bio, []);
    assert.deepEqual(c.contact, []);
  });

  test('a contact item without a link value has no href', () => {
    const c = buildWallContent({ heroOverlay: { items: [{ _key: 'phone', text: '123', link: { type: 'phone' } }] } });
    assert.deepEqual(c.contact, [{ text: '123', href: null }]);
  });
});
