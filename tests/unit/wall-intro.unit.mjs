import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planIntro, pickStack, cardDealAt, restFadeAt, MAX_STACK } from '../../src/wall/intro-plan.js';

test('desktop intro stays under 3 s even with a full stack', () => {
  for (const n of [1, 5, MAX_STACK.desktop, 40]) {
    const p = planIntro(Math.min(n, MAX_STACK.desktop));
    assert.ok(p.total < 3, `n=${n}: ${p.total}`);
    assert.ok(p.total > 1, `n=${n}: too short to read (${p.total})`);
  }
});

test('phone intro stays under 2 s', () => {
  const p = planIntro(MAX_STACK.mobile, { mobile: true });
  assert.ok(p.total < 2, String(p.total));
});

test('the phases run in order', () => {
  const p = planIntro(8);
  assert.ok(p.dealStart > 0);
  assert.ok(p.dealEnd > p.dealStart);
  assert.ok(p.titleAt < p.dealEnd && p.titleAt > p.dealStart);
  assert.ok(p.expandStart > p.dealEnd);
  assert.equal(p.total, p.expandStart + p.expandDur);
});

test('every card has been dealt before the showreel grows', () => {
  const n = 10;
  const p = planIntro(n);
  for (let i = 0; i < n; i++) assert.ok(cardDealAt(p, i, i === n - 1) + p.dealDur <= p.expandStart + 1e-9);
});

test('the rest of the wall fades in nearest first, within the deal', () => {
  const p = planIntro(6);
  assert.ok(restFadeAt(p, 0) < restFadeAt(p, 0.5));
  assert.ok(restFadeAt(p, 0.5) < restFadeAt(p, 1));
  assert.equal(restFadeAt(p, 5), restFadeAt(p, 1));
  assert.ok(restFadeAt(p, 1) + p.fadeDur < p.expandStart);
});

test('the stack is capped and spread over the whole wall order', () => {
  const items = Array.from({ length: 22 }, (_, i) => i);
  const d = pickStack(items, false);
  assert.equal(d.length, MAX_STACK.desktop);
  assert.equal(d[0], 0);
  assert.equal(d[d.length - 1], 21);
  assert.equal(new Set(d).size, d.length);
  assert.equal(pickStack(items, true).length, MAX_STACK.mobile);
  assert.deepEqual(pickStack([1, 2, 3], false), [1, 2, 3]);
});
