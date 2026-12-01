# Dynasty Academy Manager GDD Gap Review

Status review of the TypeScript/React codebase on `dynasty-academy-typescript` against [the repository GDD](Dynasty_Academy_Manager_GDD.md).

## Bugs (Resolved in Milestone 0)

- **Fixed (P1) — Saving could overwrite an unreadable save list.** `writeSavedGames()` in `src/App.jsx` now inspects raw `localStorage` before writing and aborts without overwriting if existing JSON is unreadable. Covered by `tests/e2e/hardening.spec.ts`.
- **Fixed (P2) — Average match ratings drifted as appearances accumulated.** `applyResultToSquad()` in `src/logic/matchFlow.js` now tracks `ratingSum` and rounds only for `avgRating` display. Covered by `tests/unit/matchRatings.test.ts`.
- **Fixed (P2) — Legend Mode dismissal moved to formal board reviews.** Priority 1 Phase G (`src/logic/board.ts`) only triggers dismissal when confidence falls to `<= 5` at a formal review *after* an earlier final warning, aligning the GDD review-window loop.

## Implemented Priority 1 Milestones & Remaining Future Ideas

- [x] **Priority 1 Phases A–D (Milestone 1):** Headless `Session` (`src/logic/session.ts`) & seeded RNG, offer/poaching sell-on fixes, staggered contracts, unified competition calendar (`src/logic/calendar.ts` with playable continental matches & rest-day rules), daily fitness recovery, per-match suspensions, youth contract ladder & retain/release (`src/logic/youthContracts.ts`).
- [x] **Priority 1 Phases E–G (Milestone 2):** Squad registration (`src/logic/registration.ts` — 25-player limit, 8 homegrown / 4 club-trained, U21 exempt), difficulty-calibrated academy intake realism (`src/logic/intake.ts`), board objectives & review confidence system (`src/logic/board.ts`).
- [x] **Priority 1 Phases H–I & Follow-ups (Milestone 3):** Training compensation, departed graduate appearance milestones, buy-backs, performance add-ons (`src/logic/compensation.ts`), tier-scaled wages & facility upkeep, squad cost ratio regulations, administration & relegation clauses (`src/logic/finance.ts`), free agents market (`src/logic/freeAgents.ts`), and headless multi-season runner (`src/logic/sim.ts`, `bench/sim.ts`).
- [x] **Match Night UI, SVG Charts & Priority 1 Screens (Milestone 4):** `Registration.tsx`, `BoardPanel.tsx`, `RetainReleasePanel.tsx`, `TransferClausesPanels.tsx`, `FinancialRegsCard.tsx`, 4 SVG charts (`Charts.tsx`), and Match Night dark theme (`src/App.css`).
- [ ] **Future Post-Priority-1 Enhancements:** Youth Coach tutorial/onboarding, B-team squad, custom formation editor with roles & set pieces, heatmaps, interactive club museum, split sponsorships, self-hosted fonts (`SEC-04`).
