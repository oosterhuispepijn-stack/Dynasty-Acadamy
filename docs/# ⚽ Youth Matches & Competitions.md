# ⚽ Youth Matches & Competitions

## Purpose

Youth Matches are a standalone system focused on:

* Player Development
* Match Experience
* Tactical Growth
* Academy Competition
* Youth Success

This system is NOT responsible for talent recruitment or poaching.

Talent acquisition is handled by the separate Talent Poaching & Recruitment System.

---

# Core Philosophy

Winning is important.

Development is essential.

A U13 league title means nothing if no players become professionals.

Managers must balance:

* Results
* Development
* Playing Time
* Long-Term Growth

---

# Youth Teams

| Team | Age   |
| ---- | ----- |
| U13  | 13-14 |
| U15  | 15-16 |
| U17  | 17-18 |
| U19  | 19-20 |
| U21  | 21    |

> These bands are non-overlapping so every academy age maps to exactly one team.
> They are defined once, in the `AGE_GROUPS` constant, and reused everywhere
> (grouping, eligibility, contracts, loans, promotion, and UI labels).
>
> **Regional format:** each age group plays a single home-and-away season in the
> academy's own regional division (a practical 12-club division), not a literal
> 80-team league, so the youth season completes within the 34-week calendar.

Each team has:

* Fixtures
* League Tables
* Tactical Setup
* Staff
* Statistics
* Awards

---

# League Structure

## U13 Regional League

Purpose:

* Talent identification
* Basic development

Season Length:

20 Matches

Focus:

* Technical growth
* Athletic development

League standings have minimal importance.

---

## U15 Regional League

Purpose:

* Potential evaluation

Season Length:

24 Matches

Focus:

* Personality development
* Tactical understanding

Potential ratings become visible.

---

## U17 Regional League

Purpose:

* Competitive development

Season Length:

30 Matches

Focus:

* Tactical specialization
* Mentoring
* Loan preparation

Winning becomes more significant.

---

## U19 National Championship

Purpose:

* Professional preparation

Season Length:

34 Matches

Focus:

* Professional contracts
* First-team readiness

---

## U21 Reserve League

Purpose:

* Bridge to senior football

Season Length:

38 Matches

Focus:

* Match experience
* Senior integration

---

# Youth Cups

## National Youth Cup

Open to every academy.

Format:

Single Elimination

Rewards:

* Prestige
* Reputation
* Development Bonuses

---

## Elite Academy Cup

Top 32 Academies

Rewards:

* Major Prestige Increase
* Academy Ranking Points

---

## Youth Champions League

Top European Academies

Format:

Group Stage + Knockout

Most prestigious youth competition.

---

# Match Simulation

The lineup the manager sets for an age group is authoritative: it decides who
starts, and only players who take the field earn appearances, ratings, goals,
and match development.

### Instant Result

Unwatched fixtures auto-resolve when the week advances, from the fielded XI.

### Highlights

Watch a fixture and see key moments only.

### Full Report

Watch a fixture and read the complete event timeline. (Live half-time
management is provided by the senior LiveMatch system, not the youth previewer.)

A watched result is cached and reused verbatim by weekly processing — it is
never re-rolled into a second, inconsistent scoreline.

---

# Match Development Rating

Every player receives:

* Performance Rating
* Development Grade
* Tactical Grade
* Mental Growth Grade

Strong performances accelerate development.

---

# Youth Awards

### U13

* Best Prospect
* Most Improved

### U15

* Best Defender
* Best Midfielder
* Best Forward

### U17

* Academy Star

### U19

* Academy Player of the Year

### U21

* First Team Ready Award

---

# End Goal

Youth Matches exist to create future professionals.

Every match should help tell the story of a player's development journey from prospect to club legend.
