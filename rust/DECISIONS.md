# Decisions: Dynasty Academy to Rust

Architecture decision records for the port. Numbered in order, never renumbered. A changed
decision gets a new ADR that supersedes the old one.

## ADR-001: Port the whole app, engine and UI
Status: accepted (2026-11-27)
Context: `analyze --whole-app` found a library-shaped app: the game engine in `src/logic/`
(4987 lines, 26 files) and a React UI (`src/App.jsx`, `src/components/`, `src/main.jsx`,
about 6400 lines) that it marked "keep".
Decision: Both move to Rust. The engine first, then the UI in a Rust web UI framework (choice
in a later ADR).
Consequences: The finished app is one Rust/WebAssembly program with no JS-Rust bridge at run
time. The React UI stays as the reference until cutover.

## ADR-002: The goal is speed
Status: accepted (2026-11-27)
Context: Profiling `bench/simulate.mjs` (20 seasons, 3000 matches): match engine ~40%,
`generateRandomPlayer` ~31%, `processWeeklyTick` ~21%, `weightsForPosition` 20% self time.
Engine calls pass whole player and club objects, so a per-function bridge copies them.
Decision: Speed is the measure. Every unit is benched against the original; a slower unit is
reported, never hidden. Speed is judged on the whole engine path (a week tick, a full match),
where the bridge cost is paid once, and finally on the pure Rust app, where it is gone.
Consequences: Individual units may bench slower through the bridge while in progress.

## ADR-003: Prove with napi and pinned randomness, ship as WebAssembly
Status: accepted (2026-11-27)
Context: The engine draws from a shared RNG (`src/logic/rng.js`, mulberry32, falling back to
`Math.random` because the app never seeds it), so plain recordings are not reproducible
(209/222 outputs differed between two recordings of `generateRandomPlayer`).
`record --pin-clock` fixes `Math.random` and `Date.now()` but needs the napi bridge.
Decision: Bridge every engine unit with napi and record with `--pin-clock`. The shipped app
is built for `wasm32-unknown-unknown`.
Consequences: Needs the Rust GNU toolchain (installed; the MSVC Build Tools install was
cancelled), the wasm32 target and wasm-bindgen-cli.

## ADR-004: One unit per file of src/logic, in dependency order
Status: accepted (2026-11-27)
Context: The analyzer treats `src/logic/` as one 4987-line unit.
Decision: Split per file (or a few files that import each other in a cycle), ported leaves
first: `rng`, `constants`, `dateUtils` and the other files with no internal imports, then the
files that use them, ending with `engine` and `saveCompatibility`.
Consequences: Each unit gets its own crate, cases and gate.

## ADR-005: Same results for the same seed
Status: accepted (2026-11-27)
Decision: For the same RNG seed and clock, the port gives exactly the same integers, strings,
object key order and save JSON. Floats may differ by at most 1e-9 relative
(`--float-tolerance 1e-9`, absolute below 1).
Consequences: `indexmap` / serde_json `preserve_order` wherever key order reaches output;
`js::math_round` and `js::number_to_string` for JS number semantics.

## ADR-006: Saves stay compatible both ways
Status: accepted (2026-11-27)
Decision: Existing `localStorage` saves (all slots, save migration, import/export) load
unchanged in the Rust app, and saves the Rust app writes load in the JS app.
Consequences: The save JSON shape, key order and the localStorage keys are a contract.

## ADR-007: Drop the earlier generateRandomPlayer crate; bench stays JS
Status: accepted (2026-11-27)
Decision: `rust/generate-random-player-rs` (wasm bridge, unreproducible recording) is deleted;
`player.js` is redone in its wave. `bench/` is a dev-only JS workload outside the port.

## ADR-008: Dioxus for the UI
Status: accepted (2026-11-27)
Context: The user left the framework open ("whichever fits best"). The UI is ~6400 lines of
React function components built on `useState`/`useEffect`/`useMemo`, with one large
`App.jsx` holding game state. Speed (ADR-002) comes from the engine and from removing the
JS-Rust bridge, not from DOM rendering, which goes through the browser either way.
Decision: Dioxus (web, WebAssembly). Its components re-run like React components and its hooks
map one to one (`use_signal`, `use_effect`, `use_memo`), so the port can keep the original's
structure, which the skill requires before any idiomatic pass. Leptos's run-once components
would mean re-deriving every value as a reactive closure across 6400 lines: more risk of
behaviour drift for a rendering speed gain this UI does not need.
Consequences: `src/App.css`, `index.html` fonts and `stadium_bg.jpg` are reused as is. The UI
proof is ADR-011.

## ADR-009: Record real calls, not generated garbage inputs
Status: accepted (2026-11-27)
Context: `record`'s generated cases feed wrongly typed values (objects into `randInt`) and
pin JS coercion results such as `"NaN[object Object]"` and V8 error texts. The Rust app is typed
and never receives such values; matching them would mean emulating JS coercion across 5000
lines for no user-visible behaviour.
Decision: Engine units record with `--count 0 --from-tests` (the Vitest suite) plus
`--inputs` from real workloads and targeted edge cases, always with `--pin-clock` and
`--float-tolerance 1e-9`. Every place the original throws on purpose still needs a recorded
failing case (gate checks it).
Consequences: Coverage is what the game actually does. Wrong-type inputs are out of scope.

## ADR-010: Toolchain on this machine
Status: accepted (2026-11-27)
Context: The MSVC Build Tools install was cancelled (exit 1602, no admin). The Rust GNU
toolchain needs `dlltool` + `as` (WinLibs MinGW, installed per user) and napi on windows-gnu
needs `LIBNODE_PATH`; napi-sys loads Node's symbols at run time (`dyn-symbols`), so an empty
import archive is enough.
Decision: `. rust/env.sh` before any cargo or rust-anything command. Generated crates get
`useless_conversion = "allow"` in `[lints.clippy]`: the generator writes `f64::from(f64)`
for `f64` results (a rust-anything bug; the setting survives `refresh`).

## ADR-011: UI proof
Status: accepted (2026-11-27)
Decision: The Rust UI passes `tests/e2e/smoke.spec.js` unchanged, and screenshots of Home,
Dashboard, Squad, Academy, Matchday, Live Match, Finances and Recruitment match the React app
on the same save.

## ADR-012: Branch, then replace
Status: accepted (2026-11-27)
Decision: All port work happens on the `rust-port` branch. The React app stays as the
reference; once the user has tested the branch and approves, the Rust app replaces it.
Checkpoints: none; work continues until blocked or a decision is needed (MAP.md and
HANDOFF.md stay current). The unslop design pass runs after the faithful port, on the Rust UI.

## ADR-013: Patch the generated wire decoder for marker results
Status: accepted (2026-11-27)
Context: For exports returning a dynamic value, the generated `index.cjs` reads results over a
binary wire whose decoder (`rDyn`) does not revive one-key marker objects such as
`{"$date": ISO}`; the JSON path does. A ported function returning a `Date` (e.g.
`getDateForWeekAndDay`) therefore reached JS as a plain object (0/164 cases).
Decision: `rust/patch-wire.sh <crate>` patches that one line to revive markers like the JSON
path. Re-run it after every `refresh` of a crate whose results can hold a marker.
Consequences: A rust-anything bug to report upstream; the patch disappears with the bridge at
the lift.

## ADR-014: Typed entry points live in `port::native`
Status: accepted (2026-11-27)
Context: `refresh` bridges every top-level `pub fn` in `port.rs`, so typed helpers for other
crates became extra JS exports.
Decision: Bridged functions keep the original's signatures; typed versions that other engine
crates and the UI call go in `pub mod native` inside `port.rs`. Data tables are `pub static`
`LazyLock<Value>` built with `json!` in the source's key order.

## ADR-015: One engine library includes every unit's port.rs
Status: accepted (2026-11-28)
Context: A unit crate that depends on another unit crate links both crates' napi registrations
into one `.node`; the second `rustAnythingWireInit` replaces the first ("the wire buffers are
not registered"). The generated `lib.rs` has no feature to turn the bindings off.
Decision: `rust/engine` is a plain library whose modules are the units' `src/port.rs` files,
included with `#[path]` (`engine::rng`, `engine::constants`, ...; `extern crate self as engine`
so the same paths work inside it). Unit crates depend on `engine` and call other units only as
`engine::<unit>`. A port's own submodules use `#[path = "port/<name>.rs"]` so they resolve from
both places. Shared JS value semantics live in `rust/jsv`.
Consequences: The port code stays in each unit's `port.rs`, where `gate` checks it. Module state
the original keeps (the RNG, id counters) exists once in the engine, as in the JS app.
`Math.random` outside `rng.js` (promises.js, scoutingMissions.js) draws from `engine::rng`'s
stream, which is the same stream as unseeded `rand()`, as in JS. Adding a unit means adding its
line to `rust/engine/src/lib.rs`.

## ADR-016: Faithful first, typed data model for speed after the lift
Status: accepted (2026-11-28)
Context: Measured on `player` (20 000 seeded `generateRandomPlayer`, release build, same
results as JS: average skill 64.5 in both): the faithful port, which keeps players as
`serde_json::Value` maps like the original's objects, runs 20.5 µs per player natively against
10.8 µs in V8. Through the per-unit napi bridge every function is slower still (50x geometric
mean), so no unit is switched on in the JS app one by one. The skill requires a faithful
translation that passes `replay` before any idiomatic rewrite.
Decision: Port every unit faithfully on `Value` (proved by the recorded cases), lift to the pure
Rust app, then make it fast in the reshape pass: typed structs for the hot data (player,
attributes, match state) with serde at the edges (saves keep their key order through field
order; unknown keys from old saves in a flattened map), checked against the same cases.
Cheap wins that keep behaviour go in now (`rng` checks the pinning environment once;
`weightsForPosition` is cached per position).
Consequences: Until the reshape pass the Rust engine is not faster than V8. Speed is reported
at each checkpoint, never assumed. Also: the generated `Player` class wrapper needs
`dead_code = "allow"` in `player-rs` (rust-anything generator).
Note for the lift: `std::time::SystemTime` panics on `wasm32-unknown-unknown`; the clock seed
and `Date.now()` must come from `js_sys::Date::now()` there.

## ADR-017: MatchEngine is recorded through a shim
Status: accepted (2026-11-28)
Context: `MatchEngine` is an exported object whose methods change a match state in place and
call each other through `this`; rust-anything records exported functions' return values only.
Decision: `rust/shims/matchEngine.js` exports one function per method that returns the result
and the state afterwards (slot objects are passed by index). `rust/shims/capture-match.mjs`
wraps the real methods while 14 simulated and 6 scripted live matches run (injuries,
suspensions, small squads, manual lineups, legacy DNA tactics, AI sides, half-time talks,
tactic, formation and preset changes, valid and invalid substitutions, calls after full time)
and keeps up to 24 calls per method as inputs. The shim crate `matchengine-rs` calls
`engine::match`; the engine code itself lives in `match-rs/src/port.rs`. Its 52 MB of cases are
regenerated, not committed (commands in `matchengine-rs/.gitignore`).
Consequences: 275/275 recorded engine calls match; three seeded full matches with AI
management also produce identical JSON in Rust and JS.

## ADR-018: The data model must share like JS (proposed, waiting on the user)
Status: proposed (2026-11-28)
Context: Measured natively, release build, same results as JS:
- 300 seeded full matches: JS 389 µs/match, faithful Rust 15 203 µs (39x slower); 9 483 µs
  (24x) with mimalloc. `createLive` alone: 4.8-6.1 ms, of which `getBestEleven` 416 µs.
- Cause: `serde_json::Value` has no sharing. Cloning one player costs 7-12 µs (every map entry
  and key is its own allocation), and `json!` with a borrowed value re-serializes it. JS shares
  references: `{...club}` copies one level and shares the rest. The weekly tick spreads `club`
  and `world` (about 100 AI clubs with squads) every week, so the remaining units would be far
  slower than JS if ported the same way.
Options:
- A. An Rc-shared JS value type in `jsv` (strings, arrays and objects behind `Rc`, copy on
  write): clones and spreads cost what they cost in JS; ports stay line for line; mechanical
  swap in the 17 ported units.
- B. Typed structs for all game data, serde at the edges: fastest, but a rewrite of the engine
  with the recorded cases as the spec.
- C. A for the whole engine, then typed state for the match engine only (the measured hot
  path, about 40% of a season's run time).
Recommendation: C.

## ADR-019: Shared JS values in jsv (option C, part 1)
Status: accepted (2026-11-28), the user chose C (supersedes ADR-018's open question)
Decision: `jsv::Value` replaces `serde_json::Value` inside the engine. Arrays, objects and
strings sit behind `Arc` (copy on write via `Arc::make_mut`), numbers are plain `f64` (so `1`
and `1.0` are the same), `undefined` is a variant, maps are `IndexMap` with FxHash and keys
that stay `&'static str` for keys written in the source. `jsv::json!` has serde_json's syntax;
string literals in it stay static. Its serde writes the same marker JSON as before
(`{"$undefined": true}`, `{"$num": "NaN"}`), so recordings and the bridge are unchanged.
Bridged functions keep `serde_json::Value` at the edge (the generated bindings require it):
each is a wrapper that converts once and calls a private `<name>_impl`
(`rust/tools/to-jsv.mjs` did the rewrite). Other crates call typed `native` entry points.
Consequences: all 16 crates pass gate again with every recorded case. Native, release:
`createLive` 6.2 ms -> 0.16 ms, a player clone 12.5 µs -> ~0.

## ADR-020: Typed live match engine (option C, part 2)
Status: accepted (2026-11-28)
Decision: `match-rs` runs live matches on `Live` (Rust structs: players extracted once into
`Rc<Player>` with the fields the engine reads, slots and sides as plain fields, the tactical
modifiers cached while tactics are unchanged, which after kick-off is a pure function since
the team talk counts as calm). The original's state-object API (`createLive`, `stepLive`, ...)
converts to and from `Live`; `simulate` is typed end to end.
Consequences: 113/113 and 275/275 cases still match. A full simulated match, measured side by
side under the same machine load: JS 1062-1171 µs, Rust 589-769 µs (about 1.6x faster; the
earlier unloaded JS figure was 389 µs). Remaining per-match cost is mostly building the
result objects and reading players at kick-off.

## ADR-021: Recordings are regenerated, not committed
Status: accepted (2026-11-28)
Context: Engine calls pass whole clubs and worlds, so recordings reach hundreds of MB per unit
(league 464 MB, staff 235 MB, economy 156 MB); GitHub refuses files over 100 MB.
Decision: `cases.jsonl` and the captured `inputs/{tests,workload,all}.jsonl` are git-ignored
(`rust/.gitignore`); `rust/record-unit.sh rust/<unit>-rs [extra]` regenerates them
deterministically (seeded inputs, pinned clock and random numbers), and `gate` checks the
recording's hash against `recorded-from.json`. Hand-written `inputs/extra.jsonl` stays committed.
Also: build output of hand-made crates (`rust/engine`, `rust/jsv`) is ignored; both were
dropped from this branch's (unpushed) history.

## ADR-022: Capped recordings; team-name collation
Status: accepted (2026-11-28)
Context: Units that take whole worlds recorded hundreds of MB and ran the machine out of memory
(`league`).
Decision: `rust/record-unit.sh` keeps at most `CAP` (default 150; `league` used 100) captured
calls per function, spread evenly over the run (`rust/tools/cap-inputs.mjs`), before
re-executing them. Hand-written edge cases (`inputs/extra.jsonl`) cover what the cap drops.
`sortTable`'s `localeCompare` tie-break is ported as ICU root collation restricted to the ASCII
team names the game uses (whitespace < punctuation < digits < letters, case-insensitive, lower
case first on ties).
Consequences: `league` recorded 1174 cases in 200 MB with 6 GB still free.

## ADR-023: Browser clock in the generated pinned.rs
Status: accepted (2026-11-28)
Context: `SystemTime::now` panics on wasm32-unknown-unknown, and four ports (`rng`, `events`,
`staff`, `scoutingMissions`) read the clock through the generated `src/port/pinned.rs`, which
`record` rewrites.
Decision: `rust/tools/patch-pinned.mjs` makes every `pinned.rs` read `js_sys::Date::now()` on
wasm32 and `SystemTime` elsewhere; `rust/record-unit.sh` runs it after each recording. The
engine takes `js-sys` and `sys-locale`'s `js` feature (the browser's language for
`toLocaleString`) on wasm32 only.
Consequences: Unit crates still build and gate natively without `js-sys`. A unit recorded
without the script must be patched (`node rust/tools/patch-pinned.mjs`) before a wasm build.

## ADR-024: wasm-bindgen build, no dx
Status: accepted (2026-11-28)
Context: Dioxus 0.8 is in alpha; the `dx` CLI is a large install and its `asset!` pipeline is
not needed, since the CSS and images are reused as files (ADR-008).
Decision: `rust/ui` uses Dioxus 0.7 (web) and builds with `cargo build --target
wasm32-unknown-unknown` plus `wasm-bindgen --target web` (0.2.130, the version the lockfile
pins), in `rust/ui/build.sh`, into `rust/ui/dist` with a static `index.html` that mounts on
`#root`, plus `src/App.css`, `src/index.css` and `public/` copied unchanged.
Consequences: Any static server serves the app (the e2e run uses Vite on port 5174). Updating
the `wasm-bindgen` crate means installing the matching `wasm-bindgen-cli`.

## ADR-025: Floodlight redesign of the Rust UI
Status: accepted (2026-11-29)
Context: After the faithful port (ADR-011 screenshots match React), the user chose a bold unslop
pass over polishing the inherited "Back Page" design, and approved its direction.
Decision: The Rust UI forks the stylesheet into `rust/ui/style` (React keeps `src/App.css` as the
reference) and moves to "Floodlight", a youth ground at dusk: a graphite ramp, one floodlight
amber accent (#f2b544) for the primary action, the selection and one key figure, Geist for the
interface and Barlow Condensed for figures and scores, sentence-case labels, weights 400-600. The
pitch (tactics and live match) is drawn in chalk lines with players as numbered kit tokens (your
side amber, the opponent chalk white). Shirt numbers are the signature: derived from the player id
for display only (`components::common::shirt_number`), never saved. `rust/ui/tools/floodlight*.mjs`
applied the one-off sweeps. Engine-generated text is unchanged (it must match the recordings).
Consequences: ADR-011's pixel comparison no longer applies after this pass; the e2e suite still
does (classes and the texts it reads are kept).

## ADR-026: Club Night colours and a compact shell
Status: accepted (2026-11-29)
Context: The user asked for new colours and bigger layout changes, leaving the palette to the
design skills' judgement.
Decision: Supersedes ADR-025's palette (type, shirt numbers and charts stay). Ink-navy surfaces
(#0b0d14 page, #11141c card, #1a1e28 raised), chalk text (#eef0f5 / #a3a9b8 / #7a8296), and one
kit-blue accent (#4aa3ff): the only hue that never collides with win green, defeat red or warning
amber, so blue always means "yours". The shell is a 224px rail (wordmark, 32px rows, calendar,
Save and Home in a footer) and a sticky status strip (club and context, today's date with task
progress, budget, Advance Day as the one primary action). The dashboard is "club at a glance":
fixture beside today's tasks, a compact stat row, the academy pipeline beside results. Buttons
press to 0.97; each view rises in once (reduced-motion: fade only).
Consequences: The fit audit (rust/ui/e2e-tmp/fit.mjs) finds no overflow at 1366, 1280 and 1024 px;
below 1180px the date chip hides and the dashboard stacks. The e2e suite is unchanged at 8/9.

## ADR-027: Light matchday theme, fixture ticket, stat strip
Status: accepted (2026-11-29)
Context: The user asked for a happier, less dark look and a better dashboard and Create Save, and
chose "Light matchday" from two directions.
Decision: Supersedes ADR-026's palette (shell layout, charts and shirt numbers stay). Warm paper
page (#f6f3ec), white cards with one soft neutral shadow and a hairline, ink text (#1f1b16 /
#5e554a / #7b7266). Grass green (#1d8a4e, white text) is the one accent; sunshine (#ffd84d) marks
only today's countdown. On the pitch your side wears white with green numbers and the opponent ink,
so kits stay readable on grass. The dashboard fixture is a matchday ticket (teams, details,
actions, and a sunshine countdown on a dashed stub); the four stat boxes became one strip with
W/D/L form chips. New Save Setup ends in a footer: a one-line summary of the choices, Back as the
secondary action and Create Save as the one primary. `rust/ui/tools/light-rsx.mjs` re-mapped the
components' white-on-dark tints to ink-on-paper.
Consequences: Fit audit clean at 1366/1280/1024 px; the e2e suite passes 9/9; the design detector is
clean. The home screen keeps its floodlit stadium photo, with light text over it.

## ADR-028: Floodlit lime: back to black, with bright accents
Status: accepted (2026-11-29). Supersedes ADR-027's palette; keeps its layout (fixture ticket,
stat strip, Create Save footer).
Context: The user liked the black look and meant "brighter" as bright accent colours, not a white
page. The design-taste-frontend palette deal for a game offered soot and lime (#0f0f0f, #dafa9c);
the user's ask for brighter accents chose it over the muted first deal.
Decision: Near-black soot ground (#0f0f0f page, #181818 cards, steps and hairlines instead of
shadows), chalk text. Bright accents, each with one meaning: lime #c8f560 is you (actions,
selection, your line, your kit, with ink text on it); sunshine #ffd84d is today (countdown, day
strip); win #3ddc84 and coral #ff6b6b are results and money in and out; sky #5ac8fa is the cup and
the comparison (the league leader's line, a cup tie on the ticket). Compare colours are the same
four. No violet. `rust/ui/tools/night-rsx.mjs` flipped the components' ink tints back to white and
the leftover Club Night blues to lime.
Consequences: e2e 9/9; fit audit clean at 1366/1280/1024; phone layout has no sideways scroll on
any screen; the design detector is clean.

## ADR-029: Match night, a palette from professional dark football apps
Status: accepted (2026-11-29). Supersedes ADR-028's palette; layout unchanged.
Context: The user found the lime-on-black look "a lot of AI" and asked for a dark palette taken
from professional sites. Their real colours, read with Playwright: FotMob #000 page, #1d1d1d cards,
white and #9f9f9f text, one live green #61df6e; Sofascore #171c1f/#272c32 slate with green #39b57a
and red #e35c47 for results and a white selected chip; Linear #08090a/#101112/#161718 with white
primary buttons. The shared rule: the chrome is nearly colourless and the content brings colour.
Decision: Neutral near-black (#0a0a0a page with one tone shift from #141414 under the top bar,
#171717 cards, #212121 raised, #2b2b2b controls), white/#a1a1a1/#7d7d7d text. The main action and
every selection are white with black text. One green #4fd17b for you and wins (your points line,
your fixture, W chips, money in); red #e5534b for defeats and money out; yellow #f2c94c only for
warnings. The countdown is a plain ring with a white figure. Your players wear white on a deeper
pitch green (#1f6e3d). No violet.
Consequences: e2e 9/9; fit audit clean; no sideways scroll at phone width.

## ADR-030: Match night accents: colour that carries data
Status: accepted (2026-11-29). Builds on ADR-029.
Context: The user found the neutral Match night palette bland and asked for a few accent colours.
Decision: Colour goes on data, the way Football Manager and FotMob do it, never on the chrome:
position chips by line (goalkeeper yellow #f2c94c, defence blue #4e95ff, midfield green #4fd17b,
attack red #ff6b5b) as tinted washes with coloured text; a red notification badge on the inbox;
cup ties in gold #e3b341; blue for the future and the target (potential bars, the league
leader's line); weekly cash as a green ramp for income and a red ramp for expenses. Also fixed
here: a loss is written "-$2,585", not the original's "$-2,585".
Consequences: e2e 9/9; clippy clean.

## ADR-031: Rust is the source of truth; JavaScript parity ends
Status: accepted (2026-11-30). Supersedes ADR-005, ADR-006 and the "React stays the reference"
part of ADR-012.
Context: The user confirmed that the Rust app is now the game and asked for new rules (Priority 1:
calendar, youth contracts, registration, academy realism, board, compensation, financial rules)
that the React app does not have.
Decision: Game behaviour is defined by the Rust engine. Units may change; their recorded JS
comparisons (`rust-anything gate`) stop being the proof for changed units and native Rust tests
(`cargo test` in rust/engine) replace them. Saves written by either app still load in Rust (every
new field gets a migration default and an old-save test); saves the Rust app writes need not load
in React. `src/` (the React app) is not changed. The game loop moves out of the UI into
`engine::session` so it can be tested and simulated headless.
Consequences: `docs/` and the GDD describe the Rust rules ("Implemented rules" notes). The
recorded-comparison workflow in HANDOFF.md applies only to units that still match JS.
