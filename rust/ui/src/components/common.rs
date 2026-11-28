//! Display helpers the React components imported from the logic modules.

use jsv::{Value, get, num, to_str};

use crate::js::{j, s};

/// `displayPositionForAge(position, age)`.
pub fn display_position(p: &Value) -> String {
    to_str(&j(engine::player::display_position_for_age(
        s(get(p, "position")),
        s(get(p, "age")),
    )))
}

/// `toTwentyScale(value)`.
pub fn twenty(value: f64) -> f64 {
    let v = if value == 0.0 || value.is_nan() {
        1.0
    } else {
        value
    };
    jsv::max(1.0, jsv::min(20.0, jsv::round(v / 5.0)))
}

/// `getRatingBadgeClass(rating)`.
pub fn badge_class(rating: &Value) -> &'static str {
    engine::player_display::native::rating_badge_class(rating)
}

/// `attrColor(score)`.
pub fn attr_color(score: f64) -> &'static str {
    engine::player_display::native::attr_color(score)
}

/// `recruitmentEstimate(value, level)` as (label, exact, unknown).
pub fn estimate(value: &Value, level: f64) -> (String, bool, bool) {
    if level <= 0.0 {
        return ("Unknown".into(), false, true);
    }
    if level >= 3.0 {
        return (to_str(value), true, false);
    }
    let v = num(value);
    let margin = if level == 1.0 { 12.0 } else { 6.0 };
    let low = jsv::max(1.0, v - margin);
    let high = jsv::min(99.0, v + margin);
    (
        format!(
            "{}-{}",
            jsv::number_to_string(low),
            jsv::number_to_string(high)
        ),
        false,
        false,
    )
}

/// `n` as JS prints it.
pub fn ns(n: f64) -> String {
    jsv::number_to_string(n)
}

/// `value ?? fallback` printed.
pub fn or_text(v: &Value, fallback: &str) -> String {
    if jsv::is_nullish(v) {
        fallback.to_string()
    } else {
        to_str(v)
    }
}
