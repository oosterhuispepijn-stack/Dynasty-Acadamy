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
| P1 | SEC-04 | Self-hosted Geist, Geist Mono, and Barlow Condensed `.woff2` fonts in `public/fonts/` (`src/index.css`) with external Google Fonts links removed and a Content-Security-Policy `<meta>` tag added to `index.html` |
| P1 | SEC-6 | `bench/sim.ts` caps `parseSeeds` at `1000` seeds |
| P1 | UI-02 | All four modals are proper dialogs (`useDialog` in `src/components/a11y.ts`): Escape closes them, focus is handled, and the close buttons are labelled |
| P1 | UI-03 | Sidebar items are real buttons with the current page marked (`aria-current="page"`) |
| P1 | UX-03 | Home asks before discarding unsaved progress, and closing the tab triggers the browser's leave-page warning |
| P1 | UX-04 | Renaming the club no longer renames other clubs, and a refused rename shows an error. On `hardening-polish`: `renamePlayerClub` uses word-boundary matching and skips enum/id/system keys |
| P1 | UX-06 | Mobile sidebar drawer (`Sidebar.tsx`) uses `useDialog` for focus trap, Escape-to-close, and focus return to Menu; `FormationPitch` slots/names and `AcademyPipeline` SVG dots support keyboard navigation; `Training` selects and `Squad`/`Academy` compare checkboxes have `aria-label`s |
| P1 | UX-07 | Transfer logic fixes in `session.ts`: `respondToAgentOffer` preserves the offer and returns clear feedback on failure; `bidOnTarget` checks window → spending block → funds; `respondToOffer` enforces the 11-player minimum for non-release-clause bids |
| P1 | UX-08 | `App.tsx` adds a topbar Season/Week/Day badge, hides the `play-match` Done state while `dueUnplayedFixture` is unplayed, shows inline disabled hints for `Advance Day`, adds an optional `advisoryTasks` setting (`Settings.tsx`), keeps unresolved Inbox decisions counted, surfaces inbox action feedback (`Inbox.tsx`), adds `story`/`promise`/`scouting` Inbox filters, adds inline 2-click confirm for quick sales and staff release, fixes `Matchday.tsx` Play Match button contrast & responsive report grid, updates `LiveMatch.tsx` player dot/momentum contrast against the white ball, raises `--paper-faint` contrast and softens `button:disabled`, removes the dev-only "Still Missing" card from `Competitions.tsx`, adds multi-season years to `getDateForWeekAndDay`, fixes `Dashboard.tsx` cup/away fixture labels, adds position filters/search/sorting & dynamic potential to `Squad.tsx`, enriches `SaveSummary` with `leaguePosition` & `managerRep`, and converts inline grids to responsive CSS classes across `PlayerModal`, `LiveMatch`, `Tactics`, `Analytics`, `YouthCompetitions`, `Competitions`, `Finances`, `Legacy`, and `StaffScreen` |
| P1 | TS-MATCHPREP | `MatchPrep` converted to a strict discriminated union (`MatchPrepLeague | MatchPrepCup | MatchPrepContinental | MatchPrepFailure`) with unnecessary `!`/`as unknown as` assertions removed in `matchFlow.ts` and `session.ts` |
| P1 | PERF-BUNDLE | Secondary screens and modals are code-split with `React.lazy`/`Suspense` plus `vendor-react` and `vendor-map` `manualChunks` (`vite.config.ts`); main chunk dropped from `719.38 kB` to `350.68 kB` (zero >500 kB Vite warnings) |
| P1 | UX-02 | Shared fog-of-war helper (`src/logic/playerVisibility.ts`) wired across `Scouting`, `Shortlist`, `PlayerModal`, `PlayerCompareModal`, `Academy`, `Training`, `RetainReleasePanel`, `Recruitment`, `Analytics`, `Dashboard`, and `QuickSearchModal` so rough scout targets and U13/U15 prospects never leak exact ratings, potentials, elite badges, or hidden stats |
| P1 | UX-CAL-SEARCH | `CalendarModal` includes August 2026 (season start fix) plus transfer window, retain-deadline, active construction, and overseas scouting report milestones; added `Ctrl+K` / `Cmd+K` Global Quick Search palette (`QuickSearchModal.tsx`) across unlocked screens, squad, academy, shortlist, and scout reports |
| P1 | UX-LEGACY-GUIDE | Added `Club Museum` and `Manager Career` tabs (`Legacy.tsx` + `LegacyTimeline` SVG chart), `Academic Welfare` monitor (`Academy.tsx`), and lazy-loaded mode-specific `ModeGuideModal.tsx` accessible from the sidebar `Guide` button |
| P1 | CI | `tests/e2e/priority1.spec.ts` updated for the tabbed `Transfers` UI (clicking the `Loans` tab) — full Playwright E2E suite is green (35/35) |
| P2 | UI-04 | Player rows and names, plus live-match substitutions, work with Enter and Space |
| P2 | UI-05 | Form controls are labelled, and the favicon path is fixed to `/favicon.svg` |
| P2 | UX-05 | Export no longer cancels the download; the calendar opens on the current month |
| — | SEC-05 | Resolved by removing the Rust toolchain path (`rust/env.sh` is not present on `dynasty-academy-typescript`) |

## Open findings

### SEC-6 (CI permissions): Restrict GitHub Actions default token (Low)
- **Where:** `.github/workflows/ci.yml`
- **Fix:** add top-level `permissions: { contents: read }` via the GitHub web UI or a token with `workflow` scope (left unchanged on `hardening-polish` because the current OAuth token lacks `workflow` scope).
