# Unfinished: review follow-ups

Items still open after the security, usability and accessibility review of December 2026.
Everything else from that review is fixed and covered by `tests/unit/saveCompatibility.test.js`
and `tests/e2e/hardening.spec.js`.

## Already fixed (for reference)

| Priority | ID | Fix |
|---|---|---|
| P0 | SEC-02 | Imported and stored save records are cleaned (`normalizeSaveRecord`); a bad save name or summary can no longer crash the load screen |
| P0 | UX-01 | The live match is reset on Home, load and new save, so it can't carry over into another save |
| P0 | UX-02 | The save list is re-read before every write and stays in sync across tabs |
| P0 | UI-01 | The home screen and calendar scroll on phones and short screens |
| P1 | SEC-01 | vite 6.4.6 and vitest 4.1.12; `npm audit` reports 0 vulnerabilities |
| P1 | SEC-03 | 10 MB limit on imported files; `ErrorBoundary` shows a recovery screen instead of a blank page |
| P1 | UI-02 | All four modals are proper dialogs: Escape closes them, focus is handled, and the close buttons are labelled |
| P1 | UI-03 | Sidebar items are real buttons with the current page marked |
| P1 | UX-03 | Home asks before discarding unsaved progress, and closing the tab triggers the browser's leave-page warning |
| P1 | UX-04 | Renaming the club no longer renames other clubs, and a refused rename shows an error |
| P2 | UI-04 | 19 player rows and names, plus live-match substitutions, work with Enter and Space |
| P2 | UI-05 | 8 form controls are labelled, and the favicon path is fixed |
| P2 | UX-05 | Export no longer cancels the download; the calendar opens on the current month |

## Open findings

### SEC-04: Google Fonts is a third-party request (Low)
- **Where:** `index.html:9-14`
- **Problem:** every page load requests `fonts.googleapis.com` and `fonts.gstatic.com`. This shares
  the player's IP with Google, blocks the first render until the stylesheet arrives, and the
  fonts fall back offline.
- **Fix:** self-host Archivo, Hanken Grotesk and Spline Sans Mono. Put the `.woff2` files in
  `public/fonts/`, declare them with `@font-face` (`font-display: swap`) in `src/index.css`, and
  remove the three `<link>` tags.
- **Effort:** about 20 minutes.

### SEC-05: Local Windows path committed in `rust/env.sh` (Low)
- **Where:** `rust/env.sh:5`
- **Problem:** the WinLibs path is hard-coded under `C:/Users/<username>/AppData/Local/...`. This
  exposes the local username and breaks the script on any other machine.
- **Fix:** build the path from `$LOCALAPPDATA` (via `cygpath -u "$LOCALAPPDATA"`), or read it
  from an environment variable with the current path as the fallback.
- **Effort:** about 10 minutes.

## Smaller polish (not in the findings table)

- **Mobile sidebar drawer:** it closes on Escape, but focus is not kept inside it while it is
  open. The fix is to reuse `useDialog` from `src/components/a11y.js` on the drawer when
  `mobileOpen` is true.
- **Clickable table rows:** player rows (`<tr>` with `activateProps`) are focusable and contain
  buttons and checkboxes. This works, but a cleaner pattern is to put a real `<button>` on the
  player name and leave the row itself unfocusable.
- **Bundle size:** the production JS bundle is about 500 kB, which triggers Vite's chunk-size
  warning. Lazy-load the large screens (`LiveMatch`, `PlayerCompareModal`, `CalendarModal`) with
  `React.lazy`.

## Housekeeping

- The review changes and the earlier `vite.config.js` change are not committed yet.
- A stray Vite dev server from the layout probe may still be listening on port 5199. Close it
  with `npx kill-port 5199` or from Task Manager.
