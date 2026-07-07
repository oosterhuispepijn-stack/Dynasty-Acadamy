# Missing Features

This document compares the current React/Vite app against every Markdown file in `docs/`.

**Status: all 35 feature areas now have a working (MVP-level) implementation.** The sections below describe what was built and what depth is still missing versus the full GDD vision. A handful of documented systems are not yet represented in the code at all and are flagged below.

Docs reviewed:

- `docs/README.md`
- `docs/Dynasty_Academy_Manager_GDD.md`
- `docs/#Football Formations Master Guide.md`
- `docs/# Youth Matches & Competitions.md` (actual filename includes a soccer-ball emoji)
- `docs/# Talent Poaching & Recruitment.md` (actual filename includes a soccer-ball emoji)

> **Note on duplicate docs:** `docs/Talent Poaching & Academy.md` was merged into `docs/# ⚽ Talent Poaching & Recruitment.md` and removed. The emoji-named file is now the single source of truth for this system.

Key modules:

- `src/logic/constants.js` — formations, styles, difficulties, DNA types, academy levels, competitions, windows
- `src/logic/player.js` — full player model (extended attributes, personality, hidden attributes, stories, agents)
- `src/logic/match.js` — minute-based match engine with events, cards, injuries, momentum, xG, ratings
- `src/logic/league.js` — four-tier pyramid, promotion/relegation, cups, continental football, AI clubs
- `src/logic/youth.js` — age-group teams, youth leagues/cups, development ratings, awards
- `src/logic/engine.js` — weekly tick and season rollover orchestration, save migration
- `src/logic/{economy,transfers,recruitment,events,staff,legacy,rng}.js` — the remaining systems

## 1. Game Modes — IMPLEMENTED

- Dynasty, Manager, Coach, and Founder modes with view gating per mode.
- Five difficulty levels chosen at save creation (see #26).
- Still missing: mode-specific tutorials.

## 2. Weekly Gameplay Loop — IMPLEMENTED

- Individual development sessions (training focus) and mentor assignments (Training screen).
- Injury and recovery management (weekly healing, sports scientist speeds recovery).
- Press conferences, contract negotiations, sponsor meetings, family/welfare conversations (Inbox).
- Youth fixtures simulate weekly; full weekly report (development, finance, transfers, injuries, youth, alerts).
- Still missing: a dedicated trial-invitation flow for senior signings (youth trials exist in Recruitment).

## 3. League Universe And Competitions — IMPLEMENTED

- Four-tier pyramid (Premier Division, Championship, League One, League Two) with 3-up/3-down promotion and relegation.
- National Cup (32 teams) and League Cup (16 teams) knockout brackets with per-round prize money.
- Champions/Europa/Conference League qualification from Premier Division finishing position, with group + knockout campaign.
- League prize money by final position; trophy history in Legacy.
- Still missing: Super Cup; interactive cup matchdays (ties auto-simulate on cup weeks using your tactics).

## 4. Youth Teams And Youth Competitions — IMPLEMENTED

- U13/U15/U17/U19/U21 age groups derived from player age, each with its own league table (8-team round robin).
- National Youth Cup, Elite Academy Cup (Academy Level 3+), Youth Champions League (Prestige 70+).
- Per-match development ratings, tactical and mental growth grades, youth goals/appearances.
- Season-end awards: Best Prospect, Most Improved, Academy Star, Academy Player of the Year, First Team Ready Award.
- Still missing: manual youth-match tactics/lineups; per-match youth simulation modes (instant only); regional N/S/E/W divisions with 80-team leagues (current implementation uses a single 8-team round robin per age group).

## 5. Academy DNA — IMPLEMENTED

- Six DNA types (Technique, Pace, Mentality, Creativity, Athleticism, Goalkeeping) selectable at save creation and on the Tactics screen.
- DNA biases intake archetype attributes and gives formation/style synergy hints.
- Still missing: multi-strand DNA at high academy levels; DNA-driven media reputation lines.

## 6. Youth Academy Structure — IMPLEMENTED

- U13 shows A–F grades only; U15 reveals potential as a range; U17+ shows full values.
- U17+ loans, mentoring, and specialist training; U19 professional contracts; promotion gated on age 17+, pro contract, and 45+ rating.

## 7. Player Attribute Model — IMPLEMENTED

- Extended attributes: Ball Control, Crossing, Stamina, Strength, Agility, Decisions, Concentration, Bravery, Teamwork.
- Grouped Technical/Physical/Mental/Goalkeeping views in the player modal with the documented 1–20 display scale (engine stays 1–99 internally).

## 8. Personality System — IMPLEMENTED

- Professionalism, Ambition, Loyalty, Discipline, Leadership, Composure (1–20).
- Affects training growth, wage demands, contract acceptance, card risk, event frequency, and free-agent retention.

## 9. Hidden Attributes — IMPLEMENTED

- Work Rate, Big Match Mentality, Injury Susceptibility, Team Chemistry; hidden dynamic potential.
- Revealed progressively by scout/analyst staff skill (scouting levels 0–3).

## 10. Dynamic Potential Depth — IMPLEMENTED

- Potential rises/falls weekly from facilities, professionalism, and morale; late-developer spikes.
- Outcome tiers (World Class → Failed Talent Risk) shown on player profiles; story/life events move potential.

## 11. School And Private Life — IMPLEMENTED

- Homesickness, failing academics (study leave/tutor), social media controversy, family disputes, burnout.
- Response options: psychologist, mentor/family contact, discipline, meetings — each with different effects.

## 12. Wonderkid Story Engine — IMPLEMENTED

- Six archetypes (Son of a Legend, Refugee, Street Footballer, Village Prodigy, Late Developer, Sibling of a Pro) with mechanical effects and ongoing generated story events logged per player.

## 13. Golden Generation System — IMPLEMENTED

- Every intake classified golden/strong/standard with media coverage, prestige bonuses, and legacy entries for golden cohorts.
- Still missing: explicit "golden generation wars" rival-scout event chain (regular poaching still applies); named poaching story events (Boyhood Fan, Family Relocation, Best Friends, Agent Pressure).

## 14. Talent Recruitment And Poaching — IMPLEMENTED

- External recruitment unlocks at Academy Level 3.
- Actions: observe, contact family, invite to trial, facility tour, meet agent, offer scholarship — driving a hidden interest score built from prestige, academy level, pathway, distance, DNA fit, family, and agent factors.
- Rival clubs enter recruitment battles and can steal targets; escalating alerts (interest → battle → threat → critical).
- Academy raids by big clubs with training + development compensation and retained sell-on; illegal approaches produce fines.
- Elite Academy Status at Prestige 90+: self-applications and 50% cheaper actions.
- Still missing: formal Wonderkid Protection Status assignment for top-1% / 5★ prospects with loyalty bonuses, exclusive development plans, and contract priority (the `protection.wonderkidStatus` field exists but is never activated).

## 15. Anti-Poaching Protection — IMPLEMENTED

- Loyalty Programme, Family Support, Academy Promises, Mentor Assignment raising a Homegrown Attachment score that resists poaching.
- Still missing: promise-deadline tracking with trust damage on broken promises (promises currently only raise attachment).

## 16. Player Decisions And Transfer Motivation — IMPLEMENTED

- Decision profiles (ambitious, loyal, professional, financial) and career goals drive whether players accept transfers and contracts.
- Players can reject a move even after a fee is agreed.

## 17. Formations And Tactics — IMPLEMENTED

- All ten documented formations with counter relationships; six playing styles; five tactical sliders (Pressing Height, Team Width, Tempo, Pass Risk, Defensive Line); pre-match team talks.
- Formation-aware lineup selection with out-of-position penalties; DNA synergy indicators.
- Still missing: per-player role assignments, set-piece prep, custom formation editor (GDD specifies unlocking at Manager Level 5+).

## 18. Match Engine And Matchday Presentation — IMPLEMENTED

- Minute-based simulation: goals with assists, big chances, yellow/red cards, injuries, per-player ratings, clean sheets.
- Match report with event timeline, possession/shots/on-target/xG stat bars, 15-minute momentum chart, man of the match.
- Still missing: 2D live pitch view, in-match substitutions/tactic changes, half-time team talks.

## 19. Transfer Market — IMPLEMENTED

- Summer (weeks 1–5) and winter (weeks 17–20) windows; bids with accept/counter/reject negotiation; personal-terms acceptance.
- Transfer listing, incoming AI offers (with sell-on clauses), sales, loans for 17+ academy players, market values.

## 20. Agent System — IMPLEMENTED

- Every 16+ player has an agent with aggression and fees; aggressive agents can block renewals; unsolicited agent proposals push players at you.

## 21. Economy System — IMPLEMENTED

- Weekly balance sheet: tickets (attendance scales with reputation), merchandise, tier-based broadcast money, negotiable sponsorships, prize money, compensation.
- Costs: player/academy/staff wages, stadium and facility maintenance, academy running costs, scouting network, debt interest.
- Debt accrues at 0.5%/week when the balance goes negative; board alarm on high debt; stadium expansion over 8 weeks.

## 22. Academy Infrastructure — IMPLEMENTED

- Five documented levels (Local Sports Pitch → Global Talent Centre) with capital costs, multi-week construction, and unlocks, separate from general club facilities.

## 23. Academy Prestige — IMPLEMENTED

- Milestones at 50/70/90/100 (recruitment reach, Youth Champions League invite, Elite Status, global legacy).
- Prestige moves with trophies, youth cups, golden generations, facility work, and Ballon d'Or winners; drives recruitment costs and self-applications.

## 24. Staff — IMPLEMENTED

- Hireable roles: recruiters, youth scouts, talent analysts, sports scientists, club psychologist, club-legend mentors, coaches.
- Rotating job market; staff skills grow slowly; each role feeds a system (reveals, injuries, welfare, recruitment odds, growth).

## 25. Career And Reputation — IMPLEMENTED

- Manager Reputation 0–100 driven by titles, promotion/relegation, homegrown debuts, and debt; per-season career history in Legacy.
- Board confidence reacts to results, league position, and finances.

## 26. Difficulty Settings — IMPLEMENTED

- Youth Coach, Academy Director, Dynasty Architect, Football Genius, and Legend Mode with growth/income/injury/AI/poaching modifiers.
- Legend Mode ends the save when board confidence collapses.

## 27. Legacy System And Endgame — IMPLEMENTED

- Hall of Fame (retirements with career thresholds), club records (goals, apps, assists, clean sheets), trophy cabinet, Ballon d'Or winners, preserved golden intakes, season-by-season history, and a Legacy Score.
- Still missing: Club Museum interactive archive of milestone matches, transfers, and events; dedicated Manager Legacies section with reputation history and personal trophy records.

## 28. Analytics And Reporting — IMPLEMENTED

- Weekly report: development gains, youth results, transfer activity, injury list, poaching alerts, finance summary.
- Development trend mini-charts from youth match ratings.

## 29. Injuries, Fitness, Morale, And Discipline — IMPLEMENTED

- Match and burnout injuries with typed recovery timelines influenced by hidden susceptibility; medical staff accelerate healing.
- Fitness drops with matches and recovers weekly; morale reacts to results, events, and conversations; cards bring suspensions.

## 30. Contracts — IMPLEMENTED

- Youth scholarships vs professional contracts (17+); negotiation with wage/years offers vs personality/agent-driven demands; agent fees and blocking; contract expiries at season end with loyalty-based retention.

## 31. Loans And B-Team Integration — IMPLEMENTED

- 17+ academy players can be loaned to lower-tier clubs (+40% development, returns at season end).
- Still missing: a distinct B-team/reserve matchday separate from the U21 league; temporary first-team call-ups.

## 32. Media, Notifications, And Events — IMPLEMENTED

- Inbox with media stories, press conferences (with answer choices), poaching/recruitment alerts, golden generation announcements, board messages, cup results, and player life events.

## 33. AI Clubs And Opponent Squads — IMPLEMENTED

- 71 persistent AI clubs across four tiers with strength, prestige, tactical profiles, and transfer aggression.
- AI strengths drift season to season; AI clubs bid for your players and poach your academy.
- Still missing: fully persistent AI squads (opponent elevens are generated per match around the club's persistent strength).

## 34. UI And UX Screens — IMPLEMENTED

- New screens: Inbox, Training Centre, Contracts, Staff, Recruitment & Poaching, Youth Competitions, Cups & Europe, Finances, Legacy & History.
- Grouped sidebar navigation with unread-inbox badge; difficulty/DNA/mode selection at save creation.

## 35. Technical And Test Coverage — IMPLEMENTED

- Vitest unit suite (`npm test`): player generation/migration, match engine, dates, round-robin pairing, economy/debt, weekly tick, season rollover, a 3-season simulation, recruitment, transfers, contracts, youth rules.
- Playwright e2e suite (`npm run test:e2e`): new-save flow, all screens render, matchday with report, weekly tick, scouting/shortlist.
- Deterministic seedable RNG (`src/logic/rng.js`, `setSeed`) used across all game logic.
- `npm run build` remains the production verification command.
