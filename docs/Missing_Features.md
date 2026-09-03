# Missing Features

Full audit of every doc in `docs/` against the current `src/` implementation. Everything below is confirmed **not built** (or only a stub/text label) as of this pass. Anything not listed here — including items an older version of this doc used to flag (Super Cup, interactive cup matchdays, regional N/S/E/W youth divisions, per-match youth simulation modes) — is already implemented; those were corrected during this audit.

## Core Gameplay

- **Mode-specific tutorials** — no onboarding/tutorial flow for any of the four game modes; "Tutorial-friendly" is only a description string on Youth Coach difficulty.
- **Development Ceiling hidden attribute** — GDD lists it alongside Work Rate/Big Match Mentality/Injury Susceptibility/Team Chemistry; only those four exist. No dedicated hard-cap stat, only implicit capping via `dynamicPotential`.
- **Custom formation editor** — `Tactics.jsx` only renders a text string ("Custom formations unlock at Manager Level 5+"); there is no actual editor (no placing players, no shape validation, no saving named formations).
- **Player role assignments** — no advanced-forward/poacher/false-nine/etc. roles, only raw `position`.
- **Set-piece preparation** — no corner/free-kick/penalty taker assignment.
- **2D live match view** — no pitch visualization or playback; `Matchday.jsx` is a "Play Match" button plus a post-match report.
- **In-match substitutions / tactical changes** — zero occurrences of "substitution" logic anywhere in `src/`; nothing to change mid-match.
- **Half-time team talks** — `TEAM_TALKS` is a single pre-match selection for the whole game; no half-time-specific interaction.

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

- **FM-style pros/cons descriptor text for personality traits** — only the *hidden* attributes (Work Rate, Big Match Mentality, Injury Susceptibility, Team Chemistry, Controversy) get descriptor badges (e.g. "Thrives"/"Steady"/"Shrinks"). Personality traits (Professionalism, Ambition, Loyalty, Discipline, Leadership, Composure, Consistency, Adaptability, Versatility) are shown as raw 1–20 numbers only in both `PlayerModal.jsx` and `PlayerCompareModal.jsx`, with no "Model Professional"/"Very Ambitious" style text despite thresholds being proposed for exactly this in `Player_Personality_Traits.md`.

## Legacy & Endgame

- **Club Museum** — no interactive archive of milestone matches, transfers, or events.
- **Manager Legacies section** — no dedicated view of manager-reputation history or personal trophy records (Legacy screen only shows prestige milestones and trophy history).
- **Career milestone memories** — no recording of first debut/goal/cap/100th appearance anywhere.

## Loans & Squad Depth

- **Distinct B-team / reserve matchday** — only a U21 "Reserve League" youth competition exists; no separate B-team squad or temporary first-team call-up flow.

## AI Clubs

- **Fully persistent AI squads** — opponent elevens are still generated per match from an abstract club-strength number, not simulated as persistent rosters.

## Backlog Items Confirmed Unbuilt (from `Improvement_Ideas.md`)

- Player friendship/rivalry/mentor-bond network.
- Family relationship model (only a generic `familySupport` flag and one family-dispute event exist).
- School performance dashboard (an `academics` field and event exist, but no dedicated screen surfacing at-risk players).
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
- Global search bar.
- Squad list filters/sorting/saved views — `Squad.jsx` is a bare unfiltered table.
- Calendar deadlines beyond matches — the calendar shows fixtures but not contract expiries, promise deadlines, transfer window boundaries, sponsor renewals, or construction completions.
- Inbox priority controls (archive/pin/category/unread counts).
- Save-slot management polish — multiple named save slots already work, but rename/duplicate/export-import and a richer summary card (mode, difficulty, league position, balance, academy level, reputation) are missing.
- Accessibility pass, save-schema regression tests, long-save performance benchmark, debug panel, normalized event log, telemetry snapshots, component test fixtures, season-rollover E2E test, data-driven tuning config — no corresponding code or test scaffolding exists for any of these.

## Partially Implemented (worth knowing, not full gaps)

- **Multi-strand Academy DNA** — secondary/tertiary DNA at academy levels 4–5 already works; only a DNA history/timeline in the Legacy screen is missing.
- **DNA reputation headlines** — `dnaReputationLine()` exists but is only ever appended to golden-generation announcements, not the broader range of periodic media stories (sales, graduates, call-ups, awards) the idea describes.

