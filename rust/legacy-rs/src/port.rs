//! The Rust port of `src/logic/legacy.js`.
//!
//! Replace each `unimplemented!` with the port of the source function. Return `Err` where
//! the source throws or raises: the caller gets an error there too. After changing a
//! signature, run `rust-anything refresh` to regenerate the bindings. `rust-anything diff` checks
//! behavior against what the source recorded.

#![forbid(unsafe_code)]

/// Port of `createLegacy` (`src/logic/legacy.js:4`).
pub fn create_legacy() -> Result<serde_json::Value, String> {
    unimplemented!("port `createLegacy` from src/logic/legacy.js")
}

/// Port of `updateRecords` (`src/logic/legacy.js:23`).
pub fn update_records(
    legacy: serde_json::Value,
    players: serde_json::Value,
) -> Result<serde_json::Value, String> {
    let _ = (&legacy, &players);
    unimplemented!("port `updateRecords` from src/logic/legacy.js")
}

/// Port of `processRetirements` (`src/logic/legacy.js:44`).
pub fn process_retirements(
    squad: serde_json::Value,
    season: serde_json::Value,
) -> Result<serde_json::Value, String> {
    let _ = (&squad, &season);
    unimplemented!("port `processRetirements` from src/logic/legacy.js")
}

/// Port of `ballonDorCheck` (`src/logic/legacy.js:66`).
pub fn ballon_dor_check(
    squad: serde_json::Value,
    season: serde_json::Value,
) -> Result<serde_json::Value, String> {
    let _ = (&squad, &season);
    unimplemented!("port `ballonDorCheck` from src/logic/legacy.js")
}

/// Port of `managerRepDelta` (`src/logic/legacy.js:75`).
pub fn manager_rep_delta(arg0: serde_json::Value) -> Result<serde_json::Value, String> {
    let _ = &arg0;
    unimplemented!("port `managerRepDelta` from src/logic/legacy.js")
}

/// Port of `legacyScore` (`src/logic/legacy.js:90`).
pub fn legacy_score(
    legacy: serde_json::Value,
    club: serde_json::Value,
) -> Result<serde_json::Value, String> {
    let _ = (&legacy, &club);
    unimplemented!("port `legacyScore` from src/logic/legacy.js")
}

/// Port of `randomInternationalCallUps` (`src/logic/legacy.js:103`).
pub fn random_international_call_ups(
    academy_graduates_in_squad: serde_json::Value,
) -> Result<serde_json::Value, String> {
    let _ = &academy_graduates_in_squad;
    unimplemented!("port `randomInternationalCallUps` from src/logic/legacy.js")
}
