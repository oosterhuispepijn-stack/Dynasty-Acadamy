# Unfinished: review follow-ups

Items still open after the security, usability, and accessibility review of December 2026 (ported onto branch `dynasty-academy-typescript`).
Everything else from that review is fixed and covered by `tests/unit/saveCompatibility.test.js`, `tests/unit/matchRatings.test.ts`, and `tests/e2e/hardening.spec.ts`.

## Already fixed (for reference)

| Priority | ID | Fix |
|---|---|---|
| P0 | SEC-02 | Imported and stored save records are cleaned (`normalizeSaveRecord`); a bad save name or summary can no longer crash the load screen. On `hardening-polish`: `sanitizeSaveSummary` also derives safe primitive fallbacks from `record.data`, `App.tsx` renders only normalized summary fields and runs `Session.fromSave` before persisting imports, `migrateGameState` clamps `playerTier`/`academyLevel`/`balance`, and `ErrorBoundary` adds a "Back up & reset saves" recovery action |
| P0 | UX-01 | The live match is reset on Home, load and new save, so it can't carry over into another save |
| P0 | UX-02 | The save list is re-read before every write, preserves unreadable JSON (`writeSavedGames`), and stays in sync across tabs |
| P0 | UI-01 | The home screen and calendar scroll on phones and short screens |
| P1 | SEC-01 | Vite 6.4.6, Vitest 4.1.12, and patched `semver` 6.3.2; `npm audit` reports 0 vulnerabilities |
| P1 | SEC-03 | 10 MB limit on imported files; `ErrorBoundary` (`src/components/ErrorBoundary.tsx`) shows a recovery screen instead of a blank page |
| P1 | SEC-3 | Dictionary lookups (`CUPS`, `FORMATIONS`, `PLAYING_STYLES`, `STORY_ARCHETYPES`, `PROMISE_TYPES`, `TYPE_ICONS`, `COACHING_STYLES`, `LICENCES`, `LOAN_ROLES`) use `ownLookup` (`hasOwnProperty`) and tier accesses use `getLeagueTier` clamping |
| P1 | SEC-6 | `bench/sim.ts` caps `parseSeeds` at `1000` seeds |
| P1 | UI-02 | All four modals are proper dialogs (`useDialog` in `src/components/a11y.ts`): Escape closes them, focus is handled, and the close buttons are labelled |
| P1 | UI-03 | Sidebar items are real buttons with the current page marked (`aria-current="page"`) |
| P1 | UX-03 | Home asks before discarding unsaved progress, and closing the tab triggers the browser's leave-page warning |
| P1 | UX-04 | Renaming the club no longer renames other clubs, and a refused rename shows an error. On `hardening-polish`: `renamePlayerClub` uses word-boundary matching and skips enum/id/system keys |
| P1 | UX-06 | Mobile sidebar drawer (`Sidebar.tsx`) now uses `useDialog` for focus trap, Escape-to-close, and focus return to Menu |
| P1 | UX-07 | Transfer logic fixes in `session.ts`: `respondToAgentOffer` preserves the offer and returns clear feedback on failure; `bidOnTarget` checks window → spending block → funds; `respondToOffer` enforces the 11-player minimum for non-release-clause bids |
| P1 | UX-08 | `App.tsx` adds a topbar Season/Week/Day badge, hides the `play-match` Done state while `dueUnplayedFixture` is unplayed, surfaces inbox action feedback (`Inbox.tsx`), updates `Matchday.tsx` Play Match button contrast & responsive report grid, removes the dev-only "Still Missing" card from `Competitions.tsx`, and adds multi-season years to `getDateForWeekAndDay` |
| P1 | PERF-BUNDLE | Secondary screens and modals are code-split with `React.lazy`/`Suspense` plus `vendor-react` and `vendor-map` `manualChunks` (`vite.config.ts`); main chunk dropped from `719.38 kB` to `349.40 kB` (zero >500 kB Vite warnings) |
| P1 | CI | `tests/e2e/priority1.spec.ts` updated for the tabbed `Transfers` UI (clicking the `Loans` tab) — full Playwright E2E suite is green (26/26) |
| P2 | UI-04 | Player rows and names, plus live-match substitutions, work with Enter and Space |
| P2 | UI-05 | Form controls are labelled, and the favicon path is fixed to `/favicon.svg` |
| P2 | UX-05 | Export no longer cancels the download; the calendar opens on the current month |
| — | SEC-05 | Resolved by removing the Rust toolchain path (`rust/env.sh` is not present on `dynasty-academy-typescript`) |

## Open findings

### SEC-6 (CI permissions): Restrict GitHub Actions default token (Low)
- **Where:** `.github/workflows/ci.yml`
- **Fix:** add top-level `permissions: { contents: read }` via the GitHub web UI or a token with `workflow` scope (left unchanged on `hardening-polish` because the current OAuth token lacks `workflow` scope).

### SEC-04: Google Fonts is a third-party request (Low)
- **Where:** `index.html`
- **Problem:** every page load requests `fonts.googleapis.com` and `fonts.gstatic.com`. This shares
  the player's IP with Google, blocks the first render until the stylesheet arrives, and the
  fonts fall back offline.
- **Fix:** self-host Geist, Geist Mono, and Barlow Condensed `.woff2` files in `public/fonts/`,
  declare them with `@font-face` (`font-display: swap`) in `src/index.css`, and remove the `<link>` tags.
- **Effort:** about 20 minutes.
