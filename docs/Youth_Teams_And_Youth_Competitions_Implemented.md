# Youth Teams And Youth Competitions — Implemented

This document describes the youth team and youth competition systems that are currently implemented in the game, as a status check against the original design in [`# ⚽ Youth Matches & Competitions.md`](./%23%20⚽%20Youth%20Matches%20%26%20Competitions.md).

## Youth Age Groups

- U13/U15/U17/U19/U21 age groups, derived from each player's age via the canonical `AGE_GROUPS` constant (`src/logic/constants.js`): U13 13–14, U15 15–16, U17 17–18, U19 19–20, U21 21. This is the single source of truth for grouping, contracts, loans, promotion, and UI labels.
- Each age group has its own league table.
- Each league table is a **practical regional division of `REGION_DIVISION_SIZE` (12) clubs** (North/South/East/West, assigned once per save in `world.academyRegion`), playing a full home-and-away season (22 rounds) inside the 34-week calendar. Rival academy names are generated procedurally per region. (Earlier builds modelled an 80-team division; that was replaced because its 158-round schedule could never finish in a season — see [`# ⚽ Youth Matches & Competitions.md`](./%23%20⚽%20Youth%20Matches%20%26%20Competitions.md).)
- Standings tables in the UI show the top of the table plus a window around the manager's own row.

## Manual Youth Tactics & Lineups

- Each age group has its own formation + lineup, stored in `club.youthTactics[groupId]` and edited from the "Tactics" tab on the Youth Competitions screen (reuses the same pitch/lineup-picker components as the senior Tactics screen).
- The chosen lineup is **authoritative for participation**: the fielded XI (`selectedEleven` in `youth.js`) both drives that age group's match strength and is the set of players who actually earn appearances, ratings, goals, and development. Players left out of the lineup receive nothing. Leaving a group's lineup unset falls back to an auto-picked best XI.

## Youth Match Simulation Modes

- Youth fixtures auto-resolve instantly by default when the week advances (only the fielded XI participates).
- The manager can additionally click "Watch This Week's Fixture" for the active age group (once it has a fixture and at least 5 registered players) to run the fixture through the full live match engine and view it in **Highlights** (goals/cards/injuries only) or **Full Report** (every event) mode. *(The label is "Full Report", not "Full Match": it is a complete text event timeline, not the interactive half-time-management flow of the senior LiveMatch screen.)*
- The watched result is **cached and reused verbatim** by the weekly tick, so the table and the manager's own scorer/appearance stats always match what was shown on screen — no re-rolled outcome. Watched matches credit the real participants (starters + any substitutes) from the live report.

## Youth Cups

- National Youth Cup — open to every academy.
- Elite Academy Cup — requires Academy Level 3+.
- Youth Champions League — requires club Prestige 70+.

## Player Development Tracking

- Per-match development ratings.
- Tactical growth grades.
- Mental growth grades.
- Youth goals and appearances are tracked per player.

## Season-End Awards

Awards are **age-group-specific** (`computeYouthAwards` in `youth.js`), each drawn from the band it belongs to rather than one academy-wide pool:

- **Best Prospect** (U13, highest potential)
- **Most Improved** (U13, best recent rating trend)
- **Best Defender / Best Midfielder / Best Forward** (U15, by position + avg rating)
- **Academy Star** (U17, best avg rating)
- **Academy Player of the Year** (U19, best avg rating)
- **First Team Ready Award** (U21, highest skill)

## Still Missing / Deliberately Simplified

- Only one age group's fixture can be watched per week at a time from the UI (no "watch all" batch mode).
- No promotion/relegation or inter-region play between the North/South/East/West divisions — each is a standalone, self-contained regional division (Deliberately Simplified; the national pyramid in the design doc is abstracted to the player's own division).
- Youth cup ties (National Youth Cup, Elite Academy Cup, Youth Champions League) auto-resolve as an abstracted 3-round chain and aren't watchable in Highlights/Full Report mode.
