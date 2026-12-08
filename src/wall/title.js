/**
 * Centre title.
 *
 * One black copy sits behind the tiles in the middle of the screen. Every
 * tile also holds a white copy, shown only while the title crosses that
 * tile and shifted so it lines up exactly with the black one. The result
 * reads black on paper and white over pictures.
 *
 * The text switches at once with no fade (confirmed in the mockup review).
 * Screen readers get the name through a separate live region that only
 * updates once the title has settled, so fast scrolling does not flood it.
 */
import { titleSmallLine } from './layout';

const SETTLE_MS = 600;

function titleNode(className) {
  const d = document.createElement('div');
  d.className = className;
  d.setAttribute('aria-hidden', 'true');
  d.innerHTML = '<span class="wall-title-sm"></span><span class="wall-title-lg"></span>';
  return d;
}

export function createTitle(stage) {
  const main = titleNode('wall-title');
  stage.appendChild(main);

  const live = document.createElement('div');
  live.className = 'wall-sr-only';
  live.setAttribute('aria-live', 'polite');
  stage.appendChild(live);

  const copies = [];
  let shown;
  let settleTimer = 0;
  let box = { x: 0, w: 0, cy: 0, h: 90 };

  /** A white copy to put inside a tile. */
  function makeCopy() {
    const c = titleNode('wall-title wall-title-copy');
    copies.push(c);
    return c;
  }

  function writeText(node, sm, lg) {
    node.children[0].textContent = sm;
    node.children[1].textContent = lg;
  }

  /** Show a project (or nothing). Cheap to call every frame. */
  function set(project) {
    if (project === shown) return;
    shown = project;
    const sm = project ? titleSmallLine(project) : '';
    const lg = project ? project.title : '';
    writeText(main, sm, lg);
    for (const c of copies) writeText(c, sm, lg);
    box.h = main.offsetHeight || 90;
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      live.textContent = project ? [project.client, project.title].filter(Boolean).join(', ') : '';
    }, SETTLE_MS);
  }

  /** Centre the title in a viewport. */
  function place(vw, vh) {
    box = { x: 0, w: vw, cy: vh / 2, h: main.offsetHeight || 90 };
    const t = `translate3d(0px,${box.cy}px,0) translateY(-50%)`;
    main.style.width = `${vw}px`;
    main.style.transform = t;
    for (const c of copies) c.style.width = `${vw}px`;
  }

  /** Does a tile drawn at x, y, w, h cross the title band? */
  function crosses(x, y, w, h) {
    return y < box.cy + box.h / 2 && y + h > box.cy - box.h / 2 && x < box.x + box.w && x + w > box.x;
  }

  /** Position a white copy for a tile drawn at x, y. */
  function alignCopy(copy, x, y) {
    copy.style.transform = `translate3d(${(box.x - x).toFixed(1)}px,${(box.cy - y).toFixed(1)}px,0) translateY(-50%)`;
  }

  function destroy() {
    clearTimeout(settleTimer);
  }

  /** Fade the title (the bio replaces it while the showreel fills the screen). */
  let opacity = 1;
  function setOpacity(o) {
    const v = Math.round(o * 100) / 100;
    if (v === opacity) return;
    opacity = v;
    main.style.opacity = String(v);
    for (const c of copies) c.style.opacity = String(v);
  }

  return {
    set, place, crosses, alignCopy, makeCopy, destroy, setOpacity,
    visible: () => opacity > 0 && !!shown,
    current: () => shown,
  };
}
