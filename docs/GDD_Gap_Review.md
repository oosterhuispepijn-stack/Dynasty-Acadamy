# Dynasty Academy Manager GDD Gap Review

Status review of the TypeScript/React codebase on `dynasty-academy-typescript` against [the repository GDD](Dynasty_Academy_Manager_GDD.md).

## Bugs (Resolved in Milestone 0)

- **Fixed (P1) — Saving could overwrite an unreadable save list.** `writeSavedGames()` in `src/App.jsx` now inspects raw `localStorage` before writing and aborts without overwriting if existing JSON is unreadable. Covered by `tests/e2e/hardening.spec.ts`.
- **Fixed (P2) — Average match ratings drifted as appearances accumulated.** `applyResultToSquad()` in `src/logic/matchFlow.js` now tracks `ratingSum` and rounds only for `avgRating` display. Covered by `tests/unit/matchRatings.test.ts`.
- **Pending Milestone 2 (P2) — Legend Mode sacking vs. review-based dismissal.** Priority 1 Phase G moves Legend dismissal to board reviews (confidence `<= 5` after an earlier final warning).

## Missing or Partial Features (Active Migration Roadmap)

- [ ] **Priority 1 Phases A–D (Milestone 1):** Headless `Session` & seeded RNG, offer/poaching sell-on fixes, staggered contracts, unified competition calendar (with playable continental matches & rest-day rules), daily fitness recovery, per-match suspensions, youth contract ladder & retain/release.
- [ ] **Priority 1 Phases E–G (Milestone 2):** Squad registration (25-player limit, 8 homegrown / 4 club-trained, U21 exempt), difficulty-calibrated academy intake realism, board objectives & review confidence system.
- [ ] **Priority 1 Phases H–I & Follow-ups (Milestone 3):** Training compensation, departed graduate appearance milestones, buy-backs, performance add-ons, tier-scaled wages & facility upkeep, squad cost ratio regulations, administration & relegation clauses, free agents market.
- [ ] **Match Night UI, SVG Charts & Priority 1 Screens (Milestone 4):** Registration screen, Board panel, Retain/Release panel, Free Agents & Clauses cards, Regulations card, 4 SVG charts, Match Night dark theme.
- [ ] **Future Post-Priority-1 Enhancements:** Youth Coach tutorial/onboarding, B-team squad, custom formation editor with roles & set pieces, heatmaps, interactive club museum, split sponsorships, self-hosted fonts (`SEC-04`).
