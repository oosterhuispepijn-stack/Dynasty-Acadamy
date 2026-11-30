# Port map: Dynasty Academy to Rust

Goal: the whole app (engine + UI) as a Rust/WebAssembly browser game, for speed
(ADR-001, ADR-002). Branch `rust-port` (ADR-012). Decisions: [DECISIONS.md](DECISIONS.md).
Measured state: `rust-anything map --write` -> PORT_MAP.md. Setup: `. rust/env.sh` (ADR-010).

Recording recipe per engine unit (ADR-003, ADR-005, ADR-009):
`rust-anything record rust/<unit>-rs --pin-clock --float-tolerance 1e-9 --count 0 --from-tests -- node C:/Users/pepijn.oh/Dynasty-Acadamy/node_modules/vitest/vitest.mjs run --root C:/Users/pepijn.oh/Dynasty-Acadamy tests/unit`

## Engine units (src/logic), by wave

| Wave | Unit | Lines | State |
| ---: | --- | ---: | --- |
| 0 | rng.js | 53 | done: gate passed, 487/487 |
| 0 | constants.js | 290 | done: gate passed, 185/185 |
| 0 | dateUtils.js | 15 | done: gate passed, 164/164 (ADR-013 patch) |
| 0 | formationLayouts.js | 71 | done: gate passed, 12/12 |
| 0 | gameModes.js | 57 | done: gate passed, 175/175 |
| 0 | scouting.js | 53 | done: gate passed, 122/122 |
| 1 | difficulty.js | 60 | done: gate passed, 445/445 |
| 1 | economy.js | 81 | done: gate passed, 660/660 |
| 1 | events.js | 225 | done: gate passed, 2178/2178 |
| 1 | legacy.js | 105 | done: gate passed, 385/385 |
| 1 | player.js | 534 | done: gate passed, 10552/10552 (bench: slower, ADR-016) |
| 2 | staff.js | 320 | done: gate passed, 4675/4675 |
| 2 | match.js | 742 | done: gate passed, 113/113 + MatchEngine shim 275/275 (ADR-017) |
| 2 | playerDisplay.js | 132 | done: gate passed, 339/339 |
| 2 | promises.js | 224 | done: gate passed, 430/430 |
| 3 | clubSystems.js | 94 | done: gate passed, 862/862 |
| 3 | transfers.js | 190 | done: gate passed, 496/496 |
| 3 | objectives.js | 39 | done: gate passed, 17/17 |
| 3 | lineup.js | 105 | done: gate passed, 211/211 |
| 3 | league.js | 467 | done: gate passed, 1174/1174 |
| 4 | scoutingMissions.js | 117 | done: gate passed, 111/111 |
| 4 | recruitment.js | 285 | done: gate passed, 672/672 |
| 4 | youth.js | 407 | done: gate passed, 435/435 |
| 5 | engine.js | 927 | done: gate passed, 205/205 (module `engine::game`) |
| 6 | saveCompatibility.js | 121 | done: gate passed, 62/62 (module `engine::save_compatibility`) |
| 7 | matchFlow.js | 186 | done: gate passed, 196/196 (module `engine::match_flow`) |

## UI (after the engine)

App.jsx, main.jsx, src/components/* (32 files) -> Dioxus (ADR-008), proof per ADR-011.

## Out of scope

`bench/` stays JS (ADR-007). Wrong-type inputs (ADR-009).

## Open questions

None.
