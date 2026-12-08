import { test } from 'node:test';
import assert from 'node:assert/strict';
import { indexRows, indexRow } from '../../src/wall/indexRows.js';

const items = [
  { kind: 'reel', reelOf: 'film', type: 'film', slug: 'showreel', tiles: [{}] },
  { kind: 'project', type: 'film', slug: 'f1', url: '/f1', title: 'Outbreak', client: 'Saucony', year: 2026, category: 'Commercial', tiles: [{ poster: 'p' }] },
  { kind: 'project', type: 'photo', slug: 'p1', url: '/p1', title: 'Adidas', client: '', year: 2024, category: 'Editorial', tiles: [{ src: 's' }] },
  { kind: 'project', type: 'film', slug: 'f2', url: '/f2', title: 'Badre', client: 'On Running', year: null, category: '', tiles: [{}] },
];

test('a photo series without a client shows its title as client and its category as project', () => {
  const r = indexRow(items[2]);
  assert.equal(r.client, 'Adidas');
  assert.equal(r.project, 'Editorial');
  assert.equal(r.type, 'Photo');
});

test('rows skip reels and follow the filter', () => {
  assert.equal(indexRows(items).length, 3);
  assert.deepEqual(indexRows(items, { filter: 'film' }).map((r) => r.slug), ['f2', 'f1']);
  assert.deepEqual(indexRows(items, { filter: 'photo' }).map((r) => r.slug), ['p1']);
});

test('sort by client, both ways', () => {
  assert.deepEqual(indexRows(items).map((r) => r.client), ['Adidas', 'On Running', 'Saucony']);
  assert.deepEqual(indexRows(items, { dir: 'desc' }).map((r) => r.client), ['Saucony', 'On Running', 'Adidas']);
});

test('sort by year keeps projects with no year last', () => {
  assert.deepEqual(indexRows(items, { sort: 'year' }).map((r) => r.slug), ['p1', 'f1', 'f2']);
  assert.deepEqual(indexRows(items, { sort: 'year', dir: 'desc' }).map((r) => r.slug), ['f1', 'p1', 'f2']);
});
