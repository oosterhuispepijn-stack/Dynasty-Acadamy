//! The Rust port of `src/logic/scouting.js`: senior-transfer scouting accuracy, which sharpens
//! every week a prospect stays tracked.

#![forbid(unsafe_code)]

use jsv::{Value, json};

/// A number argument (non-numbers are NaN).
fn num(value: &Value) -> f64 {
    jsv::as_num(value).unwrap_or(f64::NAN)
}

/// Typed versions, used by the bridged functions below and by the other engine crates.
pub mod native {
    use jsv::{Value, json, max as js_max, min as js_min, number_to_string as text};

    /// `scoutAccuracy`: 30, plus 14 a week after the first, plus 10 per staff reveal level.
    pub fn scout_accuracy(watched_weeks: f64, staff_reveal_level: f64) -> f64 {
        // `Number(x) || 0`: NaN counts as 0.
        let level = if staff_reveal_level.is_nan() {
            0.0
        } else {
            staff_reveal_level
        };
        js_min(
            100.0,
            30.0 + (js_max(1.0, watched_weeks) - 1.0) * 14.0 + level.max(0.0) * 10.0,
        )
    }

    /// `accuracyTier`.
    pub fn accuracy_tier(accuracy: f64) -> &'static str {
        match accuracy {
            a if a >= 85.0 => "Excellent",
            a if a >= 50.0 => "Good",
            _ => "Rough",
        }
    }

    /// A `{ label, exact }` range around the true value, clamped to 1-99.
    fn range(true_value: f64, margin: f64) -> Value {
        let (low, high) = (
            js_max(1.0, true_value - margin),
            js_min(99.0, true_value + margin),
        );
        json!({ "label": format!("{}-{}", text(low), text(high)), "exact": false })
    }

    /// `scoutedEstimate`: the range collapses to the exact value at high accuracy.
    pub fn scouted_estimate(true_value: f64, accuracy: f64) -> Value {
        let margin = jsv::round((100.0 - accuracy) / 6.0);
        if margin <= 0.0 {
            return json!({ "label": text(true_value), "exact": true });
        }
        range(true_value, margin)
    }

    /// `recruitmentEstimate`.
    pub fn recruitment_estimate(true_value: f64, scout_level: f64) -> Value {
        if scout_level <= 0.0 {
            return json!({ "label": "Unknown", "exact": false, "unknown": true });
        }
        if scout_level >= 3.0 {
            return json!({ "label": text(true_value), "exact": true });
        }
        range(true_value, if scout_level == 1.0 { 12.0 } else { 6.0 })
    }

    /// `recruitmentScoutLevel`: 0-3 by watched weeks plus up to 2 for staff.
    pub fn recruitment_scout_level(watched_weeks: f64, staff_reveal_level: f64) -> u8 {
        let effective = js_max(0.0, watched_weeks) + js_min(2.0, js_max(0.0, staff_reveal_level));
        match effective {
            e if e >= 8.0 => 3,
            e if e >= 5.0 => 2,
            e if e >= 2.0 => 1,
            _ => 0,
        }
    }
}

/// Port of `scoutAccuracy` (`src/logic/scouting.js:8`).
pub fn scout_accuracy(
    watched_weeks: Option<f64>,
    staff_reveal_level: Option<f64>,
) -> Result<serde_json::Value, String> {
    scout_accuracy_impl(watched_weeks, staff_reveal_level).map(serde_json::Value::from)
}

fn scout_accuracy_impl(
    watched_weeks: Option<f64>,
    staff_reveal_level: Option<f64>,
) -> Result<Value, String> {
    let a = native::scout_accuracy(
        watched_weeks.unwrap_or(1.0),
        staff_reveal_level.unwrap_or(0.0),
    );
    Ok(jsv::number(a))
}

/// Port of `accuracyTier` (`src/logic/scouting.js:13`).
pub fn accuracy_tier(accuracy: serde_json::Value) -> Result<serde_json::Value, String> {
    accuracy_tier_impl(accuracy.into()).map(serde_json::Value::from)
}

fn accuracy_tier_impl(accuracy: Value) -> Result<Value, String> {
    Ok(json!(native::accuracy_tier(num(&accuracy))))
}

/// Port of `scoutedEstimate` (`src/logic/scouting.js:22`).
pub fn scouted_estimate(
    true_value: serde_json::Value,
    accuracy: serde_json::Value,
) -> Result<serde_json::Value, String> {
    scouted_estimate_impl(true_value.into(), accuracy.into()).map(serde_json::Value::from)
}

fn scouted_estimate_impl(true_value: Value, accuracy: Value) -> Result<Value, String> {
    Ok(native::scouted_estimate(num(&true_value), num(&accuracy)))
}

/// Port of `recruitmentEstimate` (`src/logic/scouting.js:30`).
pub fn recruitment_estimate(
    true_value: serde_json::Value,
    scout_level: Option<f64>,
) -> Result<serde_json::Value, String> {
    recruitment_estimate_impl(true_value.into(), scout_level).map(serde_json::Value::from)
}

fn recruitment_estimate_impl(true_value: Value, scout_level: Option<f64>) -> Result<Value, String> {
    Ok(native::recruitment_estimate(
        num(&true_value),
        scout_level.unwrap_or(0.0),
    ))
}

/// Port of `recruitmentScoutLevel` (`src/logic/scouting.js:39`).
pub fn recruitment_scout_level(
    watched_weeks: Option<f64>,
    staff_reveal_level: Option<f64>,
) -> Result<serde_json::Value, String> {
    recruitment_scout_level_impl(watched_weeks, staff_reveal_level).map(serde_json::Value::from)
}

fn recruitment_scout_level_impl(
    watched_weeks: Option<f64>,
    staff_reveal_level: Option<f64>,
) -> Result<Value, String> {
    let (w, s) = (
        watched_weeks.unwrap_or(0.0),
        staff_reveal_level.unwrap_or(0.0),
    );
    Ok(json!(native::recruitment_scout_level(w, s)))
}

/// Port of `progressScouting` (`src/logic/scouting.js:50`): `watched` grows every week.
pub fn progress_scouting(
    list: serde_json::Value,
    progress: Option<f64>,
) -> Result<serde_json::Value, String> {
    progress_scouting_impl(list.into(), progress).map(serde_json::Value::from)
}

fn progress_scouting_impl(list: Value, progress: Option<f64>) -> Result<Value, String> {
    let step = jsv::max(1.0, progress.unwrap_or(1.0));
    let items = list.as_array().map(Vec::as_slice).unwrap_or_default();
    let out = items.iter().map(|entry| {
        let mut copy = entry.as_object().cloned().unwrap_or_default();
        // `entry.watched || 1`.
        let watched = copy.get("watched").and_then(jsv::as_num);
        let watched = watched.filter(|n| *n != 0.0 && !n.is_nan()).unwrap_or(1.0);
        copy.insert("watched", jsv::number(watched + step));
        Value::from(copy)
    });
    Ok(Value::from(out.collect::<Vec<_>>()))
}

#[cfg(test)]
mod tests {
    use super::native::*;
    use jsv::json;

    #[test]
    fn accuracy_grows_fourteen_a_week_and_caps() {
        assert_eq!(scout_accuracy(1.0, 0.0), 30.0);
        assert_eq!(scout_accuracy(3.0, 1.0), 68.0);
        assert_eq!(scout_accuracy(20.0, 0.0), 100.0);
    }

    #[test]
    fn estimate_collapses_at_high_accuracy() {
        assert_eq!(scouted_estimate(70.0, 100.0)["exact"], json!(true));
        assert_eq!(scouted_estimate(70.0, 40.0)["label"], json!("60-80"));
    }

    #[test]
    fn scout_levels_by_effective_weeks() {
        assert_eq!(recruitment_scout_level(0.0, 0.0), 0);
        assert_eq!(recruitment_scout_level(3.0, 2.0), 2);
        assert_eq!(recruitment_scout_level(8.0, 0.0), 3);
    }
}
