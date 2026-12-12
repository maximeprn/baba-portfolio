/**
 * Centre title.
 *
 * One black copy sits behind the tiles in the middle of the screen. Tiles that
 * pass under the title (videos and the middle photo column) hold a white copy
 * aligned pixel-for-pixel with the black one.
 *
 * When the active project changes, the title and metadata slip cleanly up out
 * of tight horizontal masks (mirroring the detail page's line-masked reveal),
 * cancelling cleanly on rapid scroll and turning off under reduced motion.
 * Screen readers get the name through a separate live region that only updates
 * once the title has settled, so fast scrolling does not flood it.
 */

const SETTLE_MS = 600;
const SLIP_DURATION = 680;
const SLIP_META_DELAY = 60;
const SLIP_EASING = 'cubic-bezier(0.19, 1, 0.22, 1)';

/**
 * Smooth scale factor [0.68..1] for mobile project titles so longer or
 * all-caps titles step down further without crowding the screen.
 */
export function mobileTitleScale(text) {
  if (!text) return 1;
  let visualLen = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    visualLen += ch >= 'A' && ch <= 'Z' ? 1.2 : 1;
  }
  if (visualLen <= 14) return 1;
  const t = Math.min(1, (visualLen - 14) / 34);
  return Math.round((1 - t * 0.32) * 1000) / 1000;
}

function metaParts(project) {
  if (!project) return { client: '', type: '', tail: '' };
  return {
    client: project.client ? String(project.client) : '',
    type: project.type === 'film' ? 'Film' : 'Photo',
    tail: project.year ? String(project.year) : (project.category ? String(project.category) : ''),
  };
}

function titleNode(className, asLink = false) {
  const d = document.createElement('div');
  d.className = `${className} is-empty`;
  d.setAttribute('aria-hidden', 'true');
  const hit = document.createElement(asLink ? 'a' : 'span');
  hit.className = 'wall-title-hit';
  if (asLink) {
    hit.tabIndex = -1; // keyboard users reach projects through the Index
    hit.draggable = false;
  }
  hit.innerHTML =
    '<span class="wall-title-sm">'
    + '<span class="wall-sm-slot"><span class="wall-sm-in"></span></span>'
    + '<span class="wall-sm-sep"> · </span>'
    + '<span class="wall-sm-slot"><span class="wall-sm-in"></span></span>'
    + '<span class="wall-sm-sep"> · </span>'
    + '<span class="wall-sm-slot"><span class="wall-sm-in"></span></span>'
    + '</span>'
    + '<span class="wall-title-lg"><span class="wall-title-in"><span class="wall-title-chip"></span></span></span>';
  d.appendChild(hit);
  return d;
}

export function createTitle(stage, { reduceMotion = false } = {}) {
  const main = titleNode('wall-title', true);
  stage.appendChild(main);

  const live = document.createElement('div');
  live.className = 'wall-sr-only';
  live.setAttribute('aria-live', 'polite');
  stage.appendChild(live);

  const copies = [];
  let shown;
  let prevLg = '';
  let prevMeta = { client: '', type: '', tail: '' };
  let version = 0;
  let tapped = false;
  let hasShownOnce = false;
  let settleTimer = 0;
  let box = { x: 0, w: 0, cy: 0, h: 90 };
  const anims = new Map();

  function measureHit() {
    box.h = main.offsetHeight || 90;
  }

  /** A white copy to put inside a tile. */
  function makeCopy() {
    const c = titleNode('wall-title wall-title-copy');
    c.__v = -1;
    copies.push(c);
    return c;
  }

  function getPartsDom(node) {
    const hit = node.firstElementChild;
    const sm = hit.children[0];
    const lgIn = hit.children[1].firstElementChild;
    return {
      hit,
      clientSlot: sm.children[0],
      clientIn: sm.children[0].firstElementChild,
      sep1: sm.children[1],
      typeSlot: sm.children[2],
      typeIn: sm.children[2].firstElementChild,
      sep2: sm.children[3],
      tailSlot: sm.children[4],
      tailIn: sm.children[4].firstElementChild,
      lgIn,
      lgChip: lgIn.firstElementChild,
    };
  }

  function writeText(node, meta, lg, url) {
    const d = getPartsDom(node);
    d.clientIn.textContent = meta.client;
    d.clientSlot.style.display = meta.client ? '' : 'none';
    d.typeIn.textContent = meta.type;
    d.typeSlot.style.display = meta.type ? '' : 'none';
    d.tailIn.textContent = meta.tail;
    d.tailSlot.style.display = meta.tail ? '' : 'none';
    d.sep1.style.display = meta.client && (meta.type || meta.tail) ? '' : 'none';
    d.sep2.style.display = meta.type && meta.tail ? '' : 'none';
    d.lgChip.textContent = lg;
    node.style.setProperty('--title-scale', String(mobileTitleScale(lg)));
    node.classList.toggle('is-empty', !lg);
    if (d.hit.tagName === 'A') {
      if (url) d.hit.href = url;
      else d.hit.removeAttribute('href');
    }
  }

  function cancelAllAnims() {
    for (const a of anims.values()) a.cancel();
    anims.clear();
  }

  function runSlip(el, { delay = 0, distance = '112%' } = {}) {
    if (typeof el.animate !== 'function') return;
    const prev = anims.get(el);
    if (prev) prev.cancel();
    const anim = el.animate(
      [
        { transform: `translate3d(0, ${distance}, 0)`, opacity: 0 },
        { transform: 'translate3d(0, 0, 0)', opacity: 1 },
      ],
      { duration: SLIP_DURATION, delay, easing: SLIP_EASING, fill: 'backwards' },
    );
    anims.set(el, anim);
    anim.finished.then(() => {
      if (anims.get(el) === anim) anims.delete(el);
    }).catch(() => { /* cancelled */ });
  }

  function animateDiff(node, diff, isCopy = false) {
    const d = getPartsDom(node);
    if (diff.lg) runSlip(d.lgIn, { delay: 0, distance: '110%' });
    if (isCopy) return; // subtitle stays behind media, hidden on white copies
    if (diff.client) runSlip(d.clientIn, { delay: SLIP_META_DELAY, distance: '115%' });
    if (diff.type) runSlip(d.typeIn, { delay: SLIP_META_DELAY, distance: '115%' });
    if (diff.tail) runSlip(d.tailIn, { delay: SLIP_META_DELAY, distance: '115%' });
  }

  /** Sync a single white copy to the current title, opacity, width, and tapped state. */
  function syncCopy(c) {
    if (c.__v !== version) {
      writeText(c, prevMeta, prevLg, '');
      c.__v = version;
    }
    const w = `${box.w}px`;
    if (c.style.width !== w) c.style.width = w;
    const op = String(opacity);
    if (c.style.opacity !== op) c.style.opacity = op;
    c.classList.toggle('is-faded', opacity === 0);
    c.classList.toggle('is-tapped', tapped);
  }

  /** Show a project (or nothing). Cheap to call every frame. */
  function set(project, { skipAnim = false } = {}) {
    if (project === shown) return;
    const animate = !skipAnim && !reduceMotion && hasShownOnce && !!project && opacity > 0;
    shown = project;
    if (project) hasShownOnce = true;
    const meta = metaParts(project);
    const lg = project ? project.title : '';
    const url = project ? project.url : '';
    const diff = {
      lg: !!lg && lg !== prevLg,
      client: !!meta.client && meta.client !== prevMeta.client,
      type: !!meta.type && meta.type !== prevMeta.type,
      tail: !!meta.tail && meta.tail !== prevMeta.tail,
    };
    prevLg = lg;
    prevMeta = meta;
    version += 1;
    writeText(main, meta, lg, url);
    if (animate) animateDiff(main, diff);
    else cancelAllAnims();
    // Only update currently visible white copies; offscreen copies sync lazily in syncCopy().
    for (const c of copies) {
      if (c.style.display && c.style.display !== 'none') {
        writeText(c, meta, lg, '');
        c.__v = version;
        if (animate) animateDiff(c, diff, true);
      }
    }
    measureHit();
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      live.textContent = project ? [project.client, project.title].filter(Boolean).join(', ') : '';
    }, SETTLE_MS);
  }

  /** Centre the title in a viewport. */
  function place(vw, vh) {
    box = { x: 0, w: vw, cy: vh / 2, h: box.h };
    const t = `translate3d(0px,${box.cy}px,0) translateY(-50%)`;
    main.style.width = `${vw}px`;
    main.style.transform = t;
    for (const c of copies) {
      if (c.style.display && c.style.display !== 'none') c.style.width = `${vw}px`;
    }
    measureHit();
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
    cancelAllAnims();
  }

  /** Fade the title (the bio replaces it while the showreel fills the screen). */
  let opacity = 1;
  function setOpacity(o) {
    const v = Math.round(o * 100) / 100;
    if (v === opacity) return;
    opacity = v;
    main.style.opacity = String(v);
    main.classList.toggle('is-faded', v === 0);
    for (const c of copies) {
      if (c.style.display && c.style.display !== 'none') {
        c.style.opacity = String(v);
        c.classList.toggle('is-faded', v === 0);
      }
    }
  }

  /** Highlight the title in black with white text during mobile tap feedback. */
  function setTapped(on) {
    const flag = !!on;
    tapped = flag;
    main.classList.toggle('is-tapped', flag);
    for (const c of copies) {
      if (c.style.display && c.style.display !== 'none') c.classList.toggle('is-tapped', flag);
    }
  }

  return {
    set, place, crosses, alignCopy, syncCopy, makeCopy, destroy, setOpacity, setTapped,
    visible: () => opacity > 0 && !!shown,
    current: () => shown,
  };
}
