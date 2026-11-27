# Handoff

Where the port stands: 17 of 26 engine units pass `gate` (waves 0-2 complete, including the
match engine through its shim, ADR-017); see [MAP.md](MAP.md). The UI has not started.

Blocked on a decision: [ADR-018](DECISIONS.md) (data model for speed). The faithful
`serde_json::Value` port is correct (every recorded case matches; seeded full matches are
identical JSON) but 24-39x slower than V8 on matches, and the weekly tick would be worse.
Do not port wave 3+ until the user picks A, B or C.

How a unit is done (ADR-009, ADR-013..017):

1. `. rust/env.sh`, then `rust-anything bridge . src/logic/<file>.js --kind napi`
2. `rust/record-unit.sh rust/<unit>-rs [rust/<unit>-rs/inputs/extra.jsonl]`
3. Write `src/port.rs`: faithful, `jsv` helpers, other units only as `engine::<unit>`, typed
   helpers in `pub mod native`, own submodules as `#[path = "port/<x>.rs"]`; data tables with
   `node --import ./bench/ext-hook.mjs rust/tools/js-data.mjs <file> NAME...`.
4. Add the port to `rust/engine/src/lib.rs`; `cargo clippy -- -D warnings` in `rust/engine`.
5. Unit crate: `cargo add --path ../engine`, `cargo add --path ../jsv`,
   `useless_conversion = "allow"` under `[lints.clippy]`, `rust-anything refresh .`
   (then `rust/patch-wire.sh .` if results can hold a Date), `build`, `diff`, `gate`.

Known traps: `map_or(&*jsv::UNDEFINED, ..)` needs the deref; `{...undefined}` is
`jsv::spread`; `${x}` is `jsv::to_str`; `===` on ids is `jsv::same`; objects keyed by player
ids use `jsv::put` (JS orders integer keys first); module counters and the RNG are thread-locals
that persist across cases in recording order.

Timing examples: `cargo run --release --example matches|players|match_parts` in `rust/engine`.
