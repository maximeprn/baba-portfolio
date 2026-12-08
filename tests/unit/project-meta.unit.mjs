import { test } from 'node:test';
import assert from 'node:assert/strict';
import { metaLine, nextProject, splitColumns, creditRows } from '../../src/components/project/projectMeta.js';

const photo = { type: 'photo', client: '', category: 'Editorial', year: 2024, tiles: [{}, {}, {}] };
const film = { type: 'film', client: 'Saucony', category: 'Commercial', year: 2026, tiles: [{}] };

test('meta line skips empty parts and counts photographs', () => {
  assert.equal(metaLine(photo), 'Editorial · 2024 · 3 photographs');
  assert.equal(metaLine({ ...photo, tiles: [{}] }), 'Editorial · 2024 · 1 photograph');
  assert.equal(metaLine(film), 'Saucony · Commercial · 2026');
  assert.equal(metaLine({ ...film, year: null, category: '' }), 'Saucony');
});

test('next project follows wall order and wraps', () => {
  const list = [{ slug: 'a' }, { slug: 'b' }, { slug: 'c' }];
  assert.equal(nextProject(list, 'a').slug, 'b');
  assert.equal(nextProject(list, 'c').slug, 'a');
  assert.equal(nextProject(list, 'zzz').slug, 'a');
  assert.equal(nextProject([{ slug: 'a' }], 'a'), null);
  assert.equal(nextProject([], 'a'), null);
});

test('photos after the cover alternate between two columns', () => {
  const tiles = ['c', 1, 2, 3, 4, 5].map((id) => ({ id }));
  const [a, b] = splitColumns(tiles);
  assert.deepEqual(a.map((x) => x.index), [1, 3, 5]);
  assert.deepEqual(b.map((x) => x.index), [2, 4]);
  assert.deepEqual(splitColumns([{ id: 'c' }]), [[], []]);
});

test('credits merge both columns and drop blanks', () => {
  const rows = creditRows({ left: [{ role: 'Direction', name: 'Basile Deschamps' }, {}], right: [{ role: 'DOP', name: ' X ' }] });
  assert.deepEqual(rows, [['Direction', 'Basile Deschamps'], ['DOP', 'X']]);
  assert.deepEqual(creditRows(null), []);
});
