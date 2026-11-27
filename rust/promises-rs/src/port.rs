//! The Rust port of `src/logic/promises.js`.
//!
//! Replace each `unimplemented!` with the port of the source function. Return `Err` where
//! the source throws or raises: the caller gets an error there too. After changing a
//! signature, run `rust-anything refresh` to regenerate the bindings. `rust-anything diff` checks
//! behavior against what the source recorded.

#![forbid(unsafe_code)]

/// Port of `promiseLabel` (`src/logic/promises.js:55`).
pub fn promise_label(r#type: serde_json::Value) -> Result<serde_json::Value, String> {
    let _ = &r#type;
    unimplemented!("port `promiseLabel` from src/logic/promises.js")
}

/// Port of `normalizePromise` (`src/logic/promises.js:62`).
pub fn normalize_promise(
    promise: serde_json::Value,
    arg1: Option<serde_json::Value>,
) -> Result<serde_json::Value, String> {
    let _ = (&promise, &arg1);
    unimplemented!("port `normalizePromise` from src/logic/promises.js")
}

/// Port of `createPromise` (`src/logic/promises.js:92`).
pub fn create_promise(
    r#type: serde_json::Value,
    arg1: Option<serde_json::Value>,
) -> Result<serde_json::Value, String> {
    let _ = (&r#type, &arg1);
    unimplemented!("port `createPromise` from src/logic/promises.js")
}

/// Port of `resolvePromises` (`src/logic/promises.js:160`).
pub fn resolve_promises(arg0: serde_json::Value) -> Result<serde_json::Value, String> {
    let _ = &arg0;
    unimplemented!("port `resolvePromises` from src/logic/promises.js")
}

/// Port of `activePromises` (`src/logic/promises.js:223`).
pub fn active_promises(player: serde_json::Value) -> Result<serde_json::Value, String> {
    let _ = &player;
    unimplemented!("port `activePromises` from src/logic/promises.js")
}
