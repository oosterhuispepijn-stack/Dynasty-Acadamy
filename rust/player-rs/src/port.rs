//! The Rust port of `src/logic/player.js`: the player model, ratings, generation, development
//! and save migration.
//!
//! Players are plain JS objects (`serde_json::Value` maps in insertion order), built field by
//! field in the original's order so saves and recordings keep their key order (ADR-005). Every
//! random draw happens in the original's order, through `engine::rng`.

#![forbid(unsafe_code)]

use engine::constants::{CAREER_GOALS, DECISION_PROFILES, DNA_TYPES, STORY_ARCHETYPES};
use engine::rng::native::{chance, pick, rand, rand_int};
use jsv::{Map, Value, json};
use jsv::{
    get, is_nullish, is_undefined, items, nn, nn_v, num, number, or, or_v, path, round, spread,
    truthy,
};
use std::cell::RefCell;
use std::collections::HashMap;
use std::rc::Rc;

/// `POSITION_GROUPS`.
const POSITION_GROUPS: [(&str, &str); 18] = [
    ("GK", "GK"),
    ("RB", "DEF"),
    ("CB", "DEF"),
    ("LB", "DEF"),
    ("RWB", "DEF"),
    ("LWB", "DEF"),
    ("CDM", "MID"),
    ("CM", "MID"),
    ("CAM", "MID"),
    ("RM", "MID"),
    ("LM", "MID"),
    ("RW", "FWD"),
    ("LW", "FWD"),
    ("CF", "FWD"),
    ("ST", "FWD"),
    ("DEF", "DEF"),
    ("MID", "MID"),
    ("FWD", "FWD"),
];

/// `positions`: the detailed positions.
pub const POSITIONS: [&str; 15] = [
    "GK", "RB", "CB", "LB", "RWB", "LWB", "CDM", "CM", "CAM", "RM", "LM", "RW", "LW", "CF", "ST",
];

/// `POSITION_COMPATIBILITY`: who can play in a slot.
const POSITION_COMPATIBILITY: [(&str, &[&str]); 15] = [
    ("GK", &["GK"]),
    ("RB", &["RB", "RWB", "CB", "LB"]),
    ("CB", &["CB", "RB", "LB", "CDM"]),
    ("LB", &["LB", "LWB", "CB", "RB"]),
    ("RWB", &["RWB", "RB", "RM", "RW"]),
    ("LWB", &["LWB", "LB", "LM", "LW"]),
    ("CDM", &["CDM", "CM", "CB"]),
    ("CM", &["CM", "CDM", "CAM", "RM", "LM"]),
    ("CAM", &["CAM", "CM", "CF"]),
    ("RM", &["RM", "RW", "CM", "RWB"]),
    ("LM", &["LM", "LW", "CM", "LWB"]),
    ("RW", &["RW", "RM", "LW", "CF", "ST"]),
    ("LW", &["LW", "LM", "RW", "CF", "ST"]),
    ("CF", &["CF", "ST", "CAM", "RW", "LW"]),
    ("ST", &["ST", "CF", "RW", "LW"]),
];

/// `attributeNames`: the core attributes that drive the rating.
pub const ATTRIBUTE_NAMES: [&str; 8] = [
    "pace",
    "shooting",
    "passing",
    "dribbling",
    "defending",
    "physical",
    "goalkeeping",
    "mentality",
];

/// `extendedAttributeNames`, each with the core attribute it is derived from.
pub const EXTENDED_ATTRIBUTES: [(&str, &str); 9] = [
    ("ballControl", "dribbling"),
    ("crossing", "passing"),
    ("stamina", "physical"),
    ("strength", "physical"),
    ("agility", "pace"),
    ("decisions", "mentality"),
    ("concentration", "mentality"),
    ("bravery", "mentality"),
    ("teamwork", "mentality"),
];

type Weights = [(&'static str, f64)];

/// Normalised weights per position, cached.
type WeightCache = HashMap<String, Rc<Vec<(&'static str, f64)>>>;

/// `ratingWeights` by position group.
fn rating_weights(group: &str) -> &'static Weights {
    match group {
        "GK" => &[
            ("goalkeeping", 0.42),
            ("mentality", 0.18),
            ("physical", 0.14),
            ("passing", 0.1),
            ("defending", 0.08),
            ("pace", 0.04),
            ("dribbling", 0.02),
            ("shooting", 0.02),
        ],
        "DEF" => &[
            ("defending", 0.32),
            ("physical", 0.2),
            ("pace", 0.14),
            ("mentality", 0.12),
            ("passing", 0.1),
            ("dribbling", 0.06),
            ("shooting", 0.04),
            ("goalkeeping", 0.02),
        ],
        "FWD" => &[
            ("shooting", 0.3),
            ("pace", 0.18),
            ("dribbling", 0.17),
            ("mentality", 0.12),
            ("physical", 0.1),
            ("passing", 0.08),
            ("defending", 0.04),
            ("goalkeeping", 0.01),
        ],
        _ => &[
            ("passing", 0.25),
            ("mentality", 0.18),
            ("dribbling", 0.16),
            ("physical", 0.12),
            ("defending", 0.12),
            ("pace", 0.1),
            ("shooting", 0.06),
            ("goalkeeping", 0.01),
        ],
    }
}

/// `detailedRatingAdjustments` by detailed position.
fn detailed_adjustments(position: &str) -> &'static Weights {
    match position {
        "RB" | "LB" => &[
            ("pace", 0.03),
            ("crossing", 0.04),
            ("stamina", 0.03),
            ("defending", -0.03),
            ("physical", -0.02),
        ],
        "RWB" | "LWB" => &[
            ("pace", 0.05),
            ("crossing", 0.05),
            ("stamina", 0.04),
            ("defending", -0.06),
            ("shooting", -0.02),
        ],
        "CB" => &[
            ("defending", 0.06),
            ("strength", 0.04),
            ("concentration", 0.03),
            ("pace", -0.04),
            ("dribbling", -0.03),
        ],
        "CDM" => &[
            ("defending", 0.05),
            ("stamina", 0.03),
            ("teamwork", 0.03),
            ("shooting", -0.04),
            ("dribbling", -0.02),
        ],
        "CM" => &[
            ("passing", 0.04),
            ("teamwork", 0.03),
            ("stamina", 0.03),
            ("shooting", -0.02),
        ],
        "CAM" => &[
            ("passing", 0.05),
            ("decisions", 0.04),
            ("dribbling", 0.04),
            ("defending", -0.05),
            ("physical", -0.02),
        ],
        "RM" | "LM" => &[
            ("pace", 0.04),
            ("crossing", 0.04),
            ("stamina", 0.03),
            ("defending", -0.03),
        ],
        "RW" | "LW" => &[
            ("pace", 0.05),
            ("dribbling", 0.05),
            ("crossing", 0.04),
            ("defending", -0.04),
        ],
        "CF" => &[
            ("passing", 0.04),
            ("decisions", 0.04),
            ("ballControl", 0.04),
            ("physical", -0.02),
        ],
        "ST" => &[
            ("shooting", 0.06),
            ("physical", 0.03),
            ("ballControl", 0.02),
            ("passing", -0.03),
        ],
        _ => &[],
    }
}

const FIRST_NAMES: [&str; 30] = [
    "John", "James", "Robert", "Michael", "William", "David", "Richard", "Joseph", "Thomas",
    "Charles", "Daniel", "Matthew", "Anthony", "Mark", "Donald", "Steven", "Paul", "Andrew",
    "Joshua", "Kenneth", "Luca", "Mateo", "Kofi", "Yusuf", "Sven", "Pablo", "Jamal", "Andrei",
    "Hugo", "Emil",
];
const LAST_NAMES: [&str; 30] = [
    "Smith",
    "Johnson",
    "Williams",
    "Brown",
    "Jones",
    "Garcia",
    "Miller",
    "Davis",
    "Rodriguez",
    "Martinez",
    "Hernandez",
    "Lopez",
    "Gonzalez",
    "Wilson",
    "Anderson",
    "Thomas",
    "Taylor",
    "Moore",
    "Jackson",
    "Martin",
    "Silva",
    "Costa",
    "Mensah",
    "Kovac",
    "Larsson",
    "Dubois",
    "Okafor",
    "Petrov",
    "Moreau",
    "Weber",
];
const AGENT_NAMES: [&str; 8] = [
    "Rico Vane",
    "Petra Malk",
    "Dario Fenn",
    "Sasha Reyes",
    "Milo Grand",
    "Vera Holt",
    "Jules Marek",
    "Nadia Krum",
];
const GENERIC_STORIES: [&str; 7] = [
    "Local talent from the academy.",
    "Discovered playing in a local park.",
    "Signed after a successful trial.",
    "Seeking to make a name for himself.",
    "A technical player with great vision.",
    "Found during an open trial day.",
    "Spotted by the Head of Youth scouting locally.",
];

/// Typed versions for the other engine crates and the UI.
pub mod native {
    use super::*;

    /// `isGoalkeeper`.
    pub fn is_goalkeeper(position: &Value) -> bool {
        normalize(position) == "GK"
    }

    /// `isDefender`.
    pub fn is_defender(position: &Value) -> bool {
        ["RB", "CB", "LB", "RWB", "LWB"].contains(&normalize(position))
    }

    /// `migratePlayer`: old saves upgraded to the full model.
    pub fn migrate(player: &Value) -> Value {
        super::migrate_player_impl(player.clone()).unwrap_or_else(|_| player.clone())
    }

    /// `classifyIntake`: `golden`, `strong` or `standard` (GDD #13).
    pub fn classify_intake(intake: &[Value]) -> Value {
        super::classify_intake_impl(Value::from(intake.to_vec())).unwrap_or_default()
    }

    /// `positionGroup` for a string position: `DEF`, `MID`, `FWD`, `GK`, an unknown string
    /// itself, or `MID` for none.
    pub fn group_of(position: &Value) -> Value {
        let known = position
            .as_str()
            .and_then(|p| POSITION_GROUPS.iter().find(|(k, _)| *k == p));
        match known {
            Some((_, g)) => json!(g),
            None if truthy(position) => position.clone(),
            None => json!("MID"),
        }
    }

    /// `normalizeDetailedPosition`.
    pub fn normalize(position: &Value) -> &'static str {
        match position.as_str() {
            Some(p) => match POSITIONS.iter().find(|x| **x == p) {
                Some(found) => found,
                None if p == "DEF" => "CB",
                None if p == "FWD" => "ST",
                None => "CM",
            },
            None => "CM",
        }
    }

    /// `positionFitsSlot`.
    pub fn fits_slot(player_position: &Value, slot_position: &Value) -> bool {
        if player_position == slot_position
            && !player_position.is_object()
            && !player_position.is_array()
        {
            return true;
        }
        let compat = slot_position
            .as_str()
            .and_then(|s| POSITION_COMPATIBILITY.iter().find(|(k, _)| *k == s));
        match (compat, player_position.as_str()) {
            (Some((_, list)), Some(p)) => list.contains(&p),
            _ => false,
        }
    }

    /// `positionFitScore`: 3 natural, 2 compatible, 0 otherwise.
    pub fn fit_score(player_position: &Value, slot_position: &Value) -> f64 {
        let same = player_position == slot_position
            && !player_position.is_object()
            && !player_position.is_array();
        if same {
            3.0
        } else if fits_slot(player_position, slot_position) {
            2.0
        } else {
            0.0
        }
    }

    thread_local! {
        static WEIGHTS: RefCell<WeightCache> =
            RefCell::new(HashMap::new());
    }

    /// `weightsForPosition`: the group's weights with the detailed position's adjustments,
    /// normalised to sum to 1, in the original's key order. Pure, so computed once per position.
    pub fn weights(position: &Value) -> Rc<Vec<(&'static str, f64)>> {
        // Non-string positions weigh like `MID` (no group, no adjustments): cached under "\0".
        let key = position.as_str().unwrap_or("\0");
        if let Some(found) = WEIGHTS.with(|w| w.borrow().get(key).cloned()) {
            return found;
        }
        let group = group_of(position);
        let mut base: Vec<(&'static str, f64)> =
            rating_weights(group.as_str().unwrap_or("MID")).to_vec();
        for &(attribute, adjustment) in detailed_adjustments(position.as_str().unwrap_or_default())
        {
            match base.iter_mut().find(|(k, _)| *k == attribute) {
                Some(entry) => entry.1 = jsv::max(0.01, entry.1 + adjustment),
                None => base.push((attribute, jsv::max(0.01, 0.03 + adjustment))),
            }
        }
        let total = base.iter().fold(0.0, |sum, (_, v)| sum + v);
        let normalised = Rc::new(
            base.into_iter()
                .map(|(k, v)| (k, v / total))
                .collect::<Vec<_>>(),
        );
        WEIGHTS.with(|w| {
            w.borrow_mut()
                .insert(key.to_string(), Rc::clone(&normalised))
        });
        normalised
    }

    /// `clampRating`: rounded into 1-99.
    pub fn clamp_rating(value: f64) -> f64 {
        jsv::max(1.0, jsv::min(99.0, round(value)))
    }

    fn clamp01(value: f64, max: f64) -> f64 {
        jsv::max(0.0, jsv::min(max, round(value)))
    }

    /// `calculatePlayerRating`.
    pub fn rating(position: &Value, attributes: &Value) -> f64 {
        let weighted = weights(position)
            .iter()
            .fold(0.0, |sum, (attribute, weight)| {
                sum + or(get(attributes, attribute), 1.0) * weight
            });
        clamp_rating(weighted)
    }

    /// `withExtendedAttributes`: derives each missing extended attribute from its source.
    pub fn with_extended(attributes: &Value) -> Map {
        let mut complete = spread(attributes);
        for (name, source) in EXTENDED_ATTRIBUTES {
            let missing = complete.get(name).is_none_or(is_undefined);
            if missing {
                let base = or(complete.get(source).unwrap_or(&jsv::UNDEFINED), 50.0);
                complete.insert(name, number(clamp_rating(base + rand_int(-8.0, 8.0))));
            }
        }
        complete
    }

    /// `generateAttributes`.
    pub fn generate_attributes(position: &Value, base_rating: f64) -> Map {
        let weights = weights(position);
        let mut acc = Map::new();
        let names = ATTRIBUTE_NAMES
            .iter()
            .chain(EXTENDED_ATTRIBUTES.iter().map(|(n, _)| n));
        for attribute in names {
            let positional = weights
                .iter()
                .find(|(k, _)| k == attribute)
                .map_or(0.05, |(_, w)| *w);
            let bonus = round(positional * 30.0);
            let spread = rand_int(-12.0, 12.0);
            acc.insert(
                *attribute,
                number(clamp_rating(base_rating + bonus + spread)),
            );
        }
        with_extended(&Value::from(acc))
    }

    fn archetype_of(archetype_id: &Value) -> &'static Value {
        archetype_id
            .as_str()
            .and_then(|a| STORY_ARCHETYPES.get(a))
            .unwrap_or(&Value::Null)
    }

    /// `generatePersonality`: nine 4-18 rolls, archetype-adjusted.
    pub fn personality(archetype_id: &Value) -> Map {
        let a = archetype_of(archetype_id);
        let roll = || rand_int(4.0, 18.0);
        let mut p = Map::new();
        p.insert("professionalism", number(roll()));
        p.insert(
            "ambition",
            number(clamp01(roll() + or(get(a, "ambition"), 0.0), 20.0)),
        );
        p.insert(
            "loyalty",
            number(clamp01(roll() + or(get(a, "loyalty"), 0.0), 20.0)),
        );
        p.insert(
            "discipline",
            number(clamp01(roll() + or(get(a, "discipline"), 0.0), 20.0)),
        );
        for key in [
            "leadership",
            "composure",
            "consistency",
            "adaptability",
            "versatility",
        ] {
            p.insert(key, number(roll()));
        }
        p
    }

    /// `generateHiddenAttributes`.
    pub fn hidden(archetype_id: &Value) -> Map {
        let a = archetype_of(archetype_id);
        let mut h = Map::new();
        h.insert("workRate", number(rand_int(20.0, 95.0)));
        let pressure = or(get(a, "pressure"), 1.0);
        h.insert(
            "bigMatchMentality",
            number(clamp_rating(rand_int(20.0, 95.0) / pressure)),
        );
        h.insert("injurySusceptibility", number(rand_int(5.0, 90.0)));
        h.insert("teamChemistry", number(rand_int(30.0, 80.0)));
        h.insert("controversy", number(rand_int(5.0, 60.0)));
        h
    }

    fn pick_str(list: &[&'static str]) -> Value {
        pick(list).map_or_else(jsv::undefined, |s| json!(s))
    }

    /// `generateAgent`.
    pub fn agent(skill: f64) -> Value {
        let name = pick_str(&AGENT_NAMES);
        let aggression = rand_int(1.0, 10.0);
        let fee = jsv::max(1000.0, (skill * 120.0).floor());
        json!({ "name": name, "aggression": number(aggression), "fee": number(fee), "relationship": number(rand_int(30.0, 70.0)) })
    }

    /// `rollArchetype`: a story archetype for 35% of players.
    pub fn roll_archetype() -> Value {
        if !chance(0.35) {
            return Value::Null;
        }
        let keys: Vec<&str> = STORY_ARCHETYPES
            .as_object()
            .map(|o| o.keys().collect())
            .unwrap_or_default();
        pick(&keys).map_or_else(jsv::undefined, |k| json!(k))
    }

    /// `randomName`.
    pub fn random_name() -> String {
        let first = pick(&FIRST_NAMES).copied().unwrap_or_default();
        let last = pick(&LAST_NAMES).copied().unwrap_or_default();
        format!("{first} {last}")
    }

    fn const_strs(v: &'static [&'static str]) -> &'static [&'static str] {
        v
    }

    /// `new Player(...)`: every field in the constructor's order.
    pub fn new_player(
        id: Value,
        name: Value,
        age: &Value,
        position: Value,
        attributes: &Value,
        potential: Value,
    ) -> Value {
        let mut p = Map::new();
        p.insert("id", id);
        p.insert("name", name);
        p.insert("age", age.clone());
        let attributes = Value::from(with_extended(attributes));
        let skill = rating(&position, &attributes);
        p.insert("position", position);
        p.insert("attributes", attributes);
        p.insert("skill", number(skill));
        p.insert("potential", potential.clone());
        p.insert("dynamicPotential", potential);
        p.insert("form", json!(50));
        p.insert("fitness", json!(100));
        p.insert("happiness", json!(75));
        p.insert("morale", json!(75));
        let archetype = roll_archetype();
        p.insert("archetype", archetype.clone());
        p.insert("personality", Value::from(personality(&archetype)));
        p.insert("hidden", Value::from(hidden(&archetype)));
        p.insert("scoutedLevel", json!(3)); // own players are fully known
        p.insert("decisionProfile", pick_str(const_strs(&DECISION_PROFILES)));
        p.insert("careerGoal", pick_str(const_strs(&CAREER_GOALS)));
        let age_n = num(age);
        p.insert(
            "agent",
            if age_n >= 16.0 {
                agent(skill)
            } else {
                Value::Null
            },
        );
        p.insert("injury", Value::Null);
        p.insert("suspension", json!(0));
        p.insert("homegrownAttachment", number(rand_int(40.0, 80.0)));
        p.insert("familyTrust", json!(60));
        p.insert("homegrown", json!(false));
        p.insert("loanedTo", Value::Null);
        p.insert("hasBeenLoaned", json!(false));
        p.insert("bTeam", json!(false));
        p.insert("mentorId", Value::Null);
        p.insert("trainingFocus", Value::Null);
        p.insert("skipTrainingWeeks", json!(0));
        p.insert("injuryRiskWeeks", json!(0));
        p.insert(
            "protection",
            json!({ "loyaltyProgramme": false, "familySupport": false, "wonderkidStatus": false }),
        );
        p.insert("promises", json!([]));
        p.insert("academics", number(rand_int(30.0, 90.0)));
        let contract_type = if age_n < 17.0 {
            "youth-scholarship"
        } else {
            "professional"
        };
        p.insert("contract", json!({ "wage": number((skill * 100.0).floor()), "years": 3, "type": contract_type, "goal": "Stay at club" }));
        p.insert("stats", json!({ "appearances": 0, "goals": 0, "assists": 0, "cleanSheets": 0, "yellowCards": 0, "redCards": 0, "avgRating": 0 }));
        p.insert(
            "careerStats",
            json!({ "appearances": 0, "goals": 0, "assists": 0, "cleanSheets": 0 }),
        );
        p.insert("development", json!({ "lastMatchRating": null, "tacticalGrade": "C", "mentalGrade": "C", "trend": [] }));
        let story = match archetype.as_str() {
            Some(a) => STORY_ARCHETYPES[a]["story"].clone(),
            None => pick_str(&GENERIC_STORIES),
        };
        p.insert("story", story);
        p.insert("storyLog", json!([]));
        Value::from(p)
    }

    /// `generateRandomPlayer`.
    pub fn random_player(
        id: Value,
        min_age: f64,
        max_age: f64,
        is_academy: bool,
        options: &Value,
    ) -> Value {
        let name = random_name();
        let age = rand_int(min_age, max_age);
        let option_position = get(options, "position");
        let mut position = if truthy(option_position) {
            option_position.clone()
        } else {
            pick_str(&POSITIONS)
        };
        let dna_types: Vec<Value> = match get(options, "dnaTypes") {
            Value::Array(list) => list.to_vec(),
            _ if truthy(get(options, "dnaType")) => vec![get(options, "dnaType").clone()],
            _ => Vec::new(),
        };
        let has_gk = dna_types.iter().any(|t| t == "goalkeeping");
        if has_gk && !truthy(option_position) {
            let first_gk = dna_types.first().is_some_and(|t| t == "goalkeeping");
            if chance(if first_gk { 0.4 } else { 0.22 }) {
                position = json!("GK");
            }
        }
        let (mut base_rating, mut potential) = if is_academy {
            let base = rand_int(24.0, 45.0);
            (base, rand_int(jsv::max(50.0, base + 12.0), 99.0))
        } else {
            let base = rand_int(40.0, 79.0);
            (base, jsv::min(99.0, base + rand_int(5.0, 20.0)))
        };
        let quality_bonus = get(options, "qualityBonus");
        if truthy(quality_bonus) {
            base_rating = clamp_rating(base_rating + num(quality_bonus));
            potential = jsv::min(99.0, potential + num(quality_bonus));
        }
        let mut attributes = generate_attributes(&position, base_rating);
        // Academy DNA shapes the archetypes the academy produces (GDD #5).
        for (index, dna_type) in dna_types.iter().enumerate() {
            let (min_boost, max_boost) = if index == 0 { (4.0, 10.0) } else { (2.0, 6.0) };
            let dna = dna_type.as_str().and_then(|t| DNA_TYPES.get(t));
            for attr in items(dna.map_or(&Value::Null, |d| get(d, "attributes"))) {
                let key = attr.as_str().unwrap_or_default();
                let current = or(attributes.get(key).unwrap_or(&jsv::UNDEFINED), 1.0);
                attributes.insert(
                    key,
                    number(clamp_rating(current + rand_int(min_boost, max_boost))),
                );
            }
        }
        let attributes = Value::from(attributes);
        let skill = rating(&position, &attributes);
        let potential = jsv::max(potential, skill);
        let mut player = new_player(
            id,
            json!(name),
            &number(age),
            position,
            &attributes,
            number(potential),
        );
        jsv::set(
            &mut player,
            "homegrown",
            json!(get(options, "homegrown") == &json!(true)),
        );
        let scouted = get(options, "scoutedLevel");
        if !is_undefined(scouted) {
            jsv::set(&mut player, "scoutedLevel", scouted.clone());
        }
        player
    }

    /// `generateAcademyIntake`: `count` homegrown 13-16 year olds.
    pub fn academy_intake(start_index: f64, count: f64, options: &Value) -> Vec<Value> {
        let mut opts = spread(options);
        opts.insert("homegrown", json!(true));
        let opts = Value::from(opts);
        let mut intake = Vec::new();
        let mut i = 0.0;
        while i < count {
            intake.push(random_player(
                number(start_index + i),
                13.0,
                16.0,
                true,
                &opts,
            ));
            i += 1.0;
        }
        intake
    }

    /// `developPlayerAttributes`: maybe one attribute point (and a related extended one).
    pub fn develop(player: &Value, growth_chance: f64, options: &Value) -> Result<Value, String> {
        let focus_bonus = if truthy(get(player, "trainingFocus")) {
            0.04
        } else {
            0.0
        };
        let mentor_bonus = nn(get(options, "mentorBonus"), 0.0);
        let mut dna_attributes: Vec<&str> = Vec::new();
        for t in items(get(options, "dnaTypes")) {
            let dna = t
                .as_str()
                .and_then(|t| DNA_TYPES.get(t))
                .unwrap_or(&Value::Null);
            for a in items(get(dna, "attributes"))
                .iter()
                .filter_map(Value::as_str)
            {
                if !dna_attributes.contains(&a) {
                    dna_attributes.push(a);
                }
            }
        }
        let professionalism_bonus =
            (nn(path(player, &["personality", "professionalism"]), 10.0) - 10.0) * 0.004;
        let work_rate_bonus =
            ((nn(path(player, &["hidden", "workRate"]), 50.0) - 50.0) / 50.0) * 0.03;
        let injury = get(player, "injury");
        let injured = truthy(injury) && num(get(injury, "weeksOut")) > 0.0;
        let dna_bonus = if dna_attributes.is_empty() {
            0.0
        } else {
            nn(get(options, "dnaGrowthBonus"), 0.012)
        };
        let total_chance = if injured {
            0.0
        } else {
            jsv::max(
                0.0,
                growth_chance
                    + focus_bonus
                    + mentor_bonus
                    + dna_bonus
                    + professionalism_bonus
                    + work_rate_bonus,
            ) * nn(get(options, "multiplier"), 1.0)
        };
        let dynamic_potential = num(get(player, "dynamicPotential"));
        if num(get(player, "skill")) >= dynamic_potential || rand() >= total_chance {
            return Ok(player.clone());
        }

        let position = get(player, "position");
        let current = match get(player, "attributes") {
            a if truthy(a) => with_extended(a),
            _ => with_extended(&Value::from(generate_attributes(
                position,
                or(get(player, "skill"), 50.0),
            ))),
        };
        let mut by_weight: Vec<(&'static str, f64)> = weights(position).to_vec();
        by_weight.sort_by(|a, b| b.1.partial_cmp(&a.1).unwrap_or(std::cmp::Ordering::Equal));
        let weighted: Vec<&str> = by_weight.iter().take(5).map(|(k, _)| *k).collect();
        let preferred: Vec<&str> = dna_attributes
            .into_iter()
            .filter(|a| current.get(a).is_some_and(|v| !is_undefined(v)))
            .collect();
        let focus = get(player, "trainingFocus");
        let focus_known = focus
            .as_str()
            .filter(|f| current.get(f).is_some_and(|v| !is_undefined(v)));
        let to_improve: String = match focus_known {
            Some(f) if truthy(focus) => f.to_string(),
            _ if !preferred.is_empty() && chance(nn(get(options, "dnaAttributeChance"), 0.7)) => {
                pick(&preferred).copied().unwrap_or_default().to_string()
            }
            _ => pick(&weighted).copied().unwrap_or_default().to_string(),
        };
        let mut attributes = current;
        let improved = or(attributes.get(&to_improve).unwrap_or(&jsv::UNDEFINED), 1.0) + 1.0;
        attributes.insert(to_improve.clone(), number(clamp_rating(improved)));
        // Nudge a related extended attribute along with the core one.
        let related: Vec<&str> = EXTENDED_ATTRIBUTES
            .iter()
            .filter(|(_, s)| *s == to_improve)
            .map(|(n, _)| *n)
            .collect();
        if !related.is_empty() && chance(0.6) {
            let name = pick(&related).copied().unwrap_or_default();
            let nudged = or(attributes.get(name).unwrap_or(&jsv::UNDEFINED), 1.0) + 1.0;
            attributes.insert(name, number(clamp_rating(nudged)));
        }
        let attributes = Value::from(attributes);
        let skill = jsv::min(dynamic_potential, rating(position, &attributes));
        let contract = get(player, "contract");
        if is_nullish(contract) {
            let kind = if contract.is_null() {
                "null"
            } else {
                "undefined"
            };
            return Err(format!(
                "TypeError: Cannot read properties of {kind} (reading 'wage')"
            ));
        }
        // A contracted wage changes only when a contract is signed (Phase I): the original
        // raised it to skill x 100 every week, whatever the league.
        let new_contract = spread(contract);
        let mut out = spread(player);
        out.insert("attributes", attributes);
        out.insert("skill", number(skill));
        out.insert("contract", Value::from(new_contract));
        Ok(Value::from(out))
    }

    /// `evolvePotential` (GDD #10): environment, personality and luck move potential.
    pub fn evolve(player: &Value, context: &Value) -> Value {
        let age = num(get(player, "age"));
        if age > 23.0 {
            return player.clone();
        }
        let mut delta = 0.0;
        let facility_quality = nn(get(context, "facilityQuality"), 0.5);
        let professionalism = nn(path(player, &["personality", "professionalism"]), 10.0) / 20.0;
        if chance(0.05 * facility_quality + 0.03 * professionalism) {
            delta += rand_int(1.0, 3.0);
        }
        let low_morale = if num(get(player, "morale")) < 40.0 {
            0.05
        } else {
            0.0
        };
        if chance(0.04 * (1.0 - facility_quality) + low_morale) {
            delta -= rand_int(1.0, 3.0);
        }
        let archetype = get(player, "archetype")
            .as_str()
            .and_then(|a| STORY_ARCHETYPES.get(a));
        let late_spike = archetype.is_some_and(|a| truthy(get(a, "lateSpike")));
        if late_spike && age >= 18.0 && chance(0.04) {
            delta += rand_int(4.0, 8.0);
        }
        if delta == 0.0 {
            return player.clone();
        }
        let dynamic = jsv::max(
            num(get(player, "skill")),
            jsv::min(99.0, num(get(player, "dynamicPotential")) + delta),
        );
        let mut out = spread(player);
        out.insert("dynamicPotential", number(dynamic));
        Value::from(out)
    }

    /// `potentialTier`.
    pub fn potential_tier(player: &Value) -> &'static str {
        let potential = num(nn_v(
            get(player, "dynamicPotential"),
            get(player, "potential"),
        ));
        match potential {
            p if p >= 90.0 => "World Class",
            p if p >= 80.0 => "International Starter",
            p if p >= 65.0 => "Solid Professional",
            p if p >= 50.0 => "Squad Player",
            _ => "Failed Talent Risk",
        }
    }

    /// `marketValue`.
    pub fn market_value(player: &Value) -> f64 {
        let skill = num(get(player, "skill"));
        let potential = num(nn_v(
            get(player, "dynamicPotential"),
            get(player, "potential"),
        ));
        let potential_factor = 1.0 + jsv::max(0.0, potential - skill) / 60.0;
        let age = num(get(player, "age"));
        let age_factor = if age <= 21.0 {
            1.5
        } else if age <= 26.0 {
            1.25
        } else if age <= 30.0 {
            1.0
        } else {
            0.55
        };
        let form_factor = 0.85 + or(get(player, "form"), 50.0) / 250.0;
        jsv::max(
            10000.0,
            round(skill * skill * 28.0 * potential_factor * age_factor * form_factor),
        )
    }

    /// `wageDemand`.
    pub fn wage_demand(player: &Value, club_prestige: f64) -> f64 {
        let ambition = 1.0 + (nn(path(player, &["personality", "ambition"]), 10.0) - 10.0) / 30.0;
        let loyalty = 1.0 - (nn(path(player, &["personality", "loyalty"]), 10.0) - 10.0) / 50.0;
        let financial = if get(player, "decisionProfile") == "financial" {
            1.35
        } else {
            1.0
        };
        let agent = 1.0 + (nn(path(player, &["agent", "aggression"]), 5.0) - 5.0) / 25.0;
        let prestige = 1.0 + jsv::max(0.0, 60.0 - club_prestige) / 200.0;
        let demand =
            num(get(player, "skill")) * 110.0 * ambition * loyalty * financial * agent * prestige;
        jsv::max(500.0, round(demand))
    }

    /// `visibilityForAge` (GDD #6): U13 grades only, U15 a potential range, U17+ everything.
    pub fn visibility(age: f64) -> Value {
        if age <= 14.0 {
            json!({ "showRating": false, "showPotential": false, "grades": true })
        } else if age <= 16.0 {
            json!({ "showRating": true, "showPotential": "range", "grades": false })
        } else {
            json!({ "showRating": true, "showPotential": true, "grades": false })
        }
    }
}

use native::*;

/// Port of `positionGroup` (`src/logic/player.js:48`).
pub fn position_group(position: serde_json::Value) -> Result<serde_json::Value, String> {
    position_group_impl(position.into()).map(serde_json::Value::from)
}

fn position_group_impl(position: Value) -> Result<Value, String> {
    Ok(group_of(&position))
}

/// Port of `isGoalkeeper` (`src/logic/player.js:49`).
pub fn is_goalkeeper(position: serde_json::Value) -> Result<serde_json::Value, String> {
    is_goalkeeper_impl(position.into()).map(serde_json::Value::from)
}

fn is_goalkeeper_impl(position: Value) -> Result<Value, String> {
    Ok(json!(normalize(&position) == "GK"))
}

/// Port of `isDefender` (`src/logic/player.js:50`).
pub fn is_defender(position: serde_json::Value) -> Result<serde_json::Value, String> {
    is_defender_impl(position.into()).map(serde_json::Value::from)
}

fn is_defender_impl(position: Value) -> Result<Value, String> {
    Ok(json!(
        ["RB", "CB", "LB", "RWB", "LWB"].contains(&normalize(&position))
    ))
}

/// Port of `positionFitsSlot` (`src/logic/player.js:70`).
pub fn position_fits_slot(
    player_position: serde_json::Value,
    slot_position: serde_json::Value,
) -> Result<serde_json::Value, String> {
    position_fits_slot_impl(player_position.into(), slot_position.into())
        .map(serde_json::Value::from)
}

fn position_fits_slot_impl(player_position: Value, slot_position: Value) -> Result<Value, String> {
    Ok(json!(fits_slot(&player_position, &slot_position)))
}

/// Port of `positionFitScore` (`src/logic/player.js:75`).
pub fn position_fit_score(
    player_position: serde_json::Value,
    slot_position: serde_json::Value,
) -> Result<serde_json::Value, String> {
    position_fit_score_impl(player_position.into(), slot_position.into())
        .map(serde_json::Value::from)
}

fn position_fit_score_impl(player_position: Value, slot_position: Value) -> Result<Value, String> {
    Ok(number(fit_score(&player_position, &slot_position)))
}

/// Port of `displayPositionForAge` (`src/logic/player.js:81`).
pub fn display_position_for_age(
    position: serde_json::Value,
    age: serde_json::Value,
) -> Result<serde_json::Value, String> {
    display_position_for_age_impl(position.into(), age.into()).map(serde_json::Value::from)
}

fn display_position_for_age_impl(position: Value, age: Value) -> Result<Value, String> {
    Ok(if num(&age) <= 13.0 {
        group_of(&position)
    } else {
        position
    })
}

/// Port of `normalizeDetailedPosition` (`src/logic/player.js:83`).
pub fn normalize_detailed_position(
    position: serde_json::Value,
) -> Result<serde_json::Value, String> {
    normalize_detailed_position_impl(position.into()).map(serde_json::Value::from)
}

fn normalize_detailed_position_impl(position: Value) -> Result<Value, String> {
    Ok(json!(normalize(&position)))
}

/// Port of `randomName` (`src/logic/player.js:171`).
pub fn random_name() -> Result<serde_json::Value, String> {
    random_name_impl().map(serde_json::Value::from)
}

fn random_name_impl() -> Result<Value, String> {
    Ok(json!(native::random_name()))
}

/// Port of `calculatePlayerRating` (`src/logic/player.js:175`).
pub fn calculate_player_rating(
    position: serde_json::Value,
    attributes: serde_json::Value,
) -> Result<serde_json::Value, String> {
    calculate_player_rating_impl(position.into(), attributes.into()).map(serde_json::Value::from)
}

fn calculate_player_rating_impl(position: Value, attributes: Value) -> Result<Value, String> {
    Ok(number(rating(&position, &attributes)))
}

/// Port of `generateAttributes` (`src/logic/player.js:183`).
pub fn generate_attributes(
    position: serde_json::Value,
    base_rating: serde_json::Value,
) -> Result<serde_json::Value, String> {
    generate_attributes_impl(position.into(), base_rating.into()).map(serde_json::Value::from)
}

fn generate_attributes_impl(position: Value, base_rating: Value) -> Result<Value, String> {
    Ok(Value::from(native::generate_attributes(
        &position,
        num(&base_rating),
    )))
}

/// Port of `withExtendedAttributes` (`src/logic/player.js:195`).
pub fn with_extended_attributes(
    attributes: serde_json::Value,
) -> Result<serde_json::Value, String> {
    with_extended_attributes_impl(attributes.into()).map(serde_json::Value::from)
}

fn with_extended_attributes_impl(attributes: Value) -> Result<Value, String> {
    Ok(Value::from(with_extended(&attributes)))
}

/// Port of `generatePersonality` (`src/logic/player.js:206`).
pub fn generate_personality(archetype_id: serde_json::Value) -> Result<serde_json::Value, String> {
    generate_personality_impl(archetype_id.into()).map(serde_json::Value::from)
}

fn generate_personality_impl(archetype_id: Value) -> Result<Value, String> {
    Ok(Value::from(personality(&archetype_id)))
}

/// Port of `generateHiddenAttributes` (`src/logic/player.js:225`).
pub fn generate_hidden_attributes(
    archetype_id: serde_json::Value,
) -> Result<serde_json::Value, String> {
    generate_hidden_attributes_impl(archetype_id.into()).map(serde_json::Value::from)
}

fn generate_hidden_attributes_impl(archetype_id: Value) -> Result<Value, String> {
    Ok(Value::from(hidden(&archetype_id)))
}

/// Port of `generateAgent` (`src/logic/player.js:237`).
pub fn generate_agent(skill: serde_json::Value) -> Result<serde_json::Value, String> {
    generate_agent_impl(skill.into()).map(serde_json::Value::from)
}

fn generate_agent_impl(skill: Value) -> Result<Value, String> {
    Ok(agent(num(&skill)))
}

/// Port of `rollArchetype` (`src/logic/player.js:246`).
pub fn roll_archetype() -> Result<serde_json::Value, String> {
    roll_archetype_impl().map(serde_json::Value::from)
}

fn roll_archetype_impl() -> Result<Value, String> {
    Ok(native::roll_archetype())
}

/// Port of `migratePlayer` (`src/logic/player.js:320`): old saves upgraded to the full model.
pub fn migrate_player(player: serde_json::Value) -> Result<serde_json::Value, String> {
    migrate_player_impl(player.into()).map(serde_json::Value::from)
}

fn migrate_player_impl(player: Value) -> Result<Value, String> {
    if !truthy(&player) {
        return Ok(player);
    }
    let mut u = spread(&player);
    let field = |u: &Map, k: &str| u.get(k).cloned().unwrap_or_else(jsv::undefined);
    let missing = |u: &Map, k: &str| u.get(k).is_none_or(is_undefined);
    let default = |u: &mut Map, k: &'static str, v: Value| {
        if missing(u, k) {
            u.insert(k, v);
        }
    };
    if let Some(Value::String(id)) = u.get("id")
        && !id.is_empty()
        && id.bytes().all(|b| b.is_ascii_digit())
    {
        let n: f64 = id.parse().unwrap_or(f64::NAN);
        u.insert("id", number(n));
    }
    let dynamic = nn_v(
        &field(&u, "potential"),
        nn_v(&field(&u, "skill"), &json!(50)),
    )
    .clone();
    default(&mut u, "dynamicPotential", dynamic);
    let dynamic = field(&u, "dynamicPotential");
    default(&mut u, "potential", dynamic);
    default(&mut u, "skill", json!(50));
    default(&mut u, "form", json!(50));
    default(&mut u, "fitness", json!(100));
    let position = normalize(&field(&u, "position"));
    u.insert("position", json!(position));
    let source = match get(&player, "attributes") {
        a if truthy(a) => a.clone(),
        _ => Value::from(native::generate_attributes(
            &json!(position),
            or(get(&player, "skill"), 50.0),
        )),
    };
    u.insert("attributes", Value::from(with_extended(&source)));
    let morale = nn_v(&field(&u, "happiness"), &json!(75)).clone();
    default(&mut u, "morale", morale);
    default(&mut u, "archetype", Value::Null);
    let archetype = field(&u, "archetype");
    let mut merged = personality(&archetype);
    merged.extend(spread(&field(&u, "personality")));
    u.insert("personality", Value::from(merged));
    let mut merged = hidden(&archetype);
    merged.extend(spread(&field(&u, "hidden")));
    u.insert("hidden", Value::from(merged));
    default(&mut u, "scoutedLevel", json!(3));
    if !truthy(&field(&u, "decisionProfile")) {
        u.insert(
            "decisionProfile",
            pick(&DECISION_PROFILES).map_or_else(jsv::undefined, |s| json!(s)),
        );
    }
    if !truthy(&field(&u, "careerGoal")) {
        u.insert(
            "careerGoal",
            pick(&CAREER_GOALS).map_or_else(jsv::undefined, |s| json!(s)),
        );
    }
    if missing(&u, "agent") {
        let senior = num(&field(&u, "age")) >= 16.0;
        let agent = if senior {
            native::agent(or(&field(&u, "skill"), 50.0))
        } else {
            Value::Null
        };
        u.insert("agent", agent);
    }
    default(&mut u, "injury", Value::Null);
    default(&mut u, "suspension", json!(0));
    if missing(&u, "homegrownAttachment") {
        u.insert("homegrownAttachment", number(rand_int(40.0, 80.0)));
    }
    default(&mut u, "familyTrust", json!(60));
    default(&mut u, "homegrown", json!(false));
    default(&mut u, "loanedTo", Value::Null);
    default(&mut u, "hasBeenLoaned", json!(false));
    default(&mut u, "bTeam", json!(false));
    default(&mut u, "mentorId", Value::Null);
    default(&mut u, "trainingFocus", Value::Null);
    default(&mut u, "skipTrainingWeeks", json!(0));
    default(&mut u, "injuryRiskWeeks", json!(0));
    if !truthy(&field(&u, "protection")) {
        u.insert(
            "protection",
            json!({ "loyaltyProgramme": false, "familySupport": false, "wonderkidStatus": false }),
        );
    }
    if !truthy(&field(&u, "promises")) {
        u.insert("promises", json!([]));
    }
    if missing(&u, "academics") {
        u.insert("academics", number(rand_int(30.0, 90.0)));
    }
    if !truthy(&field(&u, "careerStats")) {
        let stats = field(&u, "stats");
        let zero = json!(0);
        let appearances = or_v(get(&stats, "appearances"), &zero).clone();
        let goals = or_v(get(&stats, "goals"), &zero).clone();
        u.insert(
            "careerStats",
            json!({ "appearances": appearances, "goals": goals, "assists": 0, "cleanSheets": 0 }),
        );
    }
    if !truthy(&field(&u, "development")) {
        u.insert("development", json!({ "lastMatchRating": null, "tacticalGrade": "C", "mentalGrade": "C", "trend": [] }));
    }
    if !truthy(&field(&u, "storyLog")) {
        u.insert("storyLog", json!([]));
    }
    let mut stats = spread(
        &json!({ "appearances": 0, "goals": 0, "assists": 0, "cleanSheets": 0, "yellowCards": 0, "redCards": 0, "avgRating": 0 }),
    );
    stats.extend(spread(&field(&u, "stats")));
    u.insert("stats", Value::from(stats));
    let young = nn(&field(&u, "age"), 20.0) < 17.0;
    let wage = (or(&field(&u, "skill"), 50.0) * 100.0).floor();
    let mut contract = Map::new();
    contract.insert(
        "type",
        json!(if young {
            "youth-scholarship"
        } else {
            "professional"
        }),
    );
    contract.insert("goal", json!("Stay at club"));
    contract.insert("wage", number(wage));
    contract.insert("years", json!(3));
    contract.extend(spread(&field(&u, "contract")));
    u.insert("contract", Value::from(contract));
    Ok(Value::from(u))
}

/// Port of `developPlayerAttributes` (`src/logic/player.js:368`).
pub fn develop_player_attributes(
    player: serde_json::Value,
    growth_chance: serde_json::Value,
    options: Option<serde_json::Value>,
) -> Result<serde_json::Value, String> {
    develop_player_attributes_impl(
        player.into(),
        growth_chance.into(),
        options.map(Value::from),
    )
    .map(serde_json::Value::from)
}

fn develop_player_attributes_impl(
    player: Value,
    growth_chance: Value,
    options: Option<Value>,
) -> Result<Value, String> {
    develop(
        &player,
        num(&growth_chance),
        &options.unwrap_or_else(|| json!({})),
    )
}

/// Port of `evolvePotential` (`src/logic/player.js:421`).
pub fn evolve_potential(
    player: serde_json::Value,
    context: Option<serde_json::Value>,
) -> Result<serde_json::Value, String> {
    evolve_potential_impl(player.into(), context.map(Value::from)).map(serde_json::Value::from)
}

fn evolve_potential_impl(player: Value, context: Option<Value>) -> Result<Value, String> {
    Ok(evolve(&player, &context.unwrap_or_else(|| json!({}))))
}

/// Port of `potentialTier` (`src/logic/player.js:437`).
pub fn potential_tier(player: serde_json::Value) -> Result<serde_json::Value, String> {
    potential_tier_impl(player.into()).map(serde_json::Value::from)
}

fn potential_tier_impl(player: Value) -> Result<Value, String> {
    Ok(json!(native::potential_tier(&player)))
}

/// Port of `marketValue` (`src/logic/player.js:446`).
pub fn market_value(player: serde_json::Value) -> Result<serde_json::Value, String> {
    market_value_impl(player.into()).map(serde_json::Value::from)
}

fn market_value_impl(player: Value) -> Result<Value, String> {
    Ok(number(native::market_value(&player)))
}

/// Port of `wageDemand` (`src/logic/player.js:453`).
pub fn wage_demand(
    player: serde_json::Value,
    club_prestige: Option<f64>,
) -> Result<serde_json::Value, String> {
    wage_demand_impl(player.into(), club_prestige).map(serde_json::Value::from)
}

fn wage_demand_impl(player: Value, club_prestige: Option<f64>) -> Result<Value, String> {
    Ok(number(native::wage_demand(
        &player,
        club_prestige.unwrap_or(50.0),
    )))
}

/// Port of `visibilityForAge` (`src/logic/player.js:465`).
pub fn visibility_for_age(age: serde_json::Value) -> Result<serde_json::Value, String> {
    visibility_for_age_impl(age.into()).map(serde_json::Value::from)
}

fn visibility_for_age_impl(age: Value) -> Result<Value, String> {
    Ok(visibility(num(&age)))
}

/// Port of `generateRandomPlayer` (`src/logic/player.js:471`).
pub fn generate_random_player(
    id: serde_json::Value,
    min_age: Option<f64>,
    max_age: Option<f64>,
    is_academy: Option<bool>,
    options: Option<serde_json::Value>,
) -> Result<serde_json::Value, String> {
    generate_random_player_impl(
        id.into(),
        min_age,
        max_age,
        is_academy,
        options.map(Value::from),
    )
    .map(serde_json::Value::from)
}

fn generate_random_player_impl(
    id: Value,
    min_age: Option<f64>,
    max_age: Option<f64>,
    is_academy: Option<bool>,
    options: Option<Value>,
) -> Result<Value, String> {
    let options = options.unwrap_or_else(|| json!({}));
    Ok(random_player(
        id,
        min_age.unwrap_or(16.0),
        max_age.unwrap_or(35.0),
        is_academy.unwrap_or(false),
        &options,
    ))
}

/// Port of `generateAcademyIntake` (`src/logic/player.js:515`).
pub fn generate_academy_intake(
    start_index: serde_json::Value,
    count: Option<f64>,
    options: Option<serde_json::Value>,
) -> Result<serde_json::Value, String> {
    generate_academy_intake_impl(start_index.into(), count, options.map(Value::from))
        .map(serde_json::Value::from)
}

fn generate_academy_intake_impl(
    start_index: Value,
    count: Option<f64>,
    options: Option<Value>,
) -> Result<Value, String> {
    let options = options.unwrap_or_else(|| json!({}));
    Ok(Value::from(academy_intake(
        num(&start_index),
        count.unwrap_or(3.0),
        &options,
    )))
}

/// Port of `generateStartingAcademy` (`src/logic/player.js:523`).
pub fn generate_starting_academy(
    start_index: serde_json::Value,
    count: serde_json::Value,
    dna_type: Option<String>,
) -> Result<serde_json::Value, String> {
    generate_starting_academy_impl(start_index.into(), count.into(), dna_type)
        .map(serde_json::Value::from)
}

fn generate_starting_academy_impl(
    start_index: Value,
    count: Value,
    dna_type: Option<String>,
) -> Result<Value, String> {
    let count = if is_undefined(&count) {
        3.0
    } else {
        num(&count)
    };
    let options = json!({ "dnaTypes": [dna_type.unwrap_or_else(|| "technique".into())] });
    Ok(Value::from(academy_intake(
        num(&start_index),
        count,
        &options,
    )))
}

/// Port of `classifyIntake` (`src/logic/player.js:528`): golden generations are rare (GDD #13).
pub fn classify_intake(intake: serde_json::Value) -> Result<serde_json::Value, String> {
    classify_intake_impl(intake.into()).map(serde_json::Value::from)
}

fn classify_intake_impl(intake: Value) -> Result<Value, String> {
    let list = items(&intake);
    let total = list
        .iter()
        .fold(0.0, |sum, p| sum + num(get(p, "potential")));
    let avg_potential = total / jsv::max(1.0, list.len() as f64);
    let roll = rand();
    let class = if roll < 0.07 || avg_potential >= 85.0 {
        "golden"
    } else if roll < 0.3 || avg_potential >= 75.0 {
        "strong"
    } else {
        "standard"
    };
    Ok(json!(class))
}

/// Port of class `Player` (`src/logic/player.js:261`): holds the instance state.
pub struct Player {
    /// The constructed player object.
    pub data: Value,
}

impl Player {
    /// Port of `Player` constructor (`src/logic/player.js:261`).
    pub fn new(
        id: Value,
        name: Value,
        age: Value,
        position: Value,
        attributes: Value,
        potential: Value,
    ) -> Result<Self, String> {
        Ok(Self {
            data: new_player(id, name, &age, position, &attributes, potential),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::native::*;
    use jsv::json;

    #[test]
    fn weights_sum_to_one_and_keep_key_order() {
        let w = weights(&json!("RB"));
        let total: f64 = w.iter().map(|(_, v)| v).sum();
        assert!((total - 1.0).abs() < 1e-12);
        // DEF base order, then the adjustments that were missing appended.
        let keys: Vec<&str> = w.iter().map(|(k, _)| *k).collect();
        assert_eq!(&keys[..2], &["defending", "physical"]);
        assert_eq!(&keys[8..], &["crossing", "stamina"]);
    }

    #[test]
    fn unknown_positions_rate_like_midfielders() {
        let attrs = json!({ "passing": 80, "mentality": 70 });
        assert_eq!(rating(&json!("XYZ"), &attrs), rating(&json!("MID"), &attrs));
        assert_eq!(normalize(&json!("FWD")), "ST");
        assert_eq!(normalize(&json!(null)), "CM");
    }

    #[test]
    fn fit_scores() {
        assert_eq!(fit_score(&json!("CB"), &json!("CB")), 3.0);
        assert_eq!(fit_score(&json!("CDM"), &json!("CB")), 2.0);
        assert_eq!(fit_score(&json!("ST"), &json!("GK")), 0.0);
    }

    #[test]
    fn market_value_has_a_floor() {
        let p = json!({ "skill": 10, "potential": 10, "age": 34, "form": 50 });
        assert_eq!(market_value(&p), 10000.0);
    }
}
