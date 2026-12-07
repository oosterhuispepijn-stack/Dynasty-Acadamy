# Unfinished: review follow-ups

Items still open after the security, usability, and accessibility review of December 2026 (ported onto branch `dynasty-academy-typescript`).
Everything else from that review is fixed and covered by `tests/unit/saveCompatibility.test.js`, `tests/unit/matchRatings.test.ts`, and `tests/e2e/hardening.spec.ts`.

## Already fixed (for reference)

| Priority | ID | Fix |
|---|---|---|
| P0 | SEC-02 | Imported and stored save records are cleaned (`normalizeSaveRecord`); a bad save name or summary can no longer crash the load screen |
| P0 | UX-01 | The live match is reset on Home, load and new save, so it can't carry over into another save |
| P0 | UX-02 | The save list is re-read before every write, preserves unreadable JSON (`writeSavedGames`), and stays in sync across tabs |
| P0 | UI-01 | The home screen and calendar scroll on phones and short screens |
| P1 | SEC-01 | Vite 6.4.6 and Vitest 4.1.12; `npm audit` reports 0 vulnerabilities |
| P1 | SEC-03 | 10 MB limit on imported files; `ErrorBoundary` (`src/components/ErrorBoundary.tsx`) shows a recovery screen instead of a blank page |
| P1 | UI-02 | All four modals are proper dialogs (`useDialog` in `src/components/a11y.ts`): Escape closes them, focus is handled, and the close buttons are labelled |
| P1 | UI-03 | Sidebar items are real buttons with the current page marked (`aria-current="page"`) |
| P1 | UX-03 | Home asks before discarding unsaved progress, and closing the tab triggers the browser's leave-page warning |
| P1 | UX-04 | Renaming the club no longer renames other clubs, and a refused rename shows an error |
| P2 | UI-04 | Player rows and names, plus live-match substitutions, work with Enter and Space |
| P2 | UI-05 | Form controls are labelled, and the favicon path is fixed to `/favicon.svg` |
| P2 | UX-05 | Export no longer cancels the download; the calendar opens on the current month |
| — | SEC-05 | Resolved by removing the Rust toolchain path (`rust/env.sh` is not present on `dynasty-academy-typescript`) |

## Open findings

### SEC-04: Google Fonts is a third-party request (Low)
- **Where:** `index.html`
- **Problem:** every page load requests `fonts.googleapis.com` and `fonts.gstatic.com`. This shares
  the player's IP with Google, blocks the first render until the stylesheet arrives, and the
  fonts fall back offline.
- **Fix:** self-host Geist, Geist Mono, and Barlow Condensed `.woff2` files in `public/fonts/`,
  declare them with `@font-face` (`font-display: swap`) in `src/index.css`, and remove the `<link>` tags.
- **Effort:** about 20 minutes.

## Smaller polish

- **Mobile sidebar drawer:** it closes on Escape, but focus is not trapped inside it while open.
- **Bundle size:** the production JS bundle is ~584 kB (`dist/assets/index-*.js`); lazy-loading large screens (`LiveMatch`, `PlayerCompareModal`, `CalendarModal`) with `React.lazy` can reduce initial chunk size.
