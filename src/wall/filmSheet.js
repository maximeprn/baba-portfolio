/**
 * Film Contact Sheet & Alternating Side Captions (desktop only).
 *
 * In both `All` and `Film` views on desktop, all visible films rise together
 * right after the showreel as a crisp 4×3 Swiss contact sheet (`01`–`11` with
 * minimal titles). A hybrid scroll treatment keeps visitors from blowing past
 * the sheet on fast trackpad flicks:
 *   1. Soft entry catch when crossing `anchorY` from above, absorbing trailing
 *      trackpad inertia so the 4×3 sheet lands cleanly centered on screen.
 *   2. Brief sticky dwell plateau (`anchorY` → `dwellEnd`) with a hairline
 *      progress cue before the sequential unfold begins.
 *   3. Gentle downward viscosity (`0.55×`) across the dwell & unfold window
 *      so Film 01 → 11 unfold at a readable pace, with zero friction upward.
 */
import { mod } from './layout';

const CATCH_COOLDOWN_MS = 380;
const CATCH_MIN_MS = 140;
const DOWN_VISCOSITY = 0.55;
const SHEET_EASE = 0.06; // matches hero.js EASE_INTRO for identical smooth feel
const MAX_SHEET_SPEED_VH = 0.85; // cap animation speed (viewports/sec) through the contact-sheet transition
const MAX_LEAD_VH = 0.42; // leash S.target to S.scroll inside the section so fast flicks never bank excess inertia
const EXIT_BLEND_VH = 0.2; // short ramp past unfoldEnd so exiting back to normal scroll has no velocity kink

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const pad2 = (n) => String(n).padStart(2, '0');

/** Pure contact-sheet grid geometry for `count` films + 1 header cell. */
export function computeSheetGrid(count, vw, vh) {
  const totalCells = count + 1;
  const cols = totalCells <= 6 ? 3 : 4;
  const rows = Math.ceil(totalCells / cols);
  const padX = Math.max(24, vw * 0.032);
  const topY = 84;
  const botPad = 76;
  const gapX = Math.max(18, vw * 0.018);
  const gapY = 38;
  const cellW = (vw - padX * 2 - gapX * (cols - 1)) / cols;
  const availH = Math.max(240, vh - topY - botPad);
  const cellH = Math.min((availH - gapY * (rows - 1)) / rows, cellW / 1.48 + 22);
  const gridH = rows * cellH + (rows - 1) * gapY;
  const startY = topY + Math.max(0, (availH - gridH) / 2);
  return {
    cols, rows, padX, gapX, gapY, cellW, cellH, startY,
    head: { x: padX, y: startY, w: cellW, h: Math.max(80, cellH - 18) },
  };
}

/** Cell rectangle for the k-th film (0-indexed) inside the contact sheet. */
export function sheetFilmRect(grid, k, ar) {
  const cell = k + 1;
  const col = cell % grid.cols;
  const row = Math.floor(cell / grid.cols);
  const ratio = Number(ar) > 0 ? ar : 16 / 9;
  const maxH = Math.max(60, grid.cellH - 18);
  const h = Math.min(maxH, grid.cellW / ratio);
  const w = h * ratio;
  const x = grid.padX + col * (grid.cellW + grid.gapX) + (grid.cellW - w) / 2;
  const y = grid.startY + row * (grid.cellH + grid.gapY) + (maxH - h) / 2;
  return { x, y, w, h };
}

function makeHeadNode() {
  const el = document.createElement('div');
  el.className = 'wall-sheet-head';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML =
    '<div class="wall-sheet-title"></div>' +
    '<div class="wall-sheet-foot">' +
      '<div class="wall-sheet-bar"><span class="wall-sheet-fill"></span></div>' +
    '</div>';
  return el;
}

function makeFilmCapNodes(tile) {
  const mini = document.createElement('div');
  mini.className = 'wall-film-mini';
  mini.setAttribute('aria-hidden', 'true');
  const miniTitle = document.createElement('span');
  miniTitle.className = 'wall-film-mini-title';
  miniTitle.textContent = tile.item.title || '';
  const miniNum = document.createElement('span');
  miniNum.className = 'wall-film-mini-num';
  mini.append(miniTitle, miniNum);

  const side = document.createElement('a');
  side.className = 'wall-film-side';
  side.href = tile.item.url || '#';
  side.tabIndex = -1;
  side.dataset.project = tile.item.slug || '';
  const sideMeta = document.createElement('span');
  sideMeta.className = 'wall-film-side-meta';
  const sideTitle = document.createElement('span');
  sideTitle.className = 'wall-film-side-title';
  const sideChip = document.createElement('span');
  sideChip.className = 'wall-film-side-chip';
  sideChip.textContent = tile.item.title || '';
  sideTitle.appendChild(sideChip);
  side.append(sideMeta, sideTitle);

  return {
    mini, miniNum, side, sideMeta, tile,
    miniShown: false, miniW: '', miniT: '', miniOp: '', miniHov: false,
    sideShown: false, sideW: '', sideT: '', sideOp: '', sideHov: false,
  };
}

export function createFilmSheet(stage, tiles, { preload = null } = {}) {
  const layer = document.createElement('div');
  layer.className = 'wall-film-caps';
  const headEl = makeHeadNode();
  layer.appendChild(headEl);
  const headTitle = headEl.querySelector('.wall-sheet-title');
  const headFill = headEl.querySelector('.wall-sheet-fill');

  const caps = new Map();
  for (const tl of tiles) {
    if (tl.item.kind !== 'project' || tl.item.type !== 'film') continue;
    const node = makeFilmCapNodes(tl);
    layer.append(node.mini, node.side);
    caps.set(tl, node);
  }
  stage.appendChild(layer);

  let grid = null;
  let sheetCount = 0;
  let anchorY = 0;
  let dwellEnd = 0;
  let unfoldEnd = 0;
  let isActive = false;
  let lapScroll = 0;
  let globalP = 1;
  let sheetVisible = false;

  // Soft entry catch state (absorbs trailing trackpad inertia on downward entry from above).
  const catchState = { active: false, caughtAt: 0, lastAbsD: 0 };

  /** Recompute contact-sheet metrics whenever layout or filter changes. */
  function layout(S) {
    const info = !S.mobile ? S.L?.filmSheet : null;
    isActive = Boolean(info && info.count >= 2);
    catchState.active = false;
    if (isActive) {
      sheetCount = info.count;
      anchorY = info.anchorY;
      dwellEnd = info.dwellEnd ?? anchorY;
      unfoldEnd = info.unfoldEnd;
      grid = computeSheetGrid(sheetCount, S.vw, S.vh);
      headTitle.textContent = `${pad2(sheetCount)} Films`;
    } else {
      sheetCount = 0;
      grid = null;
    }

    // Update index badges, side alignment, and preload all contact-sheet film posters.
    for (const [tl, cap] of caps) {
      if (!tl.on || S.mobile || tl.filmIndex < 0) {
        cap.miniShown = false;
        cap.sideShown = false;
        cap.mini.style.display = 'none';
        cap.side.style.display = 'none';
        continue;
      }
      if (isActive && tl.filmIndex < sheetCount) preload?.(tl);
      const num = pad2(tl.filmIndex + 1);
      cap.miniNum.textContent = num;
      cap.sideMeta.textContent = [num, tl.item.client, tl.item.year].filter(Boolean).join(' · ');
      cap.side.classList.toggle('is-right', tl.side === 'left');
      cap.side.classList.toggle('is-left', tl.side === 'right');
    }
  }

  /**
   * Filter user scroll input (wheel/touch/key) through the hybrid contact-sheet
   * catch + gentle downward viscosity + target leash inside the contact-sheet
   * section. Outside this section, scroll input passes through untouched.
   * Programmatic `scrollBy` bypasses this.
   * Returns `{ handled: boolean, delta: number }`.
   */
  function consumeScroll(d, S, now = performance.now()) {
    if (!isActive || S.mobile || !S.L) return { handled: false, delta: d };

    const H = S.L.H;
    const curLap = Math.floor(S.target / H);
    const curInLap = mod(S.target, H);
    const scrollInLap = mod(S.scroll, H);
    const maxLead = S.vh * MAX_LEAD_VH;

    // Upward scroll: zero catch; inside the contact-sheet section, leash target
    // to scroll so fast upward flicks stay smooth and immediately reversible.
    if (d <= 0) {
      catchState.active = false;
      if (scrollInLap <= unfoldEnd) {
        const minTarget = S.scroll - maxLead;
        const clamped = Math.max(S.target + d, minTarget) - S.target;
        return { handled: false, delta: Math.min(0, clamped) };
      }
      return { handled: false, delta: d };
    }

    // 1. Soft entry catch: if a downward swipe from above `anchorY` would blow
    //    past the contact sheet, land cleanly on `anchorY` and absorb trailing inertia.
    if (curInLap < anchorY && curInLap + d >= anchorY) {
      S.target = curLap * H + anchorY;
      catchState.active = true;
      catchState.caughtAt = now;
      catchState.lastAbsD = d;
      return { handled: true, delta: 0 };
    }

    // 2. While caught at `anchorY`, absorb decaying trackpad momentum until either
    //    the brief cooldown elapses OR a fresh intentional swipe increases `deltaY`.
    if (catchState.active) {
      const elapsed = now - catchState.caughtAt;
      const freshSwipe = elapsed >= CATCH_MIN_MS && d > catchState.lastAbsD * 1.35 + 6;
      if (elapsed >= CATCH_COOLDOWN_MS || freshSwipe) {
        catchState.active = false;
      } else {
        catchState.lastAbsD = Math.min(catchState.lastAbsD, d);
        return { handled: true, delta: 0 };
      }
    }

    // 3. Gentle downward viscosity + target leash across the dwell & unfold zone.
    if (scrollInLap <= unfoldEnd || (curInLap >= anchorY - 2 && curInLap < unfoldEnd)) {
      const scaled = Math.min(d * DOWN_VISCOSITY, S.vh * 0.22);
      const maxTarget = S.scroll + maxLead;
      const clamped = Math.min(S.target + scaled, maxTarget) - S.target;
      return { handled: false, delta: Math.max(0, clamped) };
    }

    return { handled: false, delta: d };
  }

  /**
   * Advance `S.scroll` toward `S.target` for the current frame.
   * Inside the contact-sheet transition (`0` → `unfoldEnd`), ease at hero speed
   * (`SHEET_EASE`) and cap velocity (`MAX_SHEET_SPEED_VH`) so a fast scroll
   * cannot rush through the transition. Outside this section, scroll runs as is.
   */
  function stepScroll(S, dt, smooth, defaultEase, reduceMotion, userDriven) {
    const dist = S.target - S.scroll;
    if (!isActive || S.mobile || !S.L || reduceMotion || !userDriven) {
      return dist * smooth(defaultEase, dt);
    }
    const curInLap = mod(S.scroll, S.L.H);
    const blendSpan = S.vh * EXIT_BLEND_VH;
    if (curInLap > unfoldEnd + blendSpan) {
      return dist * smooth(defaultEase, dt);
    }
    const exitT = curInLap <= unfoldEnd ? 0 : clamp01((curInLap - unfoldEnd) / Math.max(1, blendSpan));
    const ease = lerp(SHEET_EASE, defaultEase, exitT);
    const rawStep = dist * smooth(ease, dt);
    const baseCap = S.vh * MAX_SHEET_SPEED_VH * dt;
    const maxStep = exitT > 0 ? lerp(baseCap, baseCap * 6, exitT * exitT) : baseCap;
    if (rawStep > maxStep) return maxStep;
    if (rawStep < -maxStep) return -maxStep;
    return rawStep;
  }

  let layerHidden = false;
  let headShown = false;
  let headW = '';
  let headH = '';
  let headT = '';
  let headOp = '';
  let headFillT = '';

  /** Begin frame: compute scroll progress through the dwell & unfold window. */
  function beginFrame(S, heroE, introOn) {
    const hideAll = S.mobile || introOn || heroE > 0.08;
    if (hideAll !== layerHidden) {
      layerHidden = hideAll;
      layer.style.display = hideAll ? 'none' : '';
    }
    if (hideAll || !isActive || !grid) {
      globalP = 1;
      sheetVisible = false;
      if (headShown) { headShown = false; headEl.style.display = 'none'; }
      return;
    }

    lapScroll = mod(S.scroll, S.L.H);
    const inWindow = lapScroll <= unfoldEnd + 60;
    if (!inWindow) {
      globalP = 1;
      sheetVisible = false;
      if (headShown) { headShown = false; headEl.style.display = 'none'; }
      return;
    }

    const dwellSpan = Math.max(1, dwellEnd - anchorY);
    const unfoldSpan = Math.max(1, unfoldEnd - dwellEnd);
    const dwellP = lapScroll <= anchorY ? 0 : clamp01((lapScroll - anchorY) / dwellSpan);
    globalP = lapScroll <= dwellEnd ? 0 : clamp01((lapScroll - dwellEnd) / unfoldSpan);

    const sheetYOff = lapScroll <= anchorY ? anchorY - lapScroll : 0;
    const headFade = clamp01(1 - globalP * 3.0);
    const headY = grid.head.y + sheetYOff - (lapScroll > dwellEnd ? (lapScroll - dwellEnd) * 0.45 : 0);
    const headOn = headFade > 0.01 && headY + grid.head.h > -40 && headY < S.vh + 40;
    sheetVisible = sheetYOff < S.vh * 0.65 && globalP < 0.72;

    if (headOn !== headShown) {
      headShown = headOn;
      headEl.style.display = headOn ? 'flex' : 'none';
    }
    if (headOn) {
      const hw = `${grid.head.w.toFixed(1)}px`;
      const hh = `${grid.head.h.toFixed(1)}px`;
      const ht = `translate3d(${grid.head.x.toFixed(1)}px,${headY.toFixed(1)}px,0)`;
      const hop = headFade.toFixed(3);
      const hft = `scaleX(${dwellP.toFixed(4)})`;
      if (hw !== headW) { headW = hw; headEl.style.width = hw; }
      if (hh !== headH) { headH = hh; headEl.style.height = hh; }
      if (ht !== headT) { headT = ht; headEl.style.transform = ht; }
      if (hop !== headOp) { headOp = hop; headEl.style.opacity = hop; }
      if (hft !== headFillT) { headFillT = hft; headFill.style.transform = hft; }
    }
  }

  /**
   * Transform a film tile's drawn rect during the Contact Sheet → Dwell → Unfold window.
   * Returns { ...r, sheetT } where sheetT runs 0 (in sheet) → 1 (real wall slot).
   */
  function tileRect(tl, r, S, heroE, introOn) {
    if (S.mobile || introOn || heroE > 0.08 || !tl.on || tl.item.type !== 'film' || tl.item.kind === 'reel') {
      return { ...r, sheetT: 1 };
    }
    if (!isActive || !grid || tl.filmIndex < 0 || tl.filmIndex >= sheetCount) {
      return { ...r, sheetT: 1 };
    }
    if (lapScroll > unfoldEnd + 60) {
      return { ...r, sheetT: 1 };
    }

    const k = tl.filmIndex;
    const ov = sheetFilmRect(grid, k, tl.data?.aspectRatio);

    // Phase 1: Contact sheet rises cleanly as a unit below the showreel.
    if (lapScroll <= anchorY) {
      const sheetYOff = anchorY - lapScroll;
      return { x: ov.x, y: ov.y + sheetYOff, w: ov.w, h: ov.h, opacity: r.opacity, sheetT: 0 };
    }

    // Phase 2: Sticky dwell plateau — all 11 films hold composed at centre while the progress hairline fills.
    if (lapScroll <= dwellEnd) {
      return { x: ov.x, y: ov.y, w: ov.w, h: ov.h, opacity: r.opacity, sheetT: 0 };
    }

    // Phase 3: Sequential unfold.
    // Film 0 expands smoothly from cell 1 straight into its centered 61vw cinema cut.
    if (k === 0) {
      const t = easeInOut(clamp01(globalP / 0.85));
      if (t >= 1) return { ...r, sheetT: 1 };
      const arcX = Math.sin(t * Math.PI) * -18;
      return {
        x: lerp(ov.x, r.x, t) + arcX,
        y: lerp(ov.y, r.y, t),
        w: lerp(ov.w, r.w, t),
        h: lerp(ov.h, r.h, t),
        opacity: r.opacity,
        sheetT: t,
      };
    }

    // Films 1..N-1 peel sequentially downward out of the contact sheet into their
    // alternating wall slots below, clearing the stage cleanly for Film 0.
    const startAt = Math.min(0.32, (k - 1) * 0.03);
    const localP = clamp01((globalP - startAt) / Math.max(0.25, 0.96 - startAt));
    const t = easeInOut(localP);
    if (t >= 1) return { ...r, sheetT: 1 };

    // When the real wall slot is far below the viewport, glide smoothly off the bottom
    // edge over the first half of `t` before settling into `r.y` off-screen (no 8000px jump).
    const exitY = S.vh + Math.max(ov.h, 240) + 60;
    let y;
    let w;
    let h;
    let x;
    if (r.y > exitY + 120) {
      if (t < 0.58) {
        const q = easeOut(t / 0.58);
        x = lerp(ov.x, r.x, q * 0.35);
        y = lerp(ov.y, exitY, q);
        w = lerp(ov.w, r.w, q * 0.35);
        h = lerp(ov.h, r.h, q * 0.35);
      } else {
        const q = (t - 0.58) / 0.42;
        x = lerp(lerp(ov.x, r.x, 0.35), r.x, q);
        y = lerp(exitY, r.y, q);
        w = lerp(lerp(ov.w, r.w, 0.35), r.w, q);
        h = lerp(lerp(ov.h, r.h, 0.35), r.h, q);
      }
    } else {
      const arcDir = tl.side === 'left' ? -1 : 1;
      x = lerp(ov.x, r.x, t) + Math.sin(t * Math.PI) * arcDir * 16;
      y = lerp(ov.y, r.y, t);
      w = lerp(ov.w, r.w, t);
      h = lerp(ov.h, r.h, t);
    }

    return { x, y, w, h, opacity: r.opacity, sheetT: t };
  }

  /** Update a film tile's mini overview label and large opposite-margin side title. */
  function updateCaption(tl, r, sheetT, S, drawn) {
    const cap = caps.get(tl);
    if (!cap) return;
    if (!drawn || !tl.on || S.mobile || tl.filmIndex < 0) {
      if (cap.miniShown) { cap.miniShown = false; cap.mini.style.display = 'none'; }
      if (cap.sideShown) { cap.sideShown = false; cap.side.style.display = 'none'; }
      return;
    }

    // 1. Mini overview caption (visible in contact sheet, fades out quickly on unfold).
    const miniOp = clamp01(1 - sheetT * 3.2);
    if (miniOp > 0.01) {
      if (!cap.miniShown) { cap.miniShown = true; cap.mini.style.display = 'flex'; }
      const mw = `${r.w.toFixed(1)}px`;
      const mt = `translate3d(${r.x.toFixed(1)}px,${(r.y + r.h + 6).toFixed(1)}px,0)`;
      const mop = miniOp.toFixed(3);
      const mhov = !!tl.hovered;
      if (mw !== cap.miniW) { cap.miniW = mw; cap.mini.style.width = mw; }
      if (mt !== cap.miniT) { cap.miniT = mt; cap.mini.style.transform = mt; }
      if (mop !== cap.miniOp) { cap.miniOp = mop; cap.mini.style.opacity = mop; }
      if (mhov !== cap.miniHov) { cap.miniHov = mhov; cap.mini.classList.toggle('is-hovered', mhov); }
    } else if (cap.miniShown) {
      cap.miniShown = false;
      cap.mini.style.display = 'none';
      if (cap.miniHov) { cap.miniHov = false; cap.mini.classList.remove('is-hovered'); }
    }

    // 2. Large alternating editorial title in the opposite open margin.
    const sideOp = clamp01((sheetT - 0.65) / 0.32);
    const inView = r.y + r.h > 40 && r.y < S.vh - 40;
    if (sideOp > 0.01 && inView) {
      const sidePad = Math.max(28, S.vw * 0.032);
      const gap = Math.max(26, S.vw * 0.025);
      const isLeftFilm = tl.side === 'left';
      const sideW = Math.max(180, Math.min(390, isLeftFilm ? S.vw - (r.x + r.w + gap) - sidePad : r.x - gap - sidePad));
      const sideX = isLeftFilm ? r.x + r.w + gap : r.x - gap - sideW;
      const sideY = r.y + r.h / 2;
      if (!cap.sideShown) { cap.sideShown = true; cap.side.style.display = 'flex'; }
      const sw = `${sideW.toFixed(1)}px`;
      const st = `translate3d(${sideX.toFixed(1)}px,${sideY.toFixed(1)}px,0) translateY(-50%)`;
      const sop = sideOp.toFixed(3);
      const shov = !!tl.hovered;
      if (sw !== cap.sideW) { cap.sideW = sw; cap.side.style.width = sw; }
      if (st !== cap.sideT) { cap.sideT = st; cap.side.style.transform = st; }
      if (sop !== cap.sideOp) { cap.sideOp = sop; cap.side.style.opacity = sop; }
      if (shov !== cap.sideHov) { cap.sideHov = shov; cap.side.classList.toggle('is-hovered', shov); }
    } else if (cap.sideShown) {
      cap.sideShown = false;
      cap.side.style.display = 'none';
      if (cap.sideHov) { cap.sideHov = false; cap.side.classList.remove('is-hovered'); }
    }
  }

  return {
    layout,
    consumeScroll,
    stepScroll,
    beginFrame,
    tileRect,
    updateCaption,
    isSheetVisible: () => sheetVisible,
    destroy() { layer.remove(); },
  };
}
