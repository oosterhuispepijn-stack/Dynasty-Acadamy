# Missing Features

Full audit of every doc in `docs/` against the current `src/` implementation. Everything below is confirmed **not built** (or only a stub/text label) as of this pass. Anything not listed here — including items earlier versions of this doc used to flag (Super Cup, interactive cup matchdays, regional N/S/E/W youth divisions, per-match youth simulation modes, **the live 2D match view, in-match substitutions and opponent-AI management, half-time team talks, persistent AI squads, personality-driven pros/cons, and save rename/duplicate/export-import**) — is already implemented; those were corrected during this audit.

> For the authoritative, feature-by-feature status table (Implemented / Partially Implemented / Missing / Deliberately Simplified) with source-file and test links, see [`Implementation_Status.md`](./Implementation_Status.md).

## Core Gameplay

- **Mode-specific tutorials** — **now implemented** (interactive mode-specific Guide modal in `src/components/ModeGuideModal.tsx`, accessible anytime from the sidebar `Guide` button, covering mode objective, weekly cadence, fog-of-war, and keyboard shortcuts).
- **Development Ceiling hidden attribute** — GDD lists it alongside Work Rate/Big Match Mentality/Injury Susceptibility/Team Chemistry; only those four exist. No dedicated hard-cap stat, only implicit capping via `dynamicPotential`.
- **Custom formation editor** — `Tactics.jsx` only renders a text string ("Custom formations unlock at Manager Level 5+"); there is no actual editor (no placing players, no shape validation, no saving named formations).
- **Player role assignments** — no advanced-forward/poacher/false-nine/etc. roles, only raw `position`.
- **Set-piece preparation** — no corner/free-kick/penalty taker assignment.
- **In-match time-wasting / tactical-foul instructions** — not modelled.
- **Live position heatmaps & video replays** — the live match shows moving dots, a text event feed, and momentum, but no per-player heatmap or replay clips.

> **Now implemented (was previously listed here):** the **2D live match view** (`src/logic/match.js` + `src/components/LiveMatch.jsx`, launched from `Matchday.jsx`), **in-match substitutions and opponent-AI management** (`substituteLive`, forced injury subs, `aiManage`), and **half-time team talks** with personality-dependent reactions (`applyHalfTimeTalk`). See §"Match Engine" in the GDD and the `tests/unit/game.test.js` live-match suites.

## Talent Recruitment, Poaching & Academy

- **Wonderkid Protection Status activation** — `protection.wonderkidStatus` field exists on players and is read for a poaching-defense bonus, but nothing in the codebase ever sets it `true`; no UI action or engine trigger activates it for top prospects.
- **Promise-deadline enforcement** — academy promises are created with `kept: null` and a deadline, but nothing ever resolves `.kept` or checks the deadline; broken promises never damage trust — promises only ever raise attachment on creation.
- **Automatic Homegrown Attachment accrual** — doc says attachment should grow from years at club, friendships, appearances, and academy success; in code it's just a random 40–80 starting value nudged only by explicit protection actions, never by tenure/appearances/success.
- **Named poaching story arcs** (Boyhood Fan, Family Relocation, Best Friends, Agent Pressure) — not modeled; `STORY_EVENTS` only covers the 6 wonderkid origin archetypes, none poaching-specific.
- **Golden Generation Wars** — a golden generation only produces a media inbox item and prestige bump; regular poaching pressure isn't escalated by golden-generation status.
- **Senior trial-invitation flow** — youth recruitment has trials; there's no equivalent "invite to trial" step for senior signings in `transfers.js`.
- **Transfer clauses/add-ons** — sell-on % exists only for poached academy players; ordinary transfers have no buy-back, appearance-bonus, or add-on clause support.

## Staff

- Beyond the 38 traits already wired up (21 positive + 17 negative), the ~172 remaining catalog traits in `Staff_Traits_Catalog.md` are blocked on systems that don't exist yet: a director role, a manager job market, a club-culture score, set-piece routines, in-match substitution AI, position-specific "factories," and a legendary staff tier.

## Attributes & Personality (UI)

- **Personality pros/cons — now implemented.** `deriveProsAndCons` (`src/logic/playerDisplay.js`) turns both standout attributes *and* personality traits into FM-style descriptors ("Model Professional", "Natural Leader", "Ice in His Veins", "Wilts Under Pressure", etc.), gated by scouting visibility, and surfaced in `PlayerModal.jsx` / `PlayerCompareModal.jsx`. Tested in `tests/unit/game.test.js` ("pros and cons" suite). *Remaining limitation:* the raw 1–20 personality numbers are still shown alongside the descriptors; there is no separate long-form scout paragraph.

## Legacy & Endgame

- **Club Museum** — **now implemented** (`Club Museum` tab in `src/components/Legacy.tsx`: Prestige Milestones, active Academy DNA identity, clickable Milestone Watch, and tracked sell-on departures).
- **Manager Legacies section** — **now implemented** (`Manager Career` tab in `src/components/Legacy.tsx` with `LegacyTimeline` reputation SVG chart, titles, promotions, peak reputation, and manager profile).
- **Career milestone memories** — no recording of first debut/goal/cap/100th appearance anywhere.

## Loans & Squad Depth

- **Distinct B-team / reserve matchday** — only a U21 "Reserve League" youth competition exists; no separate B-team squad or temporary first-team call-up flow.

## AI Clubs

- **Persistent AI squads — now implemented.** Every AI club owns a real 16-player roster generated at world creation (`createAiSquad`/`createPyramid`), aged/developed/regenerated each season (`progressAiClubs`), with club strength derived from the squad (`aiSquadStrength`) and opponents built from that roster in `buildOpponentTeam` (`src/App.jsx`). Old saves are backfilled by `ensureAiSquads`. Tested in `tests/unit/game.test.js` ("AI squad persistence" suite). *Remaining limitation (Deliberately Simplified):* AI-vs-AI fixtures across the pyramid still resolve via the cheap `quickSimulate(strength)` rather than a full live sim, and there is no persistent AI **transfer market** — only a light season-end star-swap churn in `progressAiClubs`, so individual AI signings aren't tracked across seasons.

## Backlog Items Confirmed Unbuilt (from `Improvement_Ideas.md`)

- Player friendship/rivalry/mentor-bond network.
- Family relationship model (only a generic `familySupport` flag and one family-dispute event exist).
- School performance dashboard — **now implemented** (`Academic Welfare` monitor card in `src/components/Academy.tsx` highlighting U13–U16 average standing and clickable at-risk students `<55`).
- Agent relationship history (agents have per-player aggression/fee, but no persistent cross-client relationship score).
- Negotiation tension meter.
- Recruitment map/visual reach view.
- International scouting pipeline (currently just a text unlock description; no adaptation risk or distinct international-prospect behavior).
- Stadium matchday upgrade categories (stands, hospitality, fan shop, transport) — only raw `capacity` exists.
- Multiple sponsor categories (shirt/academy/stadium/sleeve/regional/tournament) — only one `sponsorDeal` exists.
- Season-start board objectives / promise negotiation (board confidence is tracked and reacts to results, but there's no objective-setting flow).
- Financial Fair Play pressure (no wage-to-revenue ratio or FFP warnings/penalties).
- Fan sentiment model (attendance is ticket-price-driven only; no sentiment tracking).
- Club culture trait tracking.
- Global search bar — **now implemented** (`Ctrl+K` / `Cmd+K` palette in `src/components/QuickSearchModal.tsx` searching screens, squad, academy, shortlist, and scout reports with fog-of-war).
- Squad list filters/sorting/saved views — **mostly implemented** (`Squad.tsx` now includes position-group filters, search, and sorting by rating/potential/age/fitness/name; saved filter presets remain optional).
- Calendar deadlines beyond matches — **mostly implemented** (`CalendarModal.tsx` now displays transfer window open/close dates, retain deadline, active facility/academy/stadium upgrades, and overseas scouting report arrivals; contract expiry and sponsor renewal dates remain optional).
- Inbox priority controls (archive/pin/category/unread counts).
- Save-slot management — **mostly implemented**: multiple named save slots, **rename** (`renameSavedGame`), **duplicate** (`duplicateSavedGame`), **export** to `.dynasty.json` (`exportSavedGame`), and **import** (`importSavedGame`) all work in `src/App.jsx`, and each save stores a denormalized `summary` (season, week, day, mode, difficulty, tier, balance, academyLevel). *Remaining limitation:* the summary omits **league position** and **manager reputation**, so the load-screen card can't show those two without loading the save.
- Accessibility pass, long-save performance benchmark, debug panel, normalized event log, telemetry snapshots, data-driven tuning config — no corresponding code exists for these. *(Note: a **test suite now exists** — `tests/unit/*.test.js` run under Vitest, a Playwright `tests/e2e/smoke.spec.js`, **save-schema regression tests** in `tests/unit/saveCompatibility.test.js`, and **save fixtures** in `tests/fixtures/saves/`. A dedicated season-rollover *E2E* test is still absent, though season rollover is covered by unit tests.)*

## Partially Implemented (worth knowing, not full gaps)

- **Multi-strand Academy DNA** — secondary/tertiary DNA at academy levels 4–5 already works; only a DNA history/timeline in the Legacy screen is missing.
- **DNA reputation headlines** — `dnaReputationLine()` exists but is only ever appended to golden-generation announcements, not the broader range of periodic media stories (sales, graduates, call-ups, awards) the idea describes.

