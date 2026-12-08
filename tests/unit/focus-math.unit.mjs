import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  layoutStrip, bulgeFor, thumbPos, nearest, mainRect, wheelTarget, flickTarget, kf, EASE, GAIN,
} from '../../src/components/project/focusMath.js';

const desk = { vw: 1440, vh: 900 };
const phone = { vw: 390, vh: 844 };

test('confirmed motion values', () => {
  assert.equal(EASE, 0.075);
  assert.equal(GAIN, 0.8);
  // Frame-rate independent: two 30 fps frames equal four 60 fps frames over the same time.
  const at30 = 1 - (1 - kf(0.1, 1 / 30)) ** 2;
  const at60 = 1 - (1 - kf(0.1, 1 / 60)) ** 4;
  assert.ok(Math.abs(at30 - at60) < 1e-12);
});

test('desktop strip runs down the side with centres in order', () => {
  const L = layoutStrip([1, 0.8, 1.5], desk);
  assert.equal(L.mobile, false);
  assert.equal(L.items[0].c, 0);
  assert.ok(L.items[1].c > 0 && L.items[2].c > L.items[1].c);
  assert.equal(L.max, L.items[2].c);
  assert.equal(L.items[1].w, L.size); // fixed width, height from the ratio
});

test('phone strip runs along the bottom', () => {
  const L = layoutStrip([1, 2], phone);
  assert.equal(L.mobile, true);
  assert.equal(L.items[1].h, 64);
  assert.equal(L.items[1].w, 128);
  const p = thumbPos(L.items[0], 0, 0, L);
  assert.ok(p.y > phone.vh - 100);
});

test('the bulge peaks at the centre and is gone past its radius', () => {
  assert.equal(bulgeFor(0, false), 64);
  assert.equal(bulgeFor(0, true), 24);
  assert.equal(bulgeFor(280, false), 0);
  assert.equal(bulgeFor(500, false), 0);
  assert.ok(bulgeFor(100, false) < 64 && bulgeFor(100, false) > 0);
});

test('nearest thumbnail and hard stops', () => {
  const L = layoutStrip([1, 1, 1, 1], desk);
  assert.equal(nearest(L.items, L.items[2].c + 3), 2);
  assert.equal(wheelTarget(0, -500, L.max), 0);
  assert.equal(wheelTarget(L.max, 500, L.max), L.max);
  assert.equal(wheelTarget(10, 100, L.max), 10 + 100 * GAIN);
  assert.equal(flickTarget(50, 1, 200, L.max), 50); // held still: no flick
  assert.ok(flickTarget(50, -1, 10, L.max) > 50);
});

test('the large photo fits the screen and is never cropped', () => {
  for (const ar of [0.5, 0.8, 1, 1.78, 3]) {
    for (const vp of [desk, phone]) {
      const L = layoutStrip([ar], vp);
      const r = mainRect(ar, L);
      assert.ok(Math.abs(r.w / r.h - ar) < 1e-9);
      assert.ok(r.x >= 0 && r.x + r.w <= vp.vw + 1e-9);
      assert.ok(r.y >= 0 && r.y + r.h <= vp.vh);
    }
  }
});
