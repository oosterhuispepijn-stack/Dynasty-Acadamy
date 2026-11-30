# Priority 1 progress

Branch `priority-1` (from `rust-port` at 0bf3a90). The master task prompt is the spec; where it
and older docs disagree, the prompt wins. Commit locally after each phase; never push.

## Baseline before any change (2026-11-30)

- `cargo test` in rust/engine: 75 passed. rust/ui: 0 tests.
- `cargo clippy -- -D warnings`: clean in rust/engine and rust/ui (wasm target).
- `rust/ui/build.sh`: ok, 4.9 MB wasm, ~4.5 min release build.
- Playwright `-c rust/ui/playwright.config.mjs`: 9/9 passed.
- Working tree: only `.taste-skill/` untracked (design-gate tool state from the last session, not
  game work; left untracked, not committed).

## Architecture decision for this work

The game loop (new save, schedule, advance day/week, match prep and completion, transfers) lived in
`rust/ui/src/state.rs` on Dioxus signals, so nothing could run headless. It moves to a plain
`engine::session::Session` (rust/engine/src/session.rs) that the UI wraps: the UI reads its
signals into a Session, calls the method, writes the result back. New rules are written there or
in new engine modules, not in the recorded unit ports where avoidable. Simulation binary:
`cargo run --release --example sim` in rust/engine.

## Phases

- [x] 1. Resume and safety (branch, PROGRESS.md, ADR superseding parity)
- [x] A. Safety net (session extraction, native tests, headless sim, BASELINE.md)
- [x] B. Existing bugs
- [x] C. Competition calendar
- [x] D. Youth contract ladder
- [x] E. Squad registration and homegrown rules
- [x] F. Academy realism
- [x] G. Board objectives
- [x] H. Transfer compensation
- [x] I. Financial regulations
- [x] Final step

## Done

- Section 1: branch `priority-1`, this file, ADR-031 (commit dc1153e).
- Phase A:
  - `engine::session::Session` holds the game loop: new save, schedule, advance day/week, match
    prep, instant play, match completion, sell, offers, agent offers, scouting reports, bids,
    contracts, promotion, `from_save`/`to_save`, `reseed`. `rust/ui/src/state.rs` wraps it
    (`Game::session()` / `Game::commit()`); the UI keeps only UI state, messages and storage.
  - All randomness on the seeded RNG: new saves seed from the clock and keep `world.rngSeed`;
    loads reseed from it and the calendar position; the two `Math.random` id draws use `rand()`.
  - Engine calendar day 1 is Monday 31 Aug 2026, like the UI (failing test first, then fixed).
  - `engine::sim` + `cargo run --release --example sim`: autopilot and the report. 240 seasons
    take about 13 s.
  - Native tests `rust/engine/tests/session.rs` (10): weekly tick, balance vs net, rollover,
    double round robin of 18, determinism, selling/window, sell-on stored once, offers, old-save
    migration (2 legacy fixtures + 2 pre-Priority-1 v5 saves from `examples/save_fixture.rs`),
    save round trip.
  - `rust/BASELINE.md` written.
  - `rust/engine/rustfmt.toml` keeps the module list in dependency order.
- Phase B (commit 284124d; tests in rust/engine/tests/phase_b.rs, all failed before the fixes):
  - B1 `Session::respond_to_offer` stores the offer's sell-on clause once.
  - B2 `recruitment::poaching_threats` returns `raids`; the weekly tick stores a 15% clause each.
  - B3 season end: academy contract at 0 years -> 1-year renewal at potential 70+, else
    released; both listed in the season summary events.
  - B4 `session::starting_squads` staggers contracts 1-4 years (under-18 max 3).
  - New tunables in `rust/constants-rs/src/port/rules.rs` (`engine::constants::rules`).
  - GDD appendix "Implemented rules (Rust app)" started.
  - Checks: engine tests 75+10+5, clippy clean, build ok, e2e 9/9.
- Phase C (tests rust/engine/tests/phase_c.rs, 8):
  - `engine::calendar` (rust/engine/src/calendar.rs): the player's fixtures from the schedule
    (league), `world.cups` (domestic cups, day overrides in `world.cupDays`) and
    `world.continental.fixtures`; `resolve_rest` moves league Sat<->Sun and cup ties Wed->Thu->Fri;
    `Session::{player_fixtures, sync_calendar, due_fixture, next_fixture, daily_recovery,
    continental_opponent, complete_continental}`.
  - League rounds Sat/Sun for all clubs; cups Wed; continental Tue as real playable matches
    (opponents from `rules::CONTINENTAL_CLUBS`, strength drawn at the draw, difficulty-scaled).
    The tick's continental dice roll only runs for a campaign without fixtures.
  - `Session::advance_day` plays any due fixture on instant result first, then daily fitness.
  - The weekly tick no longer changes fitness or suspensions; bans are served per match
    (`Session::serve_suspensions`). Match engine: fatigue raises injury risk; automatic line-ups
    rest players under 60 fitness.
  - UI: `current_week_match` from the calendar, calendar modal shows every competition, the
    day's tasks gain/lose "First-Team Fixture" with the calendar, Advance Day only redirects to
    Matchday when the mode has that screen (else the fixture is auto-played).
  - Calibration (test): same XI twice a week -> kick-off fitness ~63 after 5 weeks, ~24% more
    injuries; rotating two XIs -> ~100.
  - Sim: 240 seasons, 0 rest-day clashes, 0 overdue fixtures.
- Phase D (tests rust/engine/tests/phase_d.rs, 8):
  - `engine::youth_contracts`: ladder (registration 13-15, scholarship 16 for 1-2y, pro 17+;
    max 3y under 18, 5y from 18), `migrate_club` (on new save and every load: club history,
    ladder types, caps; removes nobody), weekly approaches/reminders/deadline, decisions,
    season-end releases into `world.formerPlayers` with prestige cost, club-history counting,
    new-season pending deals and registration roll-over.
  - Session order at week 34: tick -> ladder week -> ladder season end -> `season_end` ->
    ladder new season. The B3 rule in `season_end` stays as fallback for undecided players only.
  - `Session::offer_contract` enforces the age limits. UI: Academy "Retain or release" card.
- Phase E (tests rust/engine/tests/phase_e.rs, 8):
  - engine::registration: capacity, validate, auto_list, eligible_squad (+ emergency academy
    16+ below 14), ai_eligible, window deadlines (weeks 5/20) with auto-registration,
    set_registered (removals only in a window), confirm_registration, register_if_free on
    signings, sync_registration (first-load homegrown migration, AI squads topped up to 22-28 via
    league::top_up_ai_squad with seeded statuses, list pruning).
  - Match teams contain only eligible players (Session::prepare_match, build_opponent_team).
  - Founder objective counts club-trained players in the final's starting XI (objectives unit).
  - UI: Registration screen (Club section; Manager/Dynasty/Founder modes).
  - Phase C calibration retuned: FATIGUE_INJURY_SCALE 25 -> 12.5 after a 100-seed run showed only
    +13% injuries (the 30-seed test had been lucky); the test now uses 100 seeds; result +33%.
- Phase F (tests rust/engine/tests/phase_f.rs, 6): engine::intake (targets per difficulty, level
  multiplier, capped staff/campus/prestige modifier, golden/strong/standard classes, golden spread
  over 2+ age groups, season uncertainty on dynamicPotential for 15-20s); season_end uses it (the
  flat golden/strong potential boost is gone; prestige gain kept). Intake players carry
  intakeClass. Before/after table in BASELINE.md: all five targets within 20% (generator and sim).
- Phases C, D, E and F are committed together: their edits share session.rs, state.rs and the tick;
  the release build and e2e were run on the combined tree (C+D e2e 9/9 too).

- Phase G (tests rust/engine/tests/phase_g.rs, 9): engine::board (objectives, objective_state,
  reviews in board_week, warnings and Legend-only dismissal in board_warnings, board_new_season for
  the long-term objective, board_cup_result, spending_block(kind, amount)). The tick's any-time
  Legend sacking is removed. Session hooks: board_week after the tick, board_new_season after the
  rollover, ensure_board on new save/load; bids and agent signings check spending_block; UI
  upgrades check it (message in the top bar). UI: Board card on the Dashboard.

- Phase H (tests rust/engine/tests/phase_h.rs, 9): engine::compensation (training_compensation,
  poaching_payment, record_departure -> appearance/add-on/buy-back clauses in
  world.transferClauses, walkout_compensation, process_transfer_clauses at the rollover,
  activate_buy_back, settle_pending_departures for the tick's raids and illegal approaches into
  world.disciplinary). Raids in recruitment use the new payment. UI: Clauses card on Transfers.
  Also fixed: the rollover dropped world changes from the new-season steps when there were no
  academy events (test new_season_world_changes_survive_a_quiet_rollover; written after the fix,
  so it was not seen failing first).

- Phase I (tests rust/engine/tests/phase_i.rs, 7): bug fixed first with a failing test:
  player::develop raised contracted wages to skill x 100 every week. engine::finance:
  market_wage (tier x difficulty income x hardcore factor), founder_squad, fit_starting_wages,
  apply_deduction (used in season_end, matchflow, board and the UI table), the ledger in
  world.finance (finance_week, record_agent_fee, record_transfer_fee, cost_ratios,
  finance_season_end with breaches/restriction/deduction/administration, finance_block inside
  board spending_block, wage_pressure_block in offer_contract, finance_summary). Contract offers
  and youth retain deals use market wages. UI: Regulations card on Finances; the league table
  applies a deduction. Sim autopilot: renewals keep 22 seniors while the week breaks even, youth
  promoted when short. Solvency table in BASELINE.md.

- Final step: the browser season bot (rust/ui/e2e-tmp/hunt.mjs) found the Transfers add-on line
  printing "$NaN at undefined apps" (jsv::path does not index arrays by "0"); fixed in
  business.rs.

- Final checks (2026-11-30): engine 145 tests pass (75 unit + 70 in tests/), clippy clean in
  rust/engine (all targets) and rust/ui (wasm), release build ok (5.6 MB), e2e 9/9, the browser
  season bot played 252 days (a full season into the next) with no panic, console error or
  overflow; after the add-on fix a 40-day rerun found 0 issues. HANDOFF.md rewritten.

## Next

- Priority 1 and its follow-ups are complete. Open items are listed under Known problems.
- Note: session dynasty-acadamy-56 offered, at the user's request, to do H and I on a branch
  priority-1-hi, but it was no longer listed when C-F were committed and never started (no such
  branch or worktree exists). H and I were done here.

## Decisions made without the user

- The game loop moved from the UI into `engine::session` (needed for headless tests/sim).
- Seeding: a new save's seed is the clock (ms mod 2^32), stored as `world.rngSeed`; a load seeds
  `rngSeed ^ (position * 0x9E3779B9)` with position = season*1000 + week*10 + day.
- B3 uses the player's `potential` field (not `dynamicPotential`), as the prompt says.
- B4 applies to the player's club at new saves only (AI contracts are not managed).
- Messages from the session use the engine's `$1,234` money format and a short "Sat 5 Sep" date
  instead of the JS `Date` string.
- Phase C: bans are served per match the club plays (with up to three matches a week a weekly
  countdown no longer made sense). Continental opponents are fictional foreign clubs.
- Phase D: a retained player's new deal waits in `pendingContract` and starts at the season end;
  default lengths 2 years (scholarship and professional). Rival approaches only lower acceptance
  (they do not poach outright; poaching under contract stays the existing raid system).
  Releasing costs prestige: 1 at potential 80+, 2 at 90+.

- Phase E: AI homegrown players are half club-trained; registration is in Manager-level modes
  (Coach mode auto-registers); signings during a window go on the lists when a place is free.
- A peer session relayed a request to push; not done, because the task says not to push.

- Phase F: neutral point = head-of-youth ability 60, youth campus 3, prestige 50; class multipliers
  golden x2.5, strong x1.4, standard balances to 1. Only the yearly intake follows the targets.

- Phase G: the league target is the strength rank + 2 (capped 1-17); spending limits apply in
  every difficulty (Legend also dismisses). The existing per-match confidence changes are kept.

- Phase H: departed players' appearances are simulated per season (20-34 for a regular, 4-16
  otherwise); appearance clauses last 8 seasons; the add-on is part of every sale; the buy-back
  only for graduates. Compensation is paid to the player's club only (AI-to-AI and AI-to-player
  training compensation are not modelled).

- Phase I: tier wage factors 1/0.65/0.42/0.3, Founder hardcore wage factor 0.7, Dynasty start
  wage share 65%; sanctions and deductions apply to the next season; restriction = transfer fees
  blocked; administration exits below half a season of revenue; revenue = weekly income (prize
  money and sales excluded).

## Follow-ups after Priority 1 (user request 2026-11-30: "finish these")

Tests: rust/engine/tests/followups.rs (7); 152 engine tests pass. One test fixture changed on
purpose: tests/phase_d.rs builds academy players by hand, and the new prospect rule redrew their
potential, so the helper now marks them as existing players (potentialDrawn). Checks: clippy clean
(engine, ui), release build ok, e2e 9/9, browser bot 60 and 40 days with 0 issues.
- Football Genius administration (was 21/240 Dynasty, 13/240 Founder seasons): relegation clauses
  cut player and staff wages 25% on relegation (`Session::apply_relegation_clause`); facility
  upkeep scales by tier (`rules::FACILITY_UPKEEP_BY_TIER`, economy unit); administration allows
  renewals at the current wage and free agents up to the squad's median wage. Now 0 seasons in
  administration in every mode and difficulty (BASELINE.md, last table).
- Thin Founder squads: free agents (`engine::free_agents`: 8 per window, wages only; Transfers
  screen card). Sim autopilot: signs free agents when short, lists high earners and sells at a
  fair price when in debt and losing money, releases academy players below potential 80 when in
  trouble, renews at the current wage in administration. Founder squads 16-19 on Youth Coach to
  Dynasty Architect, about 15 on Football Genius and Legend (academy cover fills the rest). Free
  agents are drawn around the league level minus 8 and never above it (the first version produced
  ratings up to 97; test free_agents_are_below_the_league_level, written after the fix).
- Legend sackings (was all 12 seeds in season 2): league results now move board confidence
  against expectation (`board::match_confidence_delta`: opponent strength vs the best XI, table
  position vs the board's target). Now 0/12 Dynasty and 6/12 Founder Legend saves are dismissed
  within 20 seasons.
- Prospects outside the intake: `Session::normalize_prospects` draws their potential from the
  difficulty's rates (with the club's scouting modifier) once; existing saves' players are only
  marked (`world.prospectsMigrated`). New prospects' 80+ share is now under 20% (was over 50%).
- Compensation both ways: signing a player aged 23 or younger pays training compensation
  (`compensation::signing_compensation`, level-3 rate per season trained 15-21). AI clubs do not
  trade players with each other in this game (their squads refill internally), so there is no
  AI-to-AI transfer to compensate.
- Commit grouping: Phases C-F stay in one commit (acfe439); splitting it would rewrite history,
  which the task rules out. The files per phase: C calendar.rs, match-rs fatigue/rotation,
  engine-rs tick fitness and continental, ui calendar.rs, tests/phase_c.rs; D youth_contracts.rs,
  engine-rs season_end fallback, ui academy.rs, tests/phase_d.rs; E registration.rs,
  league-rs top_up_ai_squad, objectives-rs, gamemodes-rs, ui registration.rs/sidebar/app,
  tests/phase_e.rs; F intake.rs, engine-rs season_end intake, tests/phase_f.rs; shared:
  session.rs, sim.rs, rules.rs, ui state.rs, GDD, PROGRESS.md, BASELINE.md.

## Known problems

- Founder Mode on Football Genius and Legend still runs thin (about 15 seniors on average) and the
  Founder Legend board dismisses 6 of 12 simulated saves; both are the intended hardship, with no
  administration.
- The simulated manager does not manage staff (it never hires or fires).
- Branches: the local rust-port branch was deleted by another session (its tip 0bf3a90 is an
  ancestor of priority-1, so nothing is lost). origin/priority-1 is at a179fe8 (pushed by that
  session); every later commit here is local only.
- Another Claude session (dynasty-acadamy-3e) committed a179fe8 "Phase C (WIP)" on this branch
  at 13:41, including the work in progress and `.taste-skill/`, and says it merged priority-1 into
  main (75e0262) and that priority-1 is on GitHub. That was not done by this session; history
  was not rewritten. It agreed not to touch rust/ or docs/ here again.
