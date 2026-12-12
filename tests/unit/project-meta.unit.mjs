import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  metaLine,
  nextProject,
  reorderHeroTiles,
  splitColumns,
  creditRows,
  projectCopy,
  projectSpecs,
} from '../../src/components/project/projectMeta.js';
import { buildProjects } from '../../src/utils/projects.js';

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

test('reorderHeroTiles promotes the clicked or title-selected photo to hero and places default hero directly below it', () => {
  const tiles = ['p0', 'p1', 'p2', 'p3'].map((id) => ({ id }));
  assert.deepEqual(reorderHeroTiles(tiles, 0).map((t) => t.id), ['p0', 'p1', 'p2', 'p3']);
  assert.deepEqual(reorderHeroTiles(tiles, 2).map((t) => t.id), ['p2', 'p0', 'p1', 'p3']);
  assert.deepEqual(reorderHeroTiles(tiles, 3).map((t) => t.id), ['p3', 'p0', 'p1', 'p2']);
  assert.deepEqual(reorderHeroTiles(tiles, -1).map((t) => t.id), ['p0', 'p1', 'p2', 'p3']);
  assert.deepEqual(reorderHeroTiles(tiles, 99).map((t) => t.id), ['p0', 'p1', 'p2', 'p3']);
});

test('photos after the cover alternate between two columns', () => {
  const tiles = ['c', 1, 2, 3, 4, 5].map((id) => ({ id }));
  const [a, b] = splitColumns(tiles);
  assert.deepEqual(a.map((x) => x.index), [1, 3, 5]);
  assert.deepEqual(b.map((x) => x.index), [2, 4]);
  assert.deepEqual(splitColumns([{ id: 'c' }]), [[], []]);
});

test('credits merge both columns, drop blanks, strip repeated role prefixes, and combine same-person roles', () => {
  const rows = creditRows({
    left: [
      { role: 'Direction', name: 'Basile Deschamps' },
      { role: 'Music', name: 'Basile Deschamps' },
      {},
    ],
    right: [{ role: 'DOP', name: 'DOP : JC Baravian' }],
  });
  assert.deepEqual(rows, [
    ['Direction, Music', 'Basile Deschamps'],
    ['DOP', 'JC Baravian'],
  ]);
  assert.deepEqual(creditRows(null), []);
});

test('projectCopy deduplicates credits embedded in film descriptions and removes placeholder copy', () => {
  const saucony = projectCopy({
    type: 'film',
    description: [
      'Campaign film for the Endorphin Pro 5, Speed 5 and Elite 2',
      '',
      'Director, edit, music : Basile Deschamps',
      'DOP : Jean Charles Baravian',
      'Color, compositing : Lucas Brunier',
      '3D : Pierre Allain Longval',
      'Main Talent : Shamseddine Monayajo',
    ].join('\n'),
    credits: {
      left: [
        { role: 'Direction', name: 'Basile Deschamps' },
        { role: 'Music', name: 'Basile Deschamps' },
        { role: 'DOP', name: 'DOP : JC Baravian' },
      ],
      right: [],
    },
  });
  assert.equal(saucony.description, 'Campaign film for the Endorphin Pro 5, Speed 5 and Elite 2');
  assert.deepEqual(saucony.credits, [
    ['Direction, Edit, Music', 'Basile Deschamps'],
    ['DOP', 'Jean Charles Baravian'],
    ['Color, Compositing', 'Lucas Brunier'],
    ['3D', 'Pierre Allain Longval'],
    ['Main Talent', 'Shamseddine Monayajo'],
  ]);

  const sacai = projectCopy({
    type: 'film',
    description:
      "A backstage film shot during Sacai's Spring/Summer 2025 show in Paris. Directed, edited, and scored by Basile Deschamps, capturing the atmosphere around the collection before and after the runway.",
    credits: {
      left: [
        { role: 'Direction', name: 'Basile Deschamps' },
        { role: 'Edit', name: 'Basile Deschamps' },
      ],
      right: [{ role: 'Music', name: 'Basile Deschamps' }],
    },
  });
  assert.equal(
    sacai.description,
    "A backstage film shot during Sacai's Spring/Summer 2025 show in Paris, capturing the atmosphere around the collection before and after the runway.",
  );
  assert.deepEqual(sacai.credits, [['Direction, Edit, Music', 'Basile Deschamps']]);

  const placeholder = projectCopy({
    type: 'photo',
    description: 'Adidas — placeholder description, replace with editorial copy.',
  });
  assert.equal(placeholder.description, '');
  assert.deepEqual(placeholder.credits, []);
});

test('real CMS snapshot has no placeholder copy or duplicated role prefixes', () => {
  const cms = JSON.parse(readFileSync(new URL('../../src/data/cms.json', import.meta.url), 'utf8'));
  const projects = buildProjects({ films: cms.films, photoProjects: cms.photoProjects, wallOrder: cms.wall?.order ?? null });
  for (const p of projects) {
    const { description, credits } = projectCopy(p);
    assert.doesNotMatch(description, /placeholder description/i, p.slug);
    assert.doesNotMatch(description, /^DOP\s*:/im, p.slug);
    for (const [role, name] of credits) {
      assert.doesNotMatch(name, new RegExp(`^${role}\\s*:`, 'i'), `${p.slug}: ${role} -> ${name}`);
    }
  }
});

test('projectSpecs omits fields already shown in metaLine', () => {
  assert.deepEqual(projectSpecs(photo, 8, 33), [
    ['Medium', 'Photography'],
    ['Archive', '08 / 33'],
  ]);
  assert.deepEqual(projectSpecs({ ...film, tiles: [{ aspectRatio: 16 / 9 }] }, 2, 33), [
    ['Medium', 'Film'],
    ['Format', '16:9'],
    ['Archive', '02 / 33'],
  ]);
});
