//! What the React app got from the browser and from JS itself: `toLocaleString`, dates,
//! `JSON.stringify`/`JSON.parse` with JS's rules, localStorage, dialogs, ids. Formatting goes
//! through the browser's own `Intl`, so numbers and dates read exactly as they did in React.

use jsv::{Value, get, items};

/// Engine bridge: a jsv value as the `serde_json::Value` the bridged functions take.
pub fn s(v: &Value) -> serde_json::Value {
    serde_json::Value::from(v.clone())
}

/// Engine bridge: a bridged function's result as a jsv value (`undefined` on error).
pub fn j(r: Result<serde_json::Value, String>) -> Value {
    r.map(Value::from).unwrap_or_else(|_| jsv::undefined())
}

fn locale() -> String {
    web_sys::window()
        .and_then(|w| w.navigator().language())
        .unwrap_or_else(|| "en-US".into())
}

/// `n.toLocaleString()`.
pub fn loc(n: f64) -> String {
    js_sys::Number::from(n).to_locale_string(&locale()).into()
}

/// `` `$${n.toLocaleString()}` ``.
pub fn usd(n: f64) -> String {
    // The original wrote `$${n.toLocaleString()}`, which shows a loss as "$-2,585"; the sign
    // belongs in front: "-$2,585".
    if n < 0.0 {
        format!("-${}", loc(-n))
    } else {
        format!("${}", loc(n))
    }
}

/// `money(n)`: rounded, then `$` and the locale's grouping.
pub fn money(n: f64) -> String {
    usd(jsv::round(n))
}

/// `${x}` for a value.
pub fn text(v: &Value) -> String {
    jsv::to_str(v)
}

/// `JSON.stringify(v)`: `undefined` members dropped, `undefined` in arrays and non-finite
/// numbers as `null`.
pub fn stringify(v: &Value) -> String {
    let mut out = String::new();
    write_json(v, &mut out);
    out
}

fn write_json(v: &Value, out: &mut String) {
    match v {
        Value::Null | Value::Undefined => out.push_str("null"),
        Value::Bool(b) => out.push_str(if *b { "true" } else { "false" }),
        Value::Number(x) => {
            if x.is_finite() {
                out.push_str(&jsv::number_to_string(*x));
            } else {
                out.push_str("null");
            }
        }
        Value::String(s) => out.push_str(&serde_json::to_string(&**s).unwrap_or_default()),
        Value::Array(list) => {
            out.push('[');
            for (i, x) in list.iter().enumerate() {
                if i > 0 {
                    out.push(',');
                }
                write_json(x, out);
            }
            out.push(']');
        }
        Value::Object(map) => {
            out.push('{');
            let mut first = true;
            for (k, x) in map.iter() {
                if jsv::is_undefined(x) {
                    continue;
                }
                if !first {
                    out.push(',');
                }
                first = false;
                out.push_str(&serde_json::to_string(k).unwrap_or_default());
                out.push(':');
                write_json(x, out);
            }
            out.push('}');
        }
    }
}

/// `JSON.parse(text)`, as a jsv value (`Err` with the parser's message).
pub fn parse(text: &str) -> Result<Value, String> {
    let parsed: serde_json::Value = serde_json::from_str(text).map_err(|e| e.to_string())?;
    Ok(from_json(parsed))
}

/// Plain JSON into jsv, keeping JS's integer-key order for objects (no `$` markers).
fn from_json(v: serde_json::Value) -> Value {
    match v {
        serde_json::Value::Null => Value::Null,
        serde_json::Value::Bool(b) => Value::Bool(b),
        serde_json::Value::Number(n) => Value::Number(n.as_f64().unwrap_or(f64::NAN)),
        serde_json::Value::String(s) => Value::from(s),
        serde_json::Value::Array(list) => {
            Value::from(list.into_iter().map(from_json).collect::<Vec<_>>())
        }
        serde_json::Value::Object(map) => {
            let mut out = jsv::Map::new();
            for (k, x) in map {
                jsv::put(&mut out, k, from_json(x));
            }
            Value::from(out)
        }
    }
}

fn storage() -> Option<web_sys::Storage> {
    web_sys::window()?.local_storage().ok()?
}

/// `localStorage.getItem(key)`.
pub fn get_item(key: &str) -> Option<String> {
    storage()?.get_item(key).ok()?
}

/// `localStorage.setItem(key, value)`: `false` when storage refuses (full).
pub fn set_item(key: &str, value: &str) -> bool {
    storage().is_some_and(|s| s.set_item(key, value).is_ok())
}

/// `localStorage.removeItem(key)`.
pub fn remove_item(key: &str) {
    if let Some(s) = storage() {
        let _ = s.remove_item(key);
    }
}

/// `window.alert(message)`.
pub fn alert(message: &str) {
    if let Some(w) = web_sys::window() {
        let _ = w.alert_with_message(message);
    }
}

/// `window.confirm(message)`.
pub fn confirm(message: &str) -> bool {
    web_sys::window()
        .and_then(|w| w.confirm_with_message(message).ok())
        .unwrap_or(false)
}

/// `window.prompt(message, default)`.
pub fn prompt(message: &str, default: &str) -> Option<String> {
    web_sys::window()?
        .prompt_with_message_and_default(message, default)
        .ok()?
}

/// `crypto.randomUUID()`, else `save-${Date.now()}`.
pub fn random_id() -> String {
    web_sys::window()
        .and_then(|w| w.crypto().ok())
        .map(|c| c.random_uuid())
        .unwrap_or_else(|| format!("save-{}", jsv::number_to_string(js_sys::Date::now())))
}

/// `new Date().toISOString()`.
pub fn now_iso() -> String {
    js_sys::Date::new_0().to_iso_string().into()
}

/// `new Date(iso).getTime()` (NaN when unparsable).
pub fn time_of(iso: &Value) -> f64 {
    js_sys::Date::new(&wasm_bindgen::JsValue::from_str(&text(iso))).get_time()
}

/// `new Date(iso).toLocaleString()`.
pub fn locale_date_time(iso: &Value) -> String {
    let d = js_sys::Date::new(&wasm_bindgen::JsValue::from_str(&text(iso)));
    d.to_locale_string(&locale(), &wasm_bindgen::JsValue::UNDEFINED)
        .into()
}

/// `getDateForWeekAndDay(week, day)`: a local date from Monday 31 August 2026, with the breaks.
pub fn date_for(week: f64, day: f64) -> js_sys::Date {
    // Day 1 of a week is a Monday (the day plans and DAY_NAMES count from Monday). The original
    // anchored on Tue 1 Sep 2026, which put every weekday one off; Mon 31 Aug 2026 lines them up.
    let start = js_sys::Date::new_with_year_month_day(2026, 7, 31);
    let mut breaks = 0.0;
    if week > 5.0 {
        breaks += 7.0;
    }
    if week > 9.0 {
        breaks += 7.0;
    }
    if week > 17.0 {
        breaks += 28.0;
    }
    if week > 25.0 {
        breaks += 7.0;
    }
    let elapsed = (week - 1.0) * 7.0 + (day - 1.0) + breaks;
    let date = js_sys::Date::new(&wasm_bindgen::JsValue::from_f64(start.get_time()));
    date.set_date((f64::from(start.get_date()) + elapsed) as u32);
    date
}

/// `date.toLocaleDateString(locale, options)` with an options object built from pairs.
pub fn locale_date(date: &js_sys::Date, locale: &str, options: &[(&str, &str)]) -> String {
    let obj = js_sys::Object::new();
    for (k, v) in options {
        let _ = js_sys::Reflect::set(&obj, &(*k).into(), &(*v).into());
    }
    date.to_locale_date_string(locale, &obj).into()
}

/// `` `${getDateForWeekAndDay(week, day)}` ``: the date as JS prints it.
pub fn date_string(date: &js_sys::Date) -> String {
    date.to_string().into()
}

/// `list.find(p => p.id === id)`.
pub fn find_by_id<'a>(list: &'a Value, id: &Value) -> Option<&'a Value> {
    items(list).iter().find(|p| jsv::same(get(p, "id"), id))
}

/// `cond ? a : b` for strings inside rsx templates.
pub fn iff(cond: bool, a: &'static str, b: &'static str) -> &'static str {
    if cond { a } else { b }
}

/// Waits `ms` milliseconds on the browser's timer (`setTimeout`).
pub async fn sleep(ms: i32) {
    let promise = js_sys::Promise::new(&mut |resolve, _| {
        if let Some(w) = web_sys::window() {
            let _ = w.set_timeout_with_callback_and_timeout_and_arguments_0(&resolve, ms);
        }
    });
    let _ = wasm_bindgen_futures::JsFuture::from(promise).await;
}

/// The plural ending for a count: "" for one, "s" otherwise.
pub fn sfx(n: f64) -> &'static str {
    if n == 1.0 { "" } else { "s" }
}

/// A stable merge sort with `Array.prototype.sort` semantics: like the original's comparators,
/// `cmp` may be inconsistent (a NaN key compares as Equal), which makes `slice::sort_by` panic
/// ("comparison does not implement a total order"); this never panics and keeps equal items in
/// order.
pub fn sort_by<T: Clone>(v: &mut [T], mut cmp: impl FnMut(&T, &T) -> std::cmp::Ordering) {
    let len = v.len();
    if len < 2 {
        return;
    }
    let mut buf: Vec<T> = v.to_vec();
    let mut width = 1;
    while width < len {
        let mut start = 0;
        while start < len {
            let mid = (start + width).min(len);
            let end = (start + 2 * width).min(len);
            let (mut i, mut j, mut k) = (start, mid, start);
            while i < mid && j < end {
                if cmp(&v[j], &v[i]) == std::cmp::Ordering::Less {
                    buf[k] = v[j].clone();
                    j += 1;
                } else {
                    buf[k] = v[i].clone();
                    i += 1;
                }
                k += 1;
            }
            while i < mid {
                buf[k] = v[i].clone();
                i += 1;
                k += 1;
            }
            while j < end {
                buf[k] = v[j].clone();
                j += 1;
                k += 1;
            }
            start = end;
        }
        v.clone_from_slice(&buf);
        width *= 2;
    }
}
