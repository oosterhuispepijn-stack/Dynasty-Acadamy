# Player Personality Traits (Pros & Cons)

Reference for the hidden, personality-driven "pros and cons" descriptors FM26 shows on a player's profile/scout report (things like "Injury Prone", "Very Consistent", "Model Professional") — mapped against what Dynasty Academy already simulates.

These are different from **on-pitch Player Traits** (Preferred Moves like "Plays One-Twos") and different from the **Staff Traits** already documented in `Staff_Traits_Description.md`. This doc is about the hidden attributes that describe a player's character, reliability, and physical resilience.

## Pros (Positive Descriptors)

| Descriptor | Driven by | What it means in-game |
|---|---|---|
| Model Professional | Professionalism (high) | Trains hard, keeps improving, sets a good example |
| Very Ambitious | Ambition (high) | Pushes for first-team football and trophies; unhappy if the club under-delivers |
| Model Citizen / Good Sportsmanship | Discipline (high) | Rarely fouls, rarely booked, doesn't wind up officials |
| Leadership Qualities / Talismanic | Leadership (high) | Lifts teammates, natural captain material |
| Great Determination | Discipline + Professionalism (high) | Keeps fighting in lost causes, recovers well from setbacks |
| Handles Pressure Well / Big-Game Player | Composure (high) / Big-Match Mentality (high) | Performs at or above their level in cup finals, derbies, and other high-stakes matches |
| Rarely Injured / Robust | Injury Susceptibility (low) | Fewer injuries, faster recovery |
| Very Consistent | Composure (high) | Reliable week-to-week performance level, few off-days |
| Loyal / Would Snub a Big-Money Move | Loyalty (high) | Resists transfer interest, less likely to request a move |
| Good Team Player | Team Chemistry (high) | Improves dressing-room harmony, easy to integrate |
| Fitness Fanatic / High Work Rate | Work Rate (high) | Covers more ground, presses consistently for 90 minutes |

## Cons (Negative Descriptors)

| Descriptor | Driven by | What it means in-game |
|---|---|---|
| Unprofessional | Professionalism (low) | Development stalls, inconsistent effort in training |
| Unambitious | Ambition (low) | Content to sit on the bench; won't push for a move even when they should |
| Poor Discipline / Ill-Disciplined | Discipline (low) | More fouls, cards, and disputes with officials |
| Low Leadership / Anonymous | Leadership (low) | No presence in the dressing room, fades in tough moments |
| Crumbles Under Pressure / Bottler | Composure (low) / Big-Match Mentality (low) | Underperforms in cup finals, derbies, and relegation/promotion run-ins |
| Injury Prone / Fragile | Injury Susceptibility (high) | More frequent injuries, slower recovery |
| Inconsistent | Composure (low) | Performance swings wildly match to match |
| Not Loyal at All | Loyalty (low) | Quick to agitate for a move when a bigger club comes in |
| Disruptive Influence | Team Chemistry (low) | Drags down dressing-room morale, harder to manage |
| Low Work Rate / Lazy | Work Rate (low) | Drifts out of matches, poor defensive contribution from attacking players |

## Dynasty Academy — Current Implementation

These are generated per-player in `src/logic/player.js`:

**`generatePersonality()`** — scale ~4-18 (archetype-adjusted, capped at 20):
- `professionalism`
- `ambition`
- `loyalty`
- `discipline`
- `leadership`
- `composure`
- `consistency` *(added)*
- `adaptability` *(added)*
- `versatility` *(added)*

**`generateHiddenAttributes()`** — wider scales:
- `workRate` (20-95)
- `bigMatchMentality` (rating-scaled, archetype-adjusted by `pressure`)
- `injurySusceptibility` (5-90, higher = more injury prone)
- `teamChemistry` (30-80)
- `controversy` (5-60, higher = more media/dressing-room incidents) *(added)*

Old saves are backfilled automatically in `migratePlayer()` — new fields are merged onto any existing `personality`/`hidden` object rather than requiring a full regenerate.

### How the new traits plug into gameplay

| Trait | Wired into | Effect |
|---|---|---|
| `consistency` | `match.js` per-player match rating | Scales the random swing around the 6.0 base rating — high consistency narrows the spread, low consistency widens it (streaky performances) |
| `versatility` | `match.js` `calculateStrength()` | Softens the out-of-position penalty (normally a flat 12% strength hit) up to ~3% for highly versatile players |
| `adaptability` | `transfers.js` `settlingInMorale()`, used in `App.jsx` on every completed signing (bid-accepted and agent-driven) | Sets a new signing's starting morale (30-90) instead of the default 75 — adaptable players settle in happy, poor adapters start deflated |
| `controversy` | `events.js` social-media event weight | Multiplies the chance of the "Social media controversy" private-life event on top of the existing low-professionalism trigger |

### Suggested Thresholds for Display Descriptors

Rough cut points that fit the generators, used for the FM-style pros/cons text in `PlayerModal.jsx`:

| Field | Con threshold | Pro threshold |
|---|---|---|
| professionalism, ambition, loyalty, discipline, leadership, composure, consistency, adaptability, versatility (4-18 scale) | `<= 7` | `>= 15` |
| workRate, bigMatchMentality, teamChemistry (0-99 scale) | `<= 30` | `>= 70` |
| injurySusceptibility (5-90 scale, inverted) | `>= 65` → "Injury Prone" | `<= 20` → "Rarely Injured" |
| controversy (5-60 scale, inverted) | `>= 40` → "Newsworthy" | `<= 20` → "Model Citizen" |

### Still Not Modeled
- Sportsmanship as a distinct field (folded into `discipline`, which already drives card/foul risk)
- Temperament/pressure beyond `composure` + `bigMatchMentality`
- Club-vs-country adaptability split (adaptability currently only affects domestic signings' settling-in morale)
