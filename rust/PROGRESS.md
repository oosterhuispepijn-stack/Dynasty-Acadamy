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
- [ ] C. Competition calendar
- [ ] D. Youth contract ladder
- [ ] E. Squad registration and homegrown rules
- [ ] F. Academy realism
- [ ] G. Board objectives
- [ ] H. Transfer compensation
- [ ] I. Financial regulations
- [ ] Final step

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

## Next

- Phase C (competition calendar). Plan: engine/src/calendar.rs builds the player's fixture list
  (league Sat/Sun from the schedule, cups Wed with Thu/Fri fallback, continental Tue as real
  playable fixtures stored on the campaign), resolves rest days, gives the due fixture; Session
  plays due fixtures before advancing; daily fitness recovery replaces the weekly one; fatigue
  raises injury risk; auto line-ups rest tired players. Constants already in rules.rs.

## Decisions made without the user

- The game loop moved from the UI into `engine::session` (needed for headless tests/sim).
- Seeding: a new save's seed is the clock (ms mod 2^32), stored as `world.rngSeed`; a load seeds
  `rngSeed ^ (position * 0x9E3779B9)` with position = season*1000 + week*10 + day.
- B3 uses the player's `potential` field (not `dynamicPotential`), as the prompt says.
- B4 applies to the player's club at new saves only (AI contracts are not managed).
- Messages from the session use the engine's `$1,234` money format and a short "Sat 5 Sep" date
  instead of the JS `Date` string.

## Known problems

- Baseline findings to fix in later phases are listed at the top of BASELINE.md.
