//! The Rust port of `src/logic/rng.js`: a seedable mulberry32 shared by the whole engine.
//!
//! Like the original module, the generator is process-wide state: `set_seed` switches it to a
//! seeded mulberry32, `set_seed(null)` back to the platform's random numbers (`pinned::random`,
//! which is `Math.random` outside recordings).

#![forbid(unsafe_code)]

mod pinned;

use serde_json::Value;
use std::cell::Cell;

thread_local! {
    /// `None` until seeded: draws then come from `pinned::random()`, like `Math.random()`.
    static STATE: Cell<Option<u32>> = const { Cell::new(None) };
}

/// One mulberry32 step on `state`, as `src/logic/rng.js` writes it with `|0` and `Math.imul`.
fn mulberry32_next(state: &mut u32) -> f64 {
    *state = state.wrapping_add(0x6D2B_79F5);
    let a = *state;
    let mut t = (a ^ (a >> 15)).wrapping_mul(1 | a);
    t = t.wrapping_add((t ^ (t >> 7)).wrapping_mul(61 | t)) ^ t;
    f64::from(t ^ (t >> 14)) / 4_294_967_296.0
}

/// JS `Number(value)` for the values a seed can be.
fn to_number(value: &Value) -> f64 {
    match value {
        Value::Null => 0.0,
        Value::Bool(b) => f64::from(u8::from(*b)),
        Value::Number(n) => n.as_f64().unwrap_or(f64::NAN),
        Value::String(s) => string_to_number(s),
        Value::Array(items) => match items.as_slice() {
            [] => 0.0,
            [only] => match only {
                Value::Array(_) | Value::Object(_) => to_number(only),
                Value::Null => 0.0,
                Value::String(s) => string_to_number(s),
                other => to_number(other),
            },
            _ => f64::NAN,
        },
        Value::Object(_) => f64::NAN,
    }
}

/// JS `Number(string)`: trimmed, empty is 0, decimal or `0x`/`0o`/`0b`, else NaN.
fn string_to_number(s: &str) -> f64 {
    let t = s.trim();
    if t.is_empty() {
        return 0.0;
    }
    let radix = |p: &str, r: u32| u64::from_str_radix(p, r).map_or(f64::NAN, |v| v as f64);
    if let Some(rest) = t.strip_prefix("0x").or_else(|| t.strip_prefix("0X")) {
        return radix(rest, 16);
    }
    if let Some(rest) = t.strip_prefix("0o").or_else(|| t.strip_prefix("0O")) {
        return radix(rest, 8);
    }
    if let Some(rest) = t.strip_prefix("0b").or_else(|| t.strip_prefix("0B")) {
        return radix(rest, 2);
    }
    match t {
        "Infinity" | "+Infinity" => f64::INFINITY,
        "-Infinity" => f64::NEG_INFINITY,
        _ if t.chars().all(|c| c.is_ascii_digit() || "+-.eE".contains(c)) => {
            t.parse().unwrap_or(f64::NAN)
        }
        _ => f64::NAN,
    }
}

/// JS `x >>> 0`.
fn to_uint32(x: f64) -> u32 {
    if !x.is_finite() {
        return 0;
    }
    x.trunc().rem_euclid(4_294_967_296.0) as u32
}

/// Port of `setSeed` (`src/logic/rng.js:15`).
pub fn set_seed(seed: Value) -> Result<(), String> {
    let next = if seed.is_null() || crate::js::is_undefined(&seed) {
        None
    } else {
        let n = to_number(&seed);
        let n = if n == 0.0 || n.is_nan() { 1.0 } else { n };
        Some(to_uint32(n))
    };
    STATE.with(|cell| cell.set(next));
    Ok(())
}

/// Port of `rand` (`src/logic/rng.js:19`).
pub fn rand() -> Result<f64, String> {
    Ok(STATE.with(|cell| match cell.get() {
        Some(mut state) => {
            let r = mulberry32_next(&mut state);
            cell.set(Some(state));
            r
        }
        None => pinned::random(),
    }))
}

/// Port of `randInt` (`src/logic/rng.js:23`).
pub fn rand_int(min: f64, max: f64) -> Result<f64, String> {
    let r = rand()?;
    Ok((r * (max - min + 1.0)).floor() + min)
}

/// Port of `chance` (`src/logic/rng.js:27`).
pub fn chance(probability: f64) -> Result<bool, String> {
    Ok(rand()? < probability)
}

/// Port of `pick` (`src/logic/rng.js:31`): `undefined` for an empty list.
pub fn pick(list: Vec<Value>) -> Result<Value, String> {
    let r = rand()?;
    let index = (r * list.len() as f64).floor() as usize;
    Ok(list
        .into_iter()
        .nth(index)
        .unwrap_or_else(crate::js::undefined))
}

/// Port of `pickWeighted` (`src/logic/rng.js:35`): entries are `{ value, weight }`.
pub fn pick_weighted(entries: Vec<Value>) -> Result<Value, String> {
    let weight = |e: &Value| e.get("weight").and_then(Value::as_f64).unwrap_or(f64::NAN);
    let total: f64 = entries.iter().map(weight).sum();
    let mut roll = rand()? * total;
    for entry in &entries {
        roll -= weight(entry);
        if roll <= 0.0 {
            return Ok(entry
                .get("value")
                .cloned()
                .unwrap_or_else(crate::js::undefined));
        }
    }
    entries
        .last()
        .map(|e| e.get("value").cloned().unwrap_or_else(crate::js::undefined))
        .ok_or_else(|| "TypeError: Cannot read properties of undefined (reading 'value')".into())
}

/// Port of `shuffle` (`src/logic/rng.js:46`): Fisher-Yates on a copy.
pub fn shuffle(list: Vec<Value>) -> Result<Vec<Value>, String> {
    let mut copy = list;
    for i in (1..copy.len()).rev() {
        let j = (rand()? * (i + 1) as f64).floor() as usize;
        copy.swap(i, j);
    }
    Ok(copy)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn seeded_sequence_matches_js_mulberry32() {
        set_seed(json!(1)).ok();
        // First two outputs of the JS mulberry32(1), computed in Node.
        assert_eq!(rand().ok(), Some(0.627_073_940_588_161_3));
        assert_eq!(rand().ok(), Some(0.002_735_721_180_215_478));
    }

    #[test]
    fn seed_coercion_follows_number_or_one() {
        assert_eq!(to_uint32(-1.0), 4_294_967_295);
        assert!(to_number(&json!({})).is_nan());
        assert_eq!(to_number(&json!([" 7 "])), 7.0);
        assert_eq!(to_number(&json!("")), 0.0);
    }

    #[test]
    fn pick_of_empty_list_is_undefined() {
        set_seed(json!(5)).ok();
        assert!(crate::js::is_undefined(
            &pick(vec![]).unwrap_or(Value::Null)
        ));
    }

    #[test]
    fn pick_weighted_of_empty_list_errors() {
        set_seed(json!(5)).ok();
        assert!(pick_weighted(vec![]).is_err());
    }
}
