# Youth Teams And Youth Competitions — Implemented

This document describes the youth team and youth competition systems that are currently implemented in the game, as a status check against the original design in [`# ⚽ Youth Matches & Competitions.md`](./%23%20⚽%20Youth%20Matches%20%26%20Competitions.md).

## Youth Age Groups

- U13/U15/U17/U19/U21 age groups, derived from each player's age.
- Each age group has its own league table.
- Each league table is an 80-team regional division (North/South/East/West, assigned once per save in `world.academyRegion`). Rival academy names are generated procedurally per region so an 80-team division doesn't need hand-authored names.
- Standings tables in the UI show the top of the table plus a window around the manager's own row instead of all 80 rows.

## Manual Youth Tactics & Lineups

- Each age group has its own formation + lineup, stored in `club.youthTactics[groupId]` and edited from the "Tactics" tab on the Youth Competitions screen (reuses the same pitch/lineup-picker components as the senior Tactics screen).
- The chosen formation and lineup drive that age group's match strength (`groupTeamStrength` in `youth.js`) instead of blindly picking the top 11 by skill.
- Leaving a group's lineup unset falls back to an auto-picked best XI, same as before.

## Youth Match Simulation Modes

- Youth fixtures still auto-resolve instantly by default when the week advances.
- The manager can additionally click "Watch This Week's Fixture" for the active age group (once it has a fixture and at least 5 registered players) to run the fixture through the full match engine and view it in **Highlights** (goals/cards/injuries only) or **Full Match** (every event) mode.
- The watched result is cached and reused by the weekly tick, so the table and the manager's own scorer stats always match what was shown on screen - no re-rolled outcome.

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

- Best Prospect
- Most Improved
- Academy Star
- Academy Player of the Year
- First Team Ready Award

## Still Missing

- Only one age group's fixture can be watched per week at a time from the UI (no "watch all" batch mode).
- No promotion/relegation or inter-region play between the North/South/East/West divisions - each is a standalone, self-contained 80-team division.
- Youth cup ties (National Youth Cup, Elite Academy Cup, Youth Champions League) still auto-resolve as an abstracted 3-round chain and aren't watchable in Highlights/Full Match mode.
