# ⚽ DYNASTY ACADEMY MANAGER
### Game Design Document | Version 1.0
*"Football Manager meets EA FC Youth Academy meets Retro Bowl Dynasty Mode"*

> **CONFIDENTIAL | INTERNAL DEVELOPMENT DOCUMENT**

> **⚠️ Design vs. Implementation.** This GDD is the long-term *design vision* and intentionally aims higher than the shipped MVP. Where the two differ, the code is the source of truth. Key reconciliations: senior leagues ship as **18 teams / 34 weeks** (not 20/38); the National Cup is **32** teams and the League Cup **16** (not 80/40); attributes are stored on a **1–99** internal scale and displayed 1–20; and the "no sacking" rule has one exception in **Legend Mode**. For a full per-feature status audit (Implemented / Partially Implemented / Missing / Deliberately Simplified) with links to source files and tests, see [`Implementation_Status.md`](./Implementation_Status.md).

---

## Table of Contents

| # | Section |
|---|---------|
| 1 | [Vision & Pillars](#1-vision--core-pillars) |
| 2 | [USP — Unique Selling Points](#2-usp--unique-selling-points) |
| 3 | [Game Modes](#3-game-modes) |
| 4 | [Core Gameplay Loop](#4-core-gameplay-loop) |
| 5 | [League Universe & Competitions](#5-league-universe--competitions) |
| 6 | [Youth Leagues](#6-youth-leagues) |
| 7 | [Academy DNA](#7-academy-dna) |
| 8 | [Youth Academy System](#8-youth-academy-system) |
| 9 | [Player Attributes](#9-player-attributes) |
| 10 | [Personality System](#10-personality-system) |
| 11 | [Hidden Attributes](#11-hidden-attributes) |
| 12 | [Dynamic Potential](#12-dynamic-potential-system) |
| 13 | [School & Private Life](#13-school--private-life-system) |
| 14 | [Wonderkid Story Engine](#14-wonderkid-story-engine) |
| 15 | [Golden Generation System](#15-golden-generation-system) |
| 16 | [Talent Recruitment](#16-talent-recruitment) |
| 17 | [Academy Infrastructure](#17-academy-infrastructure) |
| 18 | [Academy Prestige](#18-academy-prestige) |
| 19 | [Tactics System](#19-tactics-system) |
| 20 | [Match Engine](#20-match-engine) |
| 21 | [Transfer Market](#21-transfer-market) |
| 22 | [Agent System](#22-agent-system) |
| 23 | [Economy System](#23-economy-system) |
| 24 | [Career & Reputation System](#24-career--reputation-system) |
| 25 | [Difficulty Settings](#25-difficulty-settings) |
| 26 | [Legacy System](#26-legacy-system) |
| 27 | [Endgame Vision](#27-endgame-vision) |

---

## 1. Vision & Core Pillars

**Dynasty Academy Manager** is a long-term football management game with a focus on youth development, talent progression, and club building. The player simultaneously takes on the roles of:

- Academy Director
- Head Coach
- Head Scout
- Sporting Director
- Club Owner *(optional)*

**The goal is not to buy as many stars as possible. The goal is:**

> **Discover an unknown 13-year-old, develop them, and celebrate them as a club legend years later.**

*Every save file should create unique stories across 100+ seasons.*

---

## 2. USP — Unique Selling Points

| Feature | Description |
|---------|-------------|
| 🌟 **Youth Academy as the Core** | The academy is more important than transfers. Everything revolves around developing homegrown talent. |
| 🌟 **Dynamic Potential** | Potential can rise or fall. No guaranteed wonderkids — every player's ceiling is earned. |
| 🌟 **Academy DNA** | Each club develops specific player types better. Over time, a genuine footballing identity emerges. |
| 🌟 **Wonderkid Story Engine** | Every player has a unique background story, creating emotional investment and memorable careers. |
| 🌟 **Golden Generations** | Legendary youth cohorts appear rarely — a once-in-a-decade event that reshapes the club. |
| 🌟 **100+ Season Dynasty** | Hall of Fame, record books, and club history persist permanently across all seasons. |
| 🌟 **No Sacking** | The player builds a long-term dynasty. Failure leads to challenge, not game over. |

---

## 3. Game Modes

| Mode | Tier | Scope | Target Audience |
|------|------|-------|-----------------|
| 🧢 **Coach Mode** | Entry level | Squad, tactics, training, league, matchday, analytics, inbox, and settings. | New players, casual fans |
| 👔 **Manager Mode** | Standard | Coach Mode + academy, youth competitions, recruitment, scouting, transfers, contracts, and staff. | Core audience |
| 👑 **Dynasty Mode** | Full experience | Manager Mode + finances, facilities, sponsors, club DNA, senior competitions, and legacy. | Veterans |
| 🏗️ **Founder Mode** | Hardcore challenge | Full Dynasty scope while building from League Two with a 2,500-seat stadium, no budget, and no history. | Hardcore players |

### Founder Mode — Long-term Goal

> **Win the Champions League with at least 80% homegrown players — starting from League Two with a Level 1 academy, a 2,500-seat stadium, no budget, and no history.**

---

## 4. Core Gameplay Loop

The game is structured around a **7-day weekly cycle**. Each day has a distinct focus area:

| Day | Focus Area | Key Activities |
|-----|-----------|----------------|
| 🏋️ **Monday** | Training Centre | Plan weekly training schedule · Schedule individual development sessions · Assign mentors to young players · Manage injuries and recovery |
| 🔭 **Tuesday** | Scouting Day | Review scout reports · Observe potential talent · Invite players to trial sessions |
| 🏫 **Wednesday** | Academy Review | Analyse U13 performance metrics · Review U15 progression · Check U17 loan updates · Evaluate U19 first-team readiness |
| 📋 **Thursday** | Tactics Day | Opponent analysis · Set-piece preparation · Formation & role adjustments |
| 🏟️ **Friday** | Club Day | Press conference · Contract negotiations · Sponsor meetings · Player & family conversations |
| ⚽ **Saturday** | Matchday | First team league or cup match · Youth team fixtures · Live management & half-time decisions |
| 📊 **Sunday** | Weekly Report | Review player development · Financial summary · Transfer window activity · Injury updates |

---

## 5. League Universe & Competitions

### Professional Leagues

> **Implemented as 18 teams / 34 weeks.** Each division runs **18 clubs** (17 AI + the player's club), producing a **34-round** double round-robin that fits the 34-week senior calendar (`createPyramid`/`teamsForTier` in `src/logic/league.js`, schedule generation in `src/App.jsx`). The 20-team/38-week figures below are the original design target; prefer 18/34. Promotion & relegation are **3 up / 3 down** (`processPromotionRelegation`).

| League | Teams (design → shipped) | Level |
|--------|--------------------------|-------|
| **Premier Division** | 20 → **18** | First Division |
| **Championship** | 20 → **18** | Second Division |
| **League One** | 20 → **18** | Third Division |
| **League Two** | 20 → **18** | Fourth Division |

### International Competitions

> **Deliberately Simplified.** Continental football is modelled as an abstracted group stage + knockout for the player's club only (`createContinentalCampaign`/`simulateContinentalWeek` in `src/logic/league.js`), not a full 32-team field.

| Competition | Format |
|-------------|--------|
| **Champions League** | Group + Knockout (abstracted) |
| **Europa League** | Group + Knockout (abstracted) |
| **Conference League** | Group + Knockout (abstracted) |

### Domestic Cup Competitions

> **Implemented cup fields:** National Cup **32**, League Cup **16** (`createCup` in `src/logic/league.js`, `CUPS` in `src/logic/constants.js`). The 80/40 figures were the design target; prefer 32/16. The Super Cup is a one-off Final between the league champion and a domestic cup winner (`createSuperCup`), created at season rollover.

| Cup | Teams (design → shipped) | Qualifier |
|-----|--------------------------|-----------|
| **National Cup** | 80 → **32** | Knockout bracket |
| **League Cup** | 40 → **16** | Knockout bracket |
| **Super Cup** | 2 | League Champion vs Cup Winner |

---

## 6. Youth Leagues

Each age group operates its own national league system with four regional divisions and dedicated youth competitions:

| Age Group | Divisions | Regions | Teams | Notes |
|-----------|-----------|---------|-------|-------|
| **U13** | 4 Regional Leagues | N / S / E / W | 80 | Initial talent identification |
| **U15** | 4 Regional Leagues | N / S / E / W | 80 | Potential revealed |
| **U17** | 4 Regional Leagues | N / S / E / W | 80 | Mentoring & loans begin |
| **U19** | 4 Regional Leagues | N / S / E / W | 80 | Pro contract eligibility |
| **U21 / Reserve** | National League | — | 60 | Bridge to first team |
| **Youth Champions League** | European Competition | — | 32 | Elite clubs only |
| **Elite Academy Cup** | Prestige Cup | — | 32 | Top 32 academies |

> **Implementation note (regional format).** The table above is the long-term design vision. The shipped game abstracts each age group's national pyramid down to the **single regional division the player's academy actually competes in** — a practical `REGION_DIVISION_SIZE` (12) club division that plays a full home-and-away season (22 rounds) inside the existing **34-week senior calendar**. A literal 80-team division would need 158 rounds and could never finish in a season, so it is deliberately not modelled. Age banding follows the canonical `AGE_GROUPS` constant (U13 13–14, U15 15–16, U17 17–18, U19 19–20, U21 21), which is the single source of truth for grouping, eligibility, contracts, loans, promotion, and UI labels.

---

## 7. Academy DNA

Every club possesses a core footballing identity — a **DNA** — that determines which player types it develops most effectively. This DNA is established during club creation (or inherited from an existing club's history) and evolves slowly over time through coaching decisions and transfer philosophy.

| DNA Type | Primary Effect | Example Player Type Produced |
|----------|---------------|------------------------------|
| **Technique** | Enhanced ball control & first touch | Creative midfielders, technical wingers |
| **Pace** | Superior acceleration & speed attributes | Explosive forwards, attacking fullbacks |
| **Mentality** | Improved resilience & work rate | Box-to-box midfielders, pressing specialists |
| **Creativity** | Better decision-making & vision | Playmakers, number 10s |
| **Athleticism** | Superior physical development | Dominant centre-backs, physical strikers |
| **Goalkeeping** | Enhanced keeper attributes overall | World-class goalkeepers |

> **Example:** After 30 seasons of Technique DNA investment, Dynasty FC becomes recognised as *"the club that produces Europe's finest midfielders."* This reputation attracts talent globally.

---

## 8. Youth Academy System

The academy is structured across four age groups, each with progressively deeper systems and responsibilities:

| Group | Ages | Visible Attributes | New Systems |
|-------|------|--------------------|-------------|
| **U13** | 13–14 | Technique (A–F), Athleticism (A–F), Mentality (A–F) | Basic training, initial scouting |
| **U15** | 15–16 | All U13 attributes + Potential rating + Personality traits | Potential revealed, personality system active |
| **U17** | 17–18 | Full attribute profile visible to coaching staff | Mentoring, loan deals, specialist training programmes |
| **U19** | 19–20 | Complete profile, hidden attributes partially revealed | Professional contracts, B-team integration, first-team call-ups |

---

## 9. Player Attributes

Player attributes are grouped into three categories.

> **Scale (implemented):** attributes are stored on a **1–99** internal scale (`clampRating` in `src/logic/player.js`) and **displayed on a 1–20 scale** via `toTwentyScale()` (`src/logic/constants.js`). The design tables in this GDD quote the 1–20 display scale. See [`FM26_Attributes_Reference.md`](./FM26_Attributes_Reference.md) for the full attribute set and mapping.

| Technical (1–20) | Physical (1–20) | Mental (1–20) |
|-----------------|-----------------|---------------|
| Dribbling | Pace | Decision-making |
| Passing | Stamina | Concentration |
| Ball Control | Strength | Bravery |
| Shooting | Agility | Teamwork |
| Crossing | — | — |

---

## 10. Personality System

Personality traits are rated **1–20** and directly influence a player's long-term development, in-game performance, contract behaviour, and career trajectory.

| Trait | Impact on Development | Impact on Career |
|-------|----------------------|-----------------|
| **Professionalism** | Training quality & attribute growth rate | Contract reliability, fewer disciplinary issues |
| **Ambition** | Faster progression when challenged | Transfer requests if stagnating |
| **Loyalty** | Wage demands moderated | Less likely to force exit, longer contracts |
| **Discipline** | Consistent output in training | Fewer injuries, stable form |
| **Leadership** | Boosts surrounding players' development | Captain material, dressing room influence |
| **Composure** | Performs under high pressure moments | Big-match performances, penalty taker |

---

## 11. Hidden Attributes

Hidden attributes are not visible in standard views. Only scouts with sufficient ability can uncover them. They add a layer of risk and discovery to every signing and youth intake.

| Hidden Attribute | Effect |
|-----------------|--------|
| **Work Rate** | Determines off-ball movement and pressing intensity |
| **Big Match Mentality** | Performance multiplier in finals, derbies, and decisive matches |
| **Injury Susceptibility** | Hidden modifier increasing or decreasing injury frequency |
| **Development Ceiling** | Hard cap on how high attributes can ultimately reach |
| **Team Chemistry** | Bonus or penalty applied when playing alongside specific teammates |

---

## 12. Dynamic Potential System

Potential is **not fixed**. It responds to training quality, personality, environment, and random life events. This is the central design philosophy of Dynasty Academy Manager.

| Starting Potential | Outcome Potential | Resulting Tier | Likelihood |
|-------------------|------------------|----------------|------------|
| 150 (at age 15) | 190+ | **World Class / Ballon d'Or Contender** | Rare |
| 150 (at age 15) | 170–189 | **International Starter** | Moderate |
| 150 (at age 15) | 155–169 | **Solid Professional** | Common |
| 150 (at age 15) | 120–154 | **Failed Talent / Career Pro** | Possible |

> **Design principle:** There are no guaranteed wonderkids. Every talent is a project. Every project is a story.

---

## 13. School & Private Life System

Youth players are not just footballers — they are teenagers. Their lives outside football directly impact their development. Managers must respond to personal situations wisely.

### Possible Disruptions

- Poor academic performance triggering mandatory study leave
- Homesickness in players relocated from other regions
- Social media controversy damaging club reputation
- Family disputes over playing time or contract terms
- Overtraining causing burnout or long-term mental fatigue

### Manager Responses

| Response Option | Likely Outcome |
|----------------|---------------|
| **Assign Club Psychologist** | Reduces mental pressure, may stabilise potential loss |
| **Assign Senior Mentor** | Transfers positive personality traits over time |
| **Personal Manager Meeting** | Builds trust, loyalty increases; short-term disruption resolved |
| **Issue Disciplinary Action** | Immediate behaviour correction; risks loyalty drop |
| **Contact Family Directly** | Resolves family conflict; can secure long-term commitment |

---

## 14. Wonderkid Story Engine

Every player has a **procedurally generated background story**. These stories create emotional investment and make each career feel unique, even within the same save file.

| Archetype | Story Flavour |
|-----------|--------------|
| **Son of a Legend** | Pressure of a famous surname; carries expectations from day one |
| **Refugee** | Escaped hardship; extraordinary resilience and hidden mental strength |
| **Street Footballer** | Undiscovered talent with raw skill; adapts slowly to tactical discipline |
| **Village Prodigy** | Beloved locally; homesick if moved; exceptional loyalty if retained |
| **Late Developer** | Initial low ratings; potential spikes dramatically in mid-to-late teens |
| **Sibling of a Pro** | Motivated by rivalry; strong ambition trait; wants to prove himself |

---

## 15. Golden Generation System

Once every **8–15 years**, a cohort of exceptional youth talent arrives simultaneously. This is one of the most exciting and challenging moments in any Dynasty save.

| Cohort Type | Elite Talents | Frequency | Special Events |
|-------------|--------------|-----------|----------------|
| **Standard Year** | 2–4 quality prospects | Every year | None |
| **Strong Intake** | 4–6 above-average talents | Every 3–5 years | Minor media coverage |
| **Golden Generation** | 6–10 elite prospects | Every 8–15 years | National media, academy prestige bonus, legacy entry |

---

## 16. Talent Recruitment

External talent acquisition is unlocked at **Academy Level 3**. Recruitment methods differ by age group and are influenced by multiple factors beyond pure finances.

### Recruitment Methods by Age Group

| Age Group | Available Recruitment Methods |
|-----------|------------------------------|
| **U13–U15** | Trial sessions, family meetings, scholarship offers, showcase tournaments |
| **U16–U19** | Youth transfers, academy competition recruitment, agent-brokered deals |

### Key Recruitment Factors

- **Club Prestige** — overall reputation and recent success
- **Academy Prestige** — specific reputation for developing players
- **Guaranteed Playing Time** — youth players prioritise development
- **Club DNA match** — talent gravitate to clubs that develop their natural strengths
- **Geographic Distance** — proximity to home matters, especially for U13–U15
- **Existing Friendships** — players follow friends into same academies

---

## 17. Academy Infrastructure

Academy infrastructure directly impacts talent development rates, recruitment reach, and long-term club prestige. Upgrades require both capital investment and time.

| Level | Name | Capabilities Unlocked | Typical Cost |
|-------|------|-----------------------|-------------|
| **1** | Local Sports Pitch | Basic U13 intake, 1 scout, minimal facilities | Starting condition |
| **2** | Training Centre | U13–U15 programme, 2 scouts, sports scientist | £500k–£2m |
| **3** | Elite Academy | Full U13–U19, external recruitment, video analysis | £2m–£10m |
| **4** | World-Class Centre | International scouting, performance lab, dual-specialisation DNA | £10m–£40m |
| **5** | Global Talent Centre | Worldwide pipeline, multiple DNA strands, self-sustaining prestige | £40m+ |

---

## 18. Academy Prestige

Academy Prestige is a **0–100 score** reflecting the club's global reputation as a developer of talent.

| Prestige Drivers (Increases) | Milestones & Rewards |
|-----------------------------|---------------------|
| Winning domestic and European titles | **Prestige 50+:** Top regional talent attracted automatically |
| Producing senior international players | **Prestige 70+:** International scouting range doubles |
| Successful high-value academy player sales | **Prestige 90+:** Elite talent self-applies, sponsor investment triples |
| Homegrown players becoming club legends | **Prestige 100:** *"Academy of the Century"* — permanent global legacy status |
| Ballon d'Or winners developed at the club | |

---

## 19. Tactics System

### Available Formations

- **4-3-3** — Possession-based width and pressing
- **4-2-3-1** — Balanced structure with creative freedom
- **4-4-2** — Classic defensive solidity and directness
- **3-5-2** — Wing-back dominance, compact midfield
- **Tactical instruction sliders** — customise the behaviour of every supported formation

### Playing Styles

| Style | Key Characteristics |
|-------|-------------------|
| **Tiki-Taka** | Short passing, high possession, constant movement and rotation |
| **Gegenpressing** | Immediate ball-win after losing possession, high energy, vertical |
| **Possession Play** | Patient build-up, control tempo, low risk passing |
| **Counter-Attack** | Deep defensive block, rapid transitions, pace on the break |
| **Direct Play** | Long ball, aerial duels, quick delivery to striker |
| **Defensive Block** | Low block, structured compactness, 1-0 game management |

### Tactical Detail Sliders

- **Pressing Height** — from deep block to ultra-high press
- **Team Width** — narrow counter to wide attacking play
- **Tempo** — slow build-up to rapid direct football
- **Pass Risk** — safe recycling to killer-ball tendency
- **Defensive Line** — deep to offside trap

---

## 20. Match Engine

Matches are visualised through a **2D live match view** with interactive management — **implemented** in `src/logic/match.js` (minute-by-minute live engine) and `src/components/LiveMatch.jsx` (the watchable pitch). The one-shot `simulate()` is a thin wrapper over the same live engine. Tested in `tests/unit/game.test.js` ("live match engine…" suites).

### Display Features

| Feature | Status |
|--------|--------|
| Real-time momentum indicator and swing events | ✅ Implemented (`state.momentum`) |
| Live statistics panel (shots, on-target, xG, subs) | ✅ Implemented |
| Moving ball / player dots on a 2D pitch | ✅ Implemented (`LivePitch`) |
| Live position **heatmaps** per player | ❌ Missing (dots only, no heatmap) |
| Possession-zone visualisation | ⚠️ Partial (possession stat only, no zone map) |
| Highlight-reel replays | ⚠️ Partial (a text Highlights/Full-report event feed, no video replay) |

### In-Match Manager Controls

| Action | Status |
|--------|--------|
| **Change Formation** | ✅ Implemented — `setLiveFormation` remaps on-pitch players by best fit, no duplicates |
| **Substitutions (up to 5)** | ✅ Implemented — `substituteLive`, with forced injury subs and opponent-AI subs (`aiManage`) |
| **Tactical sliders** (tempo, pressing, defensive line, team width, pass risk) + **playing style** | ✅ Implemented — `setLiveTactic`; also quick presets (`applyPresetLive`) |
| **Team Talk** | ✅ Implemented — **half-time** talk with personality-dependent reactions (`applyHalfTimeTalk`) |
| **Adjust Roles** (advanced-forward/poacher/etc. without subbing) | ❌ Missing — only raw `position`, no role system |
| **Time-Wasting / tactical fouls** | ❌ Missing |

---

## 21. Transfer Market

Player transfers are driven by **individual career goals**, not purely by financial offers. Every player has defined ambitions that must be satisfied for a deal to proceed.

| Career Goal | Transfer Implication |
|-------------|---------------------|
| **Champions League football** | Will reject higher wages to join a CL club |
| **First-team playing time** | Refuses moves to clubs where they will bench |
| **Home proximity** | Strong preference for clubs within home region |
| **Financial security** | Wage package is primary factor; club prestige secondary |
| **Legacy at one club** | May sign below-market contracts to stay; responds to loyalty gestures |

---

## 22. Agent System

Agents act as intermediaries between clubs and players. They introduce complexity and opportunity into transfer negotiations.

- Demand transfer for client if development stalls
- Negotiate wage increases above initial offers
- Block contract renewals to force a transfer window move
- Proactively offer unsolicited players to the manager
- Build multi-club relationships that influence deal feasibility

---

## 23. Economy System

| Revenue Streams | Expenditure Categories |
|----------------|----------------------|
| Match-day ticket sales | Player and staff wages |
| Shirt and merchandise sales | Academy infrastructure upgrades |
| Broadcast and TV rights payments | Stadium expansion and maintenance |
| Commercial sponsorship deals | Scouting network costs |
| Player transfer sales (fees and add-ons) | Player transfer purchases |
| Prize money from cup and league competitions | Training equipment and facilities |

---

## 24. Career & Reputation System

The player **cannot be sacked** on the standard difficulties. Instead, the game tracks **Manager Reputation (0–100)** as the primary measure of long-term success.

> **Exception (implemented):** **Legend Mode** is the one difficulty that *can* end a career — if board confidence collapses to `<= 5`, `processWeeklyTick` (`src/logic/engine.js`) sets `world.gameOver = 'SACKED…'`. This is the deliberate "no second chances" clause of Legend Mode (see §25).

| Reputation Increases | Reputation Decreases |
|---------------------|---------------------|
| Winning domestic and European titles | Relegation from current division |
| Developing homegrown players into professionals | Financial mismanagement or club debt |
| High percentage of self-developed starters | Sustained poor results (3+ bad seasons) |
| Producing international players and Ballon d'Or contenders | Major player scandals or dressing room breakdown |

---

## 25. Difficulty Settings

| Icon | Difficulty | Description |
|------|-----------|-------------|
| 🟢 | **Youth Coach** | Forgiving systems, assisted AI, tutorial guidance active |
| 🔵 | **Academy Director** | Standard challenge, tactical AI competitive, no tutorial |
| 🟠 | **Dynasty Architect** | Hard financial model, realistic attribute growth, AI at full strength |
| 🔴 | **Football Genius** | No hand-holding, injuries frequent, transfers difficult, realism maximised |
| ⚫ | **Legend Mode** | Extreme realism, permadeath of career momentum, no second chances |

---

## 26. Legacy System

The Legacy System records the **permanent, cumulative history** of the club across all seasons. It persists forever — outlasting individual managers, eras, and dynasties.

| Legacy Category | What Is Recorded |
|----------------|-----------------|
| **Hall of Fame** | All players who reached club legend status |
| **Club Records** | Goals, appearances, assists, clean sheets per season and all-time |
| **Historic Trophies** | Full trophy cabinet with season, manager, and key squad names |
| **Ballon d'Or Winners** | All players who won the award while at or developed by the club |
| **Best Youth Intakes** | Top-rated cohorts with full player profiles preserved |
| **Club Museum** | Interactive archive of milestone matches, transfers, and events |
| **Manager Legacies** | Reputation score history and personal trophy records |

---

## 27. Endgame Vision

After 100 seasons, the game presents the manager with a final **Legacy Score** — a comprehensive rating of everything they built. But the true endgame is not a number.

> **After 100 seasons, the player should be able to say: *"I built this club."* — Not through expensive transfers, but through generations of talent discovered in unknown places, developed with patience, and transformed into legends.**

*The endgame is the story. Every hall of fame entry, every golden generation, every wonderkid who defied expectations — they are the legacy. The trophy cabinet is proof. The academy is the soul.*

---

*⚽ Dynasty Academy Manager | Game Design Document v1.0 ⚽*

*Internal Development Document | Not for Distribution*

---

## Appendix: Implemented rules (TypeScript engine)

What the TypeScript game actually does where it differs from, or makes concrete, the design above.
Tunable numbers live in `src/logic/rules.ts`.

### Calendar and randomness (Phase A)
- A season is 34 league weeks; day 1 of a week is Monday (season start: Monday 31 August 2026).
- Every save runs on one seeded random generator (`src/logic/rng.js`); the seed is stored with the save (`world.rngSeed`).
- Game state orchestration runs headlessly in `Session` (`src/logic/session.ts`).

### Transfers: sell-on clauses & contracts (Phase B)
- Accepting an incoming offer that carries a sell-on stores the clause (once).
- An academy raid (poaching) keeps the announced 15% sell-on as a stored clause.
- A new save's contracts are spread over 1–4 years (under-18s at most 3), so they do not all expire together.
- Expiring academy contracts not covered by the youth contract ladder renew for 1 year at potential 70+, otherwise release.

### Competition calendar (Phase C)
- One fixture calendar per club (`src/logic/calendar.ts`): league rounds on Saturday or Sunday, continental games on Tuesday, National Cup / League Cup / Super Cup ties on Wednesday (Thursday, then Friday, when Wednesday would leave no rest day).
- A club always gets at least one full rest day between two matches; `resolveRest` moves the league game between Saturday and Sunday or the cup tie to its fallback day to guarantee it.
- 18 teams, 34 weeks, a 32-team National Cup; the continental format stays abstract (three group games, two wins go through, then four knockout rounds against drawn foreign clubs), and every continental game is a real match of your club, playable live or on instant result.
- Every senior match counts for fitness, injuries, cards, and appearances. A due fixture is never skipped: advancing the day plays it on instant result if it was not played.
- Suspensions are served per match the club plays, not per week.
- Fitness recovers every day (`2.5` a day plus the medical bonus / 7; `1.0` a day while injured). Tired players are injured more often (+100% risk per `12.5` points of match fitness below `75`), and automatic line-ups rest anyone below `60` fitness when enough fit players remain.

### Youth contract ladder (Phase D)
- Implemented in `src/logic/youthContracts.ts`:
  - Ages 13–15: youth registration (no professional contract), renewed every year.
  - 16: a scholarship of 1–2 years. 17: first professional contract; under 18 at most 3 years, from 18 at most 5.
- Every season the Academy screen lists players whose deal ends; retain or release them by the end of week 30 (inbox reminders in weeks 24 and 28). Undecided: retained at potential 70+, otherwise released.
- A retained 16+ player can turn the offer down based on family trust, loyalty, agent aggression, ambition vs club prestige, pathway, and rival approaches (rivals approach unsigned 16+ players from week 20).
- A released player keeps a career record (`world.formerPlayers`); releasing potential 80+ costs 1 academy prestige, 90+ costs 2.
- Every player keeps a club history (`clubHistory`: `joinedSeason`, `joinedAge`, `clubSeasons15to21`, `countrySeasons15to21`). Existing saves migrate without removing anyone.

### Squad registration and homegrown rules (Phase E)
- Implemented in `src/logic/registration.ts` (`Session.syncRegistration`, `setRegistered`, `autoRegister`, `confirmRegistration`, `registrationWeek`):
  - A senior list (`club.registration.domestic`) holds up to 25 players (25 places require 8 homegrown players, at least 4 club-trained — at most 4 association-trained count toward the 8). Each missing homegrown/club-trained player reduces the cap down to a minimum of 17.
  - Club-trained: `>= 3` seasons at this club aged 15–21 (`clubSeasons15to21`); homegrown: `>= 3` seasons in the country aged 15–21. Players 21 or younger (`age <= 21`) are exempt and need no slot.
  - Registration locks between transfer windows (Summer weeks 1–5, Winter weeks 17–20); outside windows players may only be added into open legal places. Unconfirmed deadlines auto-register the strongest legal lists. Continental competitions use their own `continental` list under the same rules.
  - Below 14 available eligible seniors, academy players aged 16+ serve as emergency matchday cover. AI clubs top up to 22–28 players and register under the same rules.
  - Founder Mode's Champions League objective (`src/logic/objectives.js`) counts club-trained starters in the winning XI (`>= 80%`).

### Academy intake realism (Phase F)
- Implemented in `src/logic/intake.ts` (`generateRealisticIntake`, `applySeasonPotentialUncertainty`, `normalizeProspectsState`):
  - Intakes draw potentials from difficulty targets at level 3 (`youth-coach` 20% 80+ / 4% 90+, `academy-director` 12% / 2%, `dynasty-architect` 9% / 1.2%, `football-genius` 6% / 0.7%, `legend` 4% / 0.4%), scaled by academy level (`[0.5, 0.75, 1.0, 1.3, 1.6]`), capped staff/campus/prestige modifier (`+/- 30%`), and class (`golden` 1/12 with `2.5x` odds, `strong` 1/4 with `1.4x`, `standard` balancing long-run average to `1.0`). No flat `+8`/`+3` potential boost is added on top.
  - Golden generations spread across at least two youth age groups. Academy prospects aged 15–20 have dynamic potential uncertainty each season (stalling 10% at `>= 80`, breaking through 6% below `75`). Existing save potentials are preserved on migration.

### Board objectives, warnings, and spending limits (Phase G)
- Implemented in `src/logic/board.ts` (`ensureBoard`, `processBoardWeek`, `processBoardNewSeason`, `matchConfidenceDelta`, `spendingBlockReason`):
  - 6 season objectives scaled to club tier, squad strength, and academy level (`league`, `cup`, `finances`, `debuts`, `youth`, `infrastructure`) plus a 3-season multi-year objective (`promotion` or `europe`).
  - Formal board reviews run in weeks 12, 24 (`+1` on track / `-1` behind), and 34 (`+3` met / `-3` missed). Match results move confidence relative to opponent strength and league target (`matchConfidenceDelta` in league matches, `+/-1` in cups).
  - Warnings trigger below confidence `35` (upgrades frozen, transfer fees capped at `20%` of balance) and final warnings below `20` (no transfer fees allowed). Dismissal (`gameOver`) happens **only in Legend Mode** at confidence `<= 5` during a review *after* a prior final warning.

### Transfer compensation and clauses (Phase H)
- Implemented in `src/logic/compensation.ts`:
  - Training compensation (`10k / 20k / 40k / 70k / 100k` by academy level `1–5` × seasons trained aged `15–21`, min `1`) is paid on academy raids (replacing the old training share) and walkouts by players turning down deals (once per player via `trainingCompPaid`).
  - Signing a player aged `<= 23` pays training compensation (`40k/season` for seasons `15–21` trained elsewhere, 1–7 seasons) in addition to the fee.
  - Every graduate departure leaves an appearance clause (`25k` at 10, `50k` at 25, `100k` at 50 apps over 8 seasons). Every sale with a fee adds a `10%` performance add-on at 25 apps, plus a 3-season `2x`-fee buy-back clause for graduates (`activateBuyBackClause`).
  - Illegal approaches log offender fines (`50k`) and club compensation (`25k`) in `world.disciplinary`.

### Financial regulations, repaired economy, & follow-ups (Phase I)
- Implemented in `src/logic/finance.ts`, `src/logic/freeAgents.ts`, and `src/logic/sim.ts`:
  - Wage demands scale by `TIER_WAGE_FACTOR` (`1.0 / 0.65 / 0.42 / 0.30`) × difficulty income multiplier; new saves calibrate starting wages (`60%` income share in Founder Mode with an 18–20 player young squad, `65%` in Dynasty/other modes) to break even. Weekly development no longer mutates contracted wages.
  - Facility upkeep scales by tier (`1.0 / 0.8 / 0.6 / 0.45`).
  - Squad cost ratio = `(senior wages + agent fees + amortised transfer fees capped at 5y)` / non-transfer revenue, checked at season end against `70%` (continental), `85%` (tier 1), `90%` (tier 2), or `100%` (tiers 3–4). Consecutive breaches escalate from warning -> transfer fee embargo -> `6`-point deduction next season.
  - Debt above 1 season's revenue triggers administration (`9`-point deduction, frozen spending, wage-rise ban, morale pressure) until debt drops below `50%` of revenue; existing saves receive 1 grace season.
  - Relegation triggers a `25%` wage cut across squad and staff; free-agent pools of 8 unattached players refresh when transfer windows open (affordable even in administration up to squad median wage).
  - Headless multi-season simulation (`src/logic/sim.ts`, `bench/sim.ts`) verifies 0 errors, 0 fixture clashes, and 0 administration seasons over 120-season batches.

### Match Night UI, SVG charts, and Priority 1 screens
- **Theme (`src/App.css`):** Match Night dark press palette (`ink-900` / `ink-850`, ivory paper text, sunshine `#ffcb05` primary spot accent, editorial condensed numerals via Barlow Condensed, Geist UI copy, Geist Mono tabular figures, position-line badges via `posBadgeClass` in `src/components/uiHelpers.ts`, and `<= 760px` responsive mobile drawer + table scroll containers).
- **SVG Data Visualizations (`src/components/Charts.tsx`):**
  1. `AcademyPipeline`: youth pipeline dot-and-runway SVG chart across U13–U21 with U13 graded markers and clickable prospect navigation.
  2. `PointsRace`: cumulative league points race SVG line chart highlighting the user's club against the division leader and top three.
  3. `ResultsBars`: match-by-match goal-difference bar chart across played league weeks.
  4. `CashComposition`: stacked weekly income vs. expenses breakdown bars with ranked legend.
- **Priority 1 UI Surfaces:**
  - `Registration.tsx` (`Sidebar.jsx` Club section): domestic & continental registration toggles, homegrown/club-trained slot counter, auto-register, and deadline confirmation.
  - `BoardPanel.tsx` (`Dashboard.jsx`): board confidence readout, warning/embargo state, multi-year goal, and live progress for all 6 season objectives.
  - `RetainReleasePanel.tsx` (`Academy.jsx`): expiring youth retain/release decision panel with trust/agent warning context and deadline week display.
  - `TransferClausesPanels.tsx` (`Transfers.jsx`): `FreeAgentsCard` and `ClausesCard` (activate graduate buy-back clauses and inspect appearance/add-on clauses).
  - `FinancialRegsCard.tsx` (`Finances.jsx`): squad cost ratio vs. division/continental limit, wage-to-revenue ratio, grace-season/breach/administration notices.
  - `League.jsx` applies active season points deductions (`applyDeduction`) and displays the deduction banner; `Contracts.jsx` uses `marketWage`; `PlayerModal.jsx` surfaces `CLUB-TRAINED` / `HOMEGROWN` / `U21 EXEMPT` badges; `CalendarModal.jsx` reads unified `Session.playerFixtures()` across league, cups, and continental ties.
