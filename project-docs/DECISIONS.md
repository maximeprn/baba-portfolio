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
