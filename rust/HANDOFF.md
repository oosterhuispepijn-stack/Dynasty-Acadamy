# Handoff

## Where things stand (Priority 1, branch `priority-1`)

The Rust app is the game (ADR-031): JavaScript parity has ended, React (`src/`) is untouched.
All Priority 1 phases are done and committed locally; see [PROGRESS.md](PROGRESS.md) for the
phase-by-phase record, decisions and known problems, [BASELINE.md](BASELINE.md) for the
simulation numbers before and after, and the "Implemented rules" appendix of
`docs/Dynasty_Academy_Manager_GDD.md` for what the game now does.

Architecture:
- `engine::session::Session` (rust/engine/src/session.rs) is the game loop: new save, calendar,
  days and weeks, matches, transfers, contracts. The Dioxus UI (rust/ui/src/state.rs) reads its
  signals into a Session, calls a method and writes it back (`Game::session()` / `commit()`).
- Rules added in Priority 1 live in their own engine modules: `calendar` (C), `youth_contracts`
  (D), `registration` (E), `intake` (F), `board` (G), `compensation` (H), `finance` (I), and
  `free_agents` from the follow-ups (see PROGRESS.md, "Follow-ups after Priority 1").
- Every tunable number is in `rust/constants-rs/src/port/rules.rs` (`engine::constants::rules`).
- All randomness is seeded; a save keeps its seed (`world.rngSeed`).

How to check (run `. rust/env.sh` first):
- Native tests: `cargo test --release` in rust/engine (unit tests plus tests/session.rs and
  tests/phase_b.rs ... phase_i.rs and tests/followups.rs).
- Lint: `cargo clippy --all-targets -- -D warnings` (rust/engine);
  `cargo clippy --target wasm32-unknown-unknown -- -D warnings` (rust/ui).
- Build: `rust/ui/build.sh` (release, about 5 minutes). Serve: `node node_modules/vite/bin/vite.js
  rust/ui/dist --port 5174 --strictPort`.
- e2e: `npx playwright test -c rust/ui/playwright.config.mjs` (port 5174 must be free).
- Simulation: `cargo run --release --example sim -- --seasons 20 --seeds 1-12 --mode dynasty
  --difficulty academy-director` (also `--mode founder`, any difficulty id). Debug traces:
  `--example trace`, `--example money_trace`, `--example start_money`.
- Old-save fixtures for migration tests: rust/engine/tests/fixtures (written by
  `--example save_fixture` before any Priority 1 rule).

## The port (before Priority 1)

All 26 engine units were ported faithfully (waves 0-7) on shared JS values (ADR-019) with a typed
live match engine (ADR-020); see [MAP.md](MAP.md). Units changed in Priority 1 no longer match
their recorded JS behaviour; the recording workflow below only applies to units that still do.

Recordings are not committed (ADR-021): re-record a unit before re-gating it. matchFlow's
inputs come from `rust/tools/gen-matchflow-inputs.mjs`.

How a unit was ported (ADR-009, ADR-013..020):

1. `. rust/env.sh`, then `rust-anything bridge . src/logic/<file>.js --kind napi`
2. `rust/record-unit.sh rust/<unit>-rs [rust/<unit>-rs/inputs/extra.jsonl]`
3. Write `src/port.rs` on `jsv::{Map, Value, json}`; other units only through their
   `engine::<unit>::native` functions.
4. Add the port to `rust/engine/src/lib.rs`; `cargo clippy -- -D warnings` in `rust/engine`.
5. Unit crate: `cargo add --path ../engine`, `cargo add --path ../jsv`, `rust-anything refresh .`,
   `build`, `diff`, `gate`.

Known traps: `{...undefined}` is `jsv::spread`; `${x}` is `jsv::to_str`; `===` on ids is
`jsv::same`; objects keyed by player ids use `jsv::put`/`put_ref` (JS orders integer keys
first); keys passed to `Map::insert`/`jsv::set` must be `&'static str` or `String`. `cargo fmt`
in rust/engine keeps the module order thanks to rust/engine/rustfmt.toml.
