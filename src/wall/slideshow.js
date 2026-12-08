/**
 * Photo reel slideshow: hard cuts between hero photos at random intervals of
 * 0.5 to 2 seconds, as on the current Photos page. Runs only while the photo
 * reel is on screen; each next photo is loaded before the cut.
 */
const MIN_MS = 500;
const SPREAD_MS = 1500;

export function createSlideshow({ reduceMotion }) {
  let timer = 0;
  let running = null;
  let queue = [];

  function next(tile) {
    if (running !== tile) return;
    if (!queue.length) queue = [...tile.item.slides].sort(() => Math.random() - 0.5);
    const src = queue.pop();
    const pre = new Image();
    pre.onload = () => { if (running === tile) tile.img.src = src; };
    pre.src = src;
    timer = setTimeout(() => next(tile), MIN_MS + Math.random() * SPREAD_MS);
  }

  function update(tile, onScreen) {
    if (reduceMotion) return;
    if (onScreen && running !== tile) {
      clearTimeout(timer);
      running = tile;
      timer = setTimeout(() => next(tile), MIN_MS + Math.random() * SPREAD_MS);
    } else if (!onScreen && running === tile) {
      clearTimeout(timer);
      running = null;
    }
  }

  return {
    update,
    destroy() {
      clearTimeout(timer);
      running = null;
    },
  };
}
