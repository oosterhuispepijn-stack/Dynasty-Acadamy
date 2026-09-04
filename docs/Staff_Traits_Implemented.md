# Staff Traits — Implemented

This is the subset of [`Staff_Traits_Catalog.md`](./Staff_Traits_Catalog.md) that is actually wired into the game, defined in `src/logic/staff.js` as `POSITIVE_STAFF_TRAITS` / `NEGATIVE_STAFF_TRAITS`.

Each staff member is generated with 1–2 positive traits and 0–2 negative traits (`createStaffMember`). Every trait carries a `tag` that a real system reads via `staffTraitBonus(club, roles, tag)` — traits are not just flavor text on a card, they move actual numbers. The `tag` column below says which system; `rating-only` means it currently only feeds the staff member's overall rating (`calculateStaffRating`) and isn't hooked into a specific mechanic yet.

38 of the catalog's 210 traits are implemented (21 positive + 17 negative). The remaining 172 depend on systems the game doesn't have yet (a dedicated director role, a manager job market, set-piece-specific coaching, club culture score) or aren't wired to staff yet even where the system now exists (in-match substitution AI and half-time team talks exist in `match.js` but no staff trait feeds them) — see the note at the end.

## Positive Traits (21)

| Trait | Category | Effect | System (`tag`) | Modifier |
|---|---|---|---|---|
| Elite Teacher | Coaching | Improves attribute growth for players assigned to this coach | Youth growth rate | +4 |
| Individual Development Planner | Coaching | Makes assigned training focuses more effective | Senior growth rate | +3 |
| Development First | Coaching | Boosts youth growth and reduces short-term selection complaints | Youth growth rate | +3 |
| Professional Habits | Personality | Improves professionalism growth across the squad | Senior growth rate | +2 |
| Mentor Mindset | Personality | Increases the effectiveness of mentor assignments | Youth growth rate | +3 |
| Player Whisperer | Personality | Improves morale recovery and reduces conflict after poor form | Morale drift | +3 |
| Culture Builder | Personality | Improves squad harmony and helps club culture evolve positively | Morale drift | +2 |
| Club Psychologist | Psychological | Improves private-life event resolution | Morale drift | +3 |
| Great Network | Scouting | Improves market quality and increases the chance of rare prospects appearing | Recruitment interest gain | +3 |
| Hidden Gem Finder | Scouting | Increases the chance of finding low-reputation, high-potential players | Recruitment interest gain | +3 |
| Wonderkid Eye | Scouting | Improves potential judging for elite youth players | Scouting reveal level | +3 |
| Data Driven | Analyst | Improves hidden attribute reveals and report confidence | Scouting reveal level | +3 |
| Poaching Defender | Scouting | Improves responses when rival clubs target academy players | Poaching defense | +4 |
| Loyalty Builder | Personality | Reduces poaching and transfer-request risk | Poaching defense | +3 |
| Contract Strategist | Business | Improves contract renewal outcomes and clause value | Contract negotiation | +3 |
| Wage Structure Guardian | Business | Reduces wage inflation during staff and player negotiations | Contract negotiation | +2 |
| Elite Physio | Medical | Speeds injury recovery | Injury recovery/chance | +3 |
| Injury Prevention Expert | Medical | Lowers injury chance during training and matches | Injury recovery/chance | +3 |
| Tactical Detail | Coaching | Improves match preparation | rating-only | +3 |
| Hard Worker | Personality | Improves staff development | rating-only | +2 |
| Calm Under Pressure | Personality | Reduces panic during bad runs and protects morale before big matches | rating-only | +2 |

## Negative Traits (17)

| Trait | Category | Effect | System (`tag`) | Modifier |
|---|---|---|---|---|
| Poor Communicator | Personality | Reduces morale effects and increases promise misunderstanding | Morale drift | -4 |
| Blames Players | Personality | Damages morale after losses | Morale drift | -3 |
| Bad Burnout Awareness | Medical | Increases burnout and morale events | Morale drift | -3 |
| Expensive Demands | Ambition | Higher wage demands | Wage (+25% at hire) | -2 |
| Mercenary | Ambition | High wage demands and low loyalty | Wage (+25% at hire) | -3 |
| Low Discipline | Coaching | Reduces discipline and professionalism growth | Senior growth rate | -3 |
| Low Professionalism | Personality | Slower staff development and weaker training consistency | Senior growth rate | -2 |
| Short-Termist | Coaching | Prioritizes current results over youth development | Youth growth rate | -3 |
| Bad With Youth | Coaching | Reduces youth development and morale | Youth growth rate | -3 |
| Poor Eye For Potential | Scouting | Increases inaccurate potential reports | Scouting reveal level | -3 |
| Weak Network | Scouting | Reduces candidate quality in the staff and player market | Recruitment interest gain | -3 |
| Bad Family Read | Scouting | Misjudges family preference in recruitment battles | Poaching defense | -3 |
| Risky Training Load | Medical | Increases injury risk | Injury recovery/chance | -4 |
| Weak Rehab Plans | Medical | Slower injury recovery and higher recurrence chance | Injury recovery/chance | -3 |
| Stubborn | Coaching | Resists tactical changes and reduces adaptability | rating-only | -3 |
| Media Leak | Personality | Increases chance of controversy and leaked player unhappiness | rating-only | -4 |
| Wants Bigger Job | Ambition | May leave if club reputation is below their ambition | rating-only | -2 |

## How the tags are consumed

| Tag | Read by | Effect |
|---|---|---|
| `youthGrowth` | `engine.js` weekly tick | Adds to the academy training growth rate (headOfYouth, mentor, coach) |
| `seniorGrowth` | `engine.js` weekly tick | Adds to the first-team training growth rate (coach) |
| `morale` | `engine.js` weekly tick | Nudges weekly morale drift for the whole squad (psychologist, mentor, coach) |
| `injury` | `App.jsx` matchday, `engine.js` weekly tick | Reduces new-injury chance and speeds recovery of existing injuries (sportsScientist) |
| `scoutReveal` | `staff.js` `scoutRevealLevel` | Raises the hidden-attribute reveal threshold (talentAnalyst, youthScout) |
| `recruitment` | `recruitment.js` `applyRecruitAction` | Speeds interest-building on external youth targets (recruiter, youthScout) |
| `poachingDefense` | `recruitment.js` `processPoachingThreats` | Lowers the chance of your own prospects being poached (recruiter, mentor, headOfYouth) |
| `negotiation` | `transfers.js` `evaluateContractOffer` | Shifts wage-demand thresholds in the club's favor (recruiter) |
| `wage` | `staff.js` `createStaffMember` | +25% wage on hire if any negative trait carries this tag |
| `rating-only` | `staff.js` `calculateStaffRating` | Feeds only the flat overall rating shown on the staff card — no dedicated system yet |

## Not implemented

The other **172** traits in the catalog (210 total − 38 wired) need game systems that either don't exist yet or aren't hooked into staff traits, e.g.:

- Set-piece routines (missing). *Note:* in-match **substitution AI** (`aiManage`) and **half-time team talks** (`applyHalfTimeTalk`) now exist in `src/logic/match.js`, so the traits that depend on those systems could now be wired, but none currently are.
- A dedicated Director/Assistant Manager role (several "Business" and "Specialist Role" traits assume this)
- A manager job market / staff leaving for bigger clubs
- Club culture as a tracked, evolving score
- Position-specific "factories" (Winger Factory, Striker Factory, Goalkeeper Pipeline) tied to academy DNA sub-strands
- Legendary/rare tier traits, which need a rarity and market-cost system to gate them properly

Adding those traits without those systems would just be inert flavor text, which is why they were left out of this pass.
