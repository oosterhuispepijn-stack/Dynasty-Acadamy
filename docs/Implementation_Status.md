# Implementation Status — Docs ⇄ Code Reconciliation

> **Rust app:** this document describes the React app in `src/`. The Rust app (branch
> `priority-1`, ADR-031) is now the game; its rules are in the "Implemented rules" appendix of
> [Dynasty_Academy_Manager_GDD.md](./Dynasty_Academy_Manager_GDD.md) and in `rust/PROGRESS.md`.

This is the authoritative, feature-by-feature audit of every design document in `docs/` against the current `src/` and `tests/` implementation. It is the tie-breaker: where a design doc and this table disagree, **this table (and the code it links) wins**.

## Status legend

| Symbol | Meaning |
|---|---|
| ✅ **Implemented** | Built and working; behaviour matches the design intent. |
| 🟡 **Partially Implemented** | Core works, but with documented limitations (see notes). |
| 🔷 **Deliberately Simplified** | Intentionally reduced from the design vision to keep the MVP shippable/testable. |
| ❌ **Missing** | Not built (design vision or stub/text label only). |

## Key reconciliations at a glance

| Topic | Design doc says | Implemented | Where |
|---|---|---|---|
| Senior league size | 20 teams | 🔷 **18 teams** | `createPyramid`, `teamsForTier` (`league.js`) |
| Senior season length | 38 weeks | 🔷 **34 weeks** (18-team double round-robin) | schedule gen (`App.jsx`), `week >= 34` rollover |
| National Cup field | 80 | 🔷 **32** | `createCup` (`league.js`), `CUPS` (`constants.js`) |
| League Cup field | 40 | 🔷 **16** | `createCup` (`league.js`) |
| Attribute scale | 1–20 | 🔷 **1–99 internal, 1–20 display** | `clampRating` (`player.js`), `toTwentyScale` (`constants.js`) |
| Sacking | "cannot be sacked" | 🟡 **True except Legend Mode** (`boardConfidence <= 5`) | `processWeeklyTick` (`engine.js`) |
| Staff traits | 210 catalog | 🟡 **38 wired** (21 pos + 17 neg); 172 pending | `POSITIVE/NEGATIVE_STAFF_TRAITS` (`staff.js`) |
| Youth age bands | overlapping (U19 19–20, U21 20–21) | 🔷 **non-overlapping** (U21 = 21) | `AGE_GROUPS` (`constants.js`) |
| Youth division | 80 teams / age group | 🔷 **12-team regional division** | `REGION_DIVISION_SIZE` (`youth.js`) |

---

## 1. Core loop, modes & difficulty

| Feature | Status | Implementation | Tests |
|---|---|---|---|
| 7-day weekly cycle with day-specific tasks | ✅ | `WEEKLY_GAMEPLAY_LOOP`, `advanceDay`/`advanceWeek` (`App.jsx`) | e2e `smoke.spec.js` ("full week") |
| Day/week advance + economy processing | ✅ | `processWeeklyTick` (`engine.js`) | `game.test.js` "engine weekly tick and season rollover" |
| Season rollover (P/R, awards, intake, aging) | ✅ | `processSeasonEnd` (`engine.js`) | `game.test.js` "engine weekly tick…", "match completion and calendar advance" |
| Four game modes (Coach/Manager/Dynasty/Founder) | ✅ | `gameModes.js`, view gating (`App.jsx`) | `modesDifficulty.test.js` "documented game mode hierarchy" |
| Founder objective (CL win, ≥80% homegrown) | ✅ | `objectives.js` | `modesDifficulty.test.js` "Founder objective" |
| Five difficulties incl. Legend Mode | ✅ | `DIFFICULTIES` (`constants.js`), `difficulty.js` | `modesDifficulty.test.js` "difficulty modifier wiring" |
| Mode-specific tutorials/onboarding | ❌ | — | — |

## 2. League universe & competitions

| Feature | Status | Implementation | Tests |
|---|---|---|---|
| Four-tier pyramid, 3-up/3-down | ✅ | `LEAGUE_TIERS`, `processPromotionRelegation` (`league.js`) | `game.test.js` "dates and league helpers" |
| Senior league (18 teams / 34 weeks) | 🔷 | `createPyramid`, `teamsForTier`; schedule gen (`App.jsx`) | `game.test.js` "AI squad persistence", "dates and league helpers" |
| Persistent AI squads | ✅ | `createAiSquad`, `progressAiClubs`, `aiSquadStrength`, `buildOpponentTeam` | `game.test.js` "AI squad persistence" |
| Persistent AI **transfer market** across seasons | 🔷 | light star-swap churn only in `progressAiClubs` | `game.test.js` "AI squad persistence" |
| National Cup (32) & League Cup (16), prize per round | ✅ | `createCup`, `simulateCupRound`, `CUPS` | `systemsIntegration.test.js` (cup progression via tick) |
| Super Cup (champion vs cup winner, one-off Final) | ✅ | `createSuperCup` (`league.js`), created at rollover (`engine.js`) | covered via `processSeasonEnd` tests |
| Interactive cup matchdays (play on cup weeks) | ✅ | `getPlayerCupMatchForWeek`, `completeCupMatch` (`App.jsx`/`matchFlow.js`) | `game.test.js` "match completion and calendar advance" |
| Continental football (group + knockout) | 🔷 | `createContinentalCampaign`, `simulateContinentalWeek` (abstracted, player only) | covered via weekly tick |
| League prize money by position | ✅ | `leaguePrizeMoney` (`league.js`) | — |
| Two-legged ties / neutral venues / replays | ❌ | — | — |

## 3. Match engine (live 2D)

| Feature | Status | Implementation | Tests |
|---|---|---|---|
| Watchable minute-by-minute **2D live match** | ✅ | `MatchEngine.createLive/stepLive` (`match.js`), `LiveMatch.jsx` | `game.test.js` "live match engine" |
| One-shot `simulate()` wrapper (instant/AI) | ✅ | `MatchEngine.simulate` (`match.js`) | `game.test.js` "match engine" |
| Substitutions (up to 5), forced injury subs | ✅ | `substituteLive`, `forceInjurySub` | `game.test.js` "live match engine …" (subs suites) |
| Opponent-AI in-match management | ✅ | `aiManage` | `game.test.js` "…presets…AI side react" |
| Minutes tracking (starters + subs) | ✅ | `state.minutes`, `finalizeLive` | `game.test.js` "tracks minutes for late substitutes…" |
| Fitness loss (minutes/tempo/press/style/injury/stamina) | ✅ | `drainFitness` | `game.test.js` "drains more fitness…", "consumes the gegenpressing fatigue modifier" |
| Injury with no sub → hobbled strength penalty | ✅ | `forceInjurySub` (hobbled), `calculateStrength` | `game.test.js` "makes an injured player hobble…" |
| Yellow accumulation, second-yellow→red, suspensions | ✅ | card logic, `cardSuspension` (`match.js`), `applyResultToSquad` (`matchFlow.js`) | `game.test.js` "applies red-card and yellow-accumulation…", "turns a second yellow into a red…" |
| Live tactical controls (formation, style, 5 sliders) | ✅ | `setLiveFormation`, `setLiveTactic` | `game.test.js` "changes formation live…", "supports live tactical sliders…" |
| Formation change remaps on-pitch players, no dupes | ✅ | `setLiveFormation` | `game.test.js` "changes formation live, remapping…" |
| Half-time team talks, personality-dependent | ✅ | `applyHalfTimeTalk` | `game.test.js` "half-time talks react to player personality" |
| Deterministic under `setSeed` | ✅ | seedable `rng.js` throughout | `game.test.js` "is deterministic under setSeed" |
| Momentum indicator + live stats (shots/xG/subs) | ✅ | `state.momentum`, `finalizeLive` stats; `LiveMatch.jsx` | `game.test.js` "…finalizes into the classic result shape" |
| Player **heatmaps**, possession-**zone** map, video replays | ❌ | dots + text event feed only | — |
| Player **roles** (advanced-forward/poacher/…), time-wasting, set-pieces | ❌ | raw `position` only | — |

## 4. Players, attributes & personality

| Feature | Status | Implementation | Tests |
|---|---|---|---|
| Procedural players, positions, backstories | ✅ | `generateRandomPlayer` (`player.js`) | `game.test.js` "player generation" |
| Condensed attribute set, 1–99 internal / 1–20 display | 🔷 | `clampRating` (`player.js`), `toTwentyScale` (`constants.js`) | `game.test.js` "player generation" |
| Personality traits (9) + hidden attributes (5) | ✅ | `generatePersonality`, `generateHiddenAttributes` | `game.test.js` "player generation" |
| Consistency/versatility/adaptability/controversy wired to systems | ✅ | `match.js`, `transfers.js`, `events.js` | covered across suites |
| **Personality pros/cons** FM-style descriptors | ✅ | `deriveProsAndCons` (`playerDisplay.js`), `PlayerModal.jsx` | `game.test.js` "pros and cons" |
| Age-gated visibility (grades → range → full) | ✅ | `visibilityForAge` (`player.js`) | `game.test.js` "pros and cons" (young prospect) |
| Development Ceiling as a distinct hidden stat | ❌ | implicit via `dynamicPotential` only | — |
| Dynamic Potential (rise/fall) | ✅ | `evolvePotential`, `developPlayerAttributes` | `game.test.js` "player generation" (potential cap) |

## 5. Player comparison

| Feature | Status | Implementation | Tests |
|---|---|---|---|
| Multi-source compare (squad, academy, scouted, shortlist, recruits, agent) | ✅ | `comparablePlayers` (`saveCompatibility.js`), `PlayerCompareModal.jsx` | e2e `smoke.spec.js` "players can be selected and compared" |
| Compare **scope limit** | 🟡 | `MAX_COMPARE = 4` (`App.jsx`); up to 4 players at once, side-by-side attributes/personality | e2e compare test |

## 6. Youth academy & competitions

| Feature | Status | Implementation | Tests |
|---|---|---|---|
| Canonical non-overlapping age bands (U13–U21) | ✅ | `AGE_GROUPS`, `getAgeGroup` (`constants.js`) | `game.test.js` "canonical youth age bands" |
| Regional youth league (12-team division) | 🔷 | `REGION_DIVISION_SIZE`, `createYouthSeason` (`youth.js`) | `game.test.js` "youth season reset" |
| Manual youth lineup drives **participation** | ✅ | `selectedEleven`, `playYouthRound` (`youth.js`) | `game.test.js` "youth participation and reporting" |
| Only participants get apps/goals/ratings/development | ✅ | `playYouthRound` | `game.test.js` "only credits the fielded XI…" |
| Watch fixture: Highlights / **Full Report** (text) | 🟡 | `previewYouthFixture` (`youth.js`), `YouthCompetitions.jsx` — no live half-time management (that's senior LiveMatch) | `game.test.js` "reuses a watched result verbatim…" |
| Cached watched result reused (no reroll) | ✅ | `playYouthRound` cache path | `game.test.js` "reuses a watched result verbatim…" |
| **Age-group-specific** season awards | ✅ | `computeYouthAwards` (`youth.js`) | `game.test.js` "age-group-specific youth awards" |
| Youth cups (National/Elite/Champions) | 🔷 | `playYouthCups` — abstracted 3-round chain, not watchable | `game.test.js` "youth system" |
| Inter-region play / youth P&R / "watch all" | ❌ | single self-contained division | — |

## 7. Academy DNA, infrastructure & prestige

| Feature | Status | Implementation | Tests |
|---|---|---|---|
| Academy DNA (primary + secondary strands at L4–5) | ✅ | `activeDnaTypes`, `dnaTacticalBonus` (`constants.js`/`match.js`) | `systemsIntegration.test.js` "Academy DNA integration" |
| Academy levels 1–5, timed construction | ✅ | `ACADEMY_LEVELS`, `academyUpgrade` (`engine.js`) | `systemsIntegration.test.js` "construction, migration…" |
| Academy prestige 0–100 + milestones | ✅ | prestige tracking (`engine.js`), `PRESTIGE_MILESTONES` | — |
| DNA history/timeline in Legacy | ❌ | — | — |

## 8. Recruitment, transfers, agents & economy

| Feature | Status | Implementation | Tests |
|---|---|---|---|
| External recruitment battles, poaching defense | ✅ | `recruitment.js` | `game.test.js` "recruitment and poaching" |
| Career-goal-driven transfers, agent offers | ✅ | `transfers.js` | `game.test.js` "transfers and contracts" |
| Loans (U17+), sell-on for poached players | ✅ | `canLoanOut`, `poachingCompensation` (`transfers.js`) | `game.test.js` "canonical youth age bands" (loan boundary) |
| Weekly finances (wages/tickets/broadcast/sponsor) | ✅ | `economy.js` | `game.test.js` "economy" |
| Wonderkid Protection activation, promise deadlines, attachment accrual | ❌ | fields exist, no trigger | — |
| Transfer add-on clauses / buy-back | ❌ | — | — |

## 9. Staff

| Feature | Status | Implementation | Tests |
|---|---|---|---|
| Staff market: ratings, personality, 1–2 pos / 0–2 neg traits | ✅ | `createStaffMember` (`staff.js`) | `game.test.js` "staff market"; e2e "staff market…" |
| 38 traits (21 pos + 17 neg) wired to real systems via tags | ✅ | `POSITIVE/NEGATIVE_STAFF_TRAITS`, `staffTraitBonus` | `game.test.js` "staff market" (trait-tag summing) |
| Remaining 172 catalog traits | ❌ | need director role, job market, culture score, set-pieces, factories, rarity tier | — |

## 10. Legacy, career & save management

| Feature | Status | Implementation | Tests |
|---|---|---|---|
| Manager reputation (0–100), season history | ✅ | `managerRepDelta`, `legacy.js` | `game.test.js` "engine weekly tick and season rollover" |
| Hall of Fame, trophies, Ballon d'Or, best intakes | ✅ | `legacy.js` | `systemsIntegration.test.js` |
| Multiple named save slots | ✅ | `App.jsx` save list, `dynasty-academy-saves` key | `saveCompatibility.test.js` |
| Save **rename / duplicate / export / import** | ✅ | `renameSavedGame`, `duplicateSavedGame`, `exportSavedGame`, `importSavedGame` (`App.jsx`) | — |
| Save **summary card** | 🟡 | denormalized `summary` (season/week/day/mode/difficulty/tier/balance/academyLevel) — **omits league position & reputation** | `saveCompatibility.test.js` |
| Legacy save migration (legacy key → schema) | ✅ | `migrateGameState`, `saveCompatibility.js` | `saveCompatibility.test.js` "historical save compatibility" |
| Club Museum, Manager-Legacies view, milestone memories | ❌ | — | — |

## 11. Document-by-document verdicts

| Document | Verdict |
|---|---|
| `README.md` | Reconciled — match engine, layout, and No-Sacking-except-Legend corrected. |
| `Dynasty_Academy_Manager_GDD.md` | Design vision; reconciliation banner + 18/34, cup sizes, attribute scale, match-engine status, sacking exception added inline. |
| `# ⚽ Youth Matches & Competitions.md` | Current (age bands, 12-team regional division, Full Report, participation, cached results). |
| `Youth_Teams_And_Youth_Competitions_Implemented.md` | Reconciled — 12-team division, Full Report, participation, age-group awards. |
| `League_Universe_And_Competitions_Implemented.md` | Accurate (32/16 cups, Super Cup, 3-up/3-down, cup matchdays). |
| `Missing_Features.md` | Reconciled — live match, subs/opponent AI, half-time talks, persistent AI squads, personality pros/cons, save mgmt moved to Implemented; residual gaps kept. |
| `Staff_Traits_Implemented.md` | Reconciled — 172 (not 173); subs/team-talk systems now exist but unwired. |
| `Staff_Traits_Description.md` | Reconciled — subs/team-talk system notes. |
| `Staff_Traits_Catalog.md` | Reference catalog (210 traits) — unchanged; 38 wired (see Implemented doc). |
| `Player_Personality_Traits.md` | Accurate — pros/cons now live in `deriveProsAndCons`/`PlayerModal.jsx`. |
| `FM26_Attributes_Reference.md` | Accurate — condensed 1–99 model + mapping. |
| `#Football Formations Master Guide.md` | Design reference — 11 formations match `formationLayouts.js`; "Custom Formations" (Expert) is ❌ Missing. |
| `# ⚽ Talent Poaching & Recruitment.md` | Design vision — core recruitment/poaching built; named story arcs, protection activation, Golden-Gen Wars ❌ (tracked in `Missing_Features.md`). |
| `Improvement_Ideas.md` | Backlog — unchanged; unbuilt items tracked in `Missing_Features.md`. |

---

*Generated during the docs⇄code reconciliation pass. Re-run the audit whenever a system in `src/logic/` changes shape.*
