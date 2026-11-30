# Improvement Ideas

This document is a detailed backlog for taking Dynasty Academy Manager beyond the current MVP. Each idea includes the gameplay value, concrete feature behavior, likely implementation scope, and a practical definition of done.

> **Backlog, not a status record.** Some ideas here have since shipped (e.g. the live 2D match with substitutions and half-time talks, persistent AI squads, personality pros/cons, save rename/duplicate/export-import). For the current built-vs-unbuilt picture, see [`Implementation_Status.md`](./Implementation_Status.md) and [`Missing_Features.md`](./Missing_Features.md); this file is retained as the forward-looking wishlist.

Priority guide:

- `[High]` Strong impact on the core academy-management fantasy or major usability.
- `[Medium]` Meaningful depth, but can follow after core loops are stronger.
- `[Low]` Nice polish, world-building, or optional depth.

## Gameplay Depth

### 1. Interactive Youth Match Tactics `[High]`

**Why it matters:** Youth matches should feel like development tools, not just background simulation. The manager should be able to shape a young player's growth by giving them real tactical assignments and match minutes.

**Feature behavior:**

- Add pre-match setup for U13, U15, U17, U19, and U21 fixtures.
- Let the user pick formation, playing style, captain, key development objective, and selected lineup.
- Add simple age-appropriate options: U13 should focus on broad development goals, while U17+ can support role-specific instructions.
- Track individual match objectives such as "play out from the back", "attempt progressive passes", "press aggressively", or "protect fitness".
- Give players development bonuses or penalties based on whether the match environment matched their needs.

**Systems touched:** `src/logic/youth.js`, `src/logic/match.js`, `src/components/YouthCompetitions.jsx`, `src/components/Tactics.jsx`.

**Definition of done:**

- Youth match setup affects match result, player ratings, fatigue, morale, and development.
- Each age group supports at least one meaningful tactical choice.
- Automated youth simulation still works when the user skips setup.

### 2. 2D Live Match View `[High]`

**Why it matters:** Matchday currently needs a stronger sense of drama and agency. A simple visual match view can make the match engine feel alive without needing a full animation engine.

**Feature behavior:**

- Add a top-down pitch with player dots, ball location, team shape, and current match minute.
- Show highlights for goals, shots, cards, injuries, substitutions, and major momentum swings.
- Use the existing match timeline as the data source so the visual layer remains deterministic.
- Include playback controls: instant result, normal speed, fast speed, pause, next highlight.
- Show possession zones, xG, shots, and momentum next to the pitch.

**Systems touched:** `src/logic/match.js`, `src/components/Matchday.jsx`, `src/App.css`.

**Definition of done:**

- A user can watch a match progress visually from kickoff to full time.
- Events on the pitch match the final report.
- The feature works on desktop and smaller screens without layout overlap.

### 3. In-Match Substitutions And Tactical Changes `[High]`

**Why it matters:** Matchday agency is limited if the user cannot react. Tactical changes create memorable decisions and make squad depth matter.

**Feature behavior:**

- Allow substitutions during live or paused match simulation.
- Let users change formation, playing style, defensive line, tempo, press intensity, and risk level.
- Add match-state presets such as "protect lead", "chase equalizer", "rest key players", and "all-out attack".
- Make substitutions matter through freshness, morale, role fit, and injury prevention.
- Add AI substitutions for opponent teams so matches do not feel one-sided in terms of management.

**Systems touched:** `src/logic/match.js`, `src/logic/player.js`, `src/components/Matchday.jsx`, `src/components/Squad.jsx`.

**Definition of done:**

- Substitution choices are reflected in match events and final player minutes.
- Tactical changes affect probabilities without creating extreme exploits.
- Injured or sent-off players cannot continue normally.

### 4. Half-Time And Full-Time Team Talks `[Medium]`

**Why it matters:** Team talks create personality-driven moments and give the user another way to influence morale, pressure, and form.

**Feature behavior:**

- Add half-time talk choices based on scoreline, expectation, and performance.
- Example tones: calm encouragement, demand more, protect confidence, praise effort, tactical reset.
- Player reactions should depend on professionalism, composure, leadership, morale, age, and recent form.
- Full-time talks affect morale, next-week training intensity, confidence, and inbox story generation.
- Captains and leaders can reduce negative reactions after harsh talks.

**Systems touched:** `src/logic/events.js`, `src/logic/match.js`, `src/logic/player.js`, `src/components/Matchday.jsx`.

**Definition of done:**

- Team talks produce visible short-term and medium-term effects.
- Different personalities react differently to the same talk.
- The system cannot be solved by picking one tone every time.

### 5. Player Role Assignments `[High]`

**Why it matters:** Formations become much more interesting when players have roles. A 4-3-3 with inverted wingers should not feel the same as a 4-3-3 with touchline wingers.

**Feature behavior:**

- Add roles by position group: advanced forward, poacher, false nine, winger, inverted winger, ball-winning midfielder, deep playmaker, box-to-box midfielder, attacking fullback, inverted fullback, stopper, libero, sweeper keeper.
- Each role should value different attributes and personality traits.
- Role fit should affect match performance, development focus, tactical familiarity, and recruitment recommendations.
- Youth players can develop role familiarity over time.
- The player modal should show best roles, current role familiarity, and role growth potential.

**Systems touched:** `src/logic/constants.js`, `src/logic/player.js`, `src/logic/match.js`, `src/components/Tactics.jsx`, `src/components/PlayerModal.jsx`.

**Definition of done:**

- Each selected role changes player evaluation and match contribution.
- Role suitability is visible before the match.
- Tests cover at least a few role-fit calculations.

### 6. Set-Piece Preparation `[Medium]`

**Why it matters:** Set pieces create specialist value for players who may not dominate open play. This also adds tactical depth without requiring a huge new screen.

**Feature behavior:**

- Let the user assign corner takers, free-kick takers, penalty takers, long throw specialists, aerial targets, and defensive markers.
- Add training focus options for attacking corners, defensive corners, direct free kicks, penalties, and throw-ins.
- Player attributes should matter: crossing, shooting, composure, bravery, strength, jumping-equivalent physical profile, concentration.
- Add set-piece goals and errors to match reports.
- Allow youth teams to use simpler automatic set-piece assignments.

**Systems touched:** `src/logic/match.js`, `src/logic/player.js`, `src/components/Tactics.jsx`, `src/components/Matchday.jsx`.

**Definition of done:**

- Set-piece assignments influence event probabilities.
- Match reports identify set-piece goals and missed penalties.
- The UI warns when a selected taker is injured, suspended, or not in the lineup.

### 7. Custom Formation Editor `[Medium]`

**Why it matters:** Long-term players eventually want tactical identity beyond fixed presets. A formation editor supports experimentation and unique club styles.

**Feature behavior:**

- Unlock at a defined manager reputation, academy level, or difficulty milestone.
- Let users place players within legal pitch zones while preserving basic football structure.
- Add validation warnings for no width, no striker, overloaded side, exposed midfield, or too many players in one line.
- Save named custom formations per save file.
- Allow youth teams to inherit custom formations from the first team.

**Systems touched:** `src/logic/constants.js`, `src/logic/match.js`, `src/components/Tactics.jsx`.

**Definition of done:**

- A custom formation can be created, saved, selected, and used in match simulation.
- Invalid shapes are blocked or clearly warned.
- Formation data migrates safely in existing saves.

### 8. Super Cup Competition `[Low]`

**Why it matters:** A season-opening trophy adds continuity between seasons and gives successful clubs another historical marker.

**Feature behavior:**

- Schedule the league champion vs national cup winner before the league season begins.
- If the same club won both, use the league runner-up or cup runner-up.
- Add prize money, prestige change, trophy cabinet entry, and inbox preview.
- Include Super Cup results in legacy history and player trophy counts.

**Systems touched:** `src/logic/league.js`, `src/logic/engine.js`, `src/logic/legacy.js`, `src/components/League.jsx`, `src/components/Legacy.jsx`.

**Definition of done:**

- The Super Cup appears every season after the first.
- Winner, loser, score, and trophy history persist.
- The event does not break season rollover.

### 9. Regional Youth Leagues `[Medium]`

**Why it matters:** Regional youth leagues make the academy universe feel larger and make geography relevant for recruitment and rivalry.

**Feature behavior:**

- Split youth leagues into North, South, East, and West divisions.
- Assign clubs and youth recruits to regions.
- Create regional standings, local rivalries, and regional cup qualification.
- Add travel effects for younger players, especially homesickness and fatigue.
- Use regional success as a recruitment modifier when approaching local prospects.

**Systems touched:** `src/logic/youth.js`, `src/logic/recruitment.js`, `src/components/YouthCompetitions.jsx`.

**Definition of done:**

- Each age group has regional standings.
- Region affects recruitment, fixtures, and youth competition presentation.
- Existing saves get a default region during migration.

### 10. Reserve/B-Team Pathway `[Medium]`

**Why it matters:** Players often outgrow U19 or U21 football before they are ready for the first team. A reserve pathway prevents development from stalling.

**Feature behavior:**

- Add a reserve/B-team squad for late teenagers and fringe senior players.
- Let users move players between first team, B-team, U21, and loan list.
- B-team matches should provide better development than youth football but less pressure than senior first-team games.
- Add temporary first-team call-ups for cup matches or injury crises.
- Track B-team appearances, goals, ratings, and readiness reports.

**Systems touched:** `src/logic/youth.js`, `src/logic/player.js`, `src/logic/engine.js`, `src/components/Squad.jsx`, `src/components/Academy.jsx`.

**Definition of done:**

- B-team placement affects development, morale, and readiness.
- The squad screen clearly shows player pathway status.
- Players cannot be duplicated across teams.

## Academy And Player Stories

### 11. Wonderkid Protection Status Activation `[High]`

**Why it matters:** The docs mention protection, and the existing model has room for it. Activating it would make elite prospects feel strategically important and vulnerable.

**Feature behavior:**

- Let managers assign protection status to a small number of elite academy players.
- Protection grants loyalty, improved family communication, contract priority, and extra poaching resistance.
- Add tradeoffs: protected players face more pressure, media attention, wage expectations, and possible teammate jealousy.
- Create protection plans with milestones such as contract date, first-team training, mentor assignment, and cup debut.
- Rival clubs react more aggressively when a protected player becomes famous.

**Systems touched:** `src/logic/player.js`, `src/logic/recruitment.js`, `src/logic/events.js`, `src/components/Academy.jsx`, `src/components/PlayerModal.jsx`.

**Definition of done:**

- Protection can be assigned, removed, and displayed.
- It changes poaching and contract behavior.
- Overusing protection has meaningful downside.

### 12. Promise Deadline Tracking `[High]`

**Why it matters:** Promises should be risky commitments, not just positive buttons. Tracking deadlines makes player trust feel real.

**Feature behavior:**

- Track promises for playing time, loan moves, first-team promotion, contract renewal, mentor assignment, and position training.
- Each promise gets a deadline, owner, target, and success condition.
- Broken promises reduce trust, morale, loyalty, agent relationship, and family confidence.
- Kept promises improve attachment and can trigger positive story events.
- Add a calendar and inbox reminder before deadlines expire.

**Systems touched:** `src/logic/events.js`, `src/logic/player.js`, `src/logic/contracts.js` if created later, `src/components/Inbox.jsx`, `src/components/CalendarSidebar.jsx`.

**Definition of done:**

- Promises persist across weeks and seasons.
- The UI shows active promises and deadlines.
- Tests cover at least one kept promise and one broken promise.

### 13. Golden Generation Rivalry Events `[Medium]`

**Why it matters:** A golden generation should reshape the save and attract outside attention. Rival pressure turns a good intake into a dramatic period.

**Feature behavior:**

- When a golden generation appears, create a multi-month event chain.
- Rival academies identify top prospects and attempt poaching, media praise, family contact, or agent pressure.
- The manager can respond with meetings, contracts, pathway promises, protection status, or public statements.
- Outcomes should vary by player personality and family traits.
- Successful defense of a golden generation should create legacy entries.

**Systems touched:** `src/logic/events.js`, `src/logic/recruitment.js`, `src/logic/legacy.js`, `src/components/Inbox.jsx`.

**Definition of done:**

- Golden generations produce unique follow-up events.
- At least three rival-action types and three manager responses exist.
- Final outcomes are recorded in the player's story log.

### 14. Named Poaching Story Arcs `[Medium]`

**Why it matters:** Poaching is more memorable when the reason is specific. "A rival bid" is less emotional than "his family wants to move closer to relatives".

**Feature behavior:**

- Add named arcs such as Boyhood Fan, Family Relocation, Best Friends, Agent Pressure, School Scholarship, Idol Coach, and Big City Pull.
- Each arc should have a different pressure source and preferred response.
- Arcs can last several weeks with escalating alerts.
- The player's personality and background story should determine which arcs are likely.
- Resolved arcs should leave a lasting player memory.

**Systems touched:** `src/logic/recruitment.js`, `src/logic/events.js`, `src/logic/player.js`, `src/components/Inbox.jsx`.

**Definition of done:**

- Poaching alerts show named reasons.
- At least five story arcs can occur.
- Each arc has more than one possible outcome.

### 15. Multi-Strand Academy DNA `[Medium]`

**Why it matters:** A top academy should evolve beyond a single identity. Multi-strand DNA allows clubs to become more distinct after decades.

**Feature behavior:**

- Unlock a secondary DNA at academy level 4 and a limited tertiary strand at level 5 or prestige 90+.
- Primary DNA remains strongest; secondary DNA provides smaller bonuses and recruitment identity.
- Add tradeoffs: broad DNA reduces maximum specialization unless supported by elite staff.
- Let coaching hires accelerate or slow DNA evolution.
- Display DNA history in the legacy section.

**Systems touched:** `src/logic/constants.js`, `src/logic/player.js`, `src/logic/engine.js`, `src/components/Tactics.jsx`, `src/components/Legacy.jsx`.

**Definition of done:**

- Multiple DNA strands affect intake and development.
- The UI explains primary vs secondary effects.
- Save migration converts existing single-DNA saves cleanly.

### 16. DNA Reputation Headlines `[Low]`

**Why it matters:** Long-term identity should be reflected in the world around the club. Media flavor makes the academy feel recognized.

**Feature behavior:**

- Generate periodic media stories based on academy output.
- Examples: "Europe's best fullback factory", "the club every creative midfielder wants to join", or "a finishing school for elite keepers".
- Headlines should consider player sales, first-team graduates, international call-ups, awards, and DNA.
- Add small recruitment and prestige effects when reputation headlines become consistent.

**Systems touched:** `src/logic/events.js`, `src/logic/legacy.js`, `src/components/Inbox.jsx`.

**Definition of done:**

- Headlines are generated from actual save data.
- Repeated success creates stronger reputation language.
- Headlines do not appear if the club has not earned them.

### 17. Player Friendship And Rivalry Network `[Medium]`

**Why it matters:** Academy players grow up together. Relationships create human stakes around loans, transfers, morale, and chemistry.

**Feature behavior:**

- Track friendships, rivalries, mentor bonds, sibling links, and favorite teammates.
- Relationships can form from same intake, same region, repeated lineup use, shared story events, or conflict.
- Friends may develop better chemistry and morale when playing together.
- Selling or loaning one player can affect another.
- Rivalries can push ambition and development but damage morale if unmanaged.

**Systems touched:** `src/logic/player.js`, `src/logic/events.js`, `src/logic/match.js`, `src/components/PlayerModal.jsx`.

**Definition of done:**

- Player relationships are visible in the player modal.
- Relationships affect at least morale, chemistry, and some events.
- The system has safeguards against runaway relationship spam.

### 18. Family Relationship Model `[Medium]`

**Why it matters:** Youth development is not just a player decision. Families are central to contracts, moves, school, homesickness, and trust.

**Feature behavior:**

- Give youth players family profiles such as supportive, ambitious, cautious, demanding, financially pressured, loyal local, or education-first.
- Families influence contract acceptance, poaching resistance, relocation risk, and response to promises.
- Add family meeting actions with different outcomes.
- Family trust should improve when promises are kept and fall when the player is neglected.
- Financially pressured families may prefer early professional deals or transfer compensation.

**Systems touched:** `src/logic/player.js`, `src/logic/contracts.js` if added, `src/logic/recruitment.js`, `src/logic/events.js`.

**Definition of done:**

- Family profile exists for youth players.
- It influences at least recruitment, contracts, and poaching.
- Family-related events appear in the inbox.

### 19. School Performance Dashboard `[Low]`

**Why it matters:** The GDD includes school and private life. A dedicated dashboard makes those systems easier to understand and manage.

**Feature behavior:**

- Show academic status, tutoring needs, stress, discipline issues, and school-life balance.
- Highlight players at risk of academic disruption or burnout.
- Let the user assign tutoring, reduced training load, family meeting, or psychologist support.
- Add weekly summaries when academic risk changes.
- Keep U13/U15 school information broad and U17/U19 information more specific.

**Systems touched:** `src/logic/events.js`, `src/logic/player.js`, `src/components/Academy.jsx`, `src/components/Training.jsx`.

**Definition of done:**

- Users can identify school-risk players at a glance.
- Interventions affect morale, development, and event risk.
- School status is not just flavor text.

### 20. Career Milestone Memories `[Medium]`

**Why it matters:** The whole game is built around long-term stories. Milestones give players emotional history and improve legacy value.

**Feature behavior:**

- Record first academy match, first senior debut, first goal, first assist, first trophy, first international call-up, major injury comeback, 100th appearance, captaincy debut, and farewell match.
- Show memories in the player modal and legacy archive.
- Use milestones to generate inbox messages and media stories.
- Let retired legends keep their major memories in the Hall of Fame.

**Systems touched:** `src/logic/legacy.js`, `src/logic/match.js`, `src/logic/player.js`, `src/components/PlayerModal.jsx`, `src/components/Legacy.jsx`.

**Definition of done:**

- Major milestones are recorded automatically.
- Milestones persist after player retirement.
- The UI can show a timeline for an individual player.

## Transfers, Contracts, And Recruitment

### 21. Senior Trial Invitation Flow `[Medium]`

**Why it matters:** Lower-league and founder saves need cheap ways to find senior players. Trials add scouting uncertainty without relying on transfer spending.

**Feature behavior:**

- Add free agents and lower-league trial candidates.
- Let users invite a player for a 1-4 week trial.
- During the trial, partial attributes, personality notes, fitness, and wage expectations become clearer.
- Trial players can appear in friendlies, reserve matches, or training reports.
- Other clubs can also offer contracts if the player performs well.

**Systems touched:** `src/logic/transfers.js`, `src/logic/player.js`, `src/components/Transfers.jsx`, `src/components/Scouting.jsx`.

**Definition of done:**

- A trial candidate can be invited, evaluated, signed, or released.
- Trial duration advances with the weekly loop.
- Trial information improves over time.

### 22. Transfer Clauses And Add-Ons `[Medium]`

**Why it matters:** Transfer negotiations are more interesting when selling a prospect does not mean losing all future upside.

**Feature behavior:**

- Support sell-on percentage, appearance bonuses, promotion bonuses, international cap bonuses, title bonuses, buy-back clauses, and loan-to-buy options.
- Add negotiation effects: some AI clubs prefer lower upfront fee with add-ons, while others prefer clean deals.
- Track unpaid clauses and trigger them later.
- Show future receivables in the finance screen.
- Add news items when a former academy player triggers a bonus.

**Systems touched:** `src/logic/transfers.js`, `src/logic/economy.js`, `src/logic/events.js`, `src/components/Transfers.jsx`, `src/components/Finances.jsx`.

**Definition of done:**

- At least three clause types can be included in a transfer.
- Clauses persist and pay out later.
- The finance screen explains expected future income.

### 23. Agent Relationship History `[Medium]`

**Why it matters:** Agents should remember how the club behaves. This creates strategic value in fair dealing or aggressive negotiation.

**Feature behavior:**

- Track relationship score per agent.
- Positive actions: fair wages, kept promises, smooth transfers, client development.
- Negative actions: broken promises, blocked moves, lowball offers, neglected clients.
- Agent relationship affects wage demands, renewal difficulty, transfer willingness, and unsolicited proposals.
- Add agent profile summaries in contract and transfer screens.

**Systems touched:** `src/logic/player.js`, `src/logic/transfers.js`, `src/logic/events.js`, `src/components/Contracts.jsx`, `src/components/Transfers.jsx`.

**Definition of done:**

- Agent relationships persist across multiple clients.
- Relationship affects negotiation outcomes.
- Users can see why an agent is cooperative or hostile.

### 24. Negotiation Tension Meter `[Low]`

**Why it matters:** Negotiations need readable stakes. A tension meter helps users understand when they are close to losing a deal.

**Feature behavior:**

- Show tension during player contracts, family meetings, recruitment battles, sponsor talks, and transfers.
- Tension rises from low offers, repeated rejections, broken promises, rival pressure, and time delays.
- Tension falls from improved terms, trusted relationships, pathway promises, and supportive meetings.
- At maximum tension, the other party may walk away or lock terms for a cooling-off period.

**Systems touched:** `src/logic/transfers.js`, `src/logic/recruitment.js`, `src/logic/events.js`, `src/components/Contracts.jsx`, `src/components/Recruitment.jsx`.

**Definition of done:**

- Negotiation screens show current tension and reason.
- High tension can end or pause a negotiation.
- Tension behavior is deterministic enough to test.

### 25. Pathway Pitch System `[High]`

**Why it matters:** Youth recruitment should be about development opportunity, not just money or prestige. A clear pathway pitch fits the academy fantasy.

**Feature behavior:**

- When recruiting an elite youth player, let the user offer a development pathway.
- Options include U17 starter, U19 captain, first-team cup minutes, loan at 18, specialist coaching, mentor pairing, or contract priority.
- Each promise has requirements and risk.
- Families, agents, and players value different pathways based on personality and age.
- Pathway outcomes feed into promise tracking.

**Systems touched:** `src/logic/recruitment.js`, `src/logic/events.js`, `src/logic/player.js`, `src/components/Recruitment.jsx`.

**Definition of done:**

- Recruitment offers include at least three pathway options.
- Pathways affect interest and later trust.
- Broken pathway promises cause consequences.

### 26. Recruitment Map View `[Low]`

**Why it matters:** Scouting reach and regional identity are easier to understand visually than as text.

**Feature behavior:**

- Add a simple map-style panel showing local, regional, national, and international reach.
- Show hotbeds, rival academy zones, active scouting assignments, and player origin regions.
- Use color intensity for scouting familiarity and competition.
- Display distance penalties for targeted players.
- The map can be abstract rather than geographically exact.

**Systems touched:** `src/logic/recruitment.js`, `src/components/Recruitment.jsx`, `src/components/Scouting.jsx`.

**Definition of done:**

- Users can understand where their academy has reach.
- Regions connect to recruitment difficulty and player homesickness.
- The map remains readable on smaller screens.

### 27. International Scouting Pipeline `[Medium]`

**Why it matters:** Elite academies should eventually attract global talent, but international recruitment needs risk and complexity.

**Feature behavior:**

- Unlock international regions through academy level, staff quality, and prestige.
- Add adaptation factors: language, distance from family, culture shock, relocation cost, and legal registration limits.
- International prospects may have higher upside but greater homesickness and family complexity.
- Staff with international scouting skill reduce uncertainty.
- Add global showcase tournaments and international youth trials.

**Systems touched:** `src/logic/recruitment.js`, `src/logic/player.js`, `src/logic/events.js`, `src/components/Scouting.jsx`, `src/components/Recruitment.jsx`.

**Definition of done:**

- International scouting unlocks gradually.
- International recruits behave differently from local recruits.
- Adaptation risk has visible management responses.

### 28. AI Club Squad Persistence `[High]`

**Why it matters:** Persistent AI squads make the world believable. Rival teams should age, develop, sell, decline, and produce recognizable opponents.

**Feature behavior:**

- Give AI clubs actual squads instead of generating match elevens only from strength.
- Simulate player aging, development, retirement, injuries, transfers, and youth intake for AI clubs at a lightweight level.
- Let rival wonderkids and former academy players appear in future matches.
- Use squad quality to determine club strength instead of a single abstract number.
- Add performance safeguards so 100-season saves remain fast.

**Systems touched:** `src/logic/league.js`, `src/logic/player.js`, `src/logic/transfers.js`, `src/logic/match.js`, `src/logic/engine.js`.

**Definition of done:**

- AI clubs have persistent squad lists.
- Opponent lineups come from those squads.
- Long simulation tests prove the system remains performant.

## Economy And Club Building

### 29. Stadium Matchday Upgrades `[Medium]`

**Why it matters:** Stadium growth should be more than capacity. Facilities can create different financial strategies and fan experiences.

**Feature behavior:**

- Add upgrade categories: stands, hospitality, fan shop, transport, safe standing, family section, academy showcase area, and media facilities.
- Each upgrade affects attendance, ticket price tolerance, merchandise, sponsorship, maintenance, or fan sentiment.
- Upgrades take time and can be delayed by low balance.
- Some upgrades unlock events, such as academy showcase days or sponsor visits.

**Systems touched:** `src/logic/economy.js`, `src/logic/events.js`, `src/components/Facilities.jsx`, `src/components/Finances.jsx`.

**Definition of done:**

- Stadium upgrades have clear cost, time, and benefit.
- Upgrades appear in weekly finance reports.
- Maintenance costs prevent upgrades from being automatic wins.

### 30. Sponsor Categories `[Medium]`

**Why it matters:** Sponsorships can support different club identities and make commercial decisions more strategic.

**Feature behavior:**

- Split sponsors into shirt, academy, stadium, sleeve, regional, and youth tournament sponsors.
- Each sponsor has money, duration, expectations, reputation fit, and possible bonuses.
- Academy sponsors may reward homegrown debuts; stadium sponsors may reward attendance; shirt sponsors may reward league position.
- Some sponsors may conflict with club culture or fan sentiment.
- Sponsor renewals should consider whether promises were met.

**Systems touched:** `src/logic/economy.js`, `src/logic/events.js`, `src/components/Finances.jsx`.

**Definition of done:**

- Multiple sponsor slots exist.
- Sponsor bonuses and expectations are tracked.
- Failed sponsor expectations affect renewal offers.

### 31. Board Objectives And Season Promises `[Medium]`

**Why it matters:** Even without sacking, external pressure creates direction. Objectives give each season structure.

**Feature behavior:**

- At season start, generate board objectives based on mode, difficulty, finances, league, and recent history.
- Objective categories: league finish, avoid relegation, cup run, homegrown minutes, wage control, academy promotions, debt reduction, facility investment.
- Let the user accept, negotiate, or reject stretch goals.
- Completing objectives improves board confidence, sponsor value, and manager reputation.
- Failing objectives creates inbox pressure and possibly budget restrictions.

**Systems touched:** `src/logic/engine.js`, `src/logic/economy.js`, `src/logic/legacy.js`, `src/components/Dashboard.jsx`, `src/components/Inbox.jsx`.

**Definition of done:**

- Objectives are generated every season.
- Progress is visible on the dashboard.
- Objective outcomes apply at season end.

### 32. Financial Fair Play Pressure `[Low]`

**Why it matters:** Higher difficulties need stronger financial constraints. FFP-style rules discourage endless debt and force long-term planning.

**Feature behavior:**

- Track wage-to-revenue ratio, debt level, transfer losses, and rolling profit/loss.
- Add warning stages before penalties.
- Penalties could include reduced transfer budget, prize-money withholding, squad registration limits, or prestige damage.
- Make this optional or difficulty-gated to avoid punishing casual saves.

**Systems touched:** `src/logic/economy.js`, `src/logic/events.js`, `src/components/Finances.jsx`.

**Definition of done:**

- FFP status is visible and understandable.
- Penalties trigger only after warnings.
- Difficulty settings control how strict the system is.

### 33. Fan Sentiment Model `[Medium]`

**Why it matters:** Fans should react to more than wins and losses. Selling a favorite academy graduate should hurt even if it helps the balance sheet.

**Feature behavior:**

- Track sentiment from results, ticket prices, homegrown minutes, academy graduates, rival matches, trophy wins, transfers, style of play, and scandals.
- Add fan expectations by club size and recent success.
- Low sentiment reduces attendance and increases inbox criticism.
- High sentiment improves atmosphere, attendance, merchandise, and player morale in big matches.
- Add supporter group messages for major decisions.

**Systems touched:** `src/logic/economy.js`, `src/logic/events.js`, `src/logic/match.js`, `src/components/Dashboard.jsx`.

**Definition of done:**

- Fan sentiment changes weekly from actual events.
- Sentiment affects attendance and match atmosphere.
- Major transfer decisions can create fan reaction.

### 34. Club Culture Evolution `[Medium]`

**Why it matters:** A 100-season game needs the club to remember how it has been run. Culture creates identity beyond stats.

**Feature behavior:**

- Track cultural traits based on repeated decisions.
- Possible traits: youth-first, selling club, loyal family club, ruthless developer, tactical innovator, defensive powerhouse, community club, global brand.
- Traits influence recruitment, sponsor fit, fan expectations, player loyalty, and media stories.
- Culture should evolve slowly and resist sudden change.
- Add a culture timeline in legacy.

**Systems touched:** `src/logic/legacy.js`, `src/logic/events.js`, `src/logic/recruitment.js`, `src/components/Legacy.jsx`.

**Definition of done:**

- Culture traits are derived from save behavior.
- Traits create small but noticeable modifiers.
- Legacy screen explains why each trait exists.

## UI And Quality Of Life

### 35. Save Slots And Save Summaries `[High]`

**Why it matters:** A dynasty game needs safe, understandable save management. Users should be able to run multiple clubs or difficulties without overwriting progress.

**Feature behavior:**

- Add multiple save slots stored locally.
- Show club name, mode, difficulty, season, week, league, league position, balance, academy level, manager reputation, and last played date.
- Support create, load, rename, duplicate, delete, and export/import save.
- Add confirmation for destructive actions.
- Include save-version metadata for migrations.

**Systems touched:** `src/App.jsx`, `src/logic/engine.js`, storage utilities if added, `src/components/Settings.jsx`.

**Definition of done:**

- Users can manage at least three independent save files.
- Existing single-save data migrates into slot one.
- Delete and overwrite actions require confirmation.

### 36. New-Player Tutorial Overlays `[Medium]`

**Why it matters:** The game has many systems. Optional tutorials help new players without slowing experienced players.

**Feature behavior:**

- Add mode-specific tutorials for Coach, Manager, Dynasty, and Founder saves.
- Tutorials should highlight only currently available systems.
- Use short contextual overlays on screens such as dashboard, tactics, academy, recruitment, contracts, and finances.
- Add a tutorial checklist that can be disabled or reset.
- Include "why this matters" guidance, not just button descriptions.

**Systems touched:** `src/App.jsx`, `src/components/Dashboard.jsx`, `src/components/Settings.jsx`, shared UI components if added.

**Definition of done:**

- Tutorial state persists per save.
- Users can skip and later re-enable tutorials.
- Tutorials do not block core gameplay.

### 37. Global Search `[Medium]`

**Why it matters:** As saves grow, finding a player, staff member, message, club, or record becomes harder. Search keeps long saves manageable.

**Feature behavior:**

- Add a command/search bar accessible from all main screens.
- Search players, staff, recruitment targets, clubs, inbox items, competitions, and legacy records.
- Support keyboard shortcut, recent searches, and result categories.
- Selecting a result should navigate to the relevant screen or open the player modal.
- Include fuzzy matching for names and positions.

**Systems touched:** `src/App.jsx`, `src/components/Sidebar.jsx`, player/staff/legacy data access patterns.

**Definition of done:**

- Search finds major entity types.
- Results are grouped and keyboard-navigable.
- Opening a result takes the user to useful context.

### 38. Comparison View `[High]`

**Why it matters:** Football management is full of comparison decisions: who starts, who gets the contract, who gets loaned, and who is worth protecting.

**Feature behavior:**

- Compare two players side by side.
- Include attributes, position fit, role fit, potential, personality, hidden reveals, contract, wage, morale, form, development trend, injury risk, and pathway status.
- Allow comparison from squad, academy, recruitment, contracts, and player modal screens.
- Highlight meaningful differences instead of dumping numbers only.
- Add age-adjusted and role-adjusted comparison modes.

**Systems touched:** `src/components/PlayerModal.jsx`, `src/components/Squad.jsx`, `src/components/Academy.jsx`, `src/components/Recruitment.jsx`.

**Definition of done:**

- Users can compare any two known players.
- Differences are visually scannable.
- Comparison respects hidden attribute reveal rules.

### 39. Filters And Saved Views `[High]`

**Why it matters:** Dense management screens become frustrating without good filters. Saved views help users run their club their way.

**Feature behavior:**

- Add filters for age group, position, contract status, injury status, morale, potential, rating, nationality/region, loan status, transfer status, and protection status.
- Let users save named filter presets such as "U17 contract risks", "loan candidates", "first-team ready", or "high poaching risk".
- Add sorting by rating, potential, wage, contract expiry, form, and development trend.
- Keep filters screen-specific but use consistent UI patterns.

**Systems touched:** `src/components/Squad.jsx`, `src/components/Academy.jsx`, `src/components/Contracts.jsx`, `src/components/Recruitment.jsx`, `src/components/Transfers.jsx`.

**Definition of done:**

- Major list screens support useful filtering and sorting.
- Saved views persist per save or locally.
- Empty filter results show a clear reset option.

### 40. Calendar Planning Mode `[Medium]`

**Why it matters:** The weekly loop has fixtures, deadlines, construction, contracts, promises, and transfer windows. A calendar helps users plan instead of reacting late.

**Feature behavior:**

- Expand the calendar into a planning view.
- Show fixtures, youth matches, cup rounds, transfer windows, contract expiries, promise deadlines, construction completions, sponsor renewals, board reviews, and scouting report dates.
- Let users click an item to jump to the relevant screen.
- Add warning colors for urgent or high-risk deadlines.
- Support month, season, and compact sidebar views.

**Systems touched:** `src/components/CalendarSidebar.jsx`, `src/components/CalendarModal.jsx`, `src/logic/dateUtils.js`, `src/logic/engine.js`.

**Definition of done:**

- Calendar includes both match and non-match deadlines.
- Items navigate to relevant screens.
- Promise and contract deadlines are visible before they become urgent.

### 41. Inbox Priority Controls `[Low]`

**Why it matters:** As more events are added, the inbox can become noisy. Priority controls keep important decisions visible.

**Feature behavior:**

- Add filters for urgent, unread, player, board, finance, recruitment, match, media, contract, injury, and legacy.
- Add archive and pin actions.
- Support "decision required" messages separately from informational stories.
- Let settings control whether low-priority messages are auto-archived.
- Add unread counts per category.

**Systems touched:** `src/components/Inbox.jsx`, `src/logic/events.js`, `src/components/Sidebar.jsx`.

**Definition of done:**

- Inbox items have categories and priority.
- Users can filter and pin messages.
- Decision-required messages cannot be hidden accidentally.

### 42. Accessibility Pass `[High]`

**Why it matters:** The app has many dense screens. Accessibility improvements also improve usability for everyone.

**Feature behavior:**

- Audit keyboard navigation, focus order, button labels, modal focus trapping, and escape behavior.
- Improve contrast for text, charts, badges, and disabled states.
- Add reduced-motion handling for match view, charts, and transitions.
- Ensure tables and cards remain readable at small widths.
- Add accessible labels to icon-only controls.

**Systems touched:** All major components, especially `src/App.css`, `src/index.css`, modals, buttons, navigation, and charts.

**Definition of done:**

- Main flows can be completed with keyboard.
- Modals trap and restore focus correctly.
- E2E or manual test notes cover desktop and mobile-sized viewports.

## Technical Improvements

### 43. Save Schema Version Tests `[High]`

**Why it matters:** A long-running save game is only trustworthy if old saves keep working after new systems are added.

**Feature behavior:**

- Create fixture saves for multiple historical schema versions.
- Test migration into the current state shape.
- Include missing fields, renamed fields, old player models, old league states, and old economy data.
- Validate that migrated saves can advance at least one week and one season.
- Add explicit schema version bump rules for future changes.

**Systems touched:** `src/logic/engine.js`, test fixtures under `tests/unit`, save/load utilities if added.

**Definition of done:**

- Unit tests cover migration from at least two older save shapes.
- Migrated saves can run core weekly and season rollover logic.
- New required fields have safe defaults.

### 44. Long-Save Simulation Benchmark `[Medium]`

**Why it matters:** The design target is 100+ seasons. Performance and balance problems often appear only after many seasons.

**Feature behavior:**

- Add a test or script that simulates 25, 50, and 100 seasons with deterministic seeds.
- Track runtime, memory-sensitive state growth, economy balance, league variety, academy output, player ratings, injuries, transfers, and AI club strength.
- Fail or warn when values drift outside expected ranges.
- Save summarized benchmark output for comparison.

**Systems touched:** `src/logic/engine.js`, `src/logic/rng.js`, `tests/unit`, possible `scripts/` folder.

**Definition of done:**

- A deterministic long-save benchmark can run from npm.
- Output includes key balance metrics.
- The benchmark catches obvious runaway growth or financial collapse.

### 45. State Debug Panel `[Low]`

**Why it matters:** Complex simulation systems are hard to tune without visibility. A dev-only debug panel speeds up development.

**Feature behavior:**

- Add a panel visible only in development mode.
- Show seed, season, week, balance, manager reputation, board confidence, league state, active events, pending promises, construction, transfer window status, and selected player internals.
- Include buttons for advance week, trigger intake, trigger injury, add money, create event, and simulate season.
- Clearly separate debug actions from production UI.

**Systems touched:** `src/App.jsx`, `src/logic/engine.js`, debug-only component.

**Definition of done:**

- Debug panel appears only in development.
- Common test actions are available.
- Debug actions do not ship in production builds.

### 46. Engine Event Log Normalization `[Medium]`

**Why it matters:** Many systems generate messages. A normalized event model keeps inbox, legacy, player stories, and analytics consistent.

**Feature behavior:**

- Define a common event shape with id, type, priority, date, source system, involved entities, title, body, action options, expiry, and archive behavior.
- Convert existing match, finance, player, recruitment, contract, youth, and legacy events into the common shape.
- Make inbox filters depend on structured fields instead of text matching.
- Allow events to attach to player histories and legacy archives.

**Systems touched:** `src/logic/events.js`, `src/logic/engine.js`, all screens that create or display messages.

**Definition of done:**

- Event producers use the same data shape.
- Inbox filtering uses event fields.
- Old event data migrates or is safely normalized.

### 47. Balance Telemetry Snapshots `[Medium]`

**Why it matters:** Balancing a dynasty sim requires measuring outcomes over time. Telemetry snapshots help tune growth, money, injuries, and transfers.

**Feature behavior:**

- At season end, record summary stats for player growth, academy intake quality, injuries, finances, transfers, wages, youth promotions, league finish, AI strength, and trophies.
- Show a developer-facing balance report or export JSON.
- Use snapshots in long-save tests to detect drift.
- Optionally show some of this data to players in analytics screens.

**Systems touched:** `src/logic/engine.js`, `src/logic/legacy.js`, `src/components/Analytics.jsx`.

**Definition of done:**

- Season snapshots are generated consistently.
- Snapshot data can be inspected after simulation.
- At least one test uses snapshots to assert balance ranges.

### 48. Component Story Fixtures `[Low]`

**Why it matters:** UI work is easier when each screen has realistic data states: empty, normal, overloaded, and crisis.

**Feature behavior:**

- Create reusable mock states for each screen.
- Include examples like injury crisis, golden generation, debt crisis, transfer deadline day, contract expiry wave, full inbox, and 100-season legacy.
- Use fixtures in unit tests, manual dev routes, or a lightweight component preview page.
- Keep fixtures deterministic and easy to update.

**Systems touched:** `tests/fixtures`, major components, possibly a dev-only route.

**Definition of done:**

- At least five major screens have realistic fixtures.
- Fixtures cover empty and busy states.
- Developers can load fixtures without manually playing a save.

### 49. E2E Coverage For Full Season Rollover `[High]`

**Why it matters:** Season rollover touches nearly every system. It is the highest-risk point in a dynasty save.

**Feature behavior:**

- Add Playwright tests that create or load a save near season end.
- Advance through final fixtures, awards, promotion/relegation, prize money, contract expiries, youth intake, new fixtures, and objective reset.
- Assert that core screens still render after rollover.
- Include at least one test for a player leaving, one for a contract renewal, and one for youth promotion readiness.

**Systems touched:** `tests/e2e`, `src/logic/engine.js`, `src/logic/league.js`, `src/logic/contracts` if added.

**Definition of done:**

- E2E test covers season-end into new season.
- The test verifies visible UI outcomes, not only no crash.
- Failures provide useful screenshots or traces.

### 50. Data-Driven Tuning Files `[Medium]`

**Why it matters:** Balance constants scattered through logic make the game harder to tune. Data-driven config makes iteration safer.

**Feature behavior:**

- Move growth rates, injury rates, economy values, ticket prices, poaching odds, recruitment modifiers, match probabilities, academy upgrade values, and difficulty modifiers into clear config modules.
- Add comments explaining units and expected ranges.
- Keep configs typed or validated by tests.
- Support deterministic tests that prove changing one config does not break unrelated systems.
- Consider separate config presets for difficulty levels.

**Systems touched:** `src/logic/constants.js`, `src/logic/economy.js`, `src/logic/match.js`, `src/logic/recruitment.js`, `src/logic/engine.js`.

**Definition of done:**

- Major balance values live in obvious config files.
- Tests verify required config keys exist.
- Gameplay logic reads from config instead of hard-coded magic numbers.
