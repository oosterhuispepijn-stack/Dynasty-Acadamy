# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Football-management-sim players (the "armchair director" audience, overlapping with Football Manager / Championship Manager fans). They run a club's youth academy as Academy Director: a solo, session-based desktop experience played at a desk, reading dense data and making weekly roster, training, scouting, tactics, transfer, and contract decisions. Sessions move through a structured weekly loop (Mon training → Sat matchday → Sun report).

## Product Purpose

Dynasty Academy is a football-academy management simulation. The player develops youth prospects into first-team and salable talent across multiple seasons, balancing development, matchday results, finances, scouting, recruitment, and club prestige. Success is a thriving academy "dynasty": produced wonderkids, climbing tiers, honors, and a sustainable club. It differs from mainstream football-management games by centering the *academy and youth pipeline* (U13–U19 age groups, mentoring, promotion readiness, youth competitions) rather than only the senior first team.

## Positioning

Youth-academy-first management: the age-group development pipeline, mentoring, recruitment battles for young talent, and promotion-to-first-team flow are the core loop, not a side system. Several game modes reframe the same simulation — Dynasty (full scope), Founder (start from nothing, hardcore economy), Coach, Manager — which the UI must adapt to (views and tasks are filtered per mode).

## Operating Context

- Structured 7-day weekly loop with mandatory daily tasks gating day-advance (Training Centre, Scouting Day, Academy Review, Tactics Day, Club Day, Matchday, Weekly Report).
- Screens: Dashboard, Inbox, Squad, Tactics, Training, Academy, Youth Competitions, Recruitment, League, Cups/Europe, Matchday, Live Match, Scouting, Shortlist, Transfers, Contracts, Staff, Finances, Facilities, Analytics/Report, Legacy/History, Settings.
- Heavy tabular and numeric data: player attributes, ratings/potential, form, league tables, finances, wages, market values, scouting grades.
- Live, watchable match engine with events, momentum, and half-time decisions.
- Local, offline play: state persists to `localStorage` with a multi-slot save system, save migration, and import/export.

## Capabilities and Constraints

- React 18 + Vite SPA. No component or styling library — styling is one global `src/App.css` with CSS variables and className-based components.
- Game logic lives in `src/logic/` and is out of scope for visual work (must be preserved).
- Tested with Vitest (unit) and Playwright (e2e).
- Terminology: academy, prospect, wonderkid, DNA, prestige, reputation, tier, matchday, shortlist, sell-on clause, mentoring, promotion readiness, age groups (U13–U19).
- Dark, desktop-first interface today; must stay usable at smaller/mobile widths (a mobile sidebar exists).

## Brand Commitments

- Product name: **Dynasty Academy** (default club "Dynasty FC").
- No external brand/licensing assets; club, player, and competition names are generated/fictional and must stay fabricated (no real clubs, players, or leagues).

## Evidence on Hand

- Full working codebase with generated demonstration data (players, squads, fixtures, finances) — author UI against real app data, not mockups.
- `stadium_bg.jpg` is the only committed image asset (home/menu background).
- No real users, testimonials, pricing, or external claims exist; none may be fabricated.

## Product Principles

1. The academy pipeline is the hero — youth development, age groups, and prospect progression lead the experience.
2. Data legibility is the job — a management sim lives on scannable numbers, tiers, form, and tables; color and type must make meaning instant.
3. The weekly loop is the spine — the UI should always make "what must I do today and can I advance?" obvious.
4. Mode-aware — the same screens serve different game modes; chrome must degrade gracefully when views/tasks are filtered out.
5. Offline, durable, player-owned — saves are sacred; never risk data, and keep the experience fast and local.
```