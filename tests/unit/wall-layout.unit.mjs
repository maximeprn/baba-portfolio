/**
 * Unit tests for the wall layout (src/wall/layout.js), run with `node --test`.
 * Uses the real content snapshot so the numbers match what the site shows.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { buildProjects } from '../../src/utils/projects.js';
import { buildWallContent } from '../../src/wall/items.js';
import { computeWallLayout, clusterAt, clusterAtBottomSwitch, titleSmallLine, mod } from '../../src/wall/layout.js';
import { mobileTitleScale } from '../../src/wall/title.js';

const cms = JSON.parse(readFileSync(new URL('../../src/data/cms.json', import.meta.url), 'utf8'));
const projects = buildProjects({ films: cms.films, photoProjects: cms.photoProjects, wallOrder: cms.wall?.order ?? null });
const DESKTOP = { vw: 1440, vh: 900 };
const PHONE = { vw: 390, vh: 844 };

describe('computeWallLayout — real content', () => {
  const L = computeWallLayout(projects, DESKTOP);

  test('every tile of every project is placed exactly once', () => {
    const expected = projects.reduce((n, p) => n + p.tiles.length, 0);
    assert.equal(L.tiles.length, expected);
    const keys = new Set(L.tiles.map((t) => `${t.item}:${t.tile}`));
    assert.equal(keys.size, expected);
  });

  test('one cluster per project, in list order, with clear space between them', () => {
    assert.equal(L.clusters.length, projects.length);
    L.clusters.forEach((cl, i) => assert.equal(cl.item, i));
    for (let i = 1; i < L.clusters.length; i++) {
      const gap = L.clusters[i].top - L.clusters[i - 1].bottom;
      assert.ok(gap > DESKTOP.vh * 0.3, `gap before cluster ${i} is ${gap}`);
    }
  });

  test('every tile sits inside its own cluster', () => {
    for (const t of L.tiles) {
      const cl = L.clusters[t.item];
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
    const filmW = L.tiles.find((t) => projects[t.item].type === 'film').w;
    const photoW = L.tiles.find((t) => projects[t.item].type === 'photo').w;
    assert.ok(filmW / photoW > 2.2, `film/photo width ratio ${filmW / photoW}`);
  });

  test('film tiles stay fully on screen, alternate left/right, and keep aspect ratios', () => {
    const filmTiles = [];
    for (const t of L.tiles) {
      const p = projects[t.item];
      assert.ok(Math.abs(t.w / t.h - p.tiles[t.tile].aspectRatio) < 0.001);
      if (p.type === 'film') {
        assert.ok(t.x >= 0 && t.x + t.w <= DESKTOP.vw);
        filmTiles.push(t);
      }
    }
    assert.ok(filmTiles.length >= 2);
    for (let i = 0; i < filmTiles.length; i++) {
      assert.equal(filmTiles[i].side, i % 2 === 0 ? 'left' : 'right');
      assert.equal(filmTiles[i].filmIndex, i);
    }
  });

  test('photos in one column do not overlap', () => {
    for (let pi = 0; pi < projects.length; pi++) {
      const mine = L.tiles.filter((t) => t.item === pi);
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

  test('marks only middle-column photo tiles with centerCol on desktop', () => {
    const centerTiles = L.tiles.filter((t) => t.centerCol);
    assert.ok(centerTiles.length > 0);
    for (const t of centerTiles) {
      assert.equal(projects[t.item].type, 'photo');
      const cx = t.x + t.w / 2;
      assert.ok(Math.abs(cx - DESKTOP.vw / 2) < 40, `centerCol tile centre ${cx} vs ${DESKTOP.vw / 2}`);
    }
  });

  test('small photo projects and partial trailing rows stay centred away from outer edges', () => {
    for (let pi = 0; pi < projects.length; pi++) {
      const p = projects[pi];
      if (p.type !== 'photo') continue;
      const cl = L.clusters[pi];
      const mine = L.tiles.filter((t) => t.item === pi);
      const minY = Math.min(...mine.map((t) => t.y));
      assert.ok(Math.abs(minY - cl.top) < 1, `project ${p.title}: top gap ${minY - cl.top}px`);

      const n = mine.length;
      if (n <= 4) {
        // Small series (1–4 photos): never clipped/stuck on left or right edges.
        for (const t of mine) {
          assert.ok(t.x > 0 && t.x + t.w < DESKTOP.vw, `${p.title} (${n} photos): tile stuck on outer edge (x=${Math.round(t.x)})`);
        }
        // First row tiles are contiguous (no skipped column).
        const firstRow = mine.slice(0, Math.min(n, 3)).sort((a, b) => a.x - b.x);
        for (let k = 1; k < firstRow.length; k++) {
          const hGap = firstRow[k].x - (firstRow[k - 1].x + firstRow[k - 1].w);
          assert.ok(hGap < firstRow[k].w * 0.5, `${p.title}: horizontal gap ${Math.round(hGap)}px too wide`);
        }
        if (n === 4) {
          assert.ok(mine[3].centerCol, `${p.title}: 4th photo should sit in middle column`);
        }
      } else if (n % 5 !== 0) {
        // Trailing partial row (e.g. 6th photo, or 7/8th photos): never stuck on outer edges.
        const trailing = mine.slice(Math.floor(n / 5) * 5);
        for (const t of trailing) {
          assert.ok(t.x > 0 && t.x + t.w < DESKTOP.vw, `${p.title} (${n} photos): trailing tile stuck on outer edge (x=${Math.round(t.x)})`);
        }
        if (trailing.length === 1) {
          assert.ok(trailing[0].centerCol, `${p.title}: lone trailing photo should sit in middle column`);
        }
      }
    }
  });
});

describe('computeWallLayout — phone', () => {
  const L = computeWallLayout(projects, PHONE);

  test('is the mobile layout with two photo columns', () => {
    assert.equal(L.mobile, true);
    // Group photo x positions: anything within 20px is the same column
    // (each photo has a small sideways jitter).
    const xs = L.tiles.filter((t) => projects[t.item].type === 'photo').map((t) => t.x).sort((a, b) => a - b);
    let columns = 1;
    for (let i = 1; i < xs.length; i++) if (xs[i] - xs[i - 1] > 20) columns++;
    assert.equal(columns, 2, `photo x positions: ${xs.map(Math.round)}`);
  });

  test('every tile stays on the screen', () => {
    for (const t of L.tiles) assert.ok(t.x >= 0 && t.x + t.w <= PHONE.vw + 0.5);
  });

  test('films have generous vertical breathing room on phones', () => {
    for (let i = 1; i < L.clusters.length; i++) {
      const prev = projects[L.clusters[i - 1].item];
      if (prev.type !== 'film') continue;
      const gap = L.clusters[i].top - L.clusters[i - 1].bottom;
      assert.ok(gap >= PHONE.vh * 0.4, `mobile gap after film "${prev.title}" is ${Math.round(gap)}px`);
    }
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

  test('with a hero reel, no photo or video is ever visible above the hero at any scroll', () => {
    const content = buildWallContent({
      projects,
      showreel: cms.showreel,
      heroPhotos: ['https://example.com/hero.jpg'],
      heroOverlay: cms.heroOverlay,
    });
    const screenY = (L, y, scroll) => mod(y - scroll + L.M, L.H) - L.M;
    for (const vp of [DESKTOP, { vw: 1920, vh: 1080 }, PHONE]) {
      for (const filter of ['all', 'film', 'photo']) {
        const L = computeWallLayout(content.items, { ...vp, filter });
        const hero = L.tiles[0];
        const others = L.tiles.slice(1);
        // Sweep scroll from when the hero first enters the bottom of the screen
        // through scroll = 0 (or H) until the hero exits the top.
        for (let offset = -(vp.vh - hero.y) - 40; offset <= hero.y + hero.h + 40; offset += 25) {
          const scroll = L.H + offset;
          const heroTop = screenY(L, hero.y, scroll);
          const heroBot = heroTop + hero.h;
          if (heroBot <= 0 || heroTop >= vp.vh) continue;
          for (const t of others) {
            const top = screenY(L, t.y, scroll);
            const bot = top + t.h;
            const visibleAboveHero = bot > 0 && top < heroTop;
            assert.ok(
              !visibleAboveHero,
              `${vp.vw}x${vp.vh} ${filter} offset=${offset}: tile ${t.item}:${t.tile} (${Math.round(top)}..${Math.round(bot)}) visible above hero (${Math.round(heroTop)}..${Math.round(heroBot)})`,
            );
          }
        }
      }
    }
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

describe('clusterAtBottomSwitch', () => {
  const L = computeWallLayout(projects, DESKTOP);

  test('stays on a cluster up to its bottom, then switches immediately to the next', () => {
    const a = L.clusters[2];
    const b = L.clusters[3];
    assert.equal(clusterAtBottomSwitch(L.clusters, L.H, a.top), a);
    assert.equal(clusterAtBottomSwitch(L.clusters, L.H, a.bottom), a);
    assert.equal(clusterAtBottomSwitch(L.clusters, L.H, a.bottom + 1), b);
    assert.equal(clusterAtBottomSwitch(L.clusters, L.H, b.top - 10), b);
  });

  test('wraps cleanly across the loop seam in any lap', () => {
    const first = L.clusters[0];
    const last = L.clusters[L.clusters.length - 1];
    assert.equal(clusterAtBottomSwitch(L.clusters, L.H, last.bottom), last);
    assert.equal(clusterAtBottomSwitch(L.clusters, L.H, last.bottom + 1), first);
    assert.equal(clusterAtBottomSwitch(L.clusters, L.H, last.bottom + 1 + 3 * L.H), first);
    assert.equal(clusterAtBottomSwitch(L.clusters, L.H, last.bottom - 2 * L.H), last);
  });

  test('empty list gives null', () => {
    assert.equal(clusterAtBottomSwitch([], 1000, 10), null);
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
  test('mobileTitleScale keeps short titles at 1 and shrinks longer titles progressively', () => {
    const shortS = mobileTitleScale('Sacai SS25');
    const medS = mobileTitleScale('PROTEA DREAMS - A Portal film');
    const longS = mobileTitleScale('OUTBREAK - Saucony Shock Capsule Campaign');
    assert.equal(shortS, 1);
    assert.ok(medS < shortS && medS > longS);
    assert.ok(longS >= 0.68 && longS <= 0.76);
  });
});
