# League Universe And Competitions - Implemented

This document describes the league universe and competition systems that are currently implemented in the game.

> **Reconciled & accurate.** Cross-checked against `src/logic/league.js` and `src/logic/constants.js`: four tiers of **18 clubs** over a **34-week** season, 3-up/3-down, National Cup **32** / League Cup **16**, and a one-off Super Cup. Note the GDD's 20-team/38-week and 80/40-cup figures are the older design target — this doc reflects the shipped 18/34 and 32/16 reality. See [`Implementation_Status.md`](./Implementation_Status.md).

## League Pyramid

- The game has a four-tier league pyramid.
- The four divisions are:
  - Premier Division
  - Championship
  - League One
  - League Two
- Promotion and relegation are implemented between the divisions.
- The system uses 3-up/3-down movement:
  - The top 3 clubs are promoted.
  - The bottom 3 clubs are relegated.
- This creates season-to-season movement across the football world instead of keeping every club locked in the same division.

## Domestic Cups

- The game has a Super Cup.
- The Super Cup is a one-match final between the previous league champion and a domestic cup winner.
- The game has a National Cup.
- The National Cup uses a 32-team knockout bracket.
- The game also has a League Cup.
- The League Cup uses a 16-team knockout bracket.
- Both cup competitions use knockout rounds.
- Cup rounds include prize money.
- Prize money is awarded per round, so clubs earn more as they progress deeper into the competition.
- Senior cup ties can be played from the Matchday screen on cup weeks.
- Cup ties still auto-simulate at week end if they are not played manually.

## European Qualification

- Premier Division finishing position can qualify clubs for continental competitions.
- The implemented continental competitions are:
  - Champions League
  - Europa League
  - Conference League
- Qualification is based on final Premier Division placement.
- Continental campaigns include:
  - Group stage
  - Knockout stage
- This gives top-flight league performance extra long-term value beyond domestic prize money.

## League Prize Money

- League prize money is awarded by final league position.
- Higher finishing positions pay more.
- This gives league placement a financial impact even when a club does not win the title or qualify for Europe.

## Trophy History

- Trophy history is tracked in Legacy.
- League titles and competition wins can become part of the club's long-term record.
- This helps the save build history over multiple seasons.

## Still Missing

- Two-legged cup ties.
- Neutral venue selection.
- Expanded cup draws and replays.
