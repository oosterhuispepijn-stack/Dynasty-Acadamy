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

## Appendix: Implemented rules (Rust app)

What the Rust game actually does where it differs from, or makes concrete, the design above.
Tunable numbers live in `rust/constants-rs/src/port/rules.rs`. Updated per Priority 1 phase.

### Calendar and randomness (Phase A)
- A season is 34 league weeks; day 1 of a week is Monday (season start: Monday 31 August 2026).
- Every save runs on one seeded random generator; the seed is stored with the save.

### Transfers: sell-on clauses (Phase B)
- Accepting an incoming offer that carries a sell-on stores the clause (once).
- An academy raid (poaching) keeps the announced 15% sell-on as a stored clause.

### Contracts (Phase B)
- A new save's contracts are spread over 1-4 years (under-18s at most 3), so they do not all
  expire together.
- Temporary academy rule until the youth contract ladder: an academy contract that runs out is
  renewed for one year if the player's potential is 70+, otherwise he is released; the season
  review lists both.

### Competition calendar (Phase C)
- One fixture calendar per club: league rounds on Saturday or Sunday, continental games on
  Tuesday, National Cup / League Cup / Super Cup ties on Wednesday (Thursday, then Friday, when
  Wednesday would leave no rest day).
- A club always gets at least one full rest day between two matches; the calendar moves the
  league game between Saturday and Sunday or the cup tie to its fallback day to guarantee it.
- 18 teams, 34 weeks, a 32-team National Cup; the continental format stays abstract (three
  group games, two wins go through, then four knockout rounds against drawn foreign clubs), but
  every continental game is a real match of your club, playable live or on instant result.
- Every senior match counts for fitness, injuries, cards and appearances. A due fixture is never
  skipped: advancing the day plays it on instant result if it was not played.
- Suspensions are served per match the club plays, not per week.
- Fitness recovers every day (2.5 a day plus a medical bonus; 1 a day while injured). A match
  costs about 10-20. Tired players are injured more often (+100% risk per 12.5 points of match
  fitness below 75), and an
  automatic line-up rests anyone below 60 when enough fit players are left. Playing the same XI
  twice a week leaves it around 63 fitness after five weeks with about a third more injuries,
  against ~100 fitness when rotating.
- The day's tasks follow the calendar: any day with a match asks you to play it.

### Youth contract ladder (Phase D)
- Ages 13-15: youth registration (no professional contract), renewed every year.
- 16: a scholarship of 1-2 years. 17: the first professional contract; under 18 at most 3 years,
  from 18 at most 5. 19-21: development, first team or loans.
- Every season the Academy screen lists players whose deal ends; retain or release them by the
  end of week 30 (inbox reminders in weeks 24 and 28). Undecided: retained at potential 70+,
  otherwise released. Decisions take effect at the season's end.
- A retained 16+ player can turn the offer down: family trust, loyalty, an aggressive agent, an
  ambitious player at a low-prestige club, no pathway to the first team, or a rival's approach
  (rivals approach unsigned 16+ players from week 20) all count.
- A released player keeps a career record (`world.formerPlayers`); releasing potential 80+
  costs 1 academy prestige, 90+ costs 2.
- Every player keeps a club history: season and age he joined, seasons at this club aged 15-21,
  seasons trained in the country aged 15-21. Existing saves are migrated without removing anyone
  (histories of homegrown players are estimated).

### Squad registration and homegrown rules (Phase E)
- A senior list of at most 25. A full list has 8 homegrown players, at least 4 of them
  club-trained (at most 4 association-trained count); each missing one costs one of the 25 places.
- Club-trained: 3 seasons at this club aged 15-21. Homegrown: 3 seasons in the country aged
  15-21 (club-trained counts). Players 21 or younger at the season's start need no place.
- Lists are set at the end of each transfer window (weeks 5 and 20) on the Registration screen;
  "Auto-register" picks the strongest legal lists, and an unconfirmed list is registered
  automatically at the deadline (Coach mode, which has no Registration screen, always is).
  Between windows a player may only be added, into a free legal place; new signings are added
  automatically when a place is free. Continental games use their own list, same rules.
- Unregistered players cannot play: they are left out of the team for manual line-ups, the best
  XI, the AI and live substitutions. With fewer than 14 eligible seniors, academy players aged
  16+ may play as emergency cover.
- AI clubs register automatically under the same rules and keep squads of 22-28.
- Existing saves: `homegrown: true` players count as club-trained; about 70% of other seniors and
  of AI players are homegrown (seeded; half of the AI's homegrown players are club-trained).
- Founder objective: at least 80% club-trained players in the XI that started the won Champions
  League final.

### Academy intake (Phase F)
- Intake potential targets at academy level 3 with neutral staff: Youth Coach 20% 80+ / 4% 90+,
  Academy Director 12% / 2%, Dynasty Architect 9% / 1.2%, Football Genius 6% / 0.7%,
  Legend 4% / 0.4%.
- Academy level multiplies them (L1 x0.5, L2 x0.75, L3 x1, L4 x1.3, L5 x1.6); head of youth, youth
  campus and reputation together move them by at most +/-30%.
- Golden intakes about 1 season in 12, strong about 1 in 4; they raise the odds (x2.5, x1.4), they
  do not guarantee anything, and a golden generation spans at least two age groups.
- Every season academy players aged 15-20 may stall (10% for a dynamic potential of 80+, -4 to -10)
  or break through (6% below 75, +5 to +12). Existing players' potential is never rewritten.

### Board objectives (Phase G)
- Each season the board sets six objectives scaled to the club: a league position (two places
  below where the squad's strength ranks it), a National Cup round (by tier), finances (no more
  debt than at the start), senior minutes for academy graduates (by academy level), the youth share
  of senior appearances (by tier) and one infrastructure improvement. One long-term objective runs
  three seasons: promotion, or European qualification in the top tier.
- Reviews at the end of weeks 12, 24 and 34 (on track +1 / behind -1 per objective; at the season
  review met +3 / missed -3; the long-term objective +10 / -12). Every league result moves
  confidence against expectation: a win, draw or loss against a stronger side counts +3 / +1 / -1,
  against an even side +2 / 0 / -2, against a weaker side +1 / -1 / -3; being 3+ places better than
  the board's target adds 1, 3+ places worse costs 1. Cup ties count +1 / -1.
- Below 35 the board warns, below 20 it gives a final warning. The Dashboard shows confidence,
  each objective's state and any warning.
- "No Sacking" pillar: dismissal is Legend Mode only, at confidence 5 or lower at a review after an
  earlier final warning (the list of difficulties that may dismiss is a constant). Everywhere,
  low confidence limits spending until it recovers: below 35 no upgrades and transfer fees at most
  20% of the balance; below 20 no transfer fees.

### Transfer compensation (Phase H)
- Training compensation: per season trained at the club aged 15-21 (at least one), by academy
  level 10k / 20k / 40k / 70k / 100k. Paid when a raid takes an academy player (it replaces the
  training part of the old poaching payment; the development part stays) and when a player walks
  out after turning down a deal. Each player is compensated for once.
- Every departed graduate (sold, poached or walked out) brings 25k, 50k and 100k when he reaches
  10, 25 and 50 senior appearances at his new club; departed players' appearances are simulated
  each season from their quality against the buying club. These clauses lapse after 8 seasons.
- Every sale carries a performance add-on (10% of the fee at 25 appearances for the buyer). Selling
  a graduate also gives a buy-back: re-sign him for twice the fee within 3 seasons, in a window.
  Sell-on clauses stay as before (at most 30%, paid once on a resale, 4 seasons).
- Illegal approaches: the offender is fined 50k and the club receives 25k; both are logged.
- All clauses are kept in the save, listed on the Transfers screen, paid once and removed when
  paid or expired.

### Economy and financial regulations (Phase I)
- Wages follow the league: a player's demand is scaled by his club's tier (x1, x0.65, x0.42, x0.3
  for tiers 1-4), the difficulty's income factor, and x0.7 under Founder Mode's hardcore income
  rules. A contracted wage only changes when a contract is signed (the original raised it with
  every training gain).
- Every new save starts compliant and at least breaking even: starting wages are fitted to the
  club's income (Dynasty at most 65%, Founder at most 60%). Founder Mode starts with a young, weak
  squad of 18-20 (ages 17-24).
- Squad cost ratio = (senior wages + agent fees + transfer fees spread over the contract, at most
  5 years) / revenue without player sales, shown with the wage-to-revenue ratio on the Finances
  screen. Academy spending does not count. Limits: continental clubs 70%, tier 1 85%, tier 2 90%,
  tiers 3-4 100%.
- At the season's end consecutive breaches bring a warning, then a transfer-fee block for the next
  season, then a 6-point deduction (next season). Debt above a season's revenue means
  administration: 9 points deducted, spending frozen, no wage rises, weekly morale pressure, until
  debt is below half a season's revenue. None of this ends a save.
- Existing saves get one grace season.

### Follow-ups after Priority 1
- Relegation clauses: when the club goes down a tier, player and staff wages fall by 25%.
- Facility upkeep (1,500 a week per facility level) scales with the league: x1, x0.8, x0.6, x0.45 for
  tiers 1-4.
- Administration is an embargo with one exception: free agents on no more than the squad's
  median wage, so a club in administration can always field a squad. Renewals at the current wage
  are allowed; wage rises are not.
- Free agents: eight unattached players appear when each transfer window opens, a little below
  the club's league level. They sign for wages only (no fee), for 2 years (1 year from age 30), and
  need a registration place to play. Listed on the Transfers screen.
- Young players who arrive outside the yearly intake (scout reports, scouting missions,
  recruitment targets, self-applications, a new save's starting academy) get their potential from
  the same difficulty rates as the intake (with the club's scouting modifier, without the academy
  level or intake class). Players already in a save keep their potential.
- Signing a player aged 23 or younger pays training compensation to his former club: 40k per
  season he trained aged 15-21 (a level-3 academy rate). AI clubs do not trade players with each
  other (their squads refill from their own academies), so there is nothing between them to
  compensate.
