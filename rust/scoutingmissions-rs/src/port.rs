//! The Rust port of `src/logic/scoutingMissions.js`: overseas youth scouting missions. Scouts go
//! to a country with a budget and a brief; four weeks later they file a batch of prospects.

#![forbid(unsafe_code)]

#[path = "port/pinned.rs"]
mod pinned;

/// The original's data tables, generated from the JS (`rust/tools/js-data.mjs`).
#[path = "port/data.rs"]
pub mod data;

use data::SCOUT_COUNTRIES;
use engine::club_systems::native::scouting_prospect_quality_bonus;
use engine::player::POSITIONS;
use engine::player::native::{market_value, random_player};
use engine::rng::native::{math_random, pick};
use engine::staff::native::reveal_level;
use jsv::{Map, Value, get, is_undefined, items, json, nn, num, number, or, spread, to_str};

/// `MISSION_DURATION_WEEKS`.
pub const MISSION_DURATION_WEEKS: f64 = 4.0;
/// `MIN_SCOUT_BUDGET`.
pub const MIN_SCOUT_BUDGET: f64 = 5000.0;
/// `MAX_SCOUT_BUDGET`.
pub const MAX_SCOUT_BUDGET: f64 = 500_000.0;

/// Typed versions for the other engine crates and the UI.
pub mod native {
    use super::*;

    fn clamp(value: f64, min: f64, max: f64) -> f64 {
        jsv::max(min, jsv::min(max, value))
    }

    /// `scoutCountry`: the country with that id, Brazil for an unknown one.
    pub fn scout_country(id: &Value) -> &'static Value {
        let list = items(&SCOUT_COUNTRIES);
        list.iter()
            .find(|c| jsv::same(get(c, "id"), id))
            .unwrap_or(&list[0])
    }

    /// `scoutMissionQuote`: (count, qualityBonus, qualityLabel) for a budget in a country.
    pub fn quote(budget: f64, country_id: &Value) -> (f64, f64, &'static str) {
        let country = scout_country(country_id);
        let effective = jsv::max(0.0, budget) / or(get(country, "costMultiplier"), 1.0);
        let count = clamp(1.0 + (effective / 12000.0).floor(), 1.0, 6.0);
        let quality = clamp(
            (effective / 9000.0).floor() + or(get(country, "qualityBias"), 0.0),
            0.0,
            14.0,
        );
        let label = match quality {
            q if q >= 11.0 => "Elite",
            q if q >= 8.0 => "Excellent",
            q if q >= 5.0 => "Good",
            q if q >= 2.0 => "Modest",
            _ => "Raw",
        };
        (count, quality, label)
    }

    /// `createScoutMission`.
    pub fn create(args: &Value) -> Value {
        let or_default = |k: &str, d: Value| {
            let v = get(args, k);
            if is_undefined(v) { d } else { v.clone() }
        };
        let brief = or_default("positions", json!([]));
        let random = (math_random() * 1e6).floor();
        let id = format!(
            "mission-{}-{}",
            jsv::number_to_string(pinned::now_ms()),
            jsv::number_to_string(random)
        );
        json!({
            "id": id, "country": get(args, "country"), "budget": get(args, "budget"),
            "positions": if brief.is_array() { brief } else { json!([]) },
            "startedWeek": or_default("week", json!(1)), "startedSeason": or_default("season", json!(1)),
            "weeksRemaining": MISSION_DURATION_WEEKS
        })
    }

    /// `tickScoutMissions`: (still active, come due).
    pub fn tick(missions: &[Value]) -> (Vec<Value>, Vec<Value>) {
        let (mut active, mut due) = (Vec::new(), Vec::new());
        for mission in missions {
            let weeks = nn(get(mission, "weeksRemaining"), MISSION_DURATION_WEEKS) - 1.0;
            let mut m = spread(mission);
            if weeks > 0.0 {
                m.insert("weeksRemaining", number(weeks));
                active.push(Value::from(m));
            } else {
                m.insert("weeksRemaining", json!(0));
                due.push(Value::from(m));
            }
        }
        (active, due)
    }

    /// `resolveScoutMission`: the mission's prospects as scouting reports.
    pub fn resolve(mission: &Value, id_counter: &Value, club: &Value) -> Value {
        let country = scout_country(get(mission, "country"));
        let (count, quality, _) = quote(num(get(mission, "budget")), get(mission, "country"));
        let total_quality = clamp(quality + scouting_prospect_quality_bonus(club), 0.0, 18.0);
        let reveal = jsv::max(1.0, f64::from(reveal_level(club)));
        let positions: Vec<Value> = POSITIONS.iter().map(|p| Value::from_static(p)).collect();
        let own = items(get(mission, "positions"));
        let bias = items(get(country, "positionBias"));
        let brief: &[Value] = if !own.is_empty() {
            own
        } else if !bias.is_empty() {
            bias
        } else {
            &positions
        };
        let start = num(id_counter);
        let reports: Vec<Value> = (0..count as usize)
            .map(|i| {
                let position = if brief.is_empty() { pick(&positions) } else { pick(brief) }.cloned().unwrap_or_else(jsv::undefined);
                let options = json!({ "position": position, "qualityBonus": number(total_quality), "scoutedLevel": number(reveal) });
                let player = random_player(number(start + i as f64), 15.0, 20.0, true, &options);
                let asking = jsv::max(20000.0, jsv::round(market_value(&player) * 0.9));
                let grade = jsv::min(99.0, (num(get(&player, "potential")) * 0.65 + num(get(&player, "skill")) * 0.35).floor());
                let mut p = spread(&player);
                p.insert("askingPrice", number(asking));
                p.insert("scoutGrade", number(grade));
                p.insert("watched", json!(3)); // a month of focused scouting
                p.insert("scoutCountry", get(country, "name").clone());
                p.insert("fromScoutMission", json!(true));
                Value::from(p)
            })
            .collect();
        let names = reports
            .iter()
            .map(|p| to_str(get(p, "name")))
            .collect::<Vec<_>>()
            .join(", ");
        let n = reports.len();
        let plural = if n == 1 { "" } else { "s" };
        let country_name = to_str(get(country, "name"));
        let summary = format!(
            "Your scouts in {country_name} filed their report: {n} prospect{plural} identified — {names}. They're on your Scouting shortlist."
        );
        let mut out = Map::new();
        out.insert("reports", Value::from(reports));
        out.insert("nextId", number(start + count));
        out.insert("countryName", get(country, "name").clone());
        out.insert("summary", Value::from(summary));
        Value::from(out)
    }
}

/// Port of `scoutCountry` (`src/logic/scoutingMissions.js:34`).
pub fn scout_country(id: serde_json::Value) -> Result<serde_json::Value, String> {
    scout_country_impl(id.into()).map(serde_json::Value::from)
}

fn scout_country_impl(id: Value) -> Result<Value, String> {
    Ok(native::scout_country(&id).clone())
}

/// Port of `scoutCountryName` (`src/logic/scoutingMissions.js:35`).
pub fn scout_country_name(id: serde_json::Value) -> Result<serde_json::Value, String> {
    scout_country_name_impl(id.into()).map(serde_json::Value::from)
}

fn scout_country_name_impl(id: Value) -> Result<Value, String> {
    Ok(get(native::scout_country(&id), "name").clone())
}

/// Port of `scoutMissionQuote` (`src/logic/scoutingMissions.js:41`).
pub fn scout_mission_quote(
    budget: serde_json::Value,
    country_id: serde_json::Value,
) -> Result<serde_json::Value, String> {
    scout_mission_quote_impl(budget.into(), country_id.into()).map(serde_json::Value::from)
}

fn scout_mission_quote_impl(budget: Value, country_id: Value) -> Result<Value, String> {
    let (count, quality, label) = native::quote(num(&budget), &country_id);
    Ok(json!({ "count": number(count), "qualityBonus": number(quality), "qualityLabel": label }))
}

/// Port of `createScoutMission` (`src/logic/scoutingMissions.js:53`).
pub fn create_scout_mission(arg0: serde_json::Value) -> Result<serde_json::Value, String> {
    create_scout_mission_impl(arg0.into()).map(serde_json::Value::from)
}

fn create_scout_mission_impl(arg0: Value) -> Result<Value, String> {
    Ok(native::create(&arg0))
}

/// Port of `tickScoutMissions` (`src/logic/scoutingMissions.js:67`).
pub fn tick_scout_missions(
    missions: Option<serde_json::Value>,
) -> Result<serde_json::Value, String> {
    tick_scout_missions_impl(missions.map(Value::from)).map(serde_json::Value::from)
}

fn tick_scout_missions_impl(missions: Option<Value>) -> Result<Value, String> {
    let missions = missions.unwrap_or_else(|| json!([]));
    let (active, due) = native::tick(items(&missions));
    let mut out = Map::new();
    out.insert("active", Value::from(active));
    out.insert("due", Value::from(due));
    Ok(Value::from(out))
}

/// Port of `resolveScoutMission` (`src/logic/scoutingMissions.js:80`).
pub fn resolve_scout_mission(
    mission: serde_json::Value,
    arg1: Option<serde_json::Value>,
) -> Result<serde_json::Value, String> {
    resolve_scout_mission_impl(mission.into(), arg1.map(Value::from)).map(serde_json::Value::from)
}

fn resolve_scout_mission_impl(mission: Value, arg1: Option<Value>) -> Result<Value, String> {
    let opts = arg1.unwrap_or_else(|| json!({}));
    let club = get(&opts, "club");
    let club = if is_undefined(club) {
        json!({})
    } else {
        club.clone()
    };
    Ok(native::resolve(&mission, get(&opts, "idCounter"), &club))
}

#[cfg(test)]
mod tests {
    use super::native::*;
    use jsv::json;

    #[test]
    fn budgets_buy_more_in_cheaper_markets() {
        assert_eq!(quote(60000.0, &json!("ghana")), (6.0, 8.0, "Excellent"));
        assert_eq!(quote(0.0, &json!("nowhere")), (1.0, 2.0, "Modest"));
    }

    #[test]
    fn missions_come_due_after_four_weeks() {
        let (active, due) = tick(&[json!({ "weeksRemaining": 1 }), json!({})]);
        assert_eq!(due.len(), 1);
        assert_eq!(active[0]["weeksRemaining"], json!(3));
    }
}
