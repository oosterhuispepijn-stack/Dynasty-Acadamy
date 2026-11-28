# Handoff

Where the port stands: 17 of 26 engine units pass `gate` (waves 0-2, including the match
engine through its shim, ADR-017), on shared JS values (ADR-019) with a typed live match
engine (ADR-020); see [MAP.md](MAP.md). The UI has not started.

Next: wave 3. `clubSystems`, `transfers`, `objectives` and `lineup` are bridged and recorded
(`rust/<unit>-rs`); `league` is bridged, but its recording was stopped by Claude Code when
the machine ran low on memory: re-run `rust/record-unit.sh rust/league-rs` when memory allows.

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
