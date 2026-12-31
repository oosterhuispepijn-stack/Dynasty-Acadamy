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

## Performance Optimization (`perf-10x`, branched off `main` `558490e`)

Pure TypeScript / V8 optimizations + `worker_threads` persistent worker pool (zero WASM/native modules, zero save-schema changes, `"allowJs": false`, `"strict": true`, `"erasableSyntaxOnly": true`).

### Test Environment (Colab High-RAM VM `dynasty-perf`, terminated after run)

- CPU: `Intel(R) Xeon(R) CPU @ 2.20GHz` (4 physical cores / 8 logical vCPUs)
- RAM: `50 GiB`
- Runtime: `Node v22.23.5`, `npm 11.21.3`

### Before (`558490e`) vs After (Pass 2, `perf-10x`)

| Benchmark | Before (`558490e`) | Pass 1 | Pass 2 (Final) | Speedup vs Before |
|---|---:|---:|---:|---:|
| `bench 20 100` — seasons | `1233 ms` | `699 ms` | **`614 ms`** | **2.01×** |
| `bench 20 100` — matches | `156 ms` | `77 ms` | **`52 ms`** | **3.00×** |
| `bench 20 400` — seasons | `1154 ms` | `684 ms` | **`614 ms`** | **1.88×** |
| `bench 20 400` — matches | `587 ms` | `221 ms` | **`148 ms`** | **3.97×** |
| `sim` 6 seeds × 20s (single-thread) | `22.9s` | `7.69s` | **`6.79s`** | **3.37×** |
| `sim` 6 seeds × 20s (parallel, 6 workers) | `22.9s` | `3.57s` | **`3.22s`** | **7.11×** |
| `sim` 12 seeds × 20s (single-thread / 4 workers / 6 workers) | — | — | `12.61s` / **`5.40s`** / `5.54s` | **2.34×** parallel over ST (~8.5× est. vs Before) |
| `npm test` (20 files / 261 tests) | `47.06s` (1 timeout) | `15.79s` | **`14.14s`** (261/261) | **3.33×** |
| `phaseC.test.ts:27` (50×2s run) | `31.65s` (TIMEOUT) | `10.88s` | **`9.84s`** | **3.22×** |

Worker-count sweep on `sim` 6 seeds × 20s (`dynasty`, `football-genius`):
- Single-thread: `6.79s` | 2 workers: `3.95s` (5.80×) | 3 workers: `3.24s` (7.07×) | 4 workers: `3.76s` (6.09×) | 6 workers: **`3.22s`** (7.11×).

### Determinism Verification

- `bench 20 100`: `122 goals | balance 83408528` (exact match).
- `bench 20 400`: `451 goals | balance 83408528` (exact match).
- `sim` 6 seeds × 20s (`--single-thread` and 2/3/4/6 workers): `120` seasons, `0` errors/sackings/unplayed/clashes/overdue/admin, `4080` league fixtures, `396` cup ties, `1` `<11` day, `600` intake `76.0% / 47.0% / 7.3% / 1.0%`, and all 4 tier summary rows match Before verbatim.
- `sim` 12 seeds × 20s (single-thread, 4 workers, 6 workers): identical `240` seasons, `8160` fixtures, `825` cup ties, `9` `<11` days, `1200` intake `78.3% / 48.1% / 6.2% / 0.7%`, and identical T1–T4 rows.
- Local & Colab `npm run typecheck` (exit `0`), `npm run build` (exit `0`), Colab `npm test` (`20/20` files, `261/261` passed).

### Key Optimizations

- `src/logic/player.ts`: Precomputed position weight objects/entries/top-5 attributes & sets, memoized DNA attributes, zero-spread fast path in `withExtendedAttributes`, direct loops in `generateAttributes` & `calculatePlayerRating`, preserved exact `rand()` short-circuit order in `developPlayerAttributes`.
- `src/logic/staff.ts`: Precomputed role weight entries, zero-allocation loops in `calculateStaffRating`/`staffSystemAbility`/`staffTraitBonus`/`allClubStaff`, fast-path check in `migrateStaffMember`.
- `src/logic/calendar.ts`: Inlined player-team checks in `rawFixtures`, indexed loops in `rests`/`resolveRest`, hoisted medical recovery and lazy `out` array allocation in `recoverClubDaily`.
- `src/logic/session.ts`: Keyed `playerFixtures()` memoization cache on `club.id`, `club.name`, `club.leagueName`, `world.cups`, `world.cupDays`, `world.continental`, and `schedule` so daily fitness updates no longer invalidate it.
- `src/logic/match.ts`: Module-level scorer/assister weights, zero-allocation picks and single-pass `getBestEleven`, cached `_basePower`/`_staminaDrain`/`_intensity`/`_strMult`, fused `drainFitness` + strength recompute inside `stepLive` (syncing `fitnessById` once per `stepLive`; `recordMinutes` still syncs on sub/sendOff), in-place ball updates, zero-chain `buildSide`, zero-allocation `aiManage`, single-pass counts in `finalizeLive`.
- `src/logic/league.ts`: Cached formation/style keys, `Float64Array(11)` top-11 scan in `aiSquadStrength`, `Map`-based aggregation in `simulateOtherTiers`/`tableFromSchedule`.
- `src/logic/engine.ts`: Hoisted recovery/injury multipliers and removed `beforeSkills` `Map`/spreads in `processWeeklyTick`; collapsed `tickPlayerCondition` to a single object spread.
- `src/logic/youth.ts`: Module-level `ATTACKER_POS_SET`, single-allocation `trend`, folded goals/assists into `applyMatchDevelopment`, cached `playerStrength` & `teamIdxMap` in `playYouthRound`.
- `src/logic/matchFlow.ts`: Single pre-pass `Set`/`Map` lookups in `applyResultToSquad` eliminating `O(N²)` inner scans.
- `bench/sim.ts` & `bench/sim-worker.ts`: Persistent `worker_threads` pool using `import.meta.url`-resolved module and loader hook URLs, returning results in exact seed order (`--single-thread` and `--workers N` flags supported).

### Pass 3–5 Deep Optimization (Same-Machine `AMD EPYC 7B12`, `dynasty-perf2`, terminated after run)

- CPU: `AMD EPYC 7B12` (4 physical cores / 8 logical vCPUs), `50 GiB` RAM, `Node v22.23.5`, `npm 11.21.3`.
- Hardware-normalized comparison: Pass 2 (`aa3fa6e`) was re-baselined on the exact same `dynasty-perf2` VM before running Pass 3–5.

| Benchmark | Pass 2 (`aa3fa6e`, EPYC) | Final Pass 5 (EPYC) | Pass 3–5 Gain | Compounded vs `main` (`558490e`)* |
|---|---:|---:|---:|---:|
| `bench 20 100` — seasons / matches | `449 ms` / `40 ms` | `424 ms` / `41 ms` (warmup `397 / 33`) | `1.06×` | **~2.13× / ~2.93×** |
| `bench 20 400` — seasons / matches | `432 ms` / `106 ms` | `406 ms` / **`86 ms`** | `1.06× / 1.23×` | **~2.00× / ~4.89×** |
| `sim` 6 seeds × 20s (single-thread) | `4.49s` | **`2.88s`** | **1.56×** | **~5.25×** |
| `sim` 6 seeds × 20s (default 4 workers) | `2.51s` (6w `2.34s`) | **`1.73s`** (6w `1.82s`) | **1.45×** | **~10.3×** |
| `sim` 12 seeds × 20s (single-thread) | `8.38s` | **`5.63s`** | **1.49×** | **~5.02×** |
| `sim` 12 seeds × 20s (default 4 workers) | `3.55s` | **`2.56s`** | **1.39×** | **~11.8×** |
| `sim` 24 seeds × 20s (single-thread / 4w) | `—` / `6.54s` | **`10.04s`** / **`4.30s`** | **1.52×** (4w) | **~12.2×** (est. 4w) |
| `npm test` (20 files / 261 tests) | `10.25s` | **`8.66s`** (261/261) | **1.18×** | **~3.94×** |
| `phaseC.test.ts:27` (50×2s run) | `6.99s` | **`5.92s`** | **1.18×** | **~3.80×** |
| `CI=1 npm run test:e2e` (Playwright Chromium) | — | **`23/24` passed** (`28.3s`) | — | Same single pre-existing `priority1.spec.ts:58` heading mismatch |

\*Compounded speedups multiply the same-machine Pass 1–2 factor on Xeon (`main` → `aa3fa6e`) by the same-machine Pass 3–5 factor on EPYC (`aa3fa6e` → Final). For `sim 1-12` and `1-24`, `main` single-thread baseline is extrapolated linearly from `sim 1-6` (`22.9s` / 6 = `3.82s/seed`).

#### Determinism Verification (Final Pass 5)

- `bench 20 100`: `122 goals | balance 83408528` (exact match).
- `bench 20 400`: `451 goals | balance 83408528` (exact match).
- `sim` 6 seeds × 20s (ST, 4w, 6w): `120` seasons, `0` errors/sackings/unplayed/clashes/overdue/admin, `4080` league fixtures, `396` cup ties, `1` `<11` day, `600` intake `76.0% / 47.0% / 7.3% / 1.0%`, T1–T4 rows verbatim identical to `main`.
- `sim` 12 seeds × 20s (ST, 4w): `240` seasons, `8160` league fixtures, `825` cup ties, `9` `<11` days, `1200` intake `78.3% / 48.1% / 6.2% / 0.7%`, T1–T4 rows verbatim identical to Pass 2.
- `sim` 24 seeds × 20s (ST, 4w): `480` seasons, `16320` league fixtures, `1614` cup ties, `17` `<11` days, `2400` intake `78.0% / 48.9% / 6.2% / 0.7%`, T1–T4 rows verbatim identical to Pass 2.

#### Key Pass 3–5 Changes

- `src/logic/rng.ts`: Flattened `mulberry32` closure into module-level state using exact IEEE-754 `2^-32` multiply; loop-based `pickWeighted` and `shuffle`.
- `src/logic/player.ts`: Precomputed 2D `FIT_SCORE_BY_SLOT`, `ATTR_BONUS_BY_POSITION`, `STORY_ARCHETYPE_KEYS`, `U17_MIN_AGE`; fixed-shape monomorphic `generateAttributes` literal; optional `precomputedSkill` parameter on `Player` constructor; opt-in `inPlace` on `developPlayerAttributes` (cloning `{ ...currentAttributes }` to preserve determinism) and `evolvePotential`.
- `src/logic/match.ts`: Cached `_chanceProb`, `_convBase`, `_cardProb` on `LiveSideState`; zero-chain `getBestEleven` (retaining `Set<id>` deduplication); loop-based `buildSide`, `createLive`, `finalizeLive`, `simulateLiveMinute` card/injury scans; hoisted `quickSimulate` probabilities; single-slot fast path in `substituteLive` reusing `mods` after minute 1.
- `src/logic/coaching.ts`: Precomputed `TOP3_KEYS_BY_ROLE`, split specialist area arrays, single-pass `coachingContext`, early exit in `specialistGrowthBonus`.
- `src/logic/league.ts`: Precomputed `CUP_ROUNDS_BY_WEEK`, `O(N)` modular `pairingsForRound`, `strengthMap` in `simulateCupRound`, tier-grouped churn in `progressAiClubs`, opt-in `inPlace` in `simulateOtherTiers`.
- `src/logic/economy.ts`: Zero-closure loops in `computeWeeklyFinances`.
- `src/logic/calendar.ts`, `src/logic/events.ts`, `src/logic/recruitment.ts`, `src/logic/youth.ts`, `src/logic/matchFlow.ts`, `src/logic/engine.ts`: Sorted fast paths in `clashes`/`resolveRest`/`syncCalendarState`, zero-allocation `maybeGeneratePrivateLifeEvent` weighted roll, opt-in `inPlace` headless fast kernel across `recoverClubDaily`, `tickPlayerCondition`, `processWeeklyTick`, `playYouthRound`, `accrueHomegrownAttachment`, `processPoachingThreats`, `applyResultToSquad`, `applyLeagueResult`, `applyCupResult` (all public APIs remain 100% immutable by default).
- `src/logic/registration.ts`: Fast path in `aiEligible` when `<= 17` non-exempt seniors (minimum legal registration capacity).
- `src/logic/session.ts` & `src/logic/sim.ts`: Opt-in `fastMutable` flag on `Session.createNew` (used only by headless `runSim`), `dueFixture()` early break, `O(N)` `Session.bestPlayer`, no-op `serveSuspensions`, ref-keyed `syncCalendar()` cache, fixture cache invalidation on match completion, zero-alloc loops in `sim.ts`.
- `bench/sim.ts` & `bench/sim-worker.ts`: `SharedArrayBuffer` atomic work-stealing pool with main-thread participation (seed 0 starts at `t=0ms`) and physical-core default worker heuristic (`avail >= 6 ? Math.ceil(avail / 2) : avail`).
