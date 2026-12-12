/**
 * Wall media — lazy pictures and clips.
 *
 * A tile gets its picture only once it comes within about a screen of the
 * viewport, and keeps it after that. A film tile also gets its Mux clip, but
 * only while it is on screen, and at most MAX_PLAYING clips play at once; a
 * clip that leaves the screen is torn down so the browser frees the stream.
 *
 * HLS goes through hls.js wherever it runs (Media Source), and natively
 * only where it doesn't (older iOS Safari).
 */

// hls.js is about half the size of the rest of the site, so it loads on the
// first clip, not with the page: the posters paint without waiting for it.
let hlsModule = null;
const loadHls = () => {
  hlsModule ??= import('hls.js').then((m) => m.default);
  return hlsModule;
};
// Detect WebKit/Safari so we prefer Apple's hardware-accelerated native HLS
// (AVFoundation) over JavaScript hls.js ManagedMediaSource, and keep concurrent
// decoders lighter on WebKit.
const isWebKit = () =>
  typeof navigator !== 'undefined'
  && /AppleWebKit/i.test(navigator.userAgent)
  && !/Chrome|Chromium|CriOS|FxiOS|Edg|OPR/i.test(navigator.userAgent);

// What Hls.isSupported() checks, readable before the library has loaded.
const canUseMediaSource = () =>
  typeof window !== 'undefined' && Boolean(window.MediaSource || window.ManagedMediaSource);

export const MAX_PLAYING = 3;

const MUX_STREAM_RE = /stream\.mux\.com\/([^.?/]+)\.m3u8/i;

/** Lightweight Mux animated WebP loop for the 4×3 film contact sheet. */
export function animatedPreviewUrl(streamUrl, { width = 360, fps = 12, start = 0, end = 4 } = {}) {
  if (!streamUrl) return '';
  const m = String(streamUrl).match(MUX_STREAM_RE);
  if (!m) return '';
  return `https://image.mux.com/${m[1]}/animated.webp?width=${width}&fps=${fps}&start=${start}&end=${end}`;
}

/** Cap wall film preview streams to 480p (showreel & project pages keep full resolution). */
export function wallStreamUrl(streamUrl, maxResolution = '480p') {
  if (!streamUrl || !maxResolution) return streamUrl || '';
  if (!MUX_STREAM_RE.test(String(streamUrl))) return streamUrl;
  try {
    const u = new URL(streamUrl);
    if (!u.searchParams.has('max_resolution')) u.searchParams.set('max_resolution', maxResolution);
    return u.toString();
  } catch {
    return streamUrl;
  }
}

/** Ask the image CDN for a picture about as wide as it is drawn. */
export function sizedImageUrl(src, cssWidth, dpr = 1) {
  if (!src) return '';
  const want = Math.min(2000, Math.ceil((cssWidth * Math.min(dpr, 2)) / 100) * 100);
  try {
    const u = new URL(src, 'https://x.invalid');
    if (u.hostname === 'cdn.sanity.io') {
      u.searchParams.set('w', String(want));
      u.searchParams.set('auto', 'format');
      u.searchParams.set('q', '80');
      return u.toString();
    }
    if (u.hostname === 'image.mux.com') {
      u.searchParams.set('width', String(want));
      return u.toString();
    }
  } catch (err) {
    console.warn('[wall] could not size image url', src, err);
  }
  return src;
}

/**
 * Start a muted looping clip in `video`. Calls `onPlaying` once frames are
 * actually showing, so the poster is only covered by a moving picture.
 * Returns a function that stops it, or null if this browser cannot play HLS.
 */
export function startClip(video, streamUrl, onPlaying) {
  let hls = null;
  let stopped = false;
  const play = () => {
    if (stopped) return;
    const p = video.play();
    if (p?.catch) p.catch(() => { /* autoplay refused: the poster stays */ });
  };
  // On Safari/WebKit, prefer native hardware-accelerated HLS (AVFoundation)
  // over JS hls.js ManagedMediaSource — dramatically smoother during scroll.
  // On Chromium/Firefox, use hls.js first (some Chromium builds answer "maybe"
  // to the HLS MIME type without actually playing it).
  const preferNative = isWebKit() && video.canPlayType('application/vnd.apple.mpegurl');
  if (preferNative) {
    video.src = streamUrl;
    play();
  } else if (canUseMediaSource()) {
    loadHls()
      .then((Hls) => {
        if (stopped) return;
        if (!Hls.isSupported()) throw new Error('hls.js reports no Media Source support');
        // Small buffer: these are silent loops, not the full film.
        hls = new Hls({ capLevelToPlayerSize: true, maxBufferLength: 10 });
        hls.loadSource(streamUrl);
        hls.attachMedia(video);
        play();
      })
      .catch((err) => console.warn('[media] clip could not start, the poster stays', err));
  } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
    video.src = streamUrl;
    play();
  } else {
    return null;
  }
  video.addEventListener('playing', onPlaying, { once: true });
  return () => {
    stopped = true;
    video.removeEventListener('playing', onPlaying);
    video.pause();
    if (hls) hls.destroy();
    video.removeAttribute('src');
    video.load();
  };
}

/**
 * One manager per wall. `update` is called every frame for every tile with
 * whether the tile is near (within a screen) and on screen.
 */
export function createMediaManager({ dpr = 1, reduceMotion = false } = {}) {
  let playing = 0;
  const maxPlaying = isWebKit() ? 2 : MAX_PLAYING;

  /**
   * near: within about a screen (load the picture).
   * onScreen: visible now (start the clip).
   * drawn: still inside the drawn band around the screen. A clip only stops
   * once its tile leaves that band, so the cursor drift nudging a tile past
   * the edge does not restart it.
   * sheetPreview: show the lightweight Mux animated WebP loop inside the 4×3 contact sheet.
   */
  function update(tile, near, onScreen, drawn, sheetPreview = false) {
    if (near && !tile.imgSet) {
      tile.imgSet = true;
      tile.img.src = sizedImageUrl(tile.data.src || tile.data.poster, tile.layoutW, dpr);
    }
    if (!tile.video || reduceMotion || !tile.data.stream) return;

    // Lightweight animated WebP loop while the film sits in the 4×3 contact sheet.
    const wantPreview = Boolean(sheetPreview && drawn && tile.item.kind !== 'reel');
    if (wantPreview) {
      if (!tile.previewEl) {
        const previewSrc = animatedPreviewUrl(tile.data.stream);
        if (previewSrc) {
          const pImg = document.createElement('img');
          pImg.className = 'wall-tile-preview';
          pImg.alt = '';
          pImg.decoding = 'async';
          pImg.draggable = false;
          pImg.addEventListener('load', () => pImg.classList.add('is-ready'), { once: true });
          pImg.src = previewSrc;
          tile.el.insertBefore(pImg, tile.video);
          tile.previewEl = pImg;
          tile.previewOn = true;
        }
      } else if (!tile.previewOn) {
        tile.previewOn = true;
        tile.previewEl.style.display = '';
      }
    } else if (tile.previewEl && tile.previewOn) {
      tile.previewOn = false;
      tile.previewEl.style.display = 'none';
    }

    if (tile.clipUnsupported) return;
    if (onScreen && !tile.stopClip && playing < maxPlaying) {
      const url = tile.item.kind === 'reel' ? tile.data.stream : wallStreamUrl(tile.data.stream);
      const stopClip = startClip(tile.video, url, () => tile.el.classList.add('is-playing'));
      if (!stopClip) {
        tile.clipUnsupported = true;
        return;
      }
      tile.stopClip = stopClip;
      playing++;
    } else if (!drawn && tile.stopClip) {
      stop(tile);
    }
  }

  function stop(tile) {
    if (!tile.stopClip) return;
    tile.stopClip();
    tile.stopClip = null;
    tile.el.classList.remove('is-playing');
    playing--;
  }

  return { update, stop, playingCount: () => playing };
}
