//! The Rust port of `src/logic/staff.js`: staff members, their ratings, traits and what they
//! add to the club's systems (GDD #24).

#![forbid(unsafe_code)]

#[path = "port/pinned.rs"]
mod pinned;

/// The original's data tables, generated from the JS (`rust/tools/js-data.mjs`).
#[path = "port/data.rs"]
pub mod data;

use data::{
    DEFAULT_WEIGHTS, NEGATIVE_STAFF_TRAITS, POSITIVE_STAFF_TRAITS, ROLE_ATTRIBUTE_WEIGHTS,
    ROLE_TRAIT_TAGS, STAFF_ATTRIBUTES, STAFF_PERSONALITIES,
};
use engine::constants::STAFF_ROLES;
use engine::rng::native::{pick, rand_int};
use jsv::{get, items, nn_v, num, number, or, or_v, path, spread, truthy};
use serde_json::{Map, Value, json};
use std::cell::Cell;

thread_local! {
    /// `staffIdCounter`: module state, starting at 1.
    static STAFF_ID_COUNTER: Cell<u64> = const { Cell::new(1) };
}

/// Typed versions for the other engine crates.
pub mod native {
    use super::*;

    /// `clamp`: rounded into `min..=max`.
    pub fn clamp(value: f64, min: f64, max: f64) -> f64 {
        jsv::max(min, jsv::min(max, jsv::round(value)))
    }

    /// JS `Math.max(...values)` (`-Infinity` for none, NaN if any is NaN).
    fn max_of(values: impl IntoIterator<Item = f64>) -> f64 {
        values.into_iter().fold(f64::NEG_INFINITY, jsv::max)
    }

    fn role_weights(role: &Value) -> &'static Value {
        role.as_str()
            .and_then(|r| ROLE_ATTRIBUTE_WEIGHTS.get(r))
            .unwrap_or(&DEFAULT_WEIGHTS)
    }

    fn sum_modifiers(traits: &Value) -> f64 {
        items(traits)
            .iter()
            .fold(0.0, |sum, t| sum + or(get(t, "modifier"), 0.0))
    }

    /// `calculateStaffRating`.
    pub fn rating(staff: &Value) -> f64 {
        let attrs = get(staff, "attributes");
        let forty = json!(40);
        let fallback = or_v(get(staff, "skill"), &forty);
        let weighted = jsv::values(role_weights(get(staff, "role")))
            .zip(
                role_weights(get(staff, "role"))
                    .as_object()
                    .into_iter()
                    .flat_map(|o| o.keys()),
            )
            .fold(0.0, |sum, (weight, key)| {
                sum + num(or_v(get(attrs, key), fallback)) * num(weight)
            });
        let positive = sum_modifiers(get(staff, "positiveTraits"));
        let negative = sum_modifiers(get(staff, "negativeTraits"));
        let personality = get(staff, "personality");
        let mentality = (or(get(personality, "professionalism"), 50.0) - 50.0) * 0.04
            + (or(get(personality, "ambition"), 50.0) - 50.0) * 0.02;
        clamp(weighted + positive + negative + mentality, 1.0, 99.0)
    }

    /// `pickTraits`: up to `count` different traits the role can use.
    fn pick_traits(pool: &Value, count: f64, role: &Value) -> Vec<Value> {
        let default_tags = json!(["rating-only", "wage"]);
        let allowed = role
            .as_str()
            .and_then(|r| ROLE_TRAIT_TAGS.get(r))
            .unwrap_or(&default_tags);
        let allowed = items(allowed);
        let mut available: Vec<&Value> = items(pool)
            .iter()
            .filter(|t| allowed.contains(get(t, "tag")))
            .collect();
        let mut traits = Vec::new();
        let mut i = 0.0;
        while i < count && !available.is_empty() {
            let Some(&trait_) = pick(&available) else {
                break;
            };
            traits.push(trait_.clone());
            if let Some(at) = available
                .iter()
                .position(|t| get(t, "id") == get(trait_, "id"))
            {
                available.remove(at);
            }
            i += 1.0;
        }
        traits
    }

    /// `staffFitForClub`: a 1-99 score and a verdict.
    pub fn fit_for_club(staff: &Value, club: &Value) -> (f64, &'static str) {
        let rating_v = get(staff, "rating");
        let rating = if jsv::is_nullish(rating_v) {
            super::native::rating(staff)
        } else {
            num(rating_v)
        };
        let wage_pressure =
            if or(get(staff, "wage"), 0.0) > jsv::max(1.0, or(get(club, "balance"), 0.0) * 0.01) {
                -6.0
            } else {
                0.0
            };
        let ambition = or(path(staff, &["personality", "ambition"]), 50.0);
        let ambition_risk = if ambition > or(get(club, "reputation"), 50.0) + 20.0 {
            -5.0
        } else {
            0.0
        };
        let loyalty_bonus = if or(path(staff, &["personality", "loyalty"]), 50.0) >= 75.0 {
            3.0
        } else {
            0.0
        };
        let academy_role = matches!(
            get(staff, "role").as_str(),
            Some("headOfYouth" | "youthScout" | "mentor")
        );
        let academy_bonus = if academy_role {
            jsv::round((or(path(club, &["dna", "academyFocus"]), 50.0) - 50.0) / 20.0)
        } else {
            0.0
        };
        let score = clamp(
            rating + wage_pressure + ambition_risk + loyalty_bonus + academy_bonus,
            1.0,
            99.0,
        );
        let verdict = match score {
            s if s >= 82.0 => "Elite fit",
            s if s >= 70.0 => "Strong fit",
            s if s >= 58.0 => "Useful fit",
            s if s < 45.0 => "Risky hire",
            _ => "Depth option",
        };
        (score, verdict)
    }

    /// `createStaffMember`.
    pub fn create(role: &Value, quality_min: f64, quality_max: f64) -> Value {
        let base = rand_int(quality_min, quality_max);
        let mut attributes = Map::new();
        for key in STAFF_ATTRIBUTES
            .as_object()
            .into_iter()
            .flat_map(|o| o.keys())
        {
            attributes.insert(
                key.clone(),
                number(clamp(base + rand_int(-18.0, 18.0), 1.0, 99.0)),
            );
        }
        let keys: Vec<&String> = STAFF_PERSONALITIES
            .as_object()
            .map(|o| o.keys().collect())
            .unwrap_or_default();
        let template = pick(&keys).map_or(&Value::Null, |k| &STAFF_PERSONALITIES[k.as_str()]);
        let t = |k: &str| num(get(template, k));
        let mut personality = Map::new();
        personality.insert("type".into(), get(template, "name").clone());
        personality.insert(
            "ambition".into(),
            number(clamp(t("ambition") + rand_int(-12.0, 12.0), 1.0, 99.0)),
        );
        personality.insert(
            "loyalty".into(),
            number(clamp(t("loyalty") + rand_int(-12.0, 12.0), 1.0, 99.0)),
        );
        personality.insert(
            "professionalism".into(),
            number(clamp(base + rand_int(-16.0, 16.0), 1.0, 99.0)),
        );
        personality.insert(
            "pressureHandling".into(),
            number(clamp(t("pressure") + rand_int(-14.0, 14.0), 1.0, 99.0)),
        );
        personality.insert(
            "adaptability".into(),
            number(clamp(base + rand_int(-20.0, 20.0), 1.0, 99.0)),
        );
        let positive_count = rand_int(1.0, 2.0);
        let positive = pick_traits(&POSITIVE_STAFF_TRAITS, positive_count, role);
        let negative_count = rand_int(0.0, 2.0);
        let negative = pick_traits(&NEGATIVE_STAFF_TRAITS, negative_count, role);
        let wage_multiplier = if negative.iter().any(|t| get(t, "tag") == "wage") {
            1.25
        } else {
            1.0
        };
        let (attributes, personality) = (Value::Object(attributes), Value::Object(personality));
        let draft = json!({ "role": role, "attributes": attributes, "personality": personality, "positiveTraits": positive, "negativeTraits": negative });
        let rating = super::native::rating(&draft);
        let counter = STAFF_ID_COUNTER.with(|c| {
            let n = c.get();
            c.set(n + 1);
            n
        });
        let id = format!(
            "staff-{}-{counter}",
            jsv::number_to_string(pinned::now_ms())
        );
        let name = engine::player::native::random_name();
        let role_name = role
            .as_str()
            .and_then(|r| STAFF_ROLES.get(r))
            .map_or(&*jsv::UNDEFINED, |r| get(r, "name"));
        let role_name = or_v(role_name, role).clone();
        let wage = jsv::round((rating * 85.0 + rand_int(0.0, 1800.0)) * wage_multiplier);
        let age = rand_int(30.0, 62.0);
        let reputation = clamp(rating + rand_int(-12.0, 12.0), 1.0, 99.0);
        json!({
            "id": id, "name": name, "role": role, "roleName": role_name, "skill": number(rating),
            "rating": number(rating), "attributes": attributes, "personality": personality,
            "ambition": get(&personality, "ambition"), "positiveTraits": positive,
            "negativeTraits": negative, "wage": number(wage), "age": number(age),
            "reputation": number(reputation)
        })
    }

    /// `migrateStaffMember`: old saves upgraded to the full staff model.
    pub fn migrate(staff: &Value) -> Value {
        if !truthy(staff) {
            return staff.clone();
        }
        let fifty = json!(50);
        let base = or_v(get(staff, "skill"), or_v(get(staff, "rating"), &fifty)).clone();
        let attributes = match get(staff, "attributes") {
            a if truthy(a) => a.clone(),
            _ => {
                let b = num(&base);
                let mut a = Map::new();
                for (key, delta) in [
                    ("coaching", 4.0),
                    ("youthDevelopment", 0.0),
                    ("tacticalKnowledge", -2.0),
                    ("motivation", 1.0),
                    ("discipline", -1.0),
                    ("judgingAbility", -3.0),
                    ("judgingPotential", -2.0),
                    ("negotiation", -5.0),
                    ("sportsScience", -4.0),
                    ("manManagement", 2.0),
                ] {
                    a.insert(key.into(), number(clamp(b + delta, 1.0, 99.0)));
                }
                Value::Object(a)
            }
        };
        let personality = match get(staff, "personality") {
            p if truthy(p) => p.clone(),
            _ => {
                let ambition = nn_v(get(staff, "ambition"), &json!(55)).clone();
                json!({ "type": "Professional", "ambition": ambition, "loyalty": 60, "professionalism": base, "pressureHandling": 60, "adaptability": 55 })
            }
        };
        let role = get(staff, "role");
        let role_table = role
            .as_str()
            .and_then(|r| STAFF_ROLES.get(r))
            .map_or(&*jsv::UNDEFINED, |r| get(r, "name"));
        let role_name = or_v(get(staff, "roleName"), or_v(role_table, role)).clone();
        let empty = json!([]);
        let mut migrated = spread(staff);
        migrated.insert("roleName".into(), role_name);
        migrated.insert("attributes".into(), attributes);
        let ambition = get(&personality, "ambition").clone();
        migrated.insert("personality".into(), personality);
        migrated.insert("ambition".into(), ambition);
        migrated.insert(
            "positiveTraits".into(),
            or_v(get(staff, "positiveTraits"), &empty).clone(),
        );
        migrated.insert(
            "negativeTraits".into(),
            or_v(get(staff, "negativeTraits"), &empty).clone(),
        );
        migrated.insert(
            "reputation".into(),
            or_v(get(staff, "reputation"), &base).clone(),
        );
        let migrated = Value::Object(migrated);
        let rating_v = get(staff, "rating");
        let rating = if truthy(rating_v) {
            rating_v.clone()
        } else {
            number(super::native::rating(&migrated))
        };
        let mut out = spread(&migrated);
        out.insert("rating".into(), rating.clone());
        out.insert("skill".into(), rating);
        Value::Object(out)
    }

    /// `allClubStaff`: the hired list plus the legacy one-per-role slots, migrated.
    fn all_club_staff(club: &Value) -> Vec<Value> {
        let mut all: Vec<Value> = items(get(club, "staffList")).iter().map(migrate).collect();
        for (role, s) in get(club, "staff").as_object().into_iter().flatten() {
            if truthy(s) && truthy(get(s, "name")) {
                let mut with_role = spread(s);
                with_role.insert("role".into(), json!(role));
                all.push(migrate(&Value::Object(with_role)));
            }
        }
        all
    }

    /// `staffSystemAbility`: the best staff member in the role, weighted by the attributes the
    /// system uses.
    pub fn system_ability(club: &Value, role: &Value, attributes: &[Value]) -> f64 {
        let candidates: Vec<Value> = all_club_staff(club)
            .into_iter()
            .filter(|s| get(s, "role") == role)
            .collect();
        if candidates.is_empty() {
            return 0.0;
        }
        max_of(candidates.iter().map(|staff| {
            let rating_v = get(staff, "rating");
            let rating = if jsv::is_nullish(rating_v) {
                super::native::rating(staff)
            } else {
                num(rating_v)
            };
            if attributes.is_empty() {
                return rating;
            }
            let sum = attributes.iter().fold(0.0, |sum, key| {
                let v = key
                    .as_str()
                    .map_or(&*jsv::UNDEFINED, |k| path(staff, &["attributes", k]));
                sum + if jsv::is_nullish(v) { rating } else { num(v) }
            });
            clamp(
                rating * 0.45 + (sum / attributes.len() as f64) * 0.55,
                0.0,
                99.0,
            )
        }))
    }

    /// `staffTraitBonus`: the summed modifiers of `tag` traits held by staff in the roles.
    pub fn trait_bonus(club: &Value, roles: &Value, tag: &Value) -> f64 {
        let role_list: Vec<Value> = match roles {
            Value::Array(list) => list.clone(),
            other => vec![other.clone()],
        };
        all_club_staff(club)
            .iter()
            .filter(|s| role_list.contains(get(s, "role")))
            .fold(0.0, |sum, s| {
                let traits = items(get(s, "positiveTraits"))
                    .iter()
                    .chain(items(get(s, "negativeTraits")));
                sum + traits
                    .filter(|t| get(t, "tag") == tag)
                    .fold(0.0, |ts, t| ts + or(get(t, "modifier"), 0.0))
            })
    }

    /// `staffSkill`: the best rating in the role, 0 without one.
    pub fn skill(club: &Value, role: &Value) -> f64 {
        let from_list = items(get(club, "staffList"))
            .iter()
            .filter(|s| get(s, "role") == role)
            .map(migrate);
        let list_best = from_list.map(|s| num(nn_v(get(&s, "rating"), get(&s, "skill"))));
        let legacy = role
            .as_str()
            .map_or(&*jsv::UNDEFINED, |r| path(club, &["staff", r]));
        let legacy_value = if truthy(legacy) {
            let mut with_role = spread(legacy);
            with_role.insert("role".into(), role.clone());
            let migrated = migrate(&Value::Object(with_role));
            let zero = json!(0);
            num(or_v(
                get(&migrated, "rating"),
                or_v(get(legacy, "skill"), &zero),
            ))
        } else {
            0.0
        };
        max_of(
            std::iter::once(0.0)
                .chain(list_best)
                .chain(std::iter::once(legacy_value)),
        )
    }

    /// `developStaff`: one in forty staff improve an attribute each week.
    pub fn develop(staff_list: &Value) -> Vec<Value> {
        items(staff_list)
            .iter()
            .map(|staff| {
                let s = migrate(staff);
                if rand_int(1.0, 40.0) != 1.0 || num(get(&s, "rating")) >= 95.0 {
                    return s;
                }
                let keys: Vec<&String> = role_weights(get(&s, "role"))
                    .as_object()
                    .map(|o| o.keys().collect())
                    .unwrap_or_default();
                let key = pick(&keys).map_or_else(String::new, |k| (*k).clone());
                let current = or_v(path(&s, &["attributes", &key]), get(&s, "rating"));
                let mut attributes = spread(get(&s, "attributes"));
                attributes.insert(key, number(clamp(num(current) + 1.0, 1.0, 99.0)));
                let mut updated = spread(&s);
                updated.insert("attributes".into(), Value::Object(attributes));
                let updated = Value::Object(updated);
                let rating = number(super::native::rating(&updated));
                let mut out = spread(&updated);
                out.insert("rating".into(), rating.clone());
                out.insert("skill".into(), rating);
                Value::Object(out)
            })
            .collect()
    }

    /// `scoutRevealLevel` (GDD #9): 0-3, from analysts, scouts, traits and the data hub.
    pub fn reveal_level(club: &Value) -> u8 {
        let analyst = system_ability(
            club,
            &json!("talentAnalyst"),
            &[
                json!("judgingAbility"),
                json!("judgingPotential"),
                json!("tacticalKnowledge"),
            ],
        );
        let scout = system_ability(
            club,
            &json!("youthScout"),
            &[json!("judgingAbility"), json!("judgingPotential")],
        );
        let trait_bonus = trait_bonus(
            club,
            &json!(["talentAnalyst", "youthScout"]),
            &json!("scoutReveal"),
        ) * 2.0;
        let data_hub = jsv::max(0.0, or(path(club, &["facilities", "dataHub"]), 1.0) - 1.0) * 5.0;
        let best = jsv::max(analyst, scout) + trait_bonus + data_hub;
        match best {
            b if b >= 75.0 => 3,
            b if b >= 55.0 => 2,
            b if b >= 30.0 => 1,
            _ => 0,
        }
    }
}

/// Port of `calculateStaffRating` (`src/logic/staff.js:132`).
pub fn calculate_staff_rating(staff: Value) -> Result<Value, String> {
    Ok(number(native::rating(&staff)))
}

/// Port of `staffFitForClub` (`src/logic/staff.js:155`).
pub fn staff_fit_for_club(staff: Value, club: Value) -> Result<Value, String> {
    let (score, verdict) = native::fit_for_club(&staff, &club);
    Ok(json!({ "score": number(score), "verdict": verdict }))
}

/// Port of `createStaffMember` (`src/logic/staff.js:173`).
pub fn create_staff_member(
    role: Value,
    quality_min: Option<f64>,
    quality_max: Option<f64>,
) -> Result<Value, String> {
    Ok(native::create(
        &role,
        quality_min.unwrap_or(30.0),
        quality_max.unwrap_or(85.0),
    ))
}

/// Port of `generateStaffMarket` (`src/logic/staff.js:211`): a rolling market (GDD #24).
pub fn generate_staff_market(count: Option<f64>) -> Result<Value, String> {
    let roles: Vec<&String> = STAFF_ROLES
        .as_object()
        .map(|o| o.keys().collect())
        .unwrap_or_default();
    let count = count.unwrap_or(8.0).max(0.0) as usize;
    let market = (0..count).map(|_| {
        let role = pick(&roles).map_or_else(jsv::undefined, |r| json!(r));
        native::create(&role, 30.0, 85.0)
    });
    Ok(Value::Array(market.collect()))
}

/// Port of `staffSystemAbility` (`src/logic/staff.js:225`).
pub fn staff_system_ability(
    club: Value,
    role: Value,
    attributes: Option<Value>,
) -> Result<Value, String> {
    let attributes = attributes.unwrap_or_else(|| json!([]));
    Ok(number(native::system_ability(
        &club,
        &role,
        items(&attributes),
    )))
}

/// Port of `staffTraitBonus` (`src/logic/staff.js:242`).
pub fn staff_trait_bonus(club: Value, roles: Value, tag: Value) -> Result<Value, String> {
    Ok(number(native::trait_bonus(&club, &roles, &tag)))
}

/// Port of `staffSkill` (`src/logic/staff.js:253`).
pub fn staff_skill(club: Value, role: Value) -> Result<Value, String> {
    Ok(number(native::skill(&club, &role)))
}

/// Port of `hasStaff` (`src/logic/staff.js:264`).
pub fn has_staff(club: Value, role: Value) -> Result<Value, String> {
    Ok(json!(native::skill(&club, &role) > 0.0))
}

/// Port of `developStaff` (`src/logic/staff.js:269`).
pub fn develop_staff(staff_list: Value) -> Result<Value, String> {
    Ok(Value::Array(native::develop(&staff_list)))
}

/// Port of `migrateStaffMember` (`src/logic/staff.js:283`).
pub fn migrate_staff_member(staff: Value) -> Result<Value, String> {
    Ok(native::migrate(&staff))
}

/// Port of `scoutRevealLevel` (`src/logic/staff.js:310`).
pub fn scout_reveal_level(club: Value) -> Result<Value, String> {
    Ok(json!(native::reveal_level(&club)))
}

#[cfg(test)]
mod tests {
    use super::native::*;
    use serde_json::json;

    #[test]
    fn rating_uses_role_weights_traits_and_mentality() {
        let staff = json!({ "role": "coach", "skill": 60, "positiveTraits": [{ "modifier": 4 }], "personality": { "professionalism": 75 } });
        assert_eq!(rating(&staff), 65.0);
    }

    #[test]
    fn migration_fills_the_model() {
        let out = migrate(&json!({ "name": "A", "role": "coach", "skill": 70 }));
        assert_eq!(out["roleName"], json!("First-Team Coach"));
        assert_eq!(out["attributes"]["coaching"], json!(74));
        assert_eq!(out["ambition"], json!(55));
    }

    #[test]
    fn skill_takes_the_best_in_role() {
        let club = json!({ "staffList": [{ "role": "coach", "rating": 61 }], "staff": { "coach": { "name": "B", "skill": 72 } } });
        // The legacy slot is re-rated from its derived attributes, as the original does (74).
        assert_eq!(skill(&club, &json!("coach")), 74.0);
        assert_eq!(skill(&club, &json!("mentor")), 0.0);
    }
}
