//! The Rust port of `src/logic/objectives.js`: Founder Mode's objective, winning the Champions
//! League with a mostly homegrown first eleven.

#![forbid(unsafe_code)]

use engine::r#match::native::match_engine::get_best_eleven;
use jsv::{Map, Value, get, json, number, path};

/// `FOUNDER_HOMEGROWN_TARGET`.
pub const FOUNDER_HOMEGROWN_TARGET: f64 = engine::constants::rules::FOUNDER_CLUB_TRAINED_TARGET;

/// Typed versions for the other engine crates.
pub mod native {
    use super::*;

    /// `founderObjectiveProgress`: (homegrown starters, starters, share).
    pub fn progress(club: &Value) -> (f64, f64, f64) {
        let squad = jsv::or_v(get(club, "squad"), &json!([])).clone();
        let lineup = get_best_eleven(
            &squad,
            path(club, &["tactics", "formation"]),
            path(club, &["tactics", "lineup"]),
        );
        // Club-trained players (3 seasons at the club aged 15-21, Phase E) count.
        let homegrown = lineup
            .iter()
            .filter(|s| engine::registration::is_club_trained(path(s, &["player"])))
            .count() as f64;
        let total = lineup.len() as f64;
        let percentage = if total > 0.0 { homegrown / total } else { 0.0 };
        (homegrown, total, percentage)
    }

    pub(crate) fn progress_value(club: &Value) -> Map {
        let (homegrown, total, percentage) = progress(club);
        let mut m = Map::new();
        m.insert("homegrown", number(homegrown));
        m.insert("total", number(total));
        m.insert("percentage", number(percentage));
        m
    }

    /// `evaluateFounderObjective`.
    pub fn evaluate(args: &Value) -> Value {
        let club = get(args, "club");
        // The XI that actually started the final, when the caller has it (Phase E).
        let xi = jsv::items(get(args, "xi"));
        let (progress, total, percentage) = if xi.is_empty() {
            let (_, total, percentage) = super::native::progress(club);
            (progress_value(club), total, percentage)
        } else {
            let trained = xi
                .iter()
                .filter(|p| engine::registration::is_club_trained(p))
                .count() as f64;
            let total = xi.len() as f64;
            let mut m = Map::new();
            m.insert("homegrown", number(trained));
            m.insert("total", number(total));
            m.insert("percentage", number(trained / total));
            (m, total, trained / total)
        };
        let completed = get(club, "gameMode") == "founder"
            && get(args, "competitionId") == "champions"
            && get(args, "won") == &Value::Bool(true)
            && total >= 11.0
            && percentage >= FOUNDER_HOMEGROWN_TARGET;
        let when = |k: &str| {
            if completed {
                get(args, k).clone()
            } else {
                Value::Null
            }
        };
        let mut out = Map::new();
        out.insert("target", number(FOUNDER_HOMEGROWN_TARGET));
        out.insert("completed", Value::Bool(completed));
        out.insert("completedSeason", when("season"));
        out.insert("completedWeek", when("week"));
        out.extend(progress);
        Value::from(out)
    }
}

/// Port of `founderObjectiveProgress` (`src/logic/objectives.js:5`).
pub fn founder_objective_progress(club: serde_json::Value) -> Result<serde_json::Value, String> {
    founder_objective_progress_impl(club.into()).map(serde_json::Value::from)
}

fn founder_objective_progress_impl(club: Value) -> Result<Value, String> {
    Ok(Value::from(native::progress_value(&club)))
}

/// Port of `evaluateFounderObjective` (`src/logic/objectives.js:13`).
pub fn evaluate_founder_objective(arg0: serde_json::Value) -> Result<serde_json::Value, String> {
    evaluate_founder_objective_impl(arg0.into()).map(serde_json::Value::from)
}

fn evaluate_founder_objective_impl(arg0: Value) -> Result<Value, String> {
    Ok(native::evaluate(&arg0))
}

/// Port of `createFounderObjective` (`src/logic/objectives.js:31`).
pub fn create_founder_objective() -> Result<serde_json::Value, String> {
    create_founder_objective_impl().map(serde_json::Value::from)
}

fn create_founder_objective_impl() -> Result<Value, String> {
    Ok(json!({
        "target": FOUNDER_HOMEGROWN_TARGET, "completed": false, "completedSeason": null,
        "completedWeek": null, "homegrown": 0, "total": 0, "percentage": 0
    }))
}

#[cfg(test)]
mod tests {
    use super::native::*;
    use jsv::json;

    #[test]
    fn an_empty_club_has_no_starters() {
        assert_eq!(progress(&json!({})), (0.0, 0.0, 0.0));
        let out = evaluate(
            &json!({ "club": { "gameMode": "founder" }, "competitionId": "champions", "won": true }),
        );
        assert_eq!(out["completed"], json!(false));
        assert_eq!(out["completedSeason"], json!(null));
    }
}
