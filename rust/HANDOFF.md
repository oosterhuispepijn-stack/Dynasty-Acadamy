# Handoff

Where the port stands: all 26 engine units pass `gate` (waves 0-7), on shared JS values
(ADR-019) with a typed live match engine (ADR-020); see [MAP.md](MAP.md). The whole engine
builds as one crate, `rust/engine`; `engine::game`, `engine::save_compatibility` and
`engine::match_flow` are the entry points the UI calls.

UI: every React screen is ported to Dioxus in rust/ui (build: rust/ui/build.sh; e2e:
npx playwright test -c rust/ui/playwright.config.mjs, which serves rust/ui/dist on 5174 and
refuses to reuse a server already there). Against the release build, 8/9 reference tests pass; the
daily-loop test fails the same way in React (Instant Result stops at half-time first; with a second
click the week completes), and the profile test is flaky in both apps (story text can contain
"technical"). ADR-011 screenshots (rust/ui/tools/screens.mjs, one React-made save loaded in both
apps): Home, Dashboard, Squad, Academy, Recruitment, Finances, Matchday and Live Match differ in at
most 0.01% of pixels.

Next: the unslop pass (ADR-012), then hand the branch to the user before React is replaced.

Recordings are not committed (ADR-021): re-record a unit before re-gating it. matchFlow's
inputs come from `rust/tools/gen-matchflow-inputs.mjs` (App.jsx calls it, not the workload).

How a unit is done (ADR-009, ADR-013..020):

1. `. rust/env.sh`, then `rust-anything bridge . src/logic/<file>.js --kind napi`
2. `rust/record-unit.sh rust/<unit>-rs [rust/<unit>-rs/inputs/extra.jsonl]`
3. Write `src/port.rs` on `jsv::{Map, Value, json}`: faithful, other units only through their
   `engine::<unit>::native` functions; typed helpers in `pub mod native`; own submodules as
   `#[path = "port/<x>.rs"]`; data tables with
   `node --import ./bench/ext-hook.mjs rust/tools/js-data.mjs <file> NAME...`.
   Bridged functions take and return `serde_json::Value`: write them on jsv first, then run
   `node rust/tools/to-jsv.mjs rust/<unit>-rs/src/port.rs` to add the converting wrappers.
4. Add the port to `rust/engine/src/lib.rs`; `cargo clippy -- -D warnings` in `rust/engine`.
5. Unit crate: `cargo add --path ../engine`, `cargo add --path ../jsv`,
   `useless_conversion = "allow"` under `[lints.clippy]`, `rust-anything refresh .`
   (then `rust/patch-wire.sh .` if results can hold a Date), `build`, `diff`, `gate`.

Known traps: `{...undefined}` is `jsv::spread`; `${x}` is `jsv::to_str`; `===` on ids is
`jsv::same`; objects keyed by player ids use `jsv::put`/`put_ref` (JS orders integer keys
first); keys passed to `Map::insert`/`jsv::set` must be `&'static str` or `String`; module
counters and the RNG are thread-locals that persist across cases in recording order.

Timing: `cargo run --release --example matches|players|live_parts` in `rust/engine`; compare
with JS in the same minute (machine load moves both).
