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

/// A player's shirt number (display only, not saved): derived from the id so it is stable
/// across sessions and the same in every screen; keepers wear 1, 13 or 25.
pub fn shirt_number(p: &Value) -> u32 {
    let mut h: u32 = 2_166_136_261;
    for unit in to_str(get(p, "id")).encode_utf16() {
        h ^= u32::from(unit);
        h = h.wrapping_mul(16_777_619);
    }
    if engine::player::native::is_goalkeeper(get(p, "position")) {
        return [1, 13, 25][(h % 3) as usize];
    }
    let mut n = 2 + h % 98;
    if n == 13 || n == 25 {
        n += 1;
    }
    n
}

/// The line a position plays in, as a CSS class: goalkeeper, defence, midfield or attack.
/// Football Manager and FotMob colour players this way; it is display only.
pub fn pos_line(pos: &str) -> &'static str {
    match pos.trim().to_ascii_uppercase().as_str() {
        "GK" => "pos-gk",
        "CB" | "LB" | "RB" | "LWB" | "RWB" | "SW" | "DEF" | "D" => "pos-def",
        "CDM" | "DM" | "CM" | "LM" | "RM" | "CAM" | "AM" | "MID" | "M" => "pos-mid",
        "ST" | "CF" | "LW" | "RW" | "LF" | "RF" | "FW" | "ATT" | "F" => "pos-att",
        _ => "",
    }
}

/// `stat-badge` plus the player's position line, for the position chips.
pub fn pos_badge(p: &Value) -> String {
    format!("stat-badge pos-chip {}", pos_line(&display_position(p)))
}
