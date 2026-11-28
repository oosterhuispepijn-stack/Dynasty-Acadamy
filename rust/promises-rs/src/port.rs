//! The Rust port of `src/logic/promises.js`: academy promises (GDD #14). Keeping one raises a
//! prospect's attachment and trust; breaking one costs morale and loyalty and invites poaching.

#![forbid(unsafe_code)]

use engine::events::native::inbox_item;
use jsv::{Map, Value, json};
use jsv::{get, is_undefined, items, nn, nn_v, num, number, or, path, spread, to_str, truthy};
use std::sync::LazyLock;

/// `PROMISE_TYPES`.
static PROMISE_TYPES: LazyLock<Value> = LazyLock::new(|| {
    json!({
        "first-team-pathway": { "label": "First-Team Pathway", "short": "a clear route to the first team", "metric": "seniorApps", "targetApps": 1, "deadlineWeek": 30 },
        "more-opportunities": { "label": "More Opportunities", "short": "more game time", "metric": "seniorApps", "targetApps": 2, "deadlineWeek": 24 },
        "playing-time": { "label": "Regular Playing Time", "short": "regular senior minutes", "metric": "seniorApps", "targetApps": 6, "deadlineWeek": 30 },
        "loan-by-age": { "label": "Loan Move", "short": "a loan to get experience", "metric": "loan", "byAge": 18, "deadlineWeek": 30 },
        "contract-renewal": { "label": "Contract Renewal", "short": "a professional contract", "metric": "contract", "targetYears": 2, "deadlineWeek": 16 }
    })
});

/// `DEFAULT_PROMISE_DEADLINE_WEEK`.
pub const DEFAULT_PROMISE_DEADLINE_WEEK: f64 = 30.0;

fn config(kind: &Value) -> &'static Value {
    kind.as_str()
        .and_then(|t| PROMISE_TYPES.get(t))
        .unwrap_or(&Value::Null)
}

/// `Number.isInteger(v)`.
fn is_integer(v: &Value) -> bool {
    v.as_f64()
        .is_some_and(|n| n.is_finite() && n.fract() == 0.0)
}

fn clamp(value: f64, min: f64, max: f64) -> f64 {
    jsv::max(min, jsv::min(max, value))
}

/// Typed versions for the other engine crates.
pub mod native {
    use super::*;

    /// `promiseLabel`.
    pub fn label(kind: &Value) -> Value {
        let l = get(config(kind), "label");
        if truthy(l) {
            l.clone()
        } else {
            json!("Promise")
        }
    }

    /// `seniorAppsTotal`.
    pub fn senior_apps(player: &Value) -> f64 {
        or(path(player, &["careerStats", "appearances"]), 0.0)
            + or(path(player, &["stats", "appearances"]), 0.0)
    }

    /// `normalizePromise`: any stored shape (including legacy `deadlineSeasonWeek`) in the form
    /// the resolver understands. Non-objects come back as they are.
    pub fn normalize(promise: &Value, current_season: &Value) -> Value {
        if !promise.is_object() || is_undefined(promise) {
            return promise.clone();
        }
        let first = json!("first-team-pathway");
        let kind = jsv::or_v(get(promise, "type"), &first).clone();
        let cfg = config(&kind);
        let int_or = |k: &str, d: &Value| {
            if is_integer(get(promise, k)) {
                get(promise, k).clone()
            } else {
                d.clone()
            }
        };
        let made_season = int_or("madeSeason", current_season);
        let made_week = int_or("madeWeek", &json!(1));
        let default_deadline = nn_v(
            get(cfg, "deadlineWeek"),
            &json!(DEFAULT_PROMISE_DEADLINE_WEEK),
        )
        .clone();
        let deadline_week = if is_integer(get(promise, "deadlineWeek")) {
            get(promise, "deadlineWeek").clone()
        } else {
            int_or("deadlineSeasonWeek", &default_deadline)
        };
        // Legacy promises have no deadline season: anchor them to the current season.
        let anchor = number(jsv::max(num(&made_season), num(current_season)));
        let deadline_season = int_or("deadlineSeason", &anchor);
        let id = match get(promise, "id") {
            id if truthy(id) => id.clone(),
            _ => json!(format!(
                "{}-{}-{}",
                to_str(&kind),
                to_str(&made_season),
                to_str(&made_week)
            )),
        };
        let kept = get(promise, "kept");
        let kept = if kept.is_boolean() {
            kept.clone()
        } else {
            Value::Null
        };
        json!({
            "id": id, "type": kind, "madeSeason": made_season, "madeWeek": made_week,
            "deadlineSeason": deadline_season, "deadlineWeek": deadline_week,
            "baselineApps": int_or("baselineApps", &json!(0)), "kept": kept,
            "reminded": get(promise, "reminded") == &json!(true)
        })
    }

    /// `createPromise`.
    pub fn create(kind: &Value, opts: &Value) -> Value {
        let pick = |k: &str, d: Value| {
            let v = get(opts, k);
            if is_undefined(v) { d } else { v.clone() }
        };
        let season = pick("season", json!(1));
        let week = pick("week", json!(1));
        let player = pick("player", Value::Null);
        let overrides = pick("overrides", json!({}));
        let cfg = config(kind);
        let fallback = json!(DEFAULT_PROMISE_DEADLINE_WEEK);
        let deadline_week = nn_v(
            get(&overrides, "deadlineWeek"),
            nn_v(get(cfg, "deadlineWeek"), &fallback),
        )
        .clone();
        // Made after this season's deadline week, it rolls into next season.
        let deadline_season = if num(&week) < num(&deadline_week) {
            season.clone()
        } else {
            number(num(&season) + 1.0)
        };
        let random = (engine::rng::native::math_random() * 1e6).floor();
        let id = format!(
            "{}-{}-{}-{}",
            to_str(kind),
            to_str(&season),
            to_str(&week),
            jsv::number_to_string(random)
        );
        let baseline = if truthy(&player) {
            senior_apps(&player)
        } else {
            0.0
        };
        let mut out = Map::new();
        out.insert("id", json!(id));
        out.insert("type", kind.clone());
        out.insert("madeSeason", season);
        out.insert("madeWeek", week);
        out.insert("deadlineSeason", deadline_season);
        out.insert("deadlineWeek", deadline_week);
        out.insert("baselineApps", number(baseline));
        out.insert("kept", Value::Null);
        out.insert("reminded", json!(false));
        out.extend(spread(&overrides));
        Value::from(out)
    }

    fn condition_met(promise: &Value, player: &Value) -> bool {
        let cfg = config(get(promise, "type"));
        match get(cfg, "metric").as_str() {
            Some("seniorApps") => {
                senior_apps(player) - or(get(promise, "baselineApps"), 0.0)
                    >= or(get(cfg, "targetApps"), 1.0)
            }
            Some("loan") => truthy(get(player, "loanedTo")) || truthy(get(player, "hasBeenLoaned")),
            Some("contract") => {
                path(player, &["contract", "type"]) == "professional"
                    && or(path(player, &["contract", "years"]), 0.0)
                        >= or(get(cfg, "targetYears"), 2.0)
            }
            _ => false,
        }
    }

    /// `applyPromiseOutcome`.
    fn apply_outcome(player: &Value, kept: bool) -> Value {
        let loyalty = nn(path(player, &["personality", "loyalty"]), 10.0);
        let (attach, morale, trust, loyal) = if kept {
            (10.0, 6.0, 8.0, 1.0)
        } else {
            (-12.0, -10.0, -12.0, -2.0)
        };
        let mut out = spread(player);
        out.insert(
            "homegrownAttachment",
            number(clamp(
                nn(get(player, "homegrownAttachment"), 50.0) + attach,
                0.0,
                100.0,
            )),
        );
        out.insert(
            "morale",
            number(clamp(nn(get(player, "morale"), 75.0) + morale, 5.0, 100.0)),
        );
        out.insert(
            "familyTrust",
            number(clamp(
                nn(get(player, "familyTrust"), 60.0) + trust,
                0.0,
                100.0,
            )),
        );
        let mut personality = spread(get(player, "personality"));
        personality.insert("loyalty", number(clamp(loyalty + loyal, 1.0, 20.0)));
        out.insert("personality", Value::from(personality));
        if !kept {
            let agent = get(player, "agent");
            let agent = if truthy(agent) {
                let mut a = spread(agent);
                a.insert(
                    "relationship",
                    number(clamp(
                        nn(get(agent, "relationship"), 50.0) - 15.0,
                        0.0,
                        100.0,
                    )),
                );
                Value::from(a)
            } else {
                agent.clone()
            };
            out.insert("agent", agent);
        }
        Value::from(out)
    }

    /// What resolving one player's promises produced.
    #[derive(Default)]
    pub struct Outcome {
        pub inbox: Vec<Value>,
        pub alerts: Vec<Value>,
        pub resolved: Vec<Value>,
    }

    fn with_flag(promise: &Value, key: &'static str, value: bool) -> Value {
        let mut p = spread(promise);
        p.insert(key, json!(value));
        Value::from(p)
    }

    /// `processPlayer` inside `resolvePromises`.
    fn process_player(
        player: &Value,
        season: &Value,
        week: &Value,
        at_season_end: bool,
        out: &mut Outcome,
    ) -> Value {
        let raw_list = items(get(player, "promises"));
        if raw_list.is_empty() {
            return player.clone();
        }
        let mut changed = false;
        let mut updated = player.clone();
        let mut next = Vec::with_capacity(raw_list.len());
        for raw in raw_list {
            let promise = normalize(raw, season);
            if !get(&promise, "kept").is_null() {
                next.push(promise);
                continue;
            }
            let met = condition_met(&promise, &updated);
            let (ds, dw) = (
                get(&promise, "deadlineSeason"),
                get(&promise, "deadlineWeek"),
            );
            let passed = num(season) > num(ds) || (season == ds && num(week) >= num(dw));
            let label = to_str(&label(get(&promise, "type")));
            let name = |u: &Value| to_str(get(u, "name"));
            let kind = get(&promise, "type").clone();
            if met || passed || at_season_end {
                updated = apply_outcome(&updated, met);
                changed = true;
                let n = name(&updated);
                let (inbox_type, title, body) = if met {
                    (
                        "promise",
                        format!("Promise kept: {n}"),
                        format!(
                            "You delivered on your \"{label}\" promise to {n}. He and his family are delighted — attachment and loyalty have grown."
                        ),
                    )
                } else {
                    (
                        "poaching",
                        format!("Promise broken: {n}"),
                        format!(
                            "You failed to deliver your \"{label}\" promise to {n}. Morale, loyalty and family trust have dropped — rivals will sense the opening."
                        ),
                    )
                };
                out.inbox.push(inbox_item(
                    week.clone(),
                    season.clone(),
                    json!(inbox_type),
                    json!(title),
                    json!(body),
                    &json!({}),
                ));
                if !met {
                    out.alerts
                        .push(json!(format!("Broken promise to {n} ({label}).")));
                }
                out.resolved.push(json!({ "playerId": get(&updated, "id"), "name": get(&updated, "name"), "type": kind, "kept": met }));
                next.push(with_flag(&promise, "kept", met));
                continue;
            }
            // Pending: remind once when the deadline is 1-3 weeks away.
            if get(&promise, "reminded") != &json!(true) && !at_season_end {
                let weeks_left = (num(ds) - num(season)) * 34.0 + (num(dw) - num(week));
                if weeks_left <= 3.0 && weeks_left > 0.0 {
                    let n = name(&updated);
                    let plural = if weeks_left == 1.0 { "" } else { "s" };
                    let body = format!(
                        "Your \"{label}\" promise to {n} is due in {} week{plural}. Deliver on it or face the fallout.",
                        jsv::number_to_string(weeks_left)
                    );
                    out.inbox.push(inbox_item(
                        week.clone(),
                        season.clone(),
                        json!("promise"),
                        json!(format!("Promise deadline near: {n}")),
                        json!(body),
                        &json!({}),
                    ));
                    changed = true;
                    next.push(with_flag(&promise, "reminded", true));
                    continue;
                }
            }
            next.push(promise);
        }
        let mut result = spread(if changed { &updated } else { player });
        // Unchanged players still store the normalized shapes; normalizing returns a new object
        // for every object promise, so only lists of non-objects stay as they were.
        if !changed && !raw_list.iter().any(|p| p.is_object() && !is_undefined(p)) {
            return player.clone();
        }
        result.insert("promises", Value::from(next));
        Value::from(result)
    }

    /// `resolvePromises`: keeps or breaks every due promise; returns the updated club, inbox
    /// items, alerts and what was resolved.
    pub fn resolve(
        club: &Value,
        season: &Value,
        week: &Value,
        at_season_end: bool,
    ) -> (Value, Outcome) {
        let mut out = Outcome::default();
        let squad: Vec<Value> = items(get(club, "squad"))
            .iter()
            .map(|p| process_player(p, season, week, at_season_end, &mut out))
            .collect();
        let academy: Vec<Value> = items(get(club, "academy"))
            .iter()
            .map(|p| process_player(p, season, week, at_season_end, &mut out))
            .collect();
        let mut c = spread(club);
        c.insert("squad", Value::from(squad));
        c.insert("academy", Value::from(academy));
        (Value::from(c), out)
    }

    /// `activePromises`: the player's pending promises, normalized.
    pub fn active(player: &Value) -> Vec<Value> {
        items(get(player, "promises"))
            .iter()
            .map(|p| normalize(p, &json!(1)))
            .filter(|p| get(p, "kept").is_null())
            .collect()
    }
}

/// Port of `promiseLabel` (`src/logic/promises.js:54`).
pub fn promise_label(r#type: serde_json::Value) -> Result<serde_json::Value, String> {
    promise_label_impl(r#type.into()).map(serde_json::Value::from)
}

fn promise_label_impl(r#type: Value) -> Result<Value, String> {
    Ok(native::label(&r#type))
}

/// Port of `normalizePromise` (`src/logic/promises.js:61`).
pub fn normalize_promise(
    promise: serde_json::Value,
    arg1: Option<serde_json::Value>,
) -> Result<serde_json::Value, String> {
    normalize_promise_impl(promise.into(), arg1.map(Value::from)).map(serde_json::Value::from)
}

fn normalize_promise_impl(promise: Value, arg1: Option<Value>) -> Result<Value, String> {
    let opts = arg1.unwrap_or_else(|| json!({}));
    let current = get(&opts, "currentSeason");
    let current = if is_undefined(current) {
        json!(1)
    } else {
        current.clone()
    };
    Ok(native::normalize(&promise, &current))
}

/// Port of `createPromise` (`src/logic/promises.js:92`).
pub fn create_promise(
    r#type: serde_json::Value,
    arg1: Option<serde_json::Value>,
) -> Result<serde_json::Value, String> {
    create_promise_impl(r#type.into(), arg1.map(Value::from)).map(serde_json::Value::from)
}

fn create_promise_impl(r#type: Value, arg1: Option<Value>) -> Result<Value, String> {
    Ok(native::create(&r#type, &arg1.unwrap_or_else(|| json!({}))))
}

/// Port of `resolvePromises` (`src/logic/promises.js:162`).
pub fn resolve_promises(arg0: serde_json::Value) -> Result<serde_json::Value, String> {
    resolve_promises_impl(arg0.into()).map(serde_json::Value::from)
}

fn resolve_promises_impl(arg0: Value) -> Result<Value, String> {
    let at_end = truthy(get(&arg0, "atSeasonEnd"));
    let (club, out) = native::resolve(
        get(&arg0, "club"),
        get(&arg0, "season"),
        get(&arg0, "week"),
        at_end,
    );
    Ok(json!({ "club": club, "inbox": out.inbox, "alerts": out.alerts, "resolved": out.resolved }))
}

/// Port of `activePromises` (`src/logic/promises.js:223`).
pub fn active_promises(player: serde_json::Value) -> Result<serde_json::Value, String> {
    active_promises_impl(player.into()).map(serde_json::Value::from)
}

fn active_promises_impl(player: Value) -> Result<Value, String> {
    Ok(Value::from(native::active(&player)))
}

#[cfg(test)]
mod tests {
    use super::native::*;
    use jsv::json;

    #[test]
    fn legacy_promises_normalize_to_the_current_season() {
        let p = normalize(
            &json!({ "type": "loan-by-age", "deadlineSeasonWeek": 12 }),
            &json!(3),
        );
        assert_eq!(p["deadlineSeason"], json!(3));
        assert_eq!(p["deadlineWeek"], json!(12));
        assert_eq!(p["id"], json!("loan-by-age-3-1"));
        assert_eq!(p["kept"], json!(null));
    }

    #[test]
    fn late_promises_roll_into_next_season() {
        let p = create(
            &json!("contract-renewal"),
            &json!({ "season": 2, "week": 20 }),
        );
        assert_eq!(p["deadlineSeason"], json!(3));
    }

    #[test]
    fn a_met_promise_is_kept_and_reported() {
        let player = json!({ "id": 1, "name": "A", "stats": { "appearances": 1 }, "promises": [{ "type": "first-team-pathway", "deadlineSeason": 1, "deadlineWeek": 30 }] });
        let (club, out) = resolve(&json!({ "squad": [player] }), &json!(1), &json!(5), false);
        assert_eq!(club["squad"][0]["promises"][0]["kept"], json!(true));
        assert_eq!(out.resolved.len(), 1);
    }
}
