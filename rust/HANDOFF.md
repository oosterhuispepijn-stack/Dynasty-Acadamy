# Handoff

Where the port stands: engine waves 0 and 1 are done (11 of 26 units, every one through
`gate`); see [MAP.md](MAP.md) for the table. Next: wave 2 (`staff`, `match`,
`playerDisplay`, `promises`). The UI has not started.

How a unit is done (ADR-009, ADR-013..016 in [DECISIONS.md](DECISIONS.md)):

1. `. rust/env.sh`, then `rust-anything bridge . src/logic/<file>.js --kind napi`
2. `rust/record-unit.sh rust/<unit>-rs [rust/<unit>-rs/inputs/extra.jsonl]`
3. Write `src/port.rs`: faithful, `serde_json::Value` + `jsv` helpers, other units only as
   `engine::<unit>`, typed helpers in `pub mod native`, own submodules as
   `#[path = "port/<x>.rs"]`.
4. Add the port to `rust/engine/src/lib.rs`; `cargo clippy -- -D warnings` in `rust/engine`.
5. In the unit crate: `cargo add --path ../engine`, `cargo add --path ../jsv`, add
   `useless_conversion = "allow"` under `[lints.clippy]`, `rust-anything refresh .`
   (then `rust/patch-wire.sh .` if results can hold a Date), `build`, `diff`, `gate`.

Known traps: `map_or(&*jsv::UNDEFINED, ..)` needs the deref; `{...undefined}` is
`jsv::spread`; JS `${x}` is `jsv::to_str`; module counters and the RNG are thread-locals that
persist across cases in recording order.

Speed: the faithful port is ~2x slower than V8 natively (ADR-016); the typed reshape comes
after the lift. Load the `rust-anything` skill (whole-app mode) to continue.
