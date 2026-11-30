//! The Rust port of `src/logic/dateUtils.js`: the in-game calendar.
//!
//! Dates are calendar days. The original builds a local-midnight `Date` and moves it with
//! `setDate`, which counts calendar days in the local zone, so the day it lands on does not
//! depend on the zone. It crosses the bridge as `{ "$date": ISO }` at midnight, as recorded
//! (the recorder runs in UTC).

#![forbid(unsafe_code)]

use jsv::{Value, json};

/// Days since 1970-01-01 for a civil date (proleptic Gregorian).
fn days_from_civil(y: i64, m: i64, d: i64) -> i64 {
    let (yy, mm) = if m <= 2 { (y - 1, m + 9) } else { (y, m - 3) };
    let era = yy.div_euclid(400);
    let yoe = yy.rem_euclid(400);
    let doy = (153 * mm + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146_097 + doe - 719_468
}

/// The civil date of a day count since 1970-01-01.
fn civil_from_days(days: i64) -> (i64, i64, i64) {
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z.rem_euclid(146_097);
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    (yoe + era * 400 + i64::from(m <= 2), m, d)
}

/// Days after Sept 1st 2026 for a week and day (1 = Monday), with the season's breaks.
fn elapsed_days(week: f64, day: f64) -> f64 {
    let mut break_days = 0.0;
    if week > 5.0 {
        break_days += 7.0; // Oct international break
    }
    if week > 9.0 {
        break_days += 7.0; // Nov international break
    }
    if week > 17.0 {
        break_days += 28.0; // Dec/Jan winter break (4 weeks)
    }
    if week > 25.0 {
        break_days += 7.0; // Mar international break
    }
    (week - 1.0) * 7.0 + (day - 1.0) + break_days
}

/// The calendar date (year, month 1-12, day) of a week and day.
fn date_for(week: f64, day: f64) -> Option<(i64, i64, i64)> {
    let elapsed = elapsed_days(week, day);
    if !elapsed.is_finite() {
        return None;
    }
    // `setDate` truncates a fractional day count toward zero.
    // Day 1 is a Monday: Monday 31 August 2026 (the original anchored on Tuesday 1 September).
    let start = days_from_civil(2026, 8, 31);
    Some(civil_from_days(start + elapsed.trunc() as i64))
}

/// Port of `getDateForWeekAndDay` (`src/logic/dateUtils.js:1`).
pub fn get_date_for_week_and_day(
    week: serde_json::Value,
    day: serde_json::Value,
) -> Result<serde_json::Value, String> {
    get_date_for_week_and_day_impl(week.into(), day.into()).map(serde_json::Value::from)
}

fn get_date_for_week_and_day_impl(week: Value, day: Value) -> Result<Value, String> {
    let n = |v: &Value| jsv::as_num(v).unwrap_or(f64::NAN);
    Ok(match date_for(n(&week), n(&day)) {
        Some((y, m, d)) => json!({ "$date": format!("{y:04}-{m:02}-{d:02}T00:00:00.000Z") }),
        None => json!({ "$date": "Invalid" }),
    })
}

/// Typed entry points for the other engine crates and the UI (not bridged to JS).
pub mod native {
    /// The calendar date (year, month 1-12, day) of a week and day, as `getDateForWeekAndDay`.
    pub fn date_for_week_and_day(week: f64, day: f64) -> Option<(i64, i64, i64)> {
        super::date_for(week, day)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn season_starts_on_a_monday() {
        // Day 1 is a Monday (ADR-031): Monday 31 August 2026, so Saturday is day 6.
        assert_eq!(date_for(1.0, 1.0), Some((2026, 8, 31)));
        assert_eq!(date_for(1.0, 6.0), Some((2026, 9, 5)));
    }

    #[test]
    fn breaks_push_later_weeks_back() {
        // Week 6 day 1: 35 days plus the October break.
        assert_eq!(date_for(6.0, 1.0), Some((2026, 10, 12)));
        // Week 18 day 1 sits after all three breaks before it (42 days).
        assert_eq!(date_for(18.0, 1.0), Some((2027, 2, 8)));
    }

    #[test]
    fn civil_dates_round_trip() {
        for days in [-1000, 0, 20_697, 40_000] {
            let (y, m, d) = civil_from_days(days);
            assert_eq!(days_from_civil(y, m, d), days);
        }
    }
}
