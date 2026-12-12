/**
 * Loader timeline (S2) — pure, no DOM, unit-tested.
 *
 * A curated contact-sheet stack of photography wipes in at centre, then fans
 * out into an editorial gallery constellation around the widescreen showreel,
 * before the showreel expands smoothly to fill the screen.
 *
 * The stack is capped and the whole timeline is scaled to fit a tight budget:
 * under 3 s on desktop, under 2 s on a phone.
 */
export const MAX_STACK = { desktop: 10, mobile: 6 };
export const BUDGET_S = { desktop: 2.85, mobile: 1.85 };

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
  const cadence = 0.095 * k;
  const reveal = 0.36 * k;
  const stagger = 0.032;
  const dealStart = (n - 1) * cadence + reveal + 0.14;
  const dealDur = 1.0 * k;
  const dealEnd = dealStart + (n - 1) * stagger + dealDur;
  const expandStart = dealEnd + 0.34;
  const expandDur = 0.96;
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
    titleAt: (dealEnd - 0.28) * s,
    expandStart: expandStart * s,
    expandDur: expandDur * s,
    fadeDur: 0.55 * s,
    restDelay: 0.22 * s,
    restSpread: 0.32 * s,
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
export const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
/** Strong editorial in-out curve (quartic) for decisive deal & showreel expansion. */
export const easeInOut = (t) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2);
