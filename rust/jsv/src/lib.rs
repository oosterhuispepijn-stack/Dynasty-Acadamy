//! JS value semantics over `serde_json::Value`, shared by every engine unit.
//!
//! The engine passes plain JS objects around. Recordings mark the values JSON lacks with one-key
//! objects (`{"$undefined": true}`, `{"$num": "NaN"}`); these helpers read and write them the way
//! the original JS behaves: a missing key is `undefined`, `||` and `??` follow JS truthiness and
//! nullishness, and `Math.max`/`Math.min` let NaN win.

#![forbid(unsafe_code)]

use serde_json::{Map, Value, json};
use std::sync::LazyLock;

/// The `undefined` marker.
pub static UNDEFINED: LazyLock<Value> = LazyLock::new(|| json!({ "$undefined": true }));

/// A fresh `undefined`.
pub fn undefined() -> Value {
    UNDEFINED.clone()
}

/// `v === undefined`.
pub fn is_undefined(v: &Value) -> bool {
    matches!(v, Value::Object(o) if o.len() == 1 && o.get("$undefined") == Some(&Value::Bool(true)))
}

/// `v == null`: `null` or `undefined`.
pub fn is_nullish(v: &Value) -> bool {
    v.is_null() || is_undefined(v)
}

/// `obj[key]`: `undefined` for a missing key or a non-object.
pub fn get<'a>(v: &'a Value, key: &str) -> &'a Value {
    match v {
        Value::Object(o) => o.get(key).unwrap_or(&UNDEFINED),
        _ => &UNDEFINED,
    }
}

/// `obj?.a?.b?.c`.
pub fn path<'a>(v: &'a Value, keys: &[&str]) -> &'a Value {
    keys.iter().fold(v, |at, k| get(at, k))
}

/// A number read from a value: plain or `$num`-marked.
pub fn as_num(v: &Value) -> Option<f64> {
    match v {
        Value::Number(n) => n.as_f64(),
        Value::Object(o) if o.len() == 1 => match o.get("$num")?.as_str()? {
            "NaN" => Some(f64::NAN),
            "Infinity" => Some(f64::INFINITY),
            "-Infinity" => Some(f64::NEG_INFINITY),
            "-0" => Some(-0.0),
            _ => None,
        },
        _ => None,
    }
}

/// JS `Number(v)` for engine values: numbers, booleans, `null` (0), numeric strings;
/// `undefined`, objects and arrays are NaN.
pub fn num(v: &Value) -> f64 {
    match v {
        Value::Null => 0.0,
        Value::Bool(b) => f64::from(u8::from(*b)),
        Value::String(s) if s.trim().is_empty() => 0.0,
        Value::String(s) => s.trim().parse().unwrap_or(f64::NAN),
        _ => as_num(v).unwrap_or(f64::NAN),
    }
}

/// JS truthiness.
pub fn truthy(v: &Value) -> bool {
    match v {
        Value::Null => false,
        Value::Bool(b) => *b,
        Value::String(s) => !s.is_empty(),
        Value::Number(_) | Value::Object(_) => match as_num(v) {
            Some(n) => n != 0.0 && !n.is_nan(),
            None => !is_undefined(v),
        },
        Value::Array(_) => true,
    }
}

/// `v || d` where the result is used as a number.
pub fn or(v: &Value, d: f64) -> f64 {
    if truthy(v) { num(v) } else { d }
}

/// `v ?? d` where the result is used as a number.
pub fn nn(v: &Value, d: f64) -> f64 {
    if is_nullish(v) { d } else { num(v) }
}

/// `v || d` for values.
pub fn or_v<'a>(v: &'a Value, d: &'a Value) -> &'a Value {
    if truthy(v) { v } else { d }
}

/// `v ?? d` for values.
pub fn nn_v<'a>(v: &'a Value, d: &'a Value) -> &'a Value {
    if is_nullish(v) { d } else { v }
}

/// `typeof v === 'number'`.
pub fn is_number(v: &Value) -> bool {
    as_num(v).is_some()
}

/// `typeof v === 'string'` and its text.
pub fn str_of(v: &Value) -> Option<&str> {
    v.as_str()
}

/// JS `Math.max(a, b)`: NaN wins.
pub fn max(a: f64, b: f64) -> f64 {
    if a.is_nan() || b.is_nan() {
        f64::NAN
    } else {
        a.max(b)
    }
}

/// JS `Math.min(a, b)`: NaN wins.
pub fn min(a: f64, b: f64) -> f64 {
    if a.is_nan() || b.is_nan() {
        f64::NAN
    } else {
        a.min(b)
    }
}

/// `Math.max(lo, Math.min(hi, v))`.
pub fn clamp(v: f64, lo: f64, hi: f64) -> f64 {
    max(lo, min(hi, v))
}

/// JS `Math.round`: halves toward +infinity, `-0` for negatives that round to zero.
pub fn round(x: f64) -> f64 {
    if !x.is_finite() || x == x.trunc() {
        return x;
    }
    let floor = x.floor();
    let r = if x - floor >= 0.5 { floor + 1.0 } else { floor };
    if r == 0.0 && x < 0.0 { -0.0 } else { r }
}

/// A JS number as a value: integers print as integers; NaN, infinities and -0 are marked.
pub fn number(n: f64) -> Value {
    if n.is_nan() {
        json!({ "$num": "NaN" })
    } else if n.is_infinite() {
        json!({ "$num": if n > 0.0 { "Infinity" } else { "-Infinity" } })
    } else if n == 0.0 && n.is_sign_negative() {
        json!({ "$num": "-0" })
    } else if n.fract() == 0.0 && n.abs() < 9_007_199_254_740_992.0 {
        Value::from(n as i64)
    } else {
        Value::from(n)
    }
}

/// `{ ...v }`: a shallow copy of an object (empty for `undefined`, `null` and non-objects).
pub fn spread(v: &Value) -> Map<String, Value> {
    if is_undefined(v) {
        return Map::new();
    }
    v.as_object().cloned().unwrap_or_default()
}

/// The elements of an array (`v || []`).
pub fn items(v: &Value) -> &[Value] {
    v.as_array().map(Vec::as_slice).unwrap_or_default()
}

/// `Object.values(v)` of an object.
pub fn values(v: &Value) -> impl Iterator<Item = &Value> {
    v.as_object().into_iter().flat_map(|o| o.values())
}

/// The array index a property key stands for (`"0"` to `"4294967294"`, written canonically).
fn index_key(key: &str) -> Option<u32> {
    let n: u32 = key.parse().ok()?;
    (n != u32::MAX && n.to_string() == key).then_some(n)
}

/// `obj[key] = value` with JS property order: integer-like keys (player ids) sit first in
/// ascending order, other keys in insertion order. An existing key keeps its place.
pub fn put(map: &mut Map<String, Value>, key: String, value: Value) {
    if let Some(slot) = map.get_mut(&key) {
        *slot = value;
        return;
    }
    match index_key(&key) {
        Some(n) => {
            let at = map
                .keys()
                .position(|k| index_key(k).is_none_or(|m| m > n))
                .unwrap_or(map.len());
            map.shift_insert(at, key, value);
        }
        None => {
            map.insert(key, value);
        }
    }
}

/// JS `a === b`: primitives by value (numbers numerically), objects and arrays never equal
/// (the engine never compares an object with itself through `===`).
pub fn same(a: &Value, b: &Value) -> bool {
    match (as_num(a), as_num(b)) {
        (Some(x), Some(y)) => x == y,
        (Some(_), None) | (None, Some(_)) => false,
        (None, None) => match (a, b) {
            (Value::Object(_), _) if is_undefined(a) => is_undefined(b),
            (Value::Object(_) | Value::Array(_), _) => false,
            _ => a == b,
        },
    }
}

/// Sets `obj[key] = value` on an object value (no-op on non-objects).
pub fn set(obj: &mut Value, key: &str, value: Value) {
    if let Value::Object(o) = obj {
        o.insert(key.to_string(), value);
    }
}

/// JS `String(v)` / `${v}` for engine values: strings as they are, numbers as V8 prints them,
/// `undefined`, `null`, `true`/`false`, arrays joined with commas, objects as `[object Object]`.
pub fn to_str(v: &Value) -> String {
    match v {
        Value::String(s) => s.clone(),
        Value::Null => "null".into(),
        Value::Bool(b) => b.to_string(),
        Value::Array(list) => list
            .iter()
            .map(|x| {
                if is_nullish(x) {
                    String::new()
                } else {
                    to_str(x)
                }
            })
            .collect::<Vec<_>>()
            .join(","),
        _ if is_undefined(v) => "undefined".into(),
        _ => match as_num(v) {
            Some(n) => number_to_string(n),
            None => "[object Object]".into(),
        },
    }
}

/// JS `Number.prototype.toString()` (what `${n}` and `String(n)` print): `1e+21`, `5e-324`,
/// `0` for `-0`, `NaN`, `Infinity`, and the shortest digits that read back as the same number
/// (the closest of them on a tie, as V8 picks). The digits come from serde_json's printer, several
/// times faster than `format!`.
pub fn number_to_string(x: f64) -> String {
    if x.is_nan() {
        return "NaN".into();
    }
    if x.is_infinite() {
        return if x > 0.0 { "Infinity" } else { "-Infinity" }.into();
    }
    if x == 0.0 {
        return "0".into();
    }
    if x.fract() == 0.0 && x.abs() < 9007199254740992.0 {
        return (x as i64).to_string();
    }
    let json = serde_json::to_string(&x).unwrap_or_default();
    let (sign, json) = match json.strip_prefix('-') {
        Some(rest) => ("-", rest),
        None => ("", json.as_str()),
    };
    let (mantissa, exponent) = match json.find(['e', 'E']) {
        Some(i) => (&json[..i], json[i + 1..].parse::<i64>().unwrap_or(0)),
        None => (json, 0),
    };
    let (int, frac) = mantissa.split_once('.').unwrap_or((mantissa, ""));
    let all = format!("{int}{frac}");
    let lead = all.len() - all.trim_start_matches('0').len();
    let digits = all[lead..].trim_end_matches('0');
    let k = digits.len() as i64;
    let n = int.len() as i64 - lead as i64 + exponent;
    let mut out = String::with_capacity(digits.len() + 8);
    out.push_str(sign);
    if k <= n && n <= 21 {
        out.push_str(digits);
        out.extend(std::iter::repeat_n('0', (n - k) as usize));
    } else if 0 < n && n <= 21 {
        out.push_str(&digits[..n as usize]);
        out.push('.');
        out.push_str(&digits[n as usize..]);
    } else if -6 < n && n <= 0 {
        out.push_str("0.");
        out.extend(std::iter::repeat_n('0', (-n) as usize));
        out.push_str(digits);
    } else {
        let e = n - 1;
        out.push_str(&digits[..1]);
        if k > 1 {
            out.push('.');
            out.push_str(&digits[1..]);
        }
        out.push('e');
        out.push(if e < 0 { '-' } else { '+' });
        out.push_str(&e.abs().to_string());
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn truthiness_follows_js() {
        assert!(!truthy(&json!(0)));
        assert!(!truthy(&json!("")));
        assert!(!truthy(&undefined()));
        assert!(!truthy(&json!({ "$num": "NaN" })));
        assert!(truthy(&json!({})));
        assert!(truthy(&json!([])));
    }

    #[test]
    fn defaults_follow_or_and_nullish() {
        assert_eq!(or(&json!(0), 50.0), 50.0);
        assert_eq!(nn(&json!(0), 50.0), 0.0);
        assert_eq!(nn(get(&json!({}), "x"), 7.0), 7.0);
    }

    #[test]
    fn strings_follow_js_to_string() {
        assert_eq!(to_str(&json!(3)), "3");
        assert_eq!(to_str(&json!(0.1)), "0.1");
        assert_eq!(to_str(&undefined()), "undefined");
        assert_eq!(to_str(&json!(["a", null, 2])), "a,,2");
        assert_eq!(number_to_string(1e21), "1e+21");
    }

    #[test]
    fn integer_keys_sort_first_like_js_objects() {
        let mut m = Map::new();
        put(&mut m, "b".into(), json!(1));
        put(&mut m, "12".into(), json!(2));
        put(&mut m, "3".into(), json!(3));
        put(&mut m, "a".into(), json!(4));
        put(&mut m, "12".into(), json!(5));
        let keys: Vec<&str> = m.keys().map(String::as_str).collect();
        assert_eq!(keys, ["3", "12", "b", "a"]);
        assert_eq!(m["12"], json!(5));
    }

    #[test]
    fn strict_equality_compares_numbers_by_value() {
        assert!(same(&json!(1), &json!(1.0)));
        assert!(!same(&json!(1), &json!("1")));
        assert!(!same(&json!({}), &json!({})));
        assert!(same(&undefined(), &undefined()));
    }

    #[test]
    fn spreading_undefined_gives_nothing() {
        assert!(spread(&undefined()).is_empty());
        assert_eq!(spread(&json!({ "a": 1 })).len(), 1);
    }

    #[test]
    fn round_and_number_match_js() {
        assert_eq!(round(-2.5), -2.0);
        assert!(round(-0.4).is_sign_negative());
        assert_eq!(number(3.0), json!(3));
        assert_eq!(number(-0.0), json!({ "$num": "-0" }));
    }
}
