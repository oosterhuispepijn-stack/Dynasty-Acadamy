//! The Rust port of `src/logic/rng.js`: a seedable mulberry32 shared by the whole engine.
//!
//! Like the original module, the generator is process-wide state: `set_seed` switches it to a
//! seeded mulberry32, `set_seed(null)` back to the platform's random numbers (`pinned::random`,
//! which is `Math.random` outside recordings).

#![forbid(unsafe_code)]

#[path = "port/pinned.rs"]
mod pinned;

use jsv::Value;
use std::cell::Cell;
use std::sync::OnceLock;

thread_local! {
    /// `None` until seeded: draws then come from `pinned::random()`, like `Math.random()`.
    static STATE: Cell<Option<u32>> = const { Cell::new(None) };
    /// The platform generator (`Math.random`) outside recordings: mulberry32 from a clock seed.
    static PLATFORM: Cell<Option<u32>> = const { Cell::new(None) };
}

/// `Math.random()`. Recordings pin it (`RUST_ANYTHING_SEED`, checked once); otherwise the same
/// clock-seeded mulberry32 `pinned.rs` runs, without reading the environment on every draw.
fn platform_random() -> f64 {
    static PINNED: OnceLock<bool> = OnceLock::new();
    if *PINNED.get_or_init(|| std::env::var_os("RUST_ANYTHING_SEED").is_some()) {
        return pinned::random();
    }
    PLATFORM.with(|cell| {
        let mut state = cell
            .get()
            .unwrap_or_else(|| (pinned::now_ms().to_bits() as u32) ^ 0x9E37_79B9);
        let r = mulberry32_next(&mut state);
        cell.set(Some(state));
        r
    })
}

/// One mulberry32 step on `state`, as `src/logic/rng.js` writes it with `|0` and `Math.imul`.
fn mulberry32_next(state: &mut u32) -> f64 {
    *state = state.wrapping_add(0x6D2B_79F5);
    let a = *state;
    let mut t = (a ^ (a >> 15)).wrapping_mul(1 | a);
    t = t.wrapping_add((t ^ (t >> 7)).wrapping_mul(61 | t)) ^ t;
    f64::from(t ^ (t >> 14)) / 4_294_967_296.0
}

/// JS `Number(seed)` for the seeds the engine passes: numbers, booleans and numeric strings.
fn to_number(value: &Value) -> f64 {
    match value {
        Value::Bool(b) => f64::from(u8::from(*b)),
        Value::String(s) if s.trim().is_empty() => 0.0,
        Value::String(s) => s.trim().parse().unwrap_or(f64::NAN),
        other => jsv::as_num(other).unwrap_or(f64::NAN),
    }
}

/// JS `x >>> 0`.
fn to_uint32(x: f64) -> u32 {
    if x.is_finite() {
        x.trunc().rem_euclid(4_294_967_296.0) as u32
    } else {
        0
    }
}

/// One draw: the seeded mulberry32 when seeded, else the platform's random numbers.
fn draw() -> f64 {
    STATE.with(|cell| match cell.get() {
        Some(mut state) => {
            let r = mulberry32_next(&mut state);
            cell.set(Some(state));
            r
        }
        None => platform_random(),
    })
}

/// Port of `setSeed` (`src/logic/rng.js:15`): `Number(seed) || 1`, or unseeded for null.
pub fn set_seed(seed: serde_json::Value) -> Result<(), String> {
    set_seed_impl(seed.into())
}

fn set_seed_impl(seed: Value) -> Result<(), String> {
    let next = if seed.is_null() || jsv::is_undefined(&seed) {
        None
    } else {
        let n = to_number(&seed);
        Some(to_uint32(if n == 0.0 || n.is_nan() { 1.0 } else { n }))
    };
    STATE.with(|cell| cell.set(next));
    Ok(())
}

/// Port of `rand` (`src/logic/rng.js:19`).
pub fn rand() -> Result<f64, String> {
    Ok(draw())
}

/// Port of `randInt` (`src/logic/rng.js:23`).
pub fn rand_int(min: f64, max: f64) -> Result<f64, String> {
    Ok(native::rand_int(min, max))
}

/// Port of `chance` (`src/logic/rng.js:27`).
pub fn chance(probability: f64) -> Result<bool, String> {
    Ok(native::chance(probability))
}

/// Port of `pick` (`src/logic/rng.js:31`): `undefined` for an empty list.
pub fn pick(list: Vec<serde_json::Value>) -> Result<serde_json::Value, String> {
    pick_impl(list.into_iter().map(Value::from).collect()).map(serde_json::Value::from)
}

fn pick_impl(list: Vec<Value>) -> Result<Value, String> {
    Ok(native::pick(&list).cloned().unwrap_or_else(jsv::undefined))
}

/// Port of `pickWeighted` (`src/logic/rng.js:35`): entries are `{ value, weight }`.
pub fn pick_weighted(entries: Vec<serde_json::Value>) -> Result<serde_json::Value, String> {
    pick_weighted_impl(entries.into_iter().map(Value::from).collect()).map(serde_json::Value::from)
}

fn pick_weighted_impl(entries: Vec<Value>) -> Result<Value, String> {
    let pairs: Vec<(Value, f64)> = entries
        .iter()
        .map(|e| {
            let value = e.get("value").cloned().unwrap_or_else(jsv::undefined);
            (
                value,
                e.get("weight").and_then(Value::as_f64).unwrap_or(f64::NAN),
            )
        })
        .collect();
    native::pick_weighted(&pairs)
        .cloned()
        .ok_or_else(|| "TypeError: Cannot read properties of undefined (reading 'value')".into())
}

/// Port of `shuffle` (`src/logic/rng.js:46`): Fisher-Yates on a copy.
pub fn shuffle(list: Vec<serde_json::Value>) -> Result<Vec<serde_json::Value>, String> {
    shuffle_impl(list.into_iter().map(Value::from).collect())
        .map(|v| v.into_iter().map(serde_json::Value::from).collect())
}

fn shuffle_impl(list: Vec<Value>) -> Result<Vec<Value>, String> {
    Ok(native::shuffle(&list))
}

/// Typed versions for the other engine crates: the same draws as the exported functions.
pub mod native {
    /// `rand()`.
    pub fn rand() -> f64 {
        super::draw()
    }
    /// `Math.random()` outside `rng.js`: while unseeded, the same stream `rand()` reads.
    pub fn math_random() -> f64 {
        super::platform_random()
    }
    /// `randInt(min, max)`.
    pub fn rand_int(min: f64, max: f64) -> f64 {
        (rand() * (max - min + 1.0)).floor() + min
    }
    /// `chance(probability)`.
    pub fn chance(probability: f64) -> bool {
        rand() < probability
    }
    /// `pick(list)` on a slice: `None` where JS gives `undefined`.
    pub fn pick<T>(list: &[T]) -> Option<&T> {
        list.get((rand() * list.len() as f64).floor() as usize)
    }
    /// `shuffle(list)`: Fisher-Yates on a copy.
    pub fn shuffle<T: Clone>(list: &[T]) -> Vec<T> {
        let mut copy = list.to_vec();
        for i in (1..copy.len()).rev() {
            let j = (rand() * (i + 1) as f64).floor() as usize;
            copy.swap(i, j);
        }
        copy
    }
    /// `pickWeighted` over `(value, weight)` pairs; `None` for no entries.
    pub fn pick_weighted<T>(entries: &[(T, f64)]) -> Option<&T> {
        let mut roll = rand() * entries.iter().fold(0.0, |sum, (_, w)| sum + w);
        for (value, weight) in entries {
            roll -= weight;
            if roll <= 0.0 {
                return Some(value);
            }
        }
        entries.last().map(|(v, _)| v)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use jsv::json;

    #[test]
    fn seeded_sequence_matches_js_mulberry32() {
        set_seed_impl(json!(1)).ok();
        // First two outputs of the JS mulberry32(1), computed in Node.
        assert_eq!(rand().ok(), Some(0.627_073_940_588_161_3));
        assert_eq!(rand().ok(), Some(0.002_735_721_180_215_478));
    }

    #[test]
    fn seed_coercion_follows_number_or_one() {
        assert_eq!(to_uint32(-1.0), 4_294_967_295);
        assert!(to_number(&json!({})).is_nan());
        assert_eq!(to_number(&json!(" 7 ")), 7.0);
        assert_eq!(to_number(&json!("")), 0.0);
    }

    #[test]
    fn pick_of_empty_list_is_undefined() {
        set_seed_impl(json!(5)).ok();
        assert!(jsv::is_undefined(&pick_impl(vec![]).unwrap_or(Value::Null)));
    }

    #[test]
    fn pick_weighted_of_empty_list_errors() {
        set_seed_impl(json!(5)).ok();
        assert!(pick_weighted_impl(vec![]).is_err());
    }
}
