# TypeScript Migration & Feature Parity Progress

Branch: `dynasty-academy-typescript` (branched from `f0adb24`).
Goal: Port all features from `origin/main` (security/a11y/bugfix hardening, Priority 1 Phases A–I + Follow-ups, Match Night dark UI + 4 SVG charts) into the React + Vite app using **incremental strict TypeScript** (`.ts`/`.tsx` for all new modules/types/UI/tests, preserving existing untouched `.js`/`.jsx` files and full V8 execution speed).

## Milestones

- [x] **Milestone 0:** TypeScript toolchain (`tsc --noEmit`, erasable syntax), Vite 6 / Vitest 4 alignment (`0` audit vulnerabilities), `4fb8e40` + `e312952` hardening & bug fixes (`ErrorBoundary.tsx`, `a11y.ts`, `saveCompatibility.js`, `matchFlow.js`, `youth.js`, `player.js` U19 starting squad, `App.jsx`, modals/sidebar/screens, `matchRatings.test.ts`, `hardening.spec.ts`).
- [x] **Milestone 1:** TS domain types (`src/types/game.ts`), Priority 1 Engine Phases A–D (`rules.ts`, `calendar.ts`, `youthContracts.ts`, `session.ts`) + `session`, `phaseB`, `phaseC`, `phaseD` unit suites.
- [x] **Milestone 2:** Priority 1 Engine Phases E–G (`registration.ts`, `intake.ts`, `board.ts`) + `phaseE`, `phaseF`, `phaseG` unit suites (`12` test files / `189` tests passing).
- [x] **Milestone 3:** Priority 1 Engine Phases H–I, Follow-ups, & Headless `sim` (`compensation.ts`, `finance.ts`, `freeAgents.ts`, `sim.ts`, `bench/sim.ts`, `phaseH`/`phaseI`/`followups` unit suites, `15` test files / `213` tests passing, `0` admin seasons across 240 simulated seasons).
- [x] **Milestone 4:** Match Night Dark UI, 4 SVG Charts, & Priority 1 UI screens/panels (`App.css`, `uiHelpers.ts`, `Charts.tsx`, `Registration.tsx`, `BoardPanel.tsx`, `RetainReleasePanel.tsx`, `TransferClausesPanels.tsx`, `FinancialRegsCard.tsx`, `App.jsx` wired through `Session`, updated `Sidebar`/`Dashboard`/`Academy`/`Transfers`/`Finances`/`League`/`Analytics`/`CalendarModal`/`Squad`/`PlayerModal`/`Contracts`, Playwright `tests/e2e/priority1.spec.ts`; `21/21` E2E tests and `15` unit files / `213` unit tests passing, `0` TS errors).
- [x] **Milestone 5:** Root `README.md`, updated `.agents/AGENTS.md`, `.github/workflows/ci.yml`, full `docs/` reconciliation, and final verification gate passed (`0` TS errors, Vite build `1.46s`, `15` unit files / `213` unit tests passed, `21/21` Playwright E2E tests passed, `0` npm audit vulnerabilities).
- [x] **Milestone 6 (Full 100% TypeScript Migration, branch `full-typescript-migration` off `chart-readability` `f2a0f7b`):** Migrated all remaining **68** JS/JSX/MJS source/test/bench/config files (`src/logic/*.js`: 26, `src/components/*.jsx`: 32, `src/App.jsx` & `src/main.jsx`: 2, `tests/unit/*.test.js`: 4, `tests/e2e/smoke.spec.js`: 1, `bench/simulate.mjs`: 1, `vite.config.js` & `playwright.config.js`: 2) to strict erasable TypeScript (`.ts`/`.tsx`). Kept `bench/ext-hook.mjs` as `.mjs` (Node `--import` loader hook). Updated `index.html` (`/src/main.tsx`), `package.json` (`bench` -> `bench/simulate.ts`), `.agents/AGENTS.md`, and tightened `tsconfig.json` (`"allowJs": false`, removed `"checkJs": false`, included `vite.config.ts` and `playwright.config.ts`). Zero `.js`/`.jsx` files remain outside `node_modules/` and `dist/`. Restored `resolveRestrictedModeDecisions` setting `world.sponsorOffers = null` in `src/logic/engine.ts` after Colab tests caught an `undefined` vs `null` mismatch.

## Benchmark Baseline (V8 Native JS/TS)

- **Milestone 0 (`f0adb24` + hardening):** `seasons 20: 497 ms | matches 100: 63 ms` (~24.9 ms/season, ~0.63 ms/match).
- **Milestone 1 (`Phases A–D`):** `seasons 20: 472 ms | matches 100: 63 ms` (~23.6 ms/season, ~0.63 ms/match).
- **Milestone 2 (`Phases E–G`):** `seasons 20: 458 ms | matches 100: 64 ms` (~22.9 ms/season, ~0.64 ms/match).
- **Milestone 3 (`Phases H–I + sim`):** `seasons 20: 472 ms | matches 100: 66 ms` (~23.6 ms/season, ~0.66 ms/match); `dynasty / football-genius` 6x20s = `9.0s` (`0` admin seasons, `0` clashes, `0` unplayed); `founder / academy-director` 6x20s = `7.9s` (`0` admin seasons, `0` clashes, `0` unplayed).
- **Milestone 5 (Final TypeScript App + UI):** `seasons 20: 473 ms | matches 100: 64 ms` (~23.7 ms/season, ~0.64 ms/match); `dynasty / football-genius` 6x20s (`120` seasons) = `10.4s` (`0` errors, `0` sackings, `0` unplayed of `4,080` league fixtures, `0` rest-day clashes, `0` administration seasons).
- **Milestone 6 (100% TypeScript, Colab CPU VM `Node v22.23.5`):**
  - `npm run typecheck`: `0` errors (local + Colab, `"strict": true`, `"allowJs": false`, `"erasableSyntaxOnly": true`).
  - `npm run build`: exit `0` (local `6.76s`, Colab `5.03s`).
  - `npm test`: `20/20` test files / `261/261` tests passed on Colab (`phaseB` ran with `--testTimeout=90000`, `phaseC.test.ts:27` ran with temporary `120s` timeout override due to Colab 2-vCPU speed — `35.9s` vs hardcoded `30s`).
  - `npm run bench -- 20 100`: `seasons 20: 2546 ms | matches 100: 285 ms (122 goals) | balance 83408528` (Colab 2-vCPU container).
  - `npm run sim -- --seasons 20 --seeds 1-6 --mode dynasty --difficulty football-genius`: `120` seasons in `31.5s`, `0` errors, `0` sackings, `0` unplayed of `4,080` league fixtures, `396` cup ties, `0` rest-day clashes, `0` overdue, `0` administration seasons.
  - `CI=1 npm run test:e2e`: `23/24` passed on Colab Chromium; the 1 failure (`priority1.spec.ts:58`, expecting heading `'Loans (17+ academy players)'`) is a pre-existing mismatch from upstream `chart-readability` (`f2a0f7b`), where `Transfers` was redesigned into tabs (`Loans` tab).
