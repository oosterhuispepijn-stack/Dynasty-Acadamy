# Staff Traits Description

This document explains the staff traits that are currently implemented in the game.

Staff traits are defined in `src/logic/staff.js`. Each staff member is generated with 1-2 positive traits and 0-2 negative traits. Most traits affect real gameplay systems, while `rating-only` traits currently only affect the staff member's overall rating.

## Positive Traits

- **Elite Teacher**
  - Improves attribute growth for players assigned to this coach.
  - System: youth growth.
  - Modifier: `+4`

- **Individual Development Planner**
  - Makes assigned training focuses more effective.
  - System: senior growth.
  - Modifier: `+3`

- **Development First**
  - Boosts youth growth and reduces short-term selection complaints.
  - System: youth growth.
  - Modifier: `+3`

- **Professional Habits**
  - Improves professionalism growth across the squad.
  - System: senior growth.
  - Modifier: `+2`

- **Mentor Mindset**
  - Increases the effectiveness of mentor assignments.
  - System: youth growth.
  - Modifier: `+3`

- **Player Whisperer**
  - Improves morale recovery and reduces conflict after poor form.
  - System: morale.
  - Modifier: `+3`

- **Culture Builder**
  - Improves squad harmony and helps club culture evolve positively.
  - System: morale.
  - Modifier: `+2`

- **Club Psychologist**
  - Improves private-life event resolution.
  - System: morale.
  - Modifier: `+3`

- **Great Network**
  - Improves market quality and increases the chance of rare prospects appearing.
  - System: recruitment.
  - Modifier: `+3`

- **Hidden Gem Finder**
  - Increases the chance of finding low-reputation, high-potential players.
  - System: recruitment.
  - Modifier: `+3`

- **Wonderkid Eye**
  - Improves potential judging for elite youth players.
  - System: scouting reveal.
  - Modifier: `+3`

- **Data Driven**
  - Improves hidden attribute reveals and report confidence.
  - System: scouting reveal.
  - Modifier: `+3`

- **Poaching Defender**
  - Improves responses when rival clubs target academy players.
  - System: poaching defense.
  - Modifier: `+4`

- **Loyalty Builder**
  - Reduces poaching and transfer-request risk.
  - System: poaching defense.
  - Modifier: `+3`

- **Contract Strategist**
  - Improves contract renewal outcomes and clause value.
  - System: contract negotiation.
  - Modifier: `+3`

- **Wage Structure Guardian**
  - Reduces wage inflation during staff and player negotiations.
  - System: contract negotiation.
  - Modifier: `+2`

- **Elite Physio**
  - Speeds injury recovery.
  - System: injury recovery/chance.
  - Modifier: `+3`

- **Injury Prevention Expert**
  - Lowers injury chance during training and matches.
  - System: injury recovery/chance.
  - Modifier: `+3`

- **Tactical Detail**
  - Improves match preparation.
  - System: rating-only.
  - Modifier: `+3`

- **Hard Worker**
  - Improves staff development.
  - System: rating-only.
  - Modifier: `+2`

- **Calm Under Pressure**
  - Reduces panic during bad runs and protects morale before big matches.
  - System: rating-only.
  - Modifier: `+2`

## Negative Traits

- **Poor Communicator**
  - Reduces morale effects and increases promise misunderstanding.
  - System: morale.
  - Modifier: `-4`

- **Blames Players**
  - Damages morale after losses.
  - System: morale.
  - Modifier: `-3`

- **Bad Burnout Awareness**
  - Increases burnout and morale events.
  - System: morale.
  - Modifier: `-3`

- **Expensive Demands**
  - Increases wage demands.
  - System: wage.
  - Effect: `+25%` wage at hire.
  - Modifier: `-2`

- **Mercenary**
  - Creates high wage demands and low loyalty.
  - System: wage.
  - Effect: `+25%` wage at hire.
  - Modifier: `-3`

- **Low Discipline**
  - Reduces discipline and professionalism growth.
  - System: senior growth.
  - Modifier: `-3`

- **Low Professionalism**
  - Slows staff development and weakens training consistency.
  - System: senior growth.
  - Modifier: `-2`

- **Short-Termist**
  - Prioritizes current results over youth development.
  - System: youth growth.
  - Modifier: `-3`

- **Bad With Youth**
  - Reduces youth development and morale.
  - System: youth growth.
  - Modifier: `-3`

- **Poor Eye For Potential**
  - Increases inaccurate potential reports.
  - System: scouting reveal.
  - Modifier: `-3`

- **Weak Network**
  - Reduces candidate quality in the staff and player market.
  - System: recruitment.
  - Modifier: `-3`

- **Bad Family Read**
  - Misjudges family preference in recruitment battles.
  - System: poaching defense.
  - Modifier: `-3`

- **Risky Training Load**
  - Increases injury risk.
  - System: injury recovery/chance.
  - Modifier: `-4`

- **Weak Rehab Plans**
  - Slows injury recovery and increases recurrence chance.
  - System: injury recovery/chance.
  - Modifier: `-3`

- **Stubborn**
  - Resists tactical changes and reduces adaptability.
  - System: rating-only.
  - Modifier: `-3`

- **Media Leak**
  - Increases the chance of controversy and leaked player unhappiness.
  - System: rating-only.
  - Modifier: `-4`

- **Wants Bigger Job**
  - May leave if club reputation is below their ambition.
  - System: rating-only.
  - Modifier: `-2`

## Trait Systems

- **Youth growth**
  - Adds to academy training growth.

- **Senior growth**
  - Adds to first-team training growth.

- **Morale**
  - Changes weekly morale drift for the squad.

- **Injury**
  - Reduces new-injury chance and speeds recovery.

- **Scouting reveal**
  - Raises the hidden-attribute reveal level.

- **Recruitment**
  - Speeds up interest-building on external youth targets.

- **Poaching defense**
  - Lowers the chance of academy prospects being poached.

- **Contract negotiation**
  - Improves wage-demand thresholds in the club's favor.

- **Wage**
  - Adds `+25%` wage on hire when a negative trait uses this tag.

- **Rating-only**
  - Only affects the staff member's overall rating for now.

## Not Implemented Yet

The remaining catalog traits are not implemented yet because the game does not currently have the systems needed for them.

Examples of missing systems (or systems not yet wired to staff traits):

- In-match substitution AI — *the live engine now has one (`aiManage` in `match.js`), but no staff trait feeds it.*
- Team-talk delivery quality — *half-time team talks now exist (`applyHalfTimeTalk`), but their outcome isn't influenced by staff traits.*
- Set-piece routines.
- A dedicated Director or Assistant Manager role.
- A manager job market.
- Staff leaving for bigger clubs.
- Club culture as a tracked score.
- Position-specific academy pipelines.
- Legendary or rare trait tiers.
