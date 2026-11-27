# Rust migration plan: Dynasty-Acadamy (TypeScript/JavaScript)

1 package, 28 source files (11452 lines), 5 test files, 32 UI files, grouped into 5 units.

| Ready | Caution | Blocked | Keep in source language |
| ---: | ---: | ---: | ---: |
| 1 | 1 | 0 | 3 |

## Start here

Best first ports: safe to port (readiness) and worth porting (loops and string work, tests, size).

| # | Unit | Lines | Priority | Readiness | Tests | Bridge | Main risks |
| ---: | --- | ---: | ---: | ---: | ---: | --- | --- |
| 1 | `src/logic/` | 4987 | 22 | 0 | 4 | wasm-bindgen | String offsets and slicing (31); Insertion-ordered maps and object keys (55); Reflection and prototypes (8) |

### `src/logic/`

4987 lines in 26 files, wave 0, priority 22, readiness 0, bridge **wasm-bindgen**.

- Leaf: imports no other unit.
- 4 test files import it directly.
- Portable code: wasm-bindgen keeps it running in browsers and Node. It needs the wasm32-unknown-unknown target and wasm-bindgen; `bridge --kind napi` runs with what Node already has.
- String offsets and slicing x31: `src/logic/constants.js:88`, `src/logic/constants.js:89`, `src/logic/engine.js:653`
- Insertion-ordered maps and object keys x55: `src/logic/economy.js:23`, `src/logic/economy.js:25`, `src/logic/engine.js:135`
- Reflection and prototypes x8: `src/logic/clubSystems.js:6`, `src/logic/gameModes.js:1`, `src/logic/gameModes.js:19`
- Number semantics x79: `src/logic/clubSystems.js:30`, `src/logic/clubSystems.js:63`, `src/logic/clubSystems.js:83`
- Exceptions x12: `src/logic/saveCompatibility.js:30`, `src/logic/saveCompatibility.js:34`, `src/logic/saveCompatibility.js:45`
- Clock and random numbers x6: `src/logic/events.js:8`, `src/logic/promises.js:99`, `src/logic/rng.js:20`

## Order by package

Packages come after the workspace packages they use. Inside a package, port by wave: a unit's imports are in earlier waves.

### 1. dynasty-academy-manager (`.`, portable, 5 test files)

| Wave | Unit | Status | Lines | Readiness | Bridge | Main risks |
| ---: | --- | --- | ---: | ---: | --- | --- |
| 0 | `src/logic/` | caution | 4987 | 0 | wasm-bindgen | String offsets and slicing (31); Insertion-ordered maps and object keys (55) |
| 1 | `bench/` | ready | 59 | 99 | napi-rs | Clock and random numbers (3); Exceptions (2) |
| 1 | `src/components/` | keep | 4691 | 0 | keep | String offsets and slicing (24); Insertion-ordered maps and object keys (27) |
| 2 | `src/App.jsx` | keep | 1706 | 39 | keep | String offsets and slicing (2); Insertion-ordered maps and object keys (9) |
| 3 | `src/main.jsx` | keep | 9 | 100 | keep | - |

## Risk guide

- **String offsets and slicing** (High): Rust slices strings at UTF-8 byte offsets that fall on character boundaries. Convert offsets from the source's indexing units as needed and test with non-ASCII text.
- **Insertion-ordered maps and object keys** (Medium): JS Map, Set and object keys keep insertion order. `HashMap` does not: use `indexmap` wherever order reaches output. With serde_json's `preserve_order`, `Map::remove` swaps the last key into the hole: use `shift_remove` for JS `delete`. Sort with `js::sort` when a comparator can return NaN: the order then depends on V8's algorithm.
- **Exceptions** (Low): Represent source exceptions with `Result`. Preserve the original exception type and message when errors cross the bridge.
- **Reflection and prototypes** (Medium): Proxy, Reflect, Symbol and prototype tricks need a redesign, not a translation.
- **Number semantics** (Low): JS numbers are f64; bitwise ops truncate to i32; parseInt is lenient. Pick Rust integer types deliberately. Printing differs: `${n}` gives `1e+21`, `1e-7` and `0` for -0 where Rust's `{}` does not, so use `js::number_to_string`. `Math.round` rounds halves up (-2.5 gives -2), Rust's `round` away from zero: use `js::math_round`. `toFixed` rounds exact halves up ((2.5).toFixed(0) is "3"), Rust's `{:.0}` to even.
- **JSON round-trips** (Low): JSON.stringify key order and number formatting must match `serde_json` output if the result is user-visible.
- **Clock and random numbers** (Low): Results that depend on the time or on random numbers differ on every run, so a plain recording cannot pin them down. Record with `record --pin-clock` (TS/JS with the napi bridge, Python): `Date.now()`, `new Date()` and `Math.random` (`time.time`, `datetime.now` and `random`) then return fixed values during record, diff and gate, and the port reads the same ones from `src/port/pinned.rs` (`now_ms()`, `random()`, a documented mulberry32). Or pass the time and the seed in as parameters.

## Whole app

Shape: **library**.

| Entry point | Kind | Found from |
| --- | --- | --- |
| dynasty-academy-manager: `.` | library | no main and no server: the package's public API |

### Every dependency

| Dependency | Declared | Used by | Rust | Fit | Note |
| --- | --- | --- | --- | --- | --- |
| `react-dom` | yes | 1 | ? | unknown |  |
| `react` | yes | 0 | ? | unknown |  |

### Pieces, in port order

- wave 0: `src/logic/` (4987 lines)
- wave 1: `bench/` (59 lines)

### Decisions for the user

**D1** (shape): The app is a library, entered through dynasty-academy-manager (.). Port every entry point, in that shape?

> Yes: the Rust crate's public API becomes the library's front door

**D2** (keep src/App.jsx): src/App.jsx stays in the source language (UI code: keep in the original language). What replaces it in the Rust app, or does it stay outside?

> Keep it outside the Rust app, behind the front door, and decide its replacement once the rest is Rust

**D3** (keep src/components/): src/components/ stays in the source language (UI code: keep in the original language). What replaces it in the Rust app, or does it stay outside?

> Keep it outside the Rust app, behind the front door, and decide its replacement once the rest is Rust

**D4** (keep src/main.jsx): src/main.jsx stays in the source language (UI code: keep in the original language). What replaces it in the Rust app, or does it stay outside?

> Keep it outside the Rust app, behind the front door, and decide its replacement once the rest is Rust

**D5** (dependency react-dom): Which crate replaces react-dom (used by 1 unit)?

> Research it against primary sources into rust/research/react-dom.md before porting what uses it

**D6** (dependency react): Which crate replaces react (declared, no unit imports it)?

> Research it against primary sources into rust/research/react.md before porting what uses it

