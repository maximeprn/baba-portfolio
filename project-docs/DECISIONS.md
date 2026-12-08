# Decisions

## 2026-12-08 — S1 content model (branch `feat/s1-project-content-model`)

- **Wall order = hand-ordered mixed list in the CMS** (`wall` singleton, weak refs to film + photoProject).
  Why: Basile curates the wall; one list beats two `orderRank`s. Rejected: interleave by date only, or a per-document rank number.
  Note: open question 1 in the rebuild plan was not answered explicitly — this is the plan's recommendation.
- **Projects not in the wall list follow newest first** (ties: Studio order, films first; no year → last).
  Why: new projects appear without editing the list. Rejected: hiding unlisted projects (silent content loss).
- **Weak references in the wall.** Why: deleting or unpublishing a project must not be blocked by the wall. The builder skips unknown/hidden/duplicate ids with a dev warning.
- **Clients as documents (`client` + `clientRef`), old `client` string kept as fallback.** Why: one spelling per client, no data loss. Open question 2 was not answered explicitly — plan's recommendation.
  Rejected: rewriting the string field in place (loses data, needs a migration script against production).
- **Client equal to the title is dropped** (case-insensitive). Why: every photo project currently stores its title as client; showing "Veja — Veja" is noise.
- **Slug unique across film + photoProject** (custom `isUnique`), plus builder suffixes `-film` / `-photos` / `-2` for clashes and reserved slugs. Why: one flat URL space `/slug`. Belt and braces because old docs predate the check.
- **Builder lives in `src/utils/projects.js`**, not `src/content/`. Why: `.gitignore` has a bare `content/` rule.
- **Unit tests with `node --test` in `tests/unit/*.unit.mjs`.** Why: no new dependency; the suffix keeps Playwright from picking them up.
- **Work moved to `~/claude-projects/baba-portfolio`** (fresh clone). Why: `~/Documents/BABA` is iCloud-synced, files are dataless and `git status` hangs. The iCloud copy was diffed first: identical, no unsaved work.
- **Nothing written to Sanity.** Schema only; Basile fills Wall order and Clients in the Studio.
- **Advisor consult before calling S1 done.** Added two read-only checks: no raw slug clashes in production (39 docs, 0 clashes) and the `isUnique` GROQ returns true/false as expected against the live dataset.
- **Playwright run notes.** Chromium only, via an `executablePath` override (pinned Playwright wants build 1200, 1254 installed). Full run 73/73 on rerun; the lightbox test (`featured-photo-cards.spec.js:130`) failed once and passes alone on both main and this branch, so it is flaky, not a regression. Firefox and webkit not run.

## 2026-12-08 — S4 wall + S5 centre title (branch `feat/s4-wall`, off S1)

- **Wall lives at `/wall` until the switch-over**; `/` stays the live Films page and its tests untouched. `wall` added to `RESERVED_SLUGS`. Rejected: replacing `/` now (breaks live tests and contradicts S11).
- **Ported the approved mockup verbatim** (layout, scroll ease 0.1, drift 0.032/0.015, weight 0.42→1 over 0.4 vw, hover 1.04). Why: the motion was tuned with the user in earlier rounds.
- **Title switches at once, no fade.** The S5 card said "short text transition"; the later confirmed row said no fade. Confirmed row wins. Screen readers get a separate live region that updates after 600 ms of stillness.
- **Small line**: client · Film/Photo · year, falling back to category ("Photo · Editorial") because photo clients are empty today.
- **Going up stops at the start of each lap**, where the showreel goes in S3.
- **Plain DOM engine, React only mounts it.** Why: 127 tiles per frame through React state would stutter. Files split to stay under the size limits.
- **Lazy media**: picture set once within a screen, never unset; clips only on screen, max 3, torn down off screen. Images sized through the CDN (`w`, `auto=format`).
- **Tile clicks are inert** until the project page (S8). The fixed bars, loader, reel, switch and Index are later specs.
- S4 and S5 are one commit: the title copies live inside the tiles, so the two don't split cleanly.
- Advisor consulted before building. Test note: `/photos` has its own smooth scroll that takes the wheel on desktop, so the leave-the-wall test compares against a fresh `/photos` load.
- Second advisor consult before the pause: clip fade now waits for the video's `playing` event, clips stop only when the tile leaves the drawn band (no restart from cursor drift), and browsers without HLS don't use up a play slot. Black frames seen in photo tiles are inside the image files (checked on the CDN).

## 2026-12-08 — S3 showreel opening
- **Decision:** the wall opens on the film showreel full screen with the bio over it in white; scrolling closes it into the centred reel tile, pushing up at the top reopens it. A half-way push settles to the nearer state after 180 ms.
- **Why:** matches the approved mockup; the top of the wall shows the bio (from `heroOverlay`), the centre title stays empty while the reel sits in the middle.
- **Photo reel:** hard cuts every 0.5–2 s between hero photos, only in the Photo view, off under reduced motion, next photo loaded before the cut.
- **Saved state:** closing the showreel and the scroll position are kept for the session, so coming back from a project lands in the same place.
- **Test switch:** `/wall?skipIntro=1` opens with the showreel closed and no loader, nothing saved.
- **Rejected:** fading the title text (the mockup review confirmed instant switches); a sound button on the photo reel (it has no sound).

## 2026-12-08 — S2 loader
- **Decision:** the mockup's intro (stack wiped in, cards dealt to their places, rest of the wall fading in nearest first, showreel growing to full screen) runs on the wall's real tiles, so nothing is swapped at the end.
- **Length:** the stack is capped (10 cards desktop, 6 phone, spread over the wall order) and the whole timeline is scaled to a budget: 2.9 s desktop, 1.9 s phone (unit-tested). With all 22 photo projects the mockup timings would run about 5 s.
- **Once per session:** marked as played when it ends, not when it starts, because React's dev double mount would otherwise mark it before it runs.
- **Skippable:** any wheel, key, touch, click or resize ends it on the open showreel.
- **Reduced motion:** no stack or deal; the wall fades in on the open showreel.
- **Rejected:** a separate overlay of cloned cards (needs a hand-over to the real tiles at the end, which shows as a flicker).

## 2026-12-08 — S8 project page
- **Decision:** split page from the mockups for both photo and film projects at `/:slug`: text pinned left, cover then two staggered columns (photos) or the film (silent Mux loop, click for Vimeo with sound) on the right, next project at the bottom. Header "Basile Deschamps / Close", white where a picture is behind it.
- **Routing:** the live pages moved under one layout route (`/`, `/photos`, `*`), with `/:slug` as a sibling, so `/photos` still outranks the project route. Unknown slugs show the 404 inside the site Layout.
- **Morph:** the clicked tile's picture grows into the page's first picture (FLIP, 1200 ms, `cubic-bezier(0.4,0,0.2,1)`, same as the live photo cards). Passed through router state, read once and cleared from the history entry, so reload and Back do not replay it.
- **Close / Escape:** go to the wall (`WALL_PATH`), never one step back, so a chain of Next project clicks cannot trap you. The wall returns to the saved place and title.
- **HLS:** hls.js is now tried before native HLS in the wall's clip player; a Chromium build answered "maybe" to native HLS and then failed with error 4. The live site's FeaturedFilmCard still checks native first (not touched).
- **Rejected:** going back one history step on Close; a top-level `/:slug` next to the `/*` splat.

## 2026-12-08 — S13 focus gallery
- **Decision:** ported the mockup's focus gallery as plain DOM over the project page: strip down the left (desktop) or along the bottom (phone), bulging thumbnails, the centre photo shown large with a hard cut. Confirmed values kept: strip ease 0.075, wheel gain 0.8, bulge ease 0.16, drag ease 0.2, bulge 64 px over 280 px (phone 24 over 220), no snap, hard stop at both ends; a finger landing on a gliding strip stops it.
- **Keys:** arrows step one photo; Escape closes the gallery only (handled in the capture phase so the page's own Escape does not also leave the project). Focus goes to Back on open and back to the clicked photo on close; the page behind is `inert` while open.
- **Neighbours preloaded** so the cut does not wait for the next photo to download.
- **Rejected:** a React-state version (one re-render per frame would stutter).

## 2026-12-08 — S12 bars, S6 switch, S7 Index
- **Bars:** Wall / Index top left, All / Film / Photo top right, phone and email bottom left (from `heroOverlay`). React draws them into a `display: contents` node that the engine places inside the stage, so the black copy sits under the tiles and the white copy over them; the engine clips the white copy to the visible tiles under each bar every frame. Only the black copy is focusable; both take clicks.
- **Switch:** tiles ease to their new places, filtered-out tiles fade; a switch lands on that view's showreel (film reel for All/Film, photo reel for Photo). Kept in the saved state.
- **Index:** a table of the current filter, sortable by Client and Year (no-year rows last), hover peek image with a mouse. The wall takes no input while it is open; Escape closes it.
- **Conflict resolved — Index row click:** the wall mockup sent a row back to that project on the wall; the confirmed plan row says rows open the project. Followed the plan: a row opens the project page.
- **Conflict resolved — top of the wall:** the mockup shows the bio (which already names Basile), not a separate name; kept the bio.
- **Known gap:** while the showreel is open, a keyboard focus ring on a bar button sits under the reel (the white copy over it has no ring). Worth a look in review.
- **Rejected:** bars outside the stage (they could not sit between tiles in the stacking order); saving the Index view in session state.

## 2026-12-08 — S9 phone
- **Decision:** on a phone (narrow and no hover) the wall's film tiles stay as posters; only the showreel plays. A tap opens the project, where the film plays. A touch drag never opens a tile.
- **Conflict resolved — "posters until tapped":** the wall mockup autoplays clips on phones too; followed the plan (data and battery on mobile networks).
- **Thumb reach:** All / Film / Photo move to the bottom right on phones, contact steps down to 14 px beside it so the two never overlap at 375 px; the showreel's sound button moves to the top right. Two photo columns, loader under 2 s (S2), project page and gallery use their phone layouts from the mockups.

## 2026-12-08 — S10: speed, access, search

- **Decision:** each project gets a static `dist/<slug>/index.html` written after `vite build` by `scripts/project-pages.mjs` (also `postbuild`), a copy of the built index.html with that project's title, text, canonical link, og/twitter tags and a 1200px share image. The same pure helper (`src/utils/projectSeo.js`) feeds the runtime `<Helmet>` tags. `dist/sitemap.xml` is regenerated with `/`, `/photos` and every project.
  - **Why:** link previews and crawlers don't run JS; prerendering React was rejected as too heavy for this step.
  - **Open:** whether Vercel serves `/slug` from `slug/index.html` without a trailing slash is unverified (`vite preview` only does it with the slash). If not, the SPA rewrite still serves the page, just with site-wide tags. Check on the first preview; fallback is `cleanUrls` + `dist/<slug>.html` (site-wide effect, so not done blind).
  - `/photos` leaves the sitemap at S11.
- **Decision:** the wall's `startClip` loads hls.js on the first clip (dynamic import) instead of with the page.
  - **Rejected:** lazy-loading the live Films/Photos pages too. It cut the entry chunk from 260 KB to 82 KB gzip but broke the live home's smooth scroll (the scroller measured before content arrived; homepage scroll test failed and 4 card tests skipped). Reverted. The live pages, and hls.js with them, stay in the entry until S11 replaces `/`.
- **Decision:** the wall's h1, stage and Index sit inside `<main>` (stage is fixed, so no layout change).
- **Measured (local `vite preview`, unthrottled, Chromium):** wall FCP ~0.25 s, LCP ~0.9 s, CLS 0, 266 KB gzip JS; project page FCP/LCP ~0.14 s. Not representative of a phone on 4G; re-measure on the preview URL.
