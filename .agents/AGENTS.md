# AGENTS.md

Contributor guidance for agents and developers working on Dynasty Academy Manager.

## Project Overview

Dynasty Academy Manager is a React + Vite football academy management game. The current app is a client-only MVP with local browser saves, procedural player generation, fixture scheduling, match simulation, academy development, scouting, transfers, facilities, analytics, and settings.

The app has no backend. Persistent game data is stored in `localStorage` by `src/App.jsx`.

## Architecture

- `src/main.jsx` mounts the React app in `StrictMode`.
- `src/App.jsx` is the main application shell and game-state orchestrator. It owns save/load behavior, game calendar state, club state, schedule generation, economy processing, player development, navigation, and cross-view actions.
- `src/components/` contains presentational and workflow components for each screen. Components receive state and callbacks through props; they should not directly own global game state.
- `src/logic/` contains reusable game-domain logic:
  - `player.js`: player model, attributes, rating calculation, random player generation, academy intake, and development.
  - `match.js`: match simulation and best-eleven/strength/scorer helpers.
  - `dateUtils.js`: maps season week/day values onto calendar dates.
- `src/App.css` contains most application styling and responsive layout rules.
- `src/index.css` is the global reset/base file.
- `public/` contains static assets such as icons and favicon.
- `docs/` contains design and game-design reference documents.
- `dist/` is generated build output and should not be edited by hand.
- `node_modules/` is dependency output and should not be edited.

## Coding Standards

- Use ES modules and React function components.
- Follow the existing JSX style: component files export one default component, props are passed explicitly, and view-specific UI stays inside `src/components`.
- Keep game rules and calculations in `src/logic` when they can be reused or tested independently.
- Keep app-wide orchestration in `App.jsx` unless extracting logic clearly reduces complexity.
- Treat React state as immutable. Use functional state updates when the next value depends on the previous value.
- Do not mutate players, schedules, club state, or save records in place.
- Preserve save compatibility when changing persisted state. Existing saves are read from `dynasty-academy-saves`, with legacy migration from `dynasty-academy-save`.
- Keep UI text and game numbers consistent with the design docs in `docs/` when possible.
- Use the existing CSS variables in `App.css` for color, spacing, and theme consistency.
- Avoid unrelated refactors. This codebase is small, so narrow changes are easier to review and less likely to break save behavior.
- Prefer ASCII text in source files unless the file already intentionally uses Unicode. Some existing files contain mojibake in icon text; do not spread that pattern.

## Folder Structure

```text
.
+-- docs/                 # Game design and planning documents
+-- public/               # Static browser assets
+-- src/
|   +-- components/       # React screens and UI components
|   +-- logic/            # Game simulation and domain helpers
|   +-- App.jsx           # Main state container and route/view switching
|   +-- App.css           # Main theme, layout, and component styles
|   +-- index.css         # Global reset/base styles
|   +-- main.jsx          # React entry point
+-- index.html            # Vite HTML entry
+-- package.json          # npm scripts and dependencies
+-- vite.config.js        # Vite config
```

## Common Commands

- Install dependencies: `npm install`
- Start development server: `npm run dev`
- Create production build: `npm run build`
- Preview production build: `npm run preview`

## Testing Strategy

There is currently no committed test suite or Playwright config. `@playwright/test` is installed, but no npm test script exists.

For every change, run:

```bash
npm run build
```

Recommended future coverage:

- Unit tests for `src/logic/player.js`, especially rating weights, academy generation, and development boundaries.
- Unit tests for `src/logic/match.js`, especially empty squads, best-eleven selection, result shape, and scorer selection.
- Unit tests for `src/logic/dateUtils.js`, especially international/winter break offsets.
- Browser or Playwright smoke tests for creating a save, loading a save, advancing days, playing a match, promoting an academy player, scouting, signing a transfer target, upgrading facilities, and changing settings.

When adding tests, add an npm script such as `test` or `test:e2e` and document it here.

## Contributor Rules

- Read `package.json`, `src/App.jsx`, and the relevant component or logic file before changing behavior.
- Do not edit generated folders such as `dist/` or `node_modules/`.
- Do not remove or rewrite user docs in `docs/` unless the task explicitly asks for it.
- Do not overwrite existing saves or change save keys without a migration path.
- Keep component state local only when it is truly local UI state, such as modal messages or draft input values.
- Keep cross-view state in `App.jsx` or a deliberately introduced shared state layer.
- When adding a new view, add the component under `src/components`, wire it through `App.jsx`, and add navigation in `Sidebar.jsx`.
- When changing schedule, match, player, or economy behavior, check downstream UI that reads those fields.
- Be careful with randomness. If a behavior needs deterministic tests, isolate random selection behind a helper or injectable input.
- Validate UI changes on both desktop and narrow mobile widths. The app uses a two-column shell on desktop and hides the sidebar below `760px`.
- If you find unrelated dirty git changes, leave them alone.
