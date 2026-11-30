# ⚽ Dynasty Academy Manager

Long-term football management game with a focus on youth development, talent progression, and club building.

## Rust app (Priority 1)

The game has been rewritten in Rust (engine and Dioxus/WebAssembly UI, `rust/`); on branch
`priority-1` it is the source of truth (ADR-031) and adds a fixture calendar with rest days, the
youth contract ladder, squad registration and homegrown rules, realistic academy intakes, board
objectives, transfer compensation and financial regulations. See `rust/HANDOFF.md` for how to
build, test and simulate it, and the GDD appendix for its rules. The React app below is kept as it
was.

## Current Project Status: **MVP v1.1**

The project has achieved MVP status with the core game loop fully implemented in a React + Vite architecture.

> **Reconciliation:** for a feature-by-feature audit of what is Implemented / Partially Implemented / Missing / Deliberately Simplified against `src/` and `tests/`, see [`Implementation_Status.md`](./Implementation_Status.md).

### Key Features Implemented:
- **Core Game Loop**: Advance day/week with integrated match simulation and economic processing.
- **Player Engine**: Probabilistic generation of players with unique attributes, positions, and backstories.
- **Match Engine**: A watchable, minute-by-minute **live 2D match** (`src/logic/match.js` + `src/components/LiveMatch.jsx`) with substitutions, injuries, fitness, cards, live tactical controls, and half-time talks. A thin `simulate()` wrapper drives the same engine for instant/AI results.
- **Academy System**: Youth intake, player development (Dynamic Potential), and promotion mechanics.
- **Finance System**: Weekly wage bills, ticket income, and balance tracking.
- **UI/UX**: A "Dynasty Navy" dashboard (Navy/Cyan/Turquoise theme) with a two-column shell on desktop (the sidebar collapses below 760px).

## Game Modes

- **Coach Mode** — Squad, tactics, training, league, matchday, analytics, inbox, and settings
- **Manager Mode** — Coach Mode + academy, youth competitions, recruitment, scouting, transfers, contracts, and staff
- **Dynasty Mode** — Manager Mode + finances, facilities, sponsors, club DNA, senior competitions, and legacy
- **Founder Mode** — Full Dynasty scope from League Two with no budget, a Level 1 academy, a 2,500-seat stadium, and no history. The objective is to win the Champions League with at least 80% homegrown players.

## Core Pillars

- Youth Academy as the Core
- Dynamic Potential
- Academy DNA
- Wonderkid Story Engine
- Golden Generations
- 100+ Season Dynasty
- No Sacking — with one deliberate exception: **Legend Mode** ends the career if board confidence collapses (`world.boardConfidence <= 5`), per `processWeeklyTick` in `src/logic/engine.js`. Every other difficulty is un-sackable.

## Technical Stack

This project is built with **React** and **Vite**.

### Prerequisites

- Node.js (v18+)
- npm

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

### Build

```bash
npm run build
```

## UI Design

The interface features a **"Dynasty Navy"** theme: a premium, dark-mode dashboard with cyan and turquoise accents, optimized for deep management immersion and clarity.
