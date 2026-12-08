/**
 * Wall state that outlives the wall itself: where you were, which filter,
 * whether the showreel was closed, and whether the intro already played.
 *
 * Kept in sessionStorage, so opening a project and coming back (or
 * reloading) returns to the same spot, and the loader plays once per
 * browser session.
 */
const KEY = 'wall:state:v1';
const INTRO_KEY = 'wall:intro-played';

const DEFAULTS = { scroll: 0, filter: 'all', heroClosed: false };

function storage() {
  try {
    return window.sessionStorage;
  } catch {
    return null; // private mode or blocked storage: state just isn't kept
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
  return storage()?.getItem(INTRO_KEY) === '1';
}

export function markIntroPlayed() {
  try {
    storage()?.setItem(INTRO_KEY, '1');
  } catch {
    /* not kept: the intro may play again next time, which is harmless */
  }
}
