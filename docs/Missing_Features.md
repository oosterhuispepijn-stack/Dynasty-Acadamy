# Missing Features

This document compares the current React/Vite MVP against every Markdown file in `docs/`.

Docs reviewed:

- `docs/README.md`
- `docs/Dynasty_Academy_Manager_GDD.md`
- `docs/Talent Poaching & Academy.md`
- `docs/#Football Formations Master Guide.md`
- `docs/# Youth Matches & Competitions.md` (actual filename includes a soccer-ball emoji)
- `docs/# Talent Poaching & Recruitment.md` (actual filename includes a soccer-ball emoji)

Current implemented baseline:

- Single client-only React app with local saves.
- One 18-team senior league schedule with standings and match results.
- Basic player generation, attributes, potential, story text, contracts, and season stats.
- Basic match simulation from best-eleven average strength.
- Basic academy list, random youth intake, player development, and promotion.
- Basic scouting reports, shortlist, and direct signing.
- Basic facilities upgrades, club balance, wages, ticket income, and fixed sponsorship income.
- Basic tactics screen with only `attackingStyle` and `academyFocus` sliders.
- Basic dashboard, calendar, matchday, analytics, and settings screens.

## 1. Game Modes

Missing:

- Manager Mode.
- Complete mode-specific feature gating, tutorials, difficulty, and progression beyond Coach Mode.

Current state:

- New saves allow club name, manager name, stadium name, starting budget, academy focus, and attacking style.
- New saves can choose Coach Mode, which limits navigation to coach-scope screens.
- The existing full MVP remains available through Dynasty Mode.
- New saves can choose Founder Mode, which starts in League Two with $0 balance, Level 1 facilities, a 2,500-seat stadium, no honors/history, low reputation/prestige, and hardcore economy/facility costs.

## 2. Weekly Gameplay Loop

Missing:

- Day-specific activities for Monday through Sunday.
- Monday training schedule planning.
- Individual development sessions.
- Mentor assignments.
- Injury and recovery management.
- Tuesday scouting review, observation, and trial invitations.
- Wednesday academy age-group reviews.
- Thursday opponent analysis, set-piece preparation, and tactical role work.
- Friday press conferences, contract negotiations, sponsor meetings, player conversations, and family conversations.
- Saturday youth fixtures and live first-team management.
- Sunday weekly reports with development, finance, transfers, and injury summaries.

Current state:

- The app tracks `day`, `week`, and `season`.
- Advancing days only gates senior match timing and triggers weekly economy/development on day 7.

## 3. League Universe And Competitions

Missing:

- Four-tier professional pyramid: Premier Division, Championship, League One, League Two.
- Promotion and relegation.
- Champions League, Europa League, and Conference League.
- National Cup, League Cup, and Super Cup.
- Prize money, qualifiers, cup draws, knockout brackets, groups, and trophy history.

Current state:

- One 18-team double round-robin league with 34 matchweeks.
- No cup or continental competition layer.

## 4. Youth Teams And Youth Competitions

Missing:

- Separate U13, U15, U17, U19, and U21/reserve teams.
- Age-group rosters and eligibility.
- U13 regional league.
- U15 regional league.
- U17 regional league.
- U19 national championship.
- U21 reserve league.
- National Youth Cup.
- Elite Academy Cup.
- Youth Champions League.
- Youth league tables, fixtures, tactical setups, staff, stats, and awards.
- Youth match simulation modes: instant result, highlights, full match.
- Match development ratings per youth player.
- Tactical growth grades and mental growth grades from youth matches.
- Youth awards such as Best Prospect, Most Improved, Academy Star, Academy Player of the Year, and First Team Ready Award.

Current state:

- All academy players are stored in one flat `academy` array.
- There are no youth fixtures or youth competitions.

## 5. Academy DNA

Missing:

- DNA types: Technique, Pace, Mentality, Creativity, Athleticism, Goalkeeping.
- DNA-based player archetype production.
- DNA evolution over many seasons based on coaching decisions and transfer philosophy.
- DNA influence on recruitment and development fit.
- Multiple DNA strands at higher academy levels.
- Club reputation such as "the club that produces Europe's finest midfielders."

Current state:

- Club DNA only includes numeric `academyFocus` and `attackingStyle`.
- `academyFocus` increases academy growth chance.
- `attackingStyle` affects match chance conversion.

## 6. Youth Academy Structure

Missing:

- U13 partial-visibility attributes with A-F grades.
- U15 potential reveal and personality activation.
- U17 mentoring, loan deals, and specialist training.
- U19 professional contracts, B-team integration, and first-team readiness.
- Age-stage progression rules.
- Player visibility rules by age group.

Current state:

- Academy players are generated from ages 14-16 and always show full rating, potential, and attributes.
- Promotion is available directly from the academy list without readiness or contract rules.

## 7. Player Attribute Model

Missing:

- The documented 1-20 attribute scale.
- Technical attributes: Ball Control and Crossing.
- Physical attributes: Stamina, Strength, and Agility as separate values.
- Mental attributes: Decision-making, Concentration, Bravery, and Teamwork as separate values.
- Category-specific views and development rules.

Current state:

- Players use a 1-99 scale.
- Attributes are `pace`, `shooting`, `passing`, `dribbling`, `defending`, `physical`, `goalkeeping`, and `mentality`.

## 8. Personality System

Missing:

- Professionalism.
- Ambition.
- Loyalty.
- Discipline.
- Leadership.
- Composure.
- Personality impact on training, match performance, contracts, discipline, morale, transfer requests, captaincy, and pressure moments.

Current state:

- Players have `happiness`, `form`, `fitness`, and a contract goal string.
- No personality trait model exists.

## 9. Hidden Attributes

Missing:

- Work Rate.
- Big Match Mentality.
- Injury Susceptibility.
- Development Ceiling as a hidden value.
- Team Chemistry.
- Scout ability gates for revealing hidden attributes.
- Discovery uncertainty and risk during scouting or signing.

Current state:

- Potential and dynamic potential are visible/stored directly.
- No hidden attributes are modeled.

## 10. Dynamic Potential Depth

Missing:

- Potential rising or falling from training quality, personality, environment, and life events.
- Outcome tiers such as world class, international starter, solid professional, and failed talent.
- Potential shocks, setbacks, and late-developer spikes.
- Long-term potential story arcs.

Current state:

- `dynamicPotential` is initialized, but player development only improves attributes up to that cap.
- Potential does not meaningfully fall, rise, or respond to events.

## 11. School And Private Life

Missing:

- Academic performance.
- Study leave.
- Homesickness.
- Social media controversy.
- Family disputes over playing time or contracts.
- Burnout and mental fatigue.
- Club psychologist action.
- Senior mentor action.
- Personal manager meetings.
- Disciplinary action.
- Family contact.

Current state:

- No school, family, private-life, or disruption event systems exist.

## 12. Wonderkid Story Engine

Missing:

- Archetype-based player stories: Son of a Legend, Refugee, Street Footballer, Village Prodigy, Late Developer, Sibling of a Pro.
- Story effects on pressure, resilience, loyalty, tactical adaptation, ambition, and development timing.
- Generated career events that continue after intake.
- Club legend story arcs.

Current state:

- Each player gets one simple static background sentence.
- Stories do not affect mechanics.

## 13. Golden Generation System

Missing:

- 8-15 year golden generation frequency.
- Strong intake vs standard year vs golden generation classification.
- Golden generation media coverage.
- Prestige bonus from rare cohorts.
- Legacy entries for exceptional intakes.
- Golden generation wars with rival scouts and recruitment pressure.

Current state:

- A fixed-size academy intake is generated at season rollover.
- There is no rare cohort classification or media/recruitment event layer.

## 14. Talent Recruitment And Poaching

Missing:

- Academy Level 3 unlock for external academy recruitment.
- U13-U15 trial sessions, family meetings, scholarship offers, and showcase tournaments.
- U16-U19 youth transfers, academy competition recruitment, and agent-brokered deals.
- Recruitment department with recruiters, youth scouts, and talent analysts.
- Discovery, monitoring, contact, recruitment battle, and decision workflow.
- Per-club hidden Interest Score.
- Interest factors: prestige, academy prestige, playing pathway, distance from home, friendships, facilities, DNA fit, family preference, and agent influence.
- Active poaching actions: observe player, contact family, invite to trial, offer scholarship, facility tour, meet agent.
- Rival clubs poaching the player's academy prospects.
- Academy raids by large clubs.
- Recruitment alerts: scout interest, recruitment battle, transfer threat, critical alert.
- Compensation for lost academy players: training compensation, development compensation, sell-on clauses.
- Elite Academy Status at Prestige 90+ with self-applications and lower recruitment costs.

Current state:

- Scouting generates random external players instantly.
- Players can be shortlisted and signed directly if the club has enough balance.
- No rival academy ownership, competition, family, agent, or interest system exists.

## 15. Anti-Poaching Protection

Missing:

- Loyalty Programme.
- Family Support.
- Academy Promises.
- Mentor Assignment.
- Homegrown Attachment score.
- Promise breaking and trust damage.
- Wonderkid Protection Status.
- Illegal approaches, investigations, fines, and reputation loss.

Current state:

- There is no poaching threat, so protection mechanics do not exist.

## 16. Player Decisions And Transfer Motivation

Missing:

- Player decision profiles: ambitious, loyal, professional, financial.
- Career goals such as Champions League football, first-team playing time, home proximity, financial security, and legacy at one club.
- Player agency in accepting or rejecting offers.
- Development-stall transfer requests.
- Contract behavior driven by personality and career goals.

Current state:

- Transfer targets sign automatically when the user clicks sign and has enough budget.
- Contract goals are static text and do not drive behavior.

## 17. Formations And Tactics

Missing:

- Selectable formations: 4-3-3, 4-2-3-1, 4-4-2, 3-5-2, 5-3-2, 4-1-2-1-2 Diamond, 4-5-1, 4-3-1-2, 3-4-3, 4-2-2-2.
- Custom formations unlocked at Manager Level 5+.
- Formation counters and matchup effects.
- Formation recommendations by Academy DNA.
- Playing styles: Tiki-Taka, Gegenpressing, Possession Play, Counter-Attack, Direct Play, Defensive Block.
- Tactical sliders: Pressing Height, Team Width, Tempo, Pass Risk, Defensive Line.
- Player roles and positional fit.
- Set-piece preparation.
- Opponent analysis.
- Dynamic tactical adjustments.

Current state:

- Tactics screen only exposes `attackingStyle` and `academyFocus`.
- Match engine ignores formation, roles, width, tempo, defensive line, and player fit.

## 18. Match Engine And Matchday Presentation

Missing:

- 2D live match view.
- Live position heatmaps.
- Real-time momentum indicator.
- Swing events.
- Possession zone visualisation.
- Live statistics panel with shots, passes, duels, and xG.
- Highlight-reel replays.
- In-match formation changes.
- Role adjustments.
- Pressing instructions by zone.
- Team talks.
- Time-wasting.
- All-out attack.
- Half-time and in-game morale effects.
- Substitutions, injuries, cards, assists, clean sheets, and detailed event logs.

Current state:

- Matchday is a single button that simulates a final score.
- Match engine uses average best-eleven strength and attacking bias.
- Only appearances and goals are updated for player stats.

## 19. Transfer Market

Missing:

- Full transfer windows.
- Negotiation stages.
- Wage negotiation.
- Contract renewals.
- Loans.
- Add-ons and sell-on clauses.
- Player sales.
- Incoming and outgoing offers.
- Market values.
- Clubs competing for the same target.
- Career-goal based transfer acceptance.

Current state:

- The player can buy generated targets for a fixed asking price.
- There is no selling, loaning, negotiation, or window timing.

## 20. Agent System

Missing:

- Agents for players.
- Wage increase demands.
- Contract renewal blocking.
- Transfer demands.
- Unsolicited player offers.
- Multi-club agent relationships.
- Agent pressure in youth recruitment.

Current state:

- No agent data or interactions exist.

## 21. Economy System

Missing:

- Merchandise income.
- Broadcast and TV rights.
- Commercial sponsorship negotiation.
- Prize money from competitions.
- Transfer sales and add-ons.
- Stadium expansion and maintenance.
- Scouting network costs.
- Training equipment costs.
- Academy infrastructure upgrade timing and capital requirements.
- Debt, financial mismanagement, and financial difficulty settings.

Current state:

- Weekly economy is fixed ticket income plus fixed sponsorship minus wages.
- Facilities upgrades are instant and cost `currentLevel * 75000`.

## 22. Academy Infrastructure

Missing:

- Documented academy levels and names: Local Sports Pitch, Training Centre, Elite Academy, World-Class Centre, Global Talent Centre.
- Unlocks by academy level: scouts, sports scientist, video analysis, international scouting, performance lab, global pipeline.
- Upgrade time and large capital cost bands.
- Recruitment reach and self-sustaining prestige from infrastructure.
- Dedicated academy infrastructure separate from general club facilities.

Current state:

- Facilities are Training Ground, Youth Campus, Medical Center, and Data Hub.
- Each can be upgraded instantly from Level 1 to Level 5.

## 23. Academy Prestige

Missing:

- Prestige milestones at 50+, 70+, 90+, and 100.
- Prestige changes from titles, senior internationals, academy player sales, club legends, and Ballon d'Or winners.
- Prestige impact on recruitment reach, sponsor investment, self-applications, and global legacy status.
- Academy Prestige Wars.

Current state:

- Club has a `prestige` value.
- Facility upgrades add small prestige increments.
- Prestige does not drive recruitment, offers, sponsorship, or awards.

## 24. Staff

Missing:

- Recruitment department staff: recruiters, youth scouts, talent analysts.
- Sports scientists.
- Club psychologist.
- Mentors or club legends assigned to youth players.
- Staff hiring, firing, skill growth, and impact modeling.

Current state:

- Club has static `headOfYouth` and `coach` staff entries with wage and skill.
- Staff do not provide interactions beyond wage bill inclusion.

## 25. Career And Reputation

Missing:

- Manager Reputation 0-100 as the main long-term success measure.
- Reputation gains from titles, homegrown professionals, self-developed starters, internationals, and Ballon d'Or contenders.
- Reputation losses from relegation, debt, sustained poor results, scandals, and dressing room breakdown.
- No-sacking challenge consequences.
- Manager level progression beyond a displayed number.

Current state:

- Club has `reputation` and `level`.
- Match results can slightly change club reputation.
- There is no career history or manager reputation system.

## 26. Difficulty Settings

Missing:

- Youth Coach difficulty.
- Academy Director difficulty.
- Dynasty Architect difficulty.
- Football Genius difficulty.
- Legend Mode.
- Difficulty-specific growth, finance, injury, transfer, AI, and tutorial rules.

Current state:

- Settings only include auto-advance after match, youth-first board policy, compact tables, and club name editing.

## 27. Legacy System And Endgame

Missing:

- Hall of Fame.
- Club records for goals, appearances, assists, and clean sheets.
- Historic trophy cabinet.
- Ballon d'Or winners.
- Preserved best youth intakes.
- Club Museum.
- Manager legacy history.
- Legacy Score after 100 seasons.
- Permanent cumulative history across eras.
- Club legends.
- 100+ season endgame presentation.

Current state:

- Saves persist current state only.
- Player season stats exist for appearances and goals, but there are no all-time records or historical archives.

## 28. Analytics And Reporting

Missing:

- Weekly report screen.
- Player development reports.
- Financial reports by revenue/expenditure category.
- Injury reports.
- Transfer window reports.
- Academy ranking and prestige reports.
- Youth match reports.
- Player development trend charts.

Current state:

- Analytics shows record, wage bill, average age, top scorer, and top potential indicators.

## 29. Injuries, Fitness, Morale, And Discipline

Missing:

- Injury events and recovery timelines.
- Injury susceptibility effects.
- Fitness loss and recovery through training/match load.
- Discipline incidents.
- Burnout and fatigue.
- Dressing room breakdowns.
- Morale from team talks, playing time, form, and promises.

Current state:

- Players have `fitness`, `form`, and `happiness` values.
- Fitness and happiness are not actively used.
- Form changes slightly after first-team match results.

## 30. Contracts

Missing:

- Youth scholarships.
- Professional contract eligibility for U19 players.
- Contract negotiations.
- Wage demands based on personality, loyalty, and career goals.
- Promises tied to contracts.
- Renewal logic.
- Agent-mediated negotiations.

Current state:

- Players are generated with wage, years, and a static goal.
- Contracts are displayed but cannot be negotiated.

## 31. Loans And B-Team Integration

Missing:

- U17 loan preparation.
- U19 B-team integration.
- U21/reserve bridge to senior football.
- Loan updates.
- First-team call-ups separate from permanent promotion.

Current state:

- Academy players can only be promoted permanently to the first-team squad.

## 32. Media, Notifications, And Events

Missing:

- Media coverage.
- Press conferences.
- Recruitment warnings.
- Golden generation announcements.
- Wonderkid publicity.
- Scandal and investigation events.
- Family relocation and best-friend story events.
- Agent pressure events.
- Boyhood fan decisions.

Current state:

- The app only shows simple save and match result messages.

## 33. AI Clubs And Opponent Squads

Missing:

- Persistent AI club squads.
- AI academy systems.
- AI transfer behavior.
- AI recruitment and poaching behavior.
- AI tactical profiles.
- AI finances and prestige progression.

Current state:

- Opponent teams are names in the schedule.
- Opponent match squads are generated temporarily at match time.

## 34. UI And UX Screens

Missing:

- Dedicated finances navigation despite an unused `Finances.jsx` component.
- Dedicated training center screen.
- Dedicated contracts screen.
- Dedicated staff screen.
- Dedicated recruitment/poaching dashboard.
- Dedicated youth competitions screen.
- Dedicated legacy/history screen.
- Dedicated difficulty/new-game mode selection.
- Dedicated notifications/inbox screen.
- Dedicated player development plan screen.

Current state:

- Sidebar includes Dashboard, Squad, Academy, League, Scouting, Tactics, Matchday, Transfers, Analytics, Facilities, and Settings.

## 35. Technical And Test Coverage

Missing:

- Test suite.
- Playwright config despite `@playwright/test` being installed.
- Unit tests for player generation, match simulation, date offsets, economy, and save migration.
- E2E smoke tests for starting/loading saves, advancing days, matchday, scouting, transfers, academy promotion, and facilities.
- Deterministic random seed support for reproducible tests and simulations.

Current state:

- `npm run build` is the only reliable verification command.
