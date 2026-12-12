/**
 * Wall state that outlives in-app navigation: where you were, which filter,
 * and whether the showreel was closed.
 *
 * Scroll/filter state lives in sessionStorage so opening a project and coming
 * back returns to the same spot. The intro flag lives in memory only so
 * returning from a project skips the intro, while every hard reload replays it.
 */
const KEY = 'wall:state:v1';
const INTRO_KEY = 'wall:intro-played';

const DEFAULTS = { scroll: 0, filter: 'all', heroClosed: false };

let playedInPage = false;

function storage() {
  try {
    return window.sessionStorage;
  } catch {
    return null; // private mode or blocked storage: state just isn't kept
  }
}

function isPageReload() {
  try {
    const entry = window.performance?.getEntriesByType?.('navigation')?.[0];
    return entry?.type === 'reload';
  } catch {
    return false;
  }
}

export function loadWallState() {
  try {
    const raw = storage()?.getItem(KEY);
    if (!raw) return { ...DEFAULTS };
    const s = JSON.parse(raw);
    return {
      scroll: Number.isFinite(s.scroll) ? s.scroll : 0,
      filter: ['all', 'film', 'photo'].includes(s.filter) ? s.filter : 'all',
      heroClosed: s.heroClosed === true,
    };
  } catch (err) {
    console.warn('[wall] could not read saved state', err);
    return { ...DEFAULTS };
  }
}

export function saveWallState(s) {
  try {
    storage()?.setItem(KEY, JSON.stringify({ scroll: s.scroll, filter: s.filter, heroClosed: s.heroClosed }));
  } catch (err) {
    console.warn('[wall] could not save state', err);
  }
}

export function introPlayed() {
  if (playedInPage) return true;
  if (isPageReload()) {
    try { storage()?.removeItem(INTRO_KEY); } catch { /* ignore */ }
    return false;
  }
  return storage()?.getItem(INTRO_KEY) === '1';
}

export function markIntroPlayed() {
  playedInPage = true;
}
