# Simulation baseline

Recorded on 2026-11-30, before any Priority 1 rule changed (branch `priority-1`, after the session
extraction, which kept behaviour except that all randomness is now seeded and day 1 is a Monday).

How to reproduce (rust/engine):

    . ../env.sh
    cargo run --release --example sim -- --seasons 20 --seeds 1-12 --mode dynasty --difficulty academy-director

The autopilot (`engine::sim::autopilot`) plays like a careful manager: it plays every due fixture
on instant result, sells only for 1.3x market value while keeping 20+ seniors, accepts an agent's
player or buys the best senior-age scout report in a window when short and the club can afford it
with 8 weeks of wages in reserve, renews expiring seniors above the 30th skill percentile (age 32 or
younger) at week 28, and promotes academy players 17+ at weeks 2 and 19. "Followed to 23" only
counts players still at the club at 23.

## What the baseline shows

- No panics and no unplayed league fixtures, but one league/cup clash in roughly every season
  (a cup tie and the league fixture on the same matchday).
- Academy intake is far too rich: about 53% of intake players have potential 80+ and 34% 90+.
- Few academy players actually develop: about 2% reach skill 65 by 23; none reach 80.
- The academy is never cleaned up (the 0-contract-years bug): 22-41 players on average.
- The economy is not sustainable: senior wages are 89-128% of income, and in tiers 3-4 most
  seasons end in debt that compounds into tens of millions. Founder Mode is worse.
- AI squads are all 16 players.
- Legend Mode sacks every seed in its first season.

## Simulation: dynasty, academy-director, 12 seeds x 20 seasons (13s)

- Seasons completed: 240; panics: 0; sackings: 0
- League fixtures scheduled: 8160; unplayed at season end: 0; cup ties played: 846; same-day league/cup clashes: 253
- Days with fewer than 11 available seniors: 2460

### Academy intake (2052 players)

| Potential | 60+ | 70+ | 80+ | 90+ |
|---|---|---|---|---|
| Share | 92.0% | 72.6% | 53.4% | 34.1% |

Development by 23 (224 of 2052 intake players followed to 23 at the club; the rest left or are younger):

| Skill by 23 | 65+ | 80+ | 90+ |
|---|---|---|---|
| Followed to 23 | 8.9% | 0.0% | 0.0% |
| All intakes old enough (848) | 2.4% | 0.0% | 0.0% |

### Squads and money per tier (season averages)

| Tier | Seasons | Squad | Academy | AI squad min-max | Income/season | Senior wages/season | Wages % income | All costs/season | End balance | End debt | In debt |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 2 | 10 | 18.1 | 22.7 | 16-16 | 5508k | 4895k | 89% | 6193k | 1609k | 925k | 20% |
| 3 | 51 | 16.0 | 26.8 | 16-16 | 4894k | 4916k | 100% | 7405k | 653k | 8225k | 47% |
| 4 | 179 | 16.9 | 42.4 | 16-16 | 3887k | 4967k | 128% | 12529k | 56k | 39168k | 96% |


## Simulation: founder, academy-director, 12 seeds x 20 seasons (9s)

- Seasons completed: 240; panics: 0; sackings: 0
- League fixtures scheduled: 8160; unplayed at season end: 0; cup ties played: 774; same-day league/cup clashes: 280
- Days with fewer than 11 available seniors: 12868

### Academy intake (960 players)

| Potential | 60+ | 70+ | 80+ | 90+ |
|---|---|---|---|---|
| Share | 88.5% | 69.0% | 50.3% | 28.4% |

Development by 23 (157 of 960 intake players followed to 23 at the club; the rest left or are younger):

| Skill by 23 | 65+ | 80+ | 90+ |
|---|---|---|---|
| Followed to 23 | 0.6% | 0.0% | 0.0% |
| All intakes old enough (480) | 0.2% | 0.0% | 0.0% |

### Squads and money per tier (season averages)

| Tier | Seasons | Squad | Academy | AI squad min-max | Income/season | Senior wages/season | Wages % income | All costs/season | End balance | End debt | In debt |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 2 | 1 | 6.0 | 18.0 | 16-16 | 2754k | 4575k | 166% | 6592k | 282k | 10234k | 100% |
| 3 | 9 | 10.9 | 16.8 | 16-16 | 2427k | 3946k | 163% | 5747k | 91k | 8810k | 100% |
| 4 | 230 | 12.1 | 19.3 | 16-16 | 1823k | 3510k | 193% | 18288k | 17k | 91948k | 100% |


## Simulation: dynasty, youth-coach, 12 seeds x 20 seasons (15s)

- Seasons completed: 240; panics: 0; sackings: 0
- League fixtures scheduled: 8160; unplayed at season end: 0; cup ties played: 884; same-day league/cup clashes: 269
- Days with fewer than 11 available seniors: 64

### Academy intake (2153 players)

| Potential | 60+ | 70+ | 80+ | 90+ |
|---|---|---|---|---|
| Share | 93.8% | 74.0% | 54.6% | 35.8% |

Development by 23 (212 of 2153 intake players followed to 23 at the club; the rest left or are younger):

| Skill by 23 | 65+ | 80+ | 90+ |
|---|---|---|---|
| Followed to 23 | 25.0% | 0.0% | 0.0% |
| All intakes old enough (902) | 5.1% | 0.0% | 0.0% |

### Squads and money per tier (season averages)

| Tier | Seasons | Squad | Academy | AI squad min-max | Income/season | Senior wages/season | Wages % income | All costs/season | End balance | End debt | In debt |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 1 | 20.0 | 18.0 | 16-16 | 7154k | 4722k | 66% | 5801k | 4892k | 0k | 0% |
| 2 | 41 | 18.0 | 27.6 | 16-16 | 7003k | 5555k | 79% | 6883k | 3944k | 107k | 10% |
| 3 | 83 | 16.7 | 37.4 | 16-16 | 5905k | 5572k | 94% | 9117k | 1259k | 12981k | 61% |
| 4 | 115 | 18.7 | 50.9 | 16-16 | 5255k | 5615k | 107% | 11772k | 94k | 27885k | 97% |


## Simulation: dynasty, legend, 12 seeds x 20 seasons (0s)

- Seasons completed: 2; panics: 0; sackings: 12
- League fixtures scheduled: 68; unplayed at season end: 0; cup ties played: 9; same-day league/cup clashes: 3
- Days with fewer than 11 available seniors: 0

### Academy intake (10 players)

| Potential | 60+ | 70+ | 80+ | 90+ |
|---|---|---|---|---|
| Share | 90.0% | 50.0% | 40.0% | 30.0% |

Development by 23 (0 of 10 intake players followed to 23 at the club; the rest left or are younger):

| Skill by 23 | 65+ | 80+ | 90+ |
|---|---|---|---|
| Followed to 23 | 0.0% | 0.0% | 0.0% |
| All intakes old enough (10) | 0.0% | 0.0% | 0.0% |

### Squads and money per tier (season averages)

| Tier | Seasons | Squad | Academy | AI squad min-max | Income/season | Senior wages/season | Wages % income | All costs/season | End balance | End debt | In debt |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 2 | 1 | 19.0 | 12.0 | 16-16 | 3271k | 4245k | 130% | 5306k | 395k | 847k | 100% |
| 3 | 1 | 19.0 | 13.0 | 16-16 | 3279k | 4281k | 131% | 5323k | 376k | 0k | 0% |



## Phase F: academy intake before and after

Targets are for intake players at academy level 3 with neutral staff (tolerance 20% relative).
"Generator" is `tests/phase_f.rs` (40,000 intakes of 6 per difficulty, neutral level-3 club).
"Sim" is the season's intake only (players tagged `intakeClass`), 12 seeds x 20 seasons, with
the real starting club (Dynasty: level 3, prestige 68, its own head of youth; Founder: level 1).

| Difficulty | Target 80+ | Target 90+ | Before (sim) 80+ / 90+ | Generator 80+ / 90+ | After (sim) 80+ / 90+ |
|---|---|---|---|---|---|
| Youth Coach | 20% | 4% | 54.6% / 35.8% | 19.98% / 4.06% | 18.9% / 3.8% |
| Academy Director | 12% | 2% | 53.4% / 34.1% | 12.00% / 2.04% | 13.4% / 2.4% |
| Dynasty Architect | 9% | 1.2% | n/a | 9.01% / 1.21% | 9.8% / 1.2% |
| Football Genius | 6% | 0.7% | n/a | 6.04% / 0.71% | 6.8% / 0.7% |
| Legend | 4% | 0.4% | n/a (sacked in season 1) | 4.06% / 0.41% | n/a (sacked in season 1) |
| Founder (Academy Director, level 1: x0.5 = 6% / 1%) | | | 50.3% / 28.4% | | 5.0% / 1.0% |

Level multipliers (generator, Academy Director): L1 x0.5, L2 x0.75, L4 x1.3, L5 x1.6 all within
20% (test `academy_level_multiplies_the_rates`). Golden intakes 1 in 12 and strong 1 in 4
(test `golden_and_strong_classes_come_at_their_rates`). The "before" sim counted every new
academy player at rollover; the generator and "after" columns count the intake only. Players who
join the academy otherwise (self-applications, scouted youth, recruitment targets) still use the
original generator and are richer; see PROGRESS.md, known problems.

## Phase I: solvency after the economy repair

12 seeds x 20 seasons per row, autopilot (renews to keep 22 seniors while the week breaks even, promotes youth when short). Per-tier averages: end-of-season debt and the share of seasons ending in debt.

| Mode | Difficulty | Seasons | Administration seasons | Tier: avg end debt (share in debt) |
|---|---|---|---|---|
| dynasty | youth-coach | 240 | 0 | T1 0k (0%); T2 0k (0%); T3 0k (0%); T4 0k (0%);  |
| dynasty | academy-director | 240 | 0 | T1 0k (0%); T2 0k (0%); T3 0k (0%); T4 0k (0%);  |
| dynasty | dynasty-architect | 240 | 0 | T2 0k (0%); T3 0k (0%); T4 36k (2%);  |
| dynasty | football-genius | 240 | 21 | T2 0k (0%); T3 2k (2%); T4 927k (25%);  |
| dynasty | legend | 29 | 0 | T2 11k (9%); T3 46k (7%); T4 267k (50%);  |
| founder | youth-coach | 240 | 0 | T2 0k (0%); T3 0k (0%); T4 5k (4%);  |
| founder | academy-director | 240 | 0 | T3 0k (0%); T4 66k (23%);  |
| founder | dynasty-architect | 240 | 0 | T3 170k (25%); T4 83k (24%);  |
| founder | football-genius | 240 | 13 | T4 192k (43%);  |
| founder | legend | 27 | 0 | T4 91k (48%);  |

Before the repair (BASELINE above): tier 3-4 seasons averaged 10-40M of debt and nearly every Founder season ended in debt. Legend runs end early because the board dismisses the manager (Phase G), not because of money. Football Genius still sees administration when a relegated club keeps tier-2 staff and facility costs (those costs do not scale with tier; the autopilot does not cut staff).

## After the follow-ups (relegation clauses, tier-scaled upkeep, free agents, results judged against expectation, administration embargo exception)

Same runs as above (12 seeds x 20 seasons). Per tier: average senior squad, end-of-season debt and the share of seasons ending in debt.

| Mode | Difficulty | Seasons | Sackings | Administration seasons | Days under 11 fit seniors | Per tier |
|---|---|---|---|---|---|---|
| dynasty | youth-coach | 240 | 0 | 0 | 0 | T1 18.8 players, 0k (0%); T2 19.6 players, 0k (0%); T3 20.2 players, 0k (0%); T4 21.1 players, 0k (0%);  |
| dynasty | academy-director | 240 | 0 | 0 | 68 | T1 18.2 players, 0k (0%); T2 18.5 players, 0k (0%); T3 19.4 players, 6k (2%); T4 20.2 players, 0k (0%);  |
| dynasty | dynasty-architect | 240 | 0 | 0 | 16 | T1 20.0 players, 0k (0%); T2 18.8 players, 0k (0%); T3 18.9 players, 3k (1%); T4 18.8 players, 8k (4%);  |
| dynasty | football-genius | 240 | 0 | 0 | 0 | T1 20.0 players, 0k (0%); T2 18.9 players, 0k (0%); T3 18.6 players, 0k (0%); T4 18.8 players, 13k (6%);  |
| dynasty | legend | 240 | 0 | 0 | 186 | T1 20.0 players, 0k (0%); T2 17.3 players, 0k (0%); T3 17.3 players, 11k (9%); T4 17.2 players, 49k (23%);  |
| founder | youth-coach | 240 | 0 | 0 | 121 | T2 18.4 players, 0k (0%); T3 18.5 players, 6k (5%); T4 19.1 players, 1k (3%);  |
| founder | academy-director | 240 | 0 | 0 | 117 | T2 17.5 players, 0k (0%); T3 18.5 players, 1k (3%); T4 17.7 players, 6k (12%);  |
| founder | dynasty-architect | 240 | 0 | 0 | 226 | T3 17.8 players, 0k (0%); T4 16.4 players, 17k (19%);  |
| founder | football-genius | 240 | 0 | 0 | 757 | T3 10.0 players, 94k (100%); T4 15.1 players, 91k (40%);  |
| founder | legend | 186 | 6 | 0 | 521 | T3 16.0 players, 16k (100%); T4 14.4 players, 56k (38%);  |

Legend saves now run 20 seasons unless the club falls well short of expectation: 0 of 12 Dynasty and 6 of 12 Founder Legend saves were dismissed (all 12 by season 2 before). No combination ends a season in administration.
