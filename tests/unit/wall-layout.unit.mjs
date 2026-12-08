/**
 * Unit tests for the wall layout (src/wall/layout.js), run with `node --test`.
 * Uses the real content snapshot so the numbers match what the site shows.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { buildProjects } from '../../src/utils/projects.js';
import { computeWallLayout, clusterAt, titleSmallLine, mod } from '../../src/wall/layout.js';

const cms = JSON.parse(readFileSync(new URL('../../src/data/cms.json', import.meta.url), 'utf8'));
const projects = buildProjects({ films: cms.films, photoProjects: cms.photoProjects, wallOrder: cms.wall?.order ?? null });
const DESKTOP = { vw: 1440, vh: 900 };
const PHONE = { vw: 390, vh: 844 };

describe('computeWallLayout — real content', () => {
  const L = computeWallLayout(projects, DESKTOP);

  test('every tile of every project is placed exactly once', () => {
    const expected = projects.reduce((n, p) => n + p.tiles.length, 0);
    assert.equal(L.tiles.length, expected);
    const keys = new Set(L.tiles.map((t) => `${t.project}:${t.tile}`));
    assert.equal(keys.size, expected);
  });

  test('one cluster per project, in list order, with clear space between them', () => {
    assert.equal(L.clusters.length, projects.length);
    L.clusters.forEach((cl, i) => assert.equal(cl.project, i));
    for (let i = 1; i < L.clusters.length; i++) {
      const gap = L.clusters[i].top - L.clusters[i - 1].bottom;
      assert.ok(gap > DESKTOP.vh * 0.3, `gap before cluster ${i} is ${gap}`);
    }
  });

  test('every tile sits inside its own cluster', () => {
    for (const t of L.tiles) {
      const cl = L.clusters[t.project];
      assert.ok(t.y >= cl.top - 0.01 && t.y + t.h <= cl.bottom + 0.01);
    }
  });

  test('the gap across the loop seam equals the gap between clusters', () => {
    const first = L.clusters[0];
    const last = L.clusters[L.clusters.length - 1];
    const seam = L.H + first.top - last.bottom;
    const normal = L.clusters[1].top - L.clusters[0].bottom;
    assert.ok(Math.abs(seam - normal) < 0.5, `seam ${seam} vs normal ${normal}`);
  });

  test('film tiles are clearly larger than photo tiles on desktop', () => {
    const filmW = L.tiles.find((t) => projects[t.project].type === 'film').w;
    const photoW = L.tiles.find((t) => projects[t.project].type === 'photo').w;
    assert.ok(filmW / photoW > 2.2, `film/photo width ratio ${filmW / photoW}`);
  });

  test('film tiles stay fully on screen; aspect ratios are kept', () => {
    for (const t of L.tiles) {
      const p = projects[t.project];
      assert.ok(Math.abs(t.w / t.h - p.tiles[t.tile].aspectRatio) < 0.001);
      if (p.type === 'film') assert.ok(t.x >= 0 && t.x + t.w <= DESKTOP.vw);
    }
  });

  test('photos in one column do not overlap', () => {
    for (let pi = 0; pi < projects.length; pi++) {
      const mine = L.tiles.filter((t) => t.project === pi);
      for (let a = 0; a < mine.length; a++) {
        for (let b = a + 1; b < mine.length; b++) {
          const A = mine[a];
          const B = mine[b];
          const overlap = A.x < B.x + B.w && B.x < A.x + A.w && A.y < B.y + B.h && B.y < A.y + A.h;
          assert.ok(!overlap, `project ${pi}: tiles ${A.tile} and ${B.tile} overlap`);
        }
      }
    }
  });

  test('same input, same layout (no randomness)', () => {
    assert.deepEqual(computeWallLayout(projects, DESKTOP), L);
  });
});

describe('computeWallLayout — phone', () => {
  const L = computeWallLayout(projects, PHONE);

  test('is the mobile layout with two photo columns', () => {
    assert.equal(L.mobile, true);
    // Group photo x positions: anything within 20px is the same column
    // (each photo has a small sideways jitter).
    const xs = L.tiles.filter((t) => projects[t.project].type === 'photo').map((t) => t.x).sort((a, b) => a - b);
    let columns = 1;
    for (let i = 1; i < xs.length; i++) if (xs[i] - xs[i - 1] > 20) columns++;
    assert.equal(columns, 2, `photo x positions: ${xs.map(Math.round)}`);
  });

  test('every tile stays on the screen', () => {
    for (const t of L.tiles) assert.ok(t.x >= 0 && t.x + t.w <= PHONE.vw + 0.5);
  });
});

describe('computeWallLayout — edge cases', () => {
  test('no projects gives an empty but valid lap', () => {
    const L = computeWallLayout([], DESKTOP);
    assert.equal(L.tiles.length, 0);
    assert.ok(L.H > DESKTOP.vh);
  });

  test('a lap is never shorter than a screen plus the margin', () => {
    const one = [{ type: 'film', tiles: [{ aspectRatio: 16 / 9 }] }];
    const L = computeWallLayout(one, DESKTOP);
    assert.ok(L.H >= DESKTOP.vh + L.M);
  });
});

describe('clusterAt', () => {
  const L = computeWallLayout(projects, DESKTOP);

  test('finds the cluster under the line, in any lap', () => {
    const cl = L.clusters[3];
    const mid = (cl.top + cl.bottom) / 2;
    assert.equal(clusterAt(L.clusters, L.H, mid), cl);
    assert.equal(clusterAt(L.clusters, L.H, mid + 5 * L.H), cl);
    assert.equal(clusterAt(L.clusters, L.H, mid - 2 * L.H), cl);
  });

  test('between two clusters it returns the nearer one', () => {
    const a = L.clusters[2];
    const b = L.clusters[3];
    assert.equal(clusterAt(L.clusters, L.H, a.bottom + 10), a);
    assert.equal(clusterAt(L.clusters, L.H, b.top - 10), b);
  });

  test('empty list gives null', () => {
    assert.equal(clusterAt([], 1000, 10), null);
  });
});

describe('titleSmallLine and mod', () => {
  test('film: client, type, year', () => {
    assert.equal(titleSmallLine({ type: 'film', client: 'Veja', year: 2025 }), 'Veja · Film · 2025');
  });
  test('photo without client or year falls back to the category', () => {
    assert.equal(titleSmallLine({ type: 'photo', client: '', year: null, category: 'Editorial' }), 'Photo · Editorial');
  });
  test('mod is always positive', () => {
    assert.equal(mod(-1, 10), 9);
    assert.equal(mod(25, 10), 5);
  });
});
