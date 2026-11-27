//! The Rust port of `src/logic/legacy.js`: the club's permanent history across eras (GDD #27),
//! retirements, the Ballon d'Or and manager reputation (GDD #25).

#![forbid(unsafe_code)]

use engine::rng::native::{chance, rand_int};
use jsv::{get, items, number, or, path, spread, to_str, truthy};
use serde_json::{Value, json};

/// Typed versions for the other engine crates.
pub mod native {
    use super::*;

    /// `createLegacy`.
    pub fn create() -> Value {
        json!({
            "trophies": [], "hallOfFame": [], "clubLegends": [],
            "records": { "topScorer": null, "mostAppearances": null, "mostAssists": null, "mostCleanSheets": null },
            "ballonDorWinners": [], "bestIntakes": [], "seasonHistory": [],
            "academyGraduates": 0, "internationals": 0
        })
    }

    /// JS `a > b` on two engine values (numbers; anything else is false here).
    fn gt(a: &Value, b: &Value) -> bool {
        matches!((jsv::as_num(a), jsv::as_num(b)), (Some(x), Some(y)) if x > y)
    }

    /// `updateRecords`: club records from the players' career stats.
    pub fn update_records(legacy: &Value, players: &Value) -> Value {
        let mut records = spread(get(legacy, "records"));
        for p in items(players) {
            let career = get(p, "careerStats");
            for (record, stat) in [
                ("topScorer", "goals"),
                ("mostAppearances", "appearances"),
                ("mostAssists", "assists"),
                ("mostCleanSheets", "cleanSheets"),
            ] {
                let current = records.get(record).unwrap_or(&jsv::UNDEFINED);
                let value = get(career, stat);
                let beats = !truthy(current) || gt(value, get(current, "value"));
                if beats && gt(value, &json!(0)) {
                    records.insert(
                        record.into(),
                        json!({ "name": get(p, "name"), "value": value }),
                    );
                }
            }
        }
        let mut out = spread(legacy);
        out.insert("records".into(), Value::Object(records));
        Value::Object(out)
    }

    /// `processRetirements`: older players may retire; greats enter the Hall of Fame.
    pub fn retirements(squad: &Value, season: &Value) -> Value {
        let mut retirees = Vec::new();
        let mut remaining = Vec::new();
        for p in items(squad) {
            let age = jsv::num(get(p, "age"));
            let retire_chance = if age >= 37.0 {
                0.9
            } else if age >= 34.0 {
                0.35
            } else if age >= 32.0 {
                0.1
            } else {
                0.0
            };
            if chance(retire_chance) {
                retirees.push(p.clone());
            } else {
                remaining.push(p.clone());
            }
        }
        let hall: Vec<Value> = retirees
            .iter()
            .filter(|p| or(path(p, &["careerStats", "appearances"]), 0.0) >= 150.0 || or(path(p, &["careerStats", "goals"]), 0.0) >= 60.0)
            .map(|p| {
                let reason = format!(
                    "{} apps, {} goals for the club",
                    to_str(path(p, &["careerStats", "appearances"])),
                    to_str(path(p, &["careerStats", "goals"]))
                );
                json!({ "name": get(p, "name"), "position": get(p, "position"), "season": season, "reason": reason })
            })
            .collect();
        json!({ "remaining": remaining, "retirees": retirees, "hallOfFameEntries": hall })
    }

    /// `ballonDorCheck`: a 92+ star can win the Ballon d'Or.
    pub fn ballon_dor(squad: &Value, season: &Value) -> Value {
        let mut sorted: Vec<&Value> = items(squad).iter().collect();
        crate::js::sort(&mut sorted, |a, b| {
            jsv::num(get(b, "skill")) - jsv::num(get(a, "skill"))
        });
        if let Some(star) = sorted.first().filter(|s| truthy(s)) {
            let skill = jsv::num(get(star, "skill"));
            if skill >= 92.0 && chance(0.3 + (skill - 92.0) * 0.08) {
                return json!({ "name": get(star, "name"), "season": season });
            }
        }
        Value::Null
    }

    /// `managerRepDelta`.
    pub fn manager_rep_delta(args: &Value) -> f64 {
        let n = |k: &str, d: f64| {
            let v = get(args, k);
            if jsv::is_undefined(v) { d } else { jsv::num(v) }
        };
        let position = get(args, "position");
        let pos = jsv::num(position);
        let mut delta = 0.0;
        if truthy(get(args, "promoted")) {
            delta += 6.0;
        }
        if truthy(get(args, "relegated")) {
            delta -= 8.0;
        }
        if jsv::as_num(position) == Some(1.0) {
            delta += 5.0;
        } else if pos <= 4.0 {
            delta += 2.0;
        } else if pos >= 16.0 {
            delta -= 3.0;
        }
        delta += n("trophies", 0.0) * 4.0;
        delta += jsv::min(4.0, n("homegrownDebuts", 0.0));
        if jsv::as_num(get(args, "tier")) == Some(1.0) {
            delta += 1.0;
        }
        if n("debt", 0.0) > 500_000.0 {
            delta -= 3.0;
        }
        delta
    }

    /// `legacyScore`: the 100-season legacy score.
    pub fn score(legacy: &Value, club: &Value) -> f64 {
        let len = |k: &str| items(get(legacy, k)).len() as f64;
        let golden = items(get(legacy, "bestIntakes"))
            .iter()
            .filter(|i| get(i, "classification") == "golden")
            .count() as f64;
        jsv::round(
            len("trophies") * 100.0
                + len("hallOfFame") * 50.0
                + len("ballonDorWinners") * 250.0
                + jsv::num(get(legacy, "academyGraduates")) * 15.0
                + jsv::num(get(legacy, "internationals")) * 25.0
                + or(get(club, "prestige"), 0.0) * 5.0
                + len("seasonHistory") * 10.0
                + golden * 120.0,
        )
    }

    /// `randomInternationalCallUps`.
    pub fn call_ups(graduates: &Value) -> Vec<Value> {
        items(graduates)
            .iter()
            .filter(|p| {
                jsv::num(get(p, "skill")) >= 78.0 && chance(0.15 + rand_int(0.0, 10.0) / 100.0)
            })
            .cloned()
            .collect()
    }
}

/// Port of `createLegacy` (`src/logic/legacy.js:4`).
pub fn create_legacy() -> Result<Value, String> {
    Ok(native::create())
}

/// Port of `updateRecords` (`src/logic/legacy.js:24`).
pub fn update_records(legacy: Value, players: Value) -> Result<Value, String> {
    Ok(native::update_records(&legacy, &players))
}

/// Port of `processRetirements` (`src/logic/legacy.js:46`).
pub fn process_retirements(squad: Value, season: Value) -> Result<Value, String> {
    Ok(native::retirements(&squad, &season))
}

/// Port of `ballonDorCheck` (`src/logic/legacy.js:68`).
pub fn ballon_dor_check(squad: Value, season: Value) -> Result<Value, String> {
    Ok(native::ballon_dor(&squad, &season))
}

/// Port of `managerRepDelta` (`src/logic/legacy.js:77`).
pub fn manager_rep_delta(arg0: Value) -> Result<Value, String> {
    Ok(number(native::manager_rep_delta(&arg0)))
}

/// Port of `legacyScore` (`src/logic/legacy.js:93`).
pub fn legacy_score(legacy: Value, club: Value) -> Result<Value, String> {
    Ok(number(native::score(&legacy, &club)))
}

/// Port of `randomInternationalCallUps` (`src/logic/legacy.js:106`).
pub fn random_international_call_ups(academy_graduates_in_squad: Value) -> Result<Value, String> {
    Ok(Value::Array(native::call_ups(&academy_graduates_in_squad)))
}

#[cfg(test)]
mod tests {
    use super::native::*;
    use serde_json::json;

    #[test]
    fn records_take_the_best_positive_value() {
        let legacy = create();
        let players = json!([
            { "name": "A", "careerStats": { "goals": 3, "appearances": 0 } },
            { "name": "B", "careerStats": { "goals": 7 } }
        ]);
        let out = update_records(&legacy, &players);
        assert_eq!(
            out["records"]["topScorer"],
            json!({ "name": "B", "value": 7 })
        );
        assert_eq!(out["records"]["mostAppearances"], json!(null));
    }

    #[test]
    fn manager_rep_rewards_titles_and_punishes_debt() {
        assert_eq!(
            manager_rep_delta(&json!({ "position": 1, "tier": 1, "trophies": 1 })),
            10.0
        );
        assert_eq!(
            manager_rep_delta(&json!({ "position": 17, "relegated": true, "debt": 600000 })),
            -14.0
        );
    }

    #[test]
    fn legacy_score_counts_everything() {
        let legacy = json!({ "trophies": [1], "hallOfFame": [], "ballonDorWinners": [], "academyGraduates": 2, "internationals": 0, "seasonHistory": [1], "bestIntakes": [{ "classification": "golden" }] });
        assert_eq!(
            score(&legacy, &json!({ "prestige": 10 })),
            100.0 + 30.0 + 50.0 + 10.0 + 120.0
        );
    }
}
