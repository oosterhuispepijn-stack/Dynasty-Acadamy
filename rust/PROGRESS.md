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

- [ ] 1. Resume and safety (branch, PROGRESS.md, ADR superseding parity)
- [ ] A. Safety net (session extraction, native tests, headless sim, BASELINE.md)
- [ ] B. Existing bugs
- [ ] C. Competition calendar
- [ ] D. Youth contract ladder
- [ ] E. Squad registration and homegrown rules
- [ ] F. Academy realism
- [ ] G. Board objectives
- [ ] H. Transfer compensation
- [ ] I. Financial regulations
- [ ] Final step

## Done

## Next

## Decisions made without the user

## Known problems
