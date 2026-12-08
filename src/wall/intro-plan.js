/**
 * Loader timeline (S2) — pure, no DOM, unit-tested.
 *
 * The intro from the mockup: a stack of cards (the first photo of each photo
 * project, the showreel on top) is wiped in one by one at the centre, then
 * every card is dealt to its place on the wall while the rest of the wall
 * fades up nearest first, then the showreel grows to fill the screen.
 *
 * The mockup's timings grow with the number of cards; with every photo
 * project in the stack it would run about 5 s. So the stack is capped and
 * the whole timeline is scaled to fit a budget: under 3 s on desktop, under
 * 2 s on a phone.
 */
export const MAX_STACK = { desktop: 10, mobile: 6 };
export const BUDGET_S = { desktop: 2.9, mobile: 1.9 };

/** Which photo projects go in the stack: evenly spread over the wall order. */
export function pickStack(photoItems, mobile) {
  const cap = mobile ? MAX_STACK.mobile : MAX_STACK.desktop;
  if (photoItems.length <= cap) return photoItems.slice();
  const out = [];
  for (let i = 0; i < cap; i++) out.push(photoItems[Math.round((i * (photoItems.length - 1)) / (cap - 1))]);
  return out;
}

/**
 * Timings in seconds for a stack of `count` cards (the showreel included).
 * Every value is already scaled to the budget.
 */
export function planIntro(count, { mobile = false } = {}) {
  const n = Math.max(1, count);
  const k = mobile ? 0.85 : 1;
  const cadence = 0.11 * k;
  const reveal = 0.42 * k;
  const stagger = 0.035;
  const dealStart = (n - 1) * cadence + reveal + 0.18;
  const dealDur = 1.1 * k;
  const dealEnd = dealStart + (n - 1) * stagger + dealDur;
  const expandStart = dealEnd + 0.45;
  const expandDur = 1;
  const natural = expandStart + expandDur;
  const budget = mobile ? BUDGET_S.mobile : BUDGET_S.desktop;
  const s = Math.min(1, budget / natural);
  const plan = {
    cadence: cadence * s,
    reveal: reveal * s,
    stagger: stagger * s,
    dealStart: dealStart * s,
    dealDur: dealDur * s,
    dealEnd: dealEnd * s,
    titleAt: (dealEnd - 0.3) * s,
    expandStart: expandStart * s,
    expandDur: expandDur * s,
    fadeDur: 0.6 * s,
    restDelay: 0.25 * s,
    restSpread: 0.35 * s,
  };
  plan.total = plan.expandStart + plan.expandDur;
  return plan;
}

/** When a card starts its deal; the showreel (index n-1, on top) goes first. */
export function cardDealAt(plan, index, isReel) {
  return plan.dealStart + (isReel ? 0 : index * plan.stagger);
}

/** When a tile that is not in the stack starts fading in (0 = centre, 1 = far corner). */
export function restFadeAt(plan, distance01) {
  return plan.dealStart + plan.restDelay + Math.min(1, Math.max(0, distance01)) * plan.restSpread;
}

export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
/** cubic-bezier(.77,0,.175,1) approximated by a strong in-out curve. */
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
