# Dynasty Academy Manager

A client-only football club & youth academy management simulation built with **React 18**, **Vite 6**, and **strict incremental TypeScript** (`tsc --noEmit`).

All game rules run natively in V8/browser JavaScript without native bindings or WASM runtime overhead, preserving `localStorage` save compatibility (`schemaVersion: 5`) and all Priority 1 gameplay systems from `origin/main`.

## Features

- **Match Night UI (`src/App.css`, `src/components/`)**: dark press theme, fixture-ticket dashboard, `>= 760px` sidebar shell with accessible mobile drawer (`< 760px`), position-line color badges, and interactive player profiles & side-by-side comparison.
- **4 Interactive SVG Charts (`src/components/Charts.tsx`)**:
  - `AcademyPipeline` — youth prospect distribution and potential runway across U13–U21.
  - `PointsRace` — cumulative league points trajectory vs. the division leader and top three.
  - `ResultsBars` — match-by-match goal difference bar chart.
  - `CashComposition` — stacked weekly income vs. expense breakdown bars.
- **Priority 1 Simulation Engine (`src/logic/session.ts` & TypeScript modules)**:
  - **Phase A:** Headless `Session` orchestrator and single seeded PRNG (`src/logic/rng.js`).
  - **Phase B:** Sell-on clause persistence and staggered contract lengths (1–4 years).
  - **Phase C:** Unified competition calendar (`src/logic/calendar.ts`) across a 72-club pyramid, 32-team National Cup, League Cup, Super Cup, and playable continental group/knockout fixtures with guaranteed rest days, daily fitness recovery, and per-match suspensions.
  - **Phase D:** Youth contract ladder (`src/logic/youthContracts.ts`), retain/release deadlines with family trust / agent aggression / rival approach checks, and `clubHistory` tracking.
  - **Phase E:** Squad registration (`src/logic/registration.ts`, `src/components/Registration.tsx`) — 25-player cap adjusted for 8 homegrown / 4 club-trained requirements, U21 exemptions, window locks, and emergency academy cover.
  - **Phase F:** Difficulty- & facility-calibrated realistic intakes and dynamic U15–U20 potential uncertainty (`src/logic/intake.ts`).
  - **Phase G:** Board objectives, formal week 12/24/34 reviews, spending embargoes, and Legend Mode review-based dismissal (`src/logic/board.ts`, `src/components/BoardPanel.tsx`).
  - **Phase H:** Training compensation, appearance milestone clauses, 2x graduate buy-back clauses, performance add-ons, and disciplinary tracking (`src/logic/compensation.ts`, `src/components/TransferClausesPanels.tsx`).
  - **Phase I & Follow-ups:** Tier-scaled wage demands & facility upkeep, squad cost ratio regulations (`70%` / `85%` / `90%` / `100%`), administration protection, 25% relegation wage cuts, and transfer-window free agent pools (`src/logic/finance.ts`, `src/logic/freeAgents.ts`, `src/components/FinancialRegsCard.tsx`).

## Quickstart

Requires **Node.js 20+**.

```bash
npm install
npm run dev
```

### Verification & Simulation Scripts

```bash
npm run typecheck   # Strict TypeScript check (tsc --noEmit)
npm run build       # Production bundle via Vite 6
npm test            # Vitest unit & integration suites (tests/unit)
npm run test:e2e    # Playwright end-to-end suite on 127.0.0.1:5176 (tests/e2e)
npm run sim -- --seasons 20 --seeds 1-6 --mode dynasty --difficulty football-genius
npm run bench -- 20 100
```

## Architecture & Docs

- **Contributor & agent guide:** [`.agents/AGENTS.md`](.agents/AGENTS.md)
- **TypeScript domain types & engine state machine:** [`src/types/game.ts`](src/types/game.ts), [`src/logic/session.ts`](src/logic/session.ts)
- **Game design & implemented rules:** [`docs/Dynasty_Academy_Manager_GDD.md`](docs/Dynasty_Academy_Manager_GDD.md)
- **Gap review & migration progress:** [`docs/GDD_Gap_Review.md`](docs/GDD_Gap_Review.md), [`docs/TypeScript_Migration_Progress.md`](docs/TypeScript_Migration_Progress.md)
- **Open follow-ups:** [`docs/Unfinished.md`](docs/Unfinished.md)
