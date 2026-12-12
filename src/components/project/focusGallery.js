/**
 * Focus gallery (S13) — plain DOM, ported from the approved mockup.
 *
 * Opens over the project page at the photo that was clicked. Wheel, drag,
 * arrow keys and thumbnail clicks move the strip; the photo at the centre
 * is shown large with a hard cut. Back or Escape closes it and gives focus
 * back to the photo that opened it. The page behind is made inert.
 */
import { sizedImageUrl } from '../../wall/media';
import {
  EASE, EASE_BULGE, EASE_DRAG, kf, layoutStrip, bulgeFor, thumbPos, nearest, mainRect, wheelTarget, flickTarget,
} from './focusMath';

const r1 = (v) => Math.round(v * 10) / 10;
const DRAG_SLOP = 6;

function el(tag, className, attrs = {}) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
}

function buildDom(host, photos, caption) {
  const root = el('div', 'fx', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Focus gallery' });
  root.hidden = true;
  const stick = el('div', 'fx-stick');
  const fig = el('div', 'fx-fig');
  const img = el('img', '', { alt: '' });
  const cap = el('span', 'fx-cap');
  cap.textContent = caption;
  fig.append(img, cap);
  const dpr = window.devicePixelRatio || 1;
  const thumbs = photos.map((p, i) => {
    const b = el('button', 'fx-th', { type: 'button', 'aria-label': `Photo ${i + 1} of ${photos.length}` });
    b.dataset.t = String(i);
    const ti = el('img', '', { alt: '', draggable: 'false', loading: 'lazy' });
    ti.src = sizedImageUrl(p.src, 120, dpr);
    b.appendChild(ti);
    stick.appendChild(b);
    return { el: b, b: 0 };
  });
  stick.appendChild(fig);
  const closeBtn = el('button', 'fx-close', { type: 'button' });
  closeBtn.textContent = 'Close';
  root.append(stick, closeBtn);
  host.appendChild(root);
  return { root, img, fig, closeBtn, thumbs };
}

export function createFocusGallery(host, { photos, caption, title, reduceMotion = false, inertTargets = () => [] }) {
  const dom = buildDom(host, photos, caption);
  const F = { L: null, active: -1, cur: 0, tgt: 0, ease: EASE, raf: 0, last: 0, from: null };
  const D = { id: null, x: 0, y: 0, base: 0, drag: false, vel: 0, pp: 0, pt: 0, endT: -1e9 };
  const dpr = window.devicePixelRatio || 1;
  const preloaded = new Set();

  function layout() {
    F.L = layoutStrip(photos.map((p) => p.ar), { vw: dom.root.clientWidth || window.innerWidth, vh: dom.root.clientHeight || window.innerHeight });
    F.L.items.forEach((t, i) => {
      dom.thumbs[i].el.style.width = `${r1(t.w)}px`;
      dom.thumbs[i].el.style.height = `${r1(t.h)}px`;
    });
  }

  /** The large photo changes with a hard cut, like the thumbnails it follows. */
  function show(i) {
    F.active = i;
    const r = mainRect(photos[i].ar, F.L);
    dom.img.src = sizedImageUrl(photos[i].src, r.w, dpr);
    dom.img.alt = `${title}, photo ${i + 1} of ${photos.length}`;
    dom.img.style.width = `${r1(r.w)}px`;
    dom.img.style.height = `${r1(r.h)}px`;
    dom.fig.style.transform = `translate3d(${r1(r.x)}px,${r1(r.y)}px,0)`;
    dom.thumbs.forEach((t, k) => t.el.setAttribute('aria-current', k === i ? 'true' : 'false'));
    // Load the neighbours too, so the next cut does not wait for the network.
    for (const k of [i - 1, i + 1]) {
      if (k < 0 || k >= photos.length || preloaded.has(k)) continue;
      preloaded.add(k);
      new Image().src = sizedImageUrl(photos[k].src, mainRect(photos[k].ar, F.L).w, dpr);
    }
  }

  /** dt given: bulges ease. dt missing: set outright. Returns true while a bulge still moves. */
  function draw(dt) {
    const kb = dt === undefined || reduceMotion ? 1 : kf(EASE_BULGE, dt);
    let busy = false;
    F.L.items.forEach((t, i) => {
      const th = dom.thumbs[i];
      const u = bulgeFor(t.c - F.cur, F.L.mobile);
      th.b += (u - th.b) * kb;
      if (Math.abs(u - th.b) < 0.05) th.b = u; else busy = true;
      const p = thumbPos(t, F.cur, th.b, F.L);
      th.el.style.transform = `translate3d(${r1(p.x)}px,${r1(p.y)}px,0)`;
    });
    const best = nearest(F.L.items, F.cur);
    if (best !== F.active) show(best);
    return busy;
  }

  function step(now) {
    F.raf = 0;
    const dt = Math.min(0.05, Math.max(0, (now - F.last) / 1000));
    F.last = now;
    if (reduceMotion) F.cur = F.tgt;
    else {
      F.cur += (F.tgt - F.cur) * kf(F.ease, dt);
      if (Math.abs(F.tgt - F.cur) < 0.05) F.cur = F.tgt;
    }
    const busy = draw(dt);
    if (F.cur !== F.tgt || busy) kick();
    else F.last = 0; // settled: the next move starts a fresh clock
  }

  function kick() {
    if (F.raf || dom.root.hidden) return;
    if (!F.last) F.last = performance.now();
    F.raf = requestAnimationFrame(step);
  }

  /** Keys and thumbnail clicks ask for one photo, so they land on it exactly. */
  function goTo(i) {
    const k = Math.max(0, Math.min(photos.length - 1, i));
    F.tgt = F.L.items[k].c;
    F.ease = EASE;
    kick();
  }

  function onWheel(ev) {
    ev.preventDefault();
    const d = (Math.abs(ev.deltaY) >= Math.abs(ev.deltaX) ? ev.deltaY : ev.deltaX) * (ev.deltaMode === 1 ? 32 : 1);
    F.tgt = wheelTarget(F.tgt, d, F.L.max);
    F.ease = EASE;
    kick();
  }

  function onDown(ev) {
    if (D.id !== null || ev.target.closest('.fx-close')) return;
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    if (ev.pointerType !== 'mouse') F.tgt = F.cur; // a finger landing on a gliding strip stops it
    Object.assign(D, { id: ev.pointerId, x: ev.clientX, y: ev.clientY, base: F.tgt, drag: false, vel: 0, pp: 0, pt: ev.timeStamp });
  }

  function onMove(ev) {
    if (ev.pointerId !== D.id) return;
    const dx = ev.clientX - D.x;
    const dy = ev.clientY - D.y;
    if (!D.drag) {
      if (Math.abs(dx) < DRAG_SLOP && Math.abs(dy) < DRAG_SLOP) return;
      D.drag = true;
      D.base = F.tgt = F.cur;
      try { dom.root.setPointerCapture(D.id); } catch { /* pointer already gone */ }
    }
    // Phone: the strip lies along the bottom, so sideways is 1:1 and up or down counts for half.
    const d = F.L.mobile ? (Math.abs(dx) > Math.abs(dy) ? dx : dy * 0.5) : dy;
    const dt = ev.timeStamp - D.pt;
    if (dt > 0) D.vel = 0.7 * ((d - D.pp) / dt) + 0.3 * D.vel;
    D.pp = d;
    D.pt = ev.timeStamp;
    F.tgt = Math.max(0, Math.min(F.L.max, D.base - d));
    F.ease = EASE_DRAG;
    kick();
  }

  function onUp(ev) {
    if (ev.pointerId !== D.id) return;
    D.id = null;
    if (!D.drag) return;
    D.endT = ev.timeStamp;
    F.tgt = flickTarget(F.tgt, D.vel, ev.timeStamp - D.pt, F.L.max);
    F.ease = EASE;
    kick();
  }

  function onClick(ev) {
    if (ev.timeStamp - D.endT < 350) return; // the click that ends a drag is not a choice
    if (ev.target.closest('.fx-close')) { close(); return; }
    const t = ev.target.closest('.fx-th');
    if (t) { goTo(Number(t.dataset.t)); return; }
    // Clicking the main photo stays open; clicking anywhere outside it closes the gallery.
    if (ev.target.closest('.fx-fig img')) return;
    close();
  }

  function onKey(ev) {
    if (dom.root.hidden) return;
    const k = ev.key;
    if (k === 'Escape') close();
    else if (k === 'ArrowLeft' || k === 'ArrowUp') goTo(nearest(F.L.items, F.tgt) - 1);
    else if (k === 'ArrowRight' || k === 'ArrowDown') goTo(nearest(F.L.items, F.tgt) + 1);
    else return;
    // Handled here: the page behind must not also act (Escape would leave the project).
    ev.preventDefault();
    ev.stopPropagation();
  }

  function onResize() {
    if (dom.root.hidden) return;
    const a = nearest(F.L.items, F.tgt);
    layout();
    F.active = -1;
    F.cur = F.tgt = F.L.items[a].c;
    draw();
  }

  function setInert(on) {
    for (const n of inertTargets()) n.inert = on;
  }

  function open(i, from) {
    F.from = from || null;
    dom.root.hidden = false;
    setInert(true);
    layout();
    F.active = -1;
    F.cur = F.tgt = F.L.items[Math.max(0, Math.min(photos.length - 1, i))].c;
    draw();
    dom.closeBtn.focus();
  }

  function close() {
    if (dom.root.hidden) return;
    cancelAnimationFrame(F.raf);
    F.raf = 0;
    F.last = 0;
    D.id = null;
    dom.root.hidden = true;
    setInert(false);
    if (F.from && document.contains(F.from)) F.from.focus({ preventScroll: true });
    F.from = null;
  }

  const r = dom.root;
  r.addEventListener('wheel', onWheel, { passive: false });
  r.addEventListener('pointerdown', onDown);
  r.addEventListener('pointermove', onMove);
  r.addEventListener('pointerup', onUp);
  r.addEventListener('pointercancel', onUp);
  r.addEventListener('click', onClick);
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', onResize);

  return {
    open,
    close,
    isOpen: () => !dom.root.hidden,
    debug: () => ({ active: F.active, cur: F.cur, tgt: F.tgt, max: F.L?.max ?? 0 }),
    destroy() {
      close();
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', onResize);
      r.remove();
    },
  };
}
