# AGENTS.md

Contributor guidance for agents and developers working on Dynasty Academy Manager (`dynasty-academy-typescript`).

## Project Overview

Dynasty Academy Manager is a client-only **React 18 + Vite 6** football academy management game written in **incremental strict TypeScript** (`.ts`/`.tsx` for new modules, domain types, Priority 1 engine subsystems, SVG charts/panels, and tests; existing untouched `.js`/`.jsx` files preserved with `allowJs: true` and `checkJs: false` in `tsconfig.json`).

There is no backend or native/WASM sidecar. Persistent game data is stored in browser `localStorage` under `dynasty-academy-saves` (with legacy migration from `dynasty-academy-save` and schema migration up to `schemaVersion: 5`). All Priority 1 game rules run natively in V8 via `Session` (`src/logic/session.ts`).

## Architecture

- `src/main.jsx` mounts `<ErrorBoundary>` + `<App>` in `React.StrictMode`.
- `src/types/game.ts` defines the TypeScript interfaces for `Club`, `World`, `Player`, `SessionSave`, `ScheduleWeek`, `CalendarFixture`, `TransferClause`, `FinanceState`, and related domain records.
- `src/logic/session.ts` owns the headless game loop (`Session`: day advancement, due fixture execution, weekly ticks, youth retain/release, squad registration, board reviews, transfer clauses, financial regulations, free agents, and season rollover). UI actions in `src/App.jsx` delegate game mutations through `Session` and commit snapshots back to React state / `localStorage`.
- `src/logic/` contains reusable simulation and domain modules:
  - TypeScript Priority 1 modules (`erasableSyntaxOnly: true`): `rules.ts`, `calendar.ts`, `youthContracts.ts`, `registration.ts`, `intake.ts`, `board.ts`, `compensation.ts`, `finance.ts`, `freeAgents.ts`, `sim.ts`, and `session.ts`.
  - Core JS domain helpers: `player.js`, `match.js`, `matchFlow.js`, `league.js`, `economy.js`, `engine.js`, `clubSystems.js`, `transfers.js`, `scouting.js`, `scoutingMissions.js`, `recruitment.js`, `promises.js`, `objectives.js`, `legacy.js`, `lineup.js`, `staff.js`, `youth.js`, `gameModes.js`, `difficulty.js`, `events.js`, `dateUtils.js`, `rng.js`, `saveCompatibility.js`, `constants.js`.
- `src/components/` contains presentational/workflow views (`Dashboard.jsx`, `Academy.jsx`, `Registration.tsx`, `BoardPanel.tsx`, `RetainReleasePanel.tsx`, `TransferClausesPanels.tsx`, `FinancialRegsCard.tsx`, `Charts.tsx`, `uiHelpers.ts`, `a11y.ts`, `ErrorBoundary.tsx`, etc.). Components receive state and callbacks via props; global state lives in `src/App.jsx` backed by `Session`.
- `src/App.css` defines the Match Night dark theme variables (`--ink-*`, `--paper*`, `--spot`, `--up`, `--down`, `--warn`, `--tier-*`), editorial typography tokens, responsive grid rules, and mobile drawer rules (`max-width: 760px`).
- `bench/` holds native V8 workloads (`sim.ts`, `simulate.mjs`) executed via Node `--import ./bench/ext-hook.mjs`.
- `docs/` holds the GDD, gap review, open follow-ups, and migration log.
- `dist/` and `node_modules/` are generated output — never edit them by hand.

## Coding Standards

- Write all new modules, UI panels/charts, types, and new tests in **strict TypeScript** (`.ts` / `.tsx`).
- Respect `tsconfig.json`: `"strict": true`, `"noEmit": true`, `"allowJs": true`, `"erasableSyntaxOnly": true`, `"allowImportingTsExtensions": true`. Do not use non-erasable TypeScript syntax (`enum`, `namespace`, parameter properties) so files run directly in Vite and Node strips types via `bench/ext-hook.mjs`.
- When importing another `.ts`/`.tsx` module in Vite/Node ESM, keep the `.ts`/`.tsx` extension explicit or extensionless matching Vite + Node loader behavior (never `.js` when targeting a `.ts` source file).
- Keep game rules and tunable numbers centralized in `src/logic/` (`src/logic/rules.ts` for Priority 1 constants) so headless simulation (`Session`, `sim.ts`) stays decoupled from React.
- Treat React state and `Session` mutations cleanly; never mutate saves directly outside `Session` or bypass `normalizeSaveRecord` / `writeSavedGames` (`src/App.jsx`, `src/logic/saveCompatibility.js`).
- Preserve save compatibility across versions and keep fixtures in `tests/fixtures/saves/` passing.
- Isolate randomness behind `src/logic/rng.js` (`setSeed`) so unit tests and `npm run sim` remain deterministic.
- Use `src/components/a11y.ts` (`useDialog`, `activateProps`) and existing Match Night CSS variables in `src/App.css`.
- Preserve all comments/docstrings unrelated to your changes and keep documentation in `docs/` aligned when behavior changes.
- Validate desktop (`1366x768`) and mobile (`390x844`) viewports so tables scroll inside cards without page-level horizontal overflow and modals fit without clipping.

## Folder Structure

```text
.
+-- .agents/AGENTS.md       # Contributor & AI-agent instructions
+-- .github/workflows/ci.yml# GitHub Actions CI (typecheck, build, unit, e2e)
+-- bench/                  # Native V8 benchmark and multi-season CLI runner
+-- docs/                   # GDD, gap review, unfinished list, migration log
+-- public/                 # Static browser assets (favicon.svg, icons)
+-- src/
|   +-- components/         # React views, Priority 1 TS panels, SVG charts, a11y
|   +-- logic/              # Headless Session engine, TS Phases A-I, JS domain modules
|   +-- types/game.ts       # Shared TypeScript domain interfaces
|   +-- App.jsx             # App shell, save management, Session orchestration
|   +-- App.css             # Match Night theme & responsive styles
|   +-- index.css           # Base CSS reset
|   +-- main.jsx            # Entry point with ErrorBoundary
+-- tests/
|   +-- e2e/                # Playwright specs (smoke, hardening, priority1) on :5176
|   +-- fixtures/saves/     # Legacy & pre-Priority-1 schema regression fixtures
|   +-- unit/               # Vitest unit & integration specs
+-- index.html
+-- package.json
+-- playwright.config.js
+-- tsconfig.json
+-- vite.config.js
```

## Common Commands

- Install dependencies: `npm install`
- Start development server: `npm run dev`
- Type-check TypeScript: `npm run typecheck` (`tsc --noEmit`)
- Create production build: `npm run build` (`vite build`)
- Preview production build: `npm run preview`
- Run unit tests: `npm test` (`vitest run tests/unit`)
- Run end-to-end tests: `npm run test:e2e` (`playwright test` against `http://127.0.0.1:5176`)
- Run multi-season headless sim: `npm run sim -- --seasons 20 --seeds 1-6 --mode dynasty --difficulty football-genius`
- Run native V8 benchmark: `npm run bench -- 20 100`

## Testing Strategy

The repository uses **Vite 6**, **Vitest 4**, **TypeScript 5.8**, and **Playwright** (`playwright.config.js` boots Vite on `http://127.0.0.1:5176` and uses `chrome` locally or default Chromium on CI). Do not downgrade Vitest/Vite or add Rust/napi dependencies back to this branch.

- **Unit & Integration (`tests/unit/`):**
  - Core legacy & mode specs: `game.test.js`, `modesDifficulty.test.js`, `saveCompatibility.test.js`, `systemsIntegration.test.js`, `matchRatings.test.ts`.
  - Priority 1 engine specs: `session.test.ts`, `phaseB.test.ts` through `phaseI.test.ts`, `followups.test.ts`.
- **End-to-End (`tests/e2e/`):**
  - `smoke.spec.js`: new save, all screens, full week + live match, calendar, player profile fit (`1366x768`), player compare, tactics pitch, scouting, staff.
  - `hardening.spec.ts`: import/storage hardening, cross-tab save safety, live match reset, keyboard/dialog accessibility, mobile setup/calendar layout.
  - `priority1.spec.ts`: Match Night dashboard/charts, Board panel, Registration workflow, Academy pipeline, Transfers, Finances regulations/cash composition, League points race, Analytics results bars, and `390x844` mobile layout & drawer navigation.
- **Headless Multi-Season Verification (`npm run sim`):** checks 0 errors, 0 fixture clashes, 0 unplayed matches, and 0 administration seasons across full 20-season × 6-seed batches.

## Contributor Rules

- Read `package.json`, `tsconfig.json`, `src/types/game.ts`, `src/logic/session.ts`, `src/App.jsx`, and the relevant component/logic file before changing behavior.
- Never edit `dist/` or `node_modules/`.
- Do not overwrite or discard existing save data structures without updating `src/logic/saveCompatibility.js` and adding fixture coverage in `tests/unit/saveCompatibility.test.js`.
- Keep changes tightly scoped; leave unrelated dirty git changes untouched.
- For every code change, run `npm run typecheck`, `npm run build`, `npm test`, and (for UI/flow changes) `npm run test:e2e`.
