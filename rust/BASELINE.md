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


