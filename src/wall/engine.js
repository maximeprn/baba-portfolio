/**
 * Wall engine — the endless scrolling wall of project tiles.
 *
 * Plain DOM and one requestAnimationFrame loop, ported from the approved
 * mockup (S0). React only mounts it (src/pages/Wall.jsx).
 *
 *   - Scroll is eased: the wall closes 10% of the distance to the target per
 *     frame (frame-rate independent), with velocity-driven 3D cylindrical
 *     curvature that relaxes back to flat rectangles at rest.
 *   - Tiles are drawn at y modulo the lap height, so going down never ends.
 *     Going up stops at the top of the wall, and pushing further opens the
 *     full-screen showreel again (hero.js).
 *   - Progressive optical blur bands frame the top and bottom viewport rims.
 *   - The cursor steers the wall a little (motion.js).
 *   - Style writes only happen when a value changed, and tiles far off
 *     screen are hidden once and then skipped.
 */
import { computeWallLayout, clusterAt, clusterAtBottomSwitch, mod, passesFilter } from './layout';
import { createTitle } from './title';
import { createMediaManager } from './media';
import { attachInput } from './input';
import { buildTile, easeRect, snapRect, setHidden, writeTile, rectPath } from './tiles';
import { createMotion } from './motion';
import { createHero } from './hero';
import { createSlideshow } from './slideshow';
import { createIntro } from './intro';
import { createOptics } from './optics';
import { createFilmSheet } from './filmSheet';

const EASE_SCROLL = 0.1;
const EASE_LAYOUT = 0.14; // tiles moving to new places after a filter switch
const EASE_VEL = 0.18; // smoothing for the velocity-driven scroll curve
const TITLE_SWITCH_Y_RATIO = 0.445; // delays the switch by ~50px at 900px vh, scales with viewport height
const TAP_OPEN_DELAY_MS = 300;
const RETURN_MORPH_MS = 480;
const RETURN_VEIL_MS = 320;
const RETURN_EASING = 'cubic-bezier(0.16, 1, 0.3, 1)';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Test toggle: when true, the centre title stays behind images/videos instead
// of showing white copies over tiles. Set to false to restore the old behaviour.
const TITLE_BEHIND_MEDIA = true;
// Test toggle: when true, the centre title switches to the next section as soon
// as the centre line passes below the current section's last image (`cl.bottom`).
// Set to false to restore the old midpoint-nearest switching (`clusterAt`).
const TITLE_SWITCH_AFTER_LAST_IMAGE = true;
// Test toggle: when true (and TITLE_BEHIND_MEDIA is true), the middle photo
// column shows the white title copy over it (as if passing under the title),
// while the side photo columns cover the title.
const CENTER_COL_BEHIND_TITLE = true;
// Test toggle: when true (and TITLE_BEHIND_MEDIA is true), video tiles (films
// and showreel) also show the white title copy over them.
const VIDEOS_BEHIND_TITLE = true;

export function createWall(stage, content, opts = {}) {
  const { items, bio = [] } = content;
  const {
    reduceMotion = false, canHover = false, onOpen = null, initial = {},
    intro: playIntro = false, onIntroEnd = null, chrome = null,
    returnMorph = null,
    titleBehindMedia = TITLE_BEHIND_MEDIA,
    titleSwitchAfterLastImage = TITLE_SWITCH_AFTER_LAST_IMAGE,
    centerColBehindTitle = CENTER_COL_BEHIND_TITLE,
    videosBehindTitle = VIDEOS_BEHIND_TITLE,
  } = opts;
  const centerColUnder = titleBehindMedia && centerColBehindTitle;
  const videosUnder = titleBehindMedia && videosBehindTitle;
  const title = createTitle(stage, { reduceMotion });
  const media = createMediaManager({ dpr: window.devicePixelRatio || 1, reduceMotion });
  const field = document.createElement('div');
  field.className = 'wall-field';
  stage.appendChild(field);
  const tiles = [];
  items.forEach((item, ii) => item.tiles.forEach((t, ti) => {
    const tile = buildTile(item, ii, t, ti, title);
    field.appendChild(tile.el);
    tiles.push(tile);
  }));
  const byKey = new Map(tiles.map((t) => [`${t.ii}:${t.ti}`, t]));

  const S = {
    vw: 0, vh: 0, mobile: false, L: null, filter: initial.filter || 'all',
    scroll: initial.scroll || 0, target: initial.scroll || 0, vel: 0, reel: null,
    mouse: { x: 0, y: 0, on: false, hoverOn: false }, last: 0, raf: 0, inputOn: true, rects: [],
  };
  const smooth = (f, dt) => (reduceMotion ? 1 : 1 - Math.pow(1 - f, dt * 60));
  const motion = createMotion({ reduceMotion, smooth });
  const hasReel = items.some((it) => it.kind === 'reel');
  const hero = createHero(stage, {
    bio, reduceMotion, open: hasReel && !initial.heroClosed && !(playIntro && !reduceMotion),
    getReelVideo: () => S.reel?.video || null,
  });
  const slideshow = createSlideshow({ reduceMotion });
  const optics = createOptics(stage);
  const filmSheet = createFilmSheet(stage, tiles, {
    preload: (tl) => media.update(tl, true, false, false),
  });
  // Bars and contact (S12), rendered by React into `chrome`; clipped cleanly above edge blur.
  if (chrome) stage.appendChild(chrome);
  const barsOver = () => chrome?.querySelector('.wall-bars-over');
  const barsBase = () => chrome?.querySelector('.wall-bars');
  let barsClip = '';
  let intro = null; // the loader, while it runs (S2)
  let pendingReturn = !reduceMotion && !playIntro && returnMorph?.rect && returnMorph?.src ? returnMorph : null;
  let returnCleanups = [];
  let tapPending = null;
  let userScroll = false;

  function cancelTap() {
    if (!tapPending) return;
    clearTimeout(tapPending.timer);
    if (tapPending.tileEl) tapPending.tileEl.classList.remove('is-tapped');
    if (tapPending.sideEl) tapPending.sideEl.classList.remove('is-tapped');
    title.setTapped(false);
    tapPending = null;
  }

  function layout(snap) {
    const oldH = S.L?.H;
    S.vw = window.innerWidth;
    S.vh = window.innerHeight;
    S.L = computeWallLayout(items, { vw: S.vw, vh: S.vh, filter: S.filter });
    S.mobile = S.L.mobile;
    S.posterOnly = S.mobile && !canHover;
    for (const t of tiles) { t.on = false; t.centerCol = false; t.side = null; t.filmIndex = -1; }
    for (const r of S.L.tiles) {
      const t = byKey.get(`${r.item}:${r.tile}`);
      Object.assign(t, {
        lx: r.x, ly: r.y, lw: r.w, lh: r.h, layoutW: r.w, on: true,
        centerCol: centerColUnder && !!r.centerCol,
        side: r.side || null,
        filmIndex: r.filmIndex ?? -1,
      });
    }
    for (const t of tiles) {
      t.el.classList.toggle('is-gone', !t.on);
      t.el.classList.toggle('is-center-col', t.centerCol);
      if (snap || t.fresh) { snapRect(t); t.fresh = false; }
    }
    // The reel at the top of this view, if any, is the one the hero opens.
    const first = S.L.clusters[0];
    S.reel = first && items[first.item].kind === 'reel' ? byKey.get(`${first.item}:0`) : null;
    if (oldH && snap) {
      // Keep the same place on the wall when the lap length changes.
      S.scroll = (S.scroll * S.L.H) / oldH;
      S.target = (S.target * S.L.H) / oldH;
      S.vel = 0;
    }
    title.place(S.vw, S.vh);
    hero.layout(S, S.reel);
    filmSheet.layout(S);
  }

  const lapBase = () => Math.floor((S.target + 1) / S.L.H) * S.L.H;

  function setHoverOn(on) {
    const next = Boolean(on);
    if (S.mouse.hoverOn === next) return;
    S.mouse.hoverOn = next;
    stage.classList.toggle('is-hover-on', next);
  }

  /** Move the scroll target; the top of the wall stops it (or opens the hero). */
  function push(d, fromUser = false) {
    if (!S.inputOn) return;
    userScroll = fromUser;
    if (fromUser) {
      setHoverOn(false);
      if (tapPending) cancelTap();
    }
    if (intro?.on) { intro.end(); return; } // any input skips the loader
    const base = lapBase();
    if (S.reel && hero.consume(d, S, base)) {
      if (hero.isOpen()) S.target = base;
      return;
    }
    if (d < 0 && S.target + d < base) {
      S.target = base;
      return;
    }
    let delta = d;
    if (fromUser) {
      const res = filmSheet.consumeScroll(d, S);
      if (res.handled) return;
      delta = res.delta;
    }
    S.target += delta;
  }

  /** Where a tile is drawn this frame. */
  function tileRect(tl, dt, magnet) {
    easeRect(tl, smooth(EASE_LAYOUT, dt));
    const { H, M } = S.L;
    const y0 = mod(tl.cy - S.scroll + M, H) - M;
    const p = motion.drift(tl, tl.cx, y0, S, magnet, dt);
    let r = { x: p.x, y: p.y, w: tl.cw, h: tl.ch, opacity: 1, sheetT: 1 };
    if (intro?.on) r = { ...intro.tile(tl, r, S.now), sheetT: 1 };
    else r = filmSheet.tileRect(tl, r, S, hero.e, false);
    if (tl === S.reel && hero.e > 0) {
      r = { ...hero.reelRect(r.x, r.y, r.w, r.h, S), opacity: r.opacity, extra: r.extra, sheetT: 1 };
      tl.el.style.zIndex = intro?.on ? '50' : '20';
    } else if (tl.item.kind === 'reel' && !intro?.on) {
      tl.el.style.zIndex = '';
    }
    return r;
  }

  function drawTile(tl, dt, magnet, curveVel, rimH, topRim, botRim) {
    let r = tileRect(tl, dt, magnet);
    const sheetT = r.sheetT ?? 1;
    const { vh, vw } = S;
    const onScreen = tl.on && r.y + r.h > 0 && r.y < vh && r.x + r.w > 0 && r.x < vw;
    const near = tl.on && r.y + r.h > -vh && r.y < 2 * vh;
    const drawn = r.y + r.h > -150 && r.y < vh + 150;
    // Phones show posters on the wall (data and battery); the showreel still plays.
    // Inside the 4×3 contact sheet (sheetT < 0.65), show lightweight Mux animated
    // WebP loops so all 11 films move together with zero video-decoder overhead;
    // once unfolded (sheetT >= 0.85), switch to the real 480p HLS video clip.
    const sheetPreview = !S.mobile && tl.item.type === 'film' && tl.item.kind !== 'reel' && sheetT < 0.65;
    const mayPlay = onScreen && (!S.posterOnly || tl.item.kind === 'reel')
      && (tl.item.kind === 'reel' || sheetT >= 0.85);
    media.update(tl, near, mayPlay, drawn && tl.on, sheetPreview);
    if (tl.item.slides) slideshow.update(tl, onScreen && tl.on);
    setHidden(tl, !drawn);
    if (!drawn) {
      filmSheet.updateCaption(tl, r, sheetT, S, false);
      tl.hovered = false;
      if (tl.covered) {
        tl.covered = false;
        tl.copy.classList.remove('is-covered');
      }
      if (tl.tilted) {
        tl.tilted = false;
        writeTile(tl, r.x, r.y, r.w, r.h, r.opacity, '');
      }
      return;
    }
    const opacity = r.opacity;
    const introExtra = r.extra || '';
    r = motion.hover(tl, r, S, dt);
    filmSheet.updateCaption(tl, r, sheetT, S, true);
    let extra = introExtra;
    if (!extra && curveVel !== 0) {
      const cyNorm = (r.y + r.h / 2) / vh - 0.5;
      const rx = curveVel * 6.5 - cyNorm * Math.abs(curveVel) * 12;
      if (Math.abs(rx) > 0.02) extra = ` rotateX(${rx.toFixed(2)}deg)`;
    }
    tl.tilted = !!extra;
    writeTile(tl, r.x, r.y, r.w, r.h, opacity, extra);
    // Collect tiles overlapping the top/bottom optical rim for masked chromatic aberration.
    if (tl.on && onScreen && opacity > 0.5 && !tl.el.style.clipPath) {
      S.rects.push({ ...r, path: rectPath(r.x, r.y, r.w, r.h) });
      const src = tl.img.currentSrc || tl.img.src;
      if (src && sheetT >= 1) {
        if (r.y < rimH) topRim.push({ x: r.x, y: r.y, w: r.w, h: r.h, src });
        if (r.y + r.h > vh - rimH) botRim.push({ x: r.x, y: r.y, w: r.w, h: r.h, src });
      }
    }
    const showWhiteCopy = S.mobile || !titleBehindMedia || tl.centerCol || (videosUnder && tl.item.type === 'film');
    const cross = showWhiteCopy && tl.on && title.visible() && title.crosses(r.x, r.y, r.w, r.h);
    if (cross !== tl.copyOn) {
      tl.copyOn = cross;
      if (cross) title.syncCopy(tl.copy);
      tl.copy.style.display = cross ? 'flex' : 'none';
    }
    // When a photo behind the text is hovered, bring it in front by hiding its white title copy.
    const covered = cross && tl.item.type === 'photo' && !!tl.hovered;
    if (covered !== !!tl.covered) {
      tl.covered = covered;
      tl.copy.classList.toggle('is-covered', covered);
    }
    if (cross) title.alignCopy(tl.copy, r.x, r.y);
  }

  /** Play the reverse morph when returning from a project detail page. */
  function runReturnMorph(rm) {
    const wantIndex = Number.isInteger(rm.tileIndex) ? rm.tileIndex : 0;
    let target = null;
    let bestD = Infinity;
    for (const t of tiles) {
      if (t.item.slug !== rm.slug || !t.on || t.hidden) continue;
      const r = t.el.getBoundingClientRect();
      if (r.bottom <= 0 || r.top >= S.vh) continue;
      // Prefer the exact tile shown as the project page's hero cover.
      if (t.ti === wantIndex) { target = t; break; }
      const d = Math.hypot(r.left + r.width / 2 - S.vw / 2, r.top + r.height / 2 - S.vh / 2);
      if (d < bestD) { bestD = d; target = t; }
    }
    if (!target) return;
    const to = target.el.getBoundingClientRect();
    if (!to.width || !to.height) return;
    const from = rm.rect;
    const ghost = document.createElement('img');
    ghost.src = rm.src;
    ghost.alt = '';
    ghost.className = 'wall-return-ghost';
    Object.assign(ghost.style, {
      left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px`,
    });
    document.body.appendChild(ghost);
    target.el.classList.add('is-returning');
    const sx = from.width / to.width;
    const sy = from.height / to.height;
    const ghostAnim = ghost.animate(
      [
        { transform: `translate3d(${from.left - to.left}px, ${from.top - to.top}px, 0) scale(${sx}, ${sy})` },
        { transform: 'translate3d(0, 0, 0) scale(1, 1)' },
      ],
      { duration: RETURN_MORPH_MS, easing: RETURN_EASING, fill: 'forwards' },
    );
    const fieldAnim = field.animate(
      [{ opacity: 0.15, transform: 'scale(0.985)' }, { opacity: 1, transform: 'scale(1)' }],
      { duration: RETURN_VEIL_MS, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' },
    );
    const cleanup = () => {
      ghostAnim.cancel();
      fieldAnim.cancel();
      target.el.classList.remove('is-returning');
      ghost.remove();
    };
    returnCleanups.push(cleanup);
    ghostAnim.finished.then(() => {
      target.el.classList.remove('is-returning');
      ghost.remove();
    }).catch(() => { /* cancelled */ });
  }

  function frame(now) {
    const dt = Math.min(0.1, (now - (S.last || now)) / 1000);
    S.last = now;
    S.now = now;
    const prevScroll = S.scroll;
    S.scroll += filmSheet.stepScroll(S, dt, smooth, EASE_SCROLL, reduceMotion, userScroll);
    if (Math.abs(S.target - S.scroll) < 0.05) S.scroll = S.target;
    const instVel = dt > 0 ? (S.scroll - prevScroll) / dt : 0;
    S.vel += (instVel - S.vel) * smooth(EASE_VEL, dt);
    if (Math.abs(S.vel) < 0.8) S.vel = 0;
    const introOn = !!intro?.on;
    const e = introOn ? hero.set(intro.heroAt(now)) : hero.update(dt, now);
    stage.classList.toggle('is-hero-active', e > 0.005);
    filmSheet.beginFrame(S, e, introOn);
    const pickCluster = titleSwitchAfterLastImage ? clusterAtBottomSwitch : clusterAt;
    const cl = pickCluster(S.L.clusters, S.L.H, S.scroll + S.vh * TITLE_SWITCH_Y_RATIO);
    const item = cl && !introOn ? items[cl.item] : null;
    if (!tapPending) {
      title.set(item && item.kind !== 'reel' ? item : null);
    }
    // Desktop films carry their own large alternating side title & contact-sheet captions,
    // so keep the centre title hidden over films and the contact sheet.
    const hideCentreTitle = introOn || (!S.mobile && (filmSheet.isSheetVisible() || (item && item.type === 'film' && item.kind !== 'reel')));
    title.setOpacity(tapPending ? 1 : (hideCentreTitle ? 0 : Math.max(0, Math.min(1, 1 - e * 3))));
    motion.setEnabled(e < 0.01 && !introOn);
    const magnet = motion.updateDrift(S, dt);
    motion.beginFrame();
    const curveScale = S.mobile ? 0.45 : 1;
    const curveVel = !reduceMotion && !introOn && e < 0.01 && S.vel !== 0
      ? clamp((S.vel / 2200) * curveScale, -1, 1)
      : 0;
    const rimH = optics.rimHeight(S.mobile);
    const topRim = [];
    const botRim = [];
    S.rects = [];
    for (const tl of tiles) drawTile(tl, dt, magnet, curveVel, rimH, topRim, botRim);
    optics.update(topRim, botRim, { vh: S.vh, mobile: S.mobile, active: !introOn && e <= 0.005 });
    hero.drawBio(S, S.rects, !introOn || intro.bioVisible(now));
    clipBars();
    if (pendingReturn) {
      const rm = pendingReturn;
      pendingReturn = null;
      runReturnMorph(rm);
    }
    S.raf = requestAnimationFrame(frame);
  }

  /** White bars over tiles; black bars cut out cleanly above the edge blur. */
  function clipBars() {
    const over = barsOver();
    if (!over) return;
    const edgeTop = S.mobile ? 60 : 90;
    const edgeBot = S.vh - (S.mobile ? 90 : 130);
    let path = '';
    for (const r of S.rects) if (r.y < edgeTop || r.y + r.h > edgeBot) path += r.path;
    const clip = path ? `path('${path}')` : 'inset(50%)';
    if (clip !== barsClip) {
      barsClip = clip;
      over.style.clipPath = clip;
      const base = barsBase();
      if (base) {
        base.style.clipPath = path
          ? `path(evenodd, 'M0 0h${S.vw}v${S.vh}h${-S.vw}Z ${path}')`
          : '';
      }
    }
  }

  /** Capture visible surrounding tiles so the project page can fade them out cleanly. */
  function captureSiblings(excludeTile) {
    if (reduceMotion) return [];
    const out = [];
    for (const t of tiles) {
      if (t === excludeTile || !t.on || t.hidden) continue;
      const src = t.img.currentSrc || t.img.src;
      if (!src) continue;
      const r = t.el.getBoundingClientRect();
      if (r.bottom <= 0 || r.top >= S.vh || r.right <= 0 || r.left >= S.vw) continue;
      out.push({ left: r.left, top: r.top, width: r.width, height: r.height, src });
      if (out.length >= 16) break;
    }
    return out;
  }

  /** Best visible tile of a project to morph from (and promote to hero) when opened via its title. */
  function morphTileFor(project, clickedEl) {
    if (clickedEl) {
      const clicked = tiles.find((t) => t.el === clickedEl);
      if (clicked && clicked.item === project) return clicked;
    }
    let best = null;
    let bestD = Infinity;
    let fallback = null;
    let fallbackD = Infinity;
    for (const t of tiles) {
      if (t.item !== project || !t.on || t.hidden) continue;
      const r = t.el.getBoundingClientRect();
      if (r.bottom <= 0 || r.top >= S.vh) continue;
      const d = Math.hypot(r.left + r.width / 2 - S.vw / 2, r.top + r.height / 2 - S.vh / 2);
      const src = t.img.currentSrc || t.img.src;
      if (src) {
        if (d < bestD) { bestD = d; best = t; }
      } else if (d < fallbackD) {
        fallbackD = d;
        fallback = t;
      }
    }
    return best || fallback;
  }

  /** Open a project immediately on desktop, or show a black highlight for 300ms on mobile/touch first. */
  function openProject(project, tl, { tileEl = null, sideEl = null } = {}) {
    if (!project || !onOpen) return;
    const tileIndex = tl ? tl.ti : 0;
    const delayTap = S.mobile || !canHover;
    if (!delayTap) {
      const rect = tl ? tl.el.getBoundingClientRect() : null;
      const src = tl ? (tl.img.currentSrc || tl.img.src) : '';
      onOpen(project, rect, src, tl ? captureSiblings(tl) : [], tileIndex);
      return;
    }
    cancelTap();
    if (sideEl) {
      sideEl.classList.add('is-tapped');
    } else {
      title.set(project, { skipAnim: true });
      title.setTapped(true);
    }
    if (tileEl) tileEl.classList.add('is-tapped');
    const timer = setTimeout(() => {
      const activeTile = tl;
      if (tileEl) tileEl.classList.remove('is-tapped');
      if (sideEl) sideEl.classList.remove('is-tapped');
      title.setTapped(false);
      tapPending = null;
      const rect = activeTile ? activeTile.el.getBoundingClientRect() : null;
      const src = activeTile ? (activeTile.img.currentSrc || activeTile.img.src) : '';
      onOpen(project, rect, src, activeTile ? captureSiblings(activeTile) : [], tileIndex);
    }, TAP_OPEN_DELAY_MS);
    tapPending = { timer, tileEl, sideEl };
  }

  /** Clicks: a project tile or centre title opens the project; the small reel reopens the hero. */
  function onClick(e) {
    const sideHit = e.target.closest('.wall-film-side');
    if (sideHit) {
      e.preventDefault();
      if (intro?.on) { intro.end(); return; }
      if (input.dragged()) return;
      const slug = sideHit.dataset.project;
      const tl = tiles.find((t) => t.item.slug === slug && t.on);
      if (!tl || !onOpen) return;
      openProject(tl.item, tl, { sideEl: sideHit });
      return;
    }
    const titleHit = e.target.closest('.wall-title-hit');
    if (titleHit) {
      e.preventDefault();
      if (intro?.on) { intro.end(); return; }
      if (input.dragged()) return;
      const project = title.current();
      if (!project || !title.visible() || !onOpen) return;
      const tl = morphTileFor(project, titleHit.closest('.wall-tile'));
      openProject(project, tl);
      return;
    }
    const el = e.target.closest('.wall-tile');
    if (!el) return;
    e.preventDefault();
    if (intro?.on) { intro.end(); return; }
    if (input.dragged()) return;
    const tl = tiles.find((t) => t.el === el);
    if (!tl) return;
    if (tl.item.kind === 'reel') {
      if (tl === S.reel && !hero.isOpen()) { S.target = lapBase(); hero.open(); }
      return;
    }
    openProject(tl.item, tl, { tileEl: el });
  }

  layout(true);
  const input = attachInput(stage, {
    push: (d) => push(d, true),
    viewportHeight: () => S.vh,
    onMouse: canHover ? (x, y, on, moved) => {
      S.mouse.x = x;
      S.mouse.y = y;
      S.mouse.on = on;
      if (!on) setHoverOn(false);
      else if (moved) setHoverOn(true);
    } : null,
    onResize: () => {
      // Ignore small height-only resizes on phones (iOS Safari URL bar collapse/expand)
      // so the wall never jumps mid-scroll; still relayout on width or orientation changes.
      if (S.mobile && window.innerWidth === S.vw && Math.abs(window.innerHeight - S.vh) < 160) {
        S.vh = window.innerHeight;
        title.place(S.vw, S.vh);
        return;
      }
      intro?.end();
      layout(true);
    },
    enabled: () => S.inputOn,
  });
  stage.addEventListener('click', onClick);
  if (playIntro && !reduceMotion && S.reel) {
    intro = createIntro({
      stage, tiles, S,
      preload: (tl, isReel) => media.update(tl, true, Boolean(isReel), Boolean(isReel)),
      onEnd: () => { hero.set(1); stage.classList.remove('is-intro'); onIntroEnd?.(); },
    });
    stage.classList.add('is-intro');
  } else if (playIntro) {
    onIntroEnd?.(); // reduced motion: the wall just fades in (CSS), nothing to deal
  }
  S.raf = requestAnimationFrame(frame);

  return {
    destroy() {
      cancelTap();
      cancelAnimationFrame(S.raf);
      intro?.cancel();
      for (const fn of returnCleanups) fn();
      returnCleanups = [];
      input.detach();
      stage.removeEventListener('click', onClick);
      title.destroy();
      slideshow.destroy();
      filmSheet.destroy();
      for (const tl of tiles) media.stop(tl);
      stage.classList.remove('is-hero-active', 'is-hover-on');
      stage.textContent = '';
    },
    /** Switch All / Film / Photo; lands on that view's showreel. */
    setFilter(f) {
      if (f === S.filter) return;
      cancelTap();
      intro?.end();
      S.filter = f;
      layout(false);
      S.scroll = S.target = 0;
      S.vel = 0;
      if (S.reel) hero.open(); else hero.close();
    },
    setInputEnabled(on) { S.inputOn = on; },
    state: () => ({ scroll: S.target, filter: S.filter, heroClosed: !hero.isOpen() }),
    // For tests and debugging.
    debug: () => ({
      scroll: S.scroll, target: S.target, H: S.L.H, filter: S.filter, hero: hero.e, intro: !!intro?.on,
      title: title.current()?.slug ?? null, playing: media.playingCount(),
      shown: items.filter((it) => it.kind !== 'reel' && passesFilter(it, S.filter)).length,
    }),
    scrollBy: push,
  };
}
