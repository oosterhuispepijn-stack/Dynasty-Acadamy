//! The Rust port of `src/logic/constants.js`: the game-design tables and their helpers.
//!
//! The tables are the original's object literals, built once with `json!` so key order and
//! values stay exactly as the source writes them (ADR-005).

#![forbid(unsafe_code)]

#[path = "port/rules.rs"]
pub mod rules;

use jsv::{Value, json};
use std::sync::LazyLock;

/// `WEEKLY_FOCUS`: the 7-day loop, 1 = Monday ... 7 = Sunday.
pub static WEEKLY_FOCUS: LazyLock<Value> = LazyLock::new(|| {
    json!([
        { "day": 1, "name": "Monday", "focus": "Training Centre", "icon": "TRN" },
        { "day": 2, "name": "Tuesday", "focus": "Scouting Day", "icon": "SCT" },
        { "day": 3, "name": "Wednesday", "focus": "Academy Review", "icon": "ACD" },
        { "day": 4, "name": "Thursday", "focus": "Tactics Day", "icon": "TAC" },
        { "day": 5, "name": "Friday", "focus": "Club Day", "icon": "CLB" },
        { "day": 6, "name": "Saturday", "focus": "Matchday", "icon": "MTD" },
        { "day": 7, "name": "Sunday", "focus": "Weekly Report", "icon": "RPT" }
    ])
});

/// `FORMATIONS`.
pub static FORMATIONS: LazyLock<Value> = LazyLock::new(|| {
    json!({
        "4-3-3": { "DEF": 4, "MID": 3, "FWD": 3, "counters": ["4-4-2", "4-5-1"], "dnaFit": ["technique", "pace"] },
        "4-2-3-1": { "DEF": 4, "MID": 5, "FWD": 1, "counters": ["4-3-3", "3-4-3"], "dnaFit": ["creativity", "technique"] },
        "4-4-2": { "DEF": 4, "MID": 4, "FWD": 2, "counters": ["3-5-2", "4-1-2-1-2"], "dnaFit": ["athleticism", "mentality"] },
        "3-5-2": { "DEF": 3, "MID": 5, "FWD": 2, "counters": ["4-2-3-1", "4-5-1"], "dnaFit": ["creativity", "mentality"] },
        "5-3-2": { "DEF": 5, "MID": 3, "FWD": 2, "counters": ["4-3-3", "3-4-3"], "dnaFit": ["mentality", "athleticism"] },
        "4-1-2-1-2": { "DEF": 4, "MID": 4, "FWD": 2, "counters": ["4-2-3-1", "3-5-2"], "dnaFit": ["technique", "creativity"] },
        "4-5-1": { "DEF": 4, "MID": 5, "FWD": 1, "counters": ["4-4-2", "4-1-2-1-2"], "dnaFit": ["mentality"] },
        "4-3-1-2": { "DEF": 4, "MID": 4, "FWD": 2, "counters": ["4-4-2", "5-3-2"], "dnaFit": ["creativity"] },
        "3-4-3": { "DEF": 3, "MID": 4, "FWD": 3, "counters": ["4-5-1", "5-3-2"], "dnaFit": ["pace", "technique"] },
        "4-2-2-2": { "DEF": 4, "MID": 4, "FWD": 2, "counters": ["4-3-3", "4-3-1-2"], "dnaFit": ["pace", "athleticism"] }
    })
});

/// `PLAYING_STYLES`.
pub static PLAYING_STYLES: LazyLock<Value> = LazyLock::new(|| {
    json!({
        "tiki-taka": { "name": "Tiki-Taka", "attack": 0.12, "control": 0.2, "defense": -0.05, "requires": "technique" },
        "gegenpressing": { "name": "Gegenpressing", "attack": 0.18, "control": 0.05, "defense": 0.02, "fatigue": 1.5, "requires": "athleticism" },
        "possession": { "name": "Possession Play", "attack": 0.05, "control": 0.18, "defense": 0.05, "requires": "technique" },
        "counter-attack": { "name": "Counter-Attack", "attack": 0.15, "control": -0.1, "defense": 0.1, "requires": "pace" },
        "direct-play": { "name": "Direct Play", "attack": 0.1, "control": -0.12, "defense": 0, "requires": "athleticism" },
        "defensive-block": { "name": "Defensive Block", "attack": -0.1, "control": -0.05, "defense": 0.22, "requires": "mentality" }
    })
});

/// `DEFAULT_TACTICS`.
pub static DEFAULT_TACTICS: LazyLock<Value> = LazyLock::new(|| {
    json!({
        "formation": "4-3-3", "style": "possession", "pressingHeight": 50, "teamWidth": 50,
        "tempo": 50, "passRisk": 50, "defensiveLine": 50, "teamTalk": "calm"
    })
});

/// `MATCH_PRESETS`: slider deltas applied on top of the pre-match tactics.
pub static MATCH_PRESETS: LazyLock<Value> = LazyLock::new(|| {
    json!({
        "balanced": { "name": "Balanced", "tempo": 0, "passRisk": 0, "defensiveLine": 0, "pressingHeight": 0 },
        "protect-lead": { "name": "Protect Lead", "tempo": -15, "passRisk": -25, "defensiveLine": -20, "pressingHeight": -15 },
        "chase-goal": { "name": "Chase The Game", "tempo": 15, "passRisk": 15, "defensiveLine": 10, "pressingHeight": 15 },
        "all-out-attack": { "name": "All-Out Attack", "tempo": 30, "passRisk": 35, "defensiveLine": 30, "pressingHeight": 25 }
    })
});

/// `TEAM_TALKS`.
pub static TEAM_TALKS: LazyLock<Value> = LazyLock::new(|| {
    json!({
        "calm": { "name": "Calm & Composed", "boost": 0, "riskFree": true },
        "motivational": { "name": "Motivational", "boost": 0.06, "backfire": 0.15 },
        "demanding": { "name": "Demand More", "boost": 0.1, "backfire": 0.3 }
    })
});

/// `DNA_TYPES`.
pub static DNA_TYPES: LazyLock<Value> = LazyLock::new(|| {
    json!({
        "technique": { "name": "Technique", "description": "Silky, technically gifted players.", "attributes": ["dribbling", "passing", "ballControl"], "mediaLine": "a polished technical school" },
        "pace": { "name": "Pace", "description": "Explosive, rapid attacking players.", "attributes": ["pace", "agility"], "mediaLine": "a pace factory" },
        "mentality": { "name": "Mentality", "description": "Leaders, warriors, big-game players.", "attributes": ["mentality", "bravery", "concentration"], "mediaLine": "a hard-edged leadership academy" },
        "creativity": { "name": "Creativity", "description": "Playmakers and unpredictable talents.", "attributes": ["passing", "decisions", "dribbling"], "mediaLine": "a home for creative playmakers" },
        "athleticism": { "name": "Athleticism", "description": "Physical monsters with engines.", "attributes": ["physical", "stamina", "strength"], "mediaLine": "an elite athletic pipeline" },
        "goalkeeping": { "name": "Goalkeeping", "description": "A production line of great keepers.", "attributes": ["goalkeeping", "concentration"], "mediaLine": "a goalkeeper production line" }
    })
});

/// `DIFFICULTIES`.
pub static DIFFICULTIES: LazyLock<Value> = LazyLock::new(|| {
    json!({
        "youth-coach": { "name": "Youth Coach", "growth": 1.3, "income": 1.25, "injury": 0.6, "aiStrength": -4, "poaching": 0.5, "description": "Relaxed development and finances. Tutorial-friendly." },
        "academy-director": { "name": "Academy Director", "growth": 1.0, "income": 1.0, "injury": 1.0, "aiStrength": 0, "poaching": 1.0, "description": "The intended balanced experience." },
        "dynasty-architect": { "name": "Dynasty Architect", "growth": 0.85, "income": 0.85, "injury": 1.2, "aiStrength": 3, "poaching": 1.4, "description": "Tight finances, smarter rivals, real poaching threat." },
        "football-genius": { "name": "Football Genius", "growth": 0.7, "income": 0.7, "injury": 1.4, "aiStrength": 6, "poaching": 1.8, "description": "Brutal economy and elite AI squads." },
        "legend": { "name": "Legend Mode", "growth": 0.6, "income": 0.6, "injury": 1.5, "aiStrength": 8, "poaching": 2.2, "noSacking": false, "description": "One career. Board patience is finite - get sacked and the save ends." }
    })
});

/// `ACADEMY_LEVELS`.
pub static ACADEMY_LEVELS: LazyLock<Value> = LazyLock::new(|| {
    json!([
        { "level": 1, "name": "Local Sports Pitch", "cost": 0, "upgradeWeeks": 0, "unlocks": "Local intake only" },
        { "level": 2, "name": "Training Centre", "cost": 250_000, "upgradeWeeks": 4, "unlocks": "Youth scouts (regional reach)" },
        { "level": 3, "name": "Elite Academy", "cost": 1_000_000, "upgradeWeeks": 8, "unlocks": "External recruitment, sports scientist, video analysis" },
        { "level": 4, "name": "World-Class Centre", "cost": 4_000_000, "upgradeWeeks": 12, "unlocks": "International scouting, performance lab, second DNA strand" },
        { "level": 5, "name": "Global Talent Centre", "cost": 12_000_000, "upgradeWeeks": 20, "unlocks": "Global pipeline, self-sustaining prestige, third DNA strand" }
    ])
});

/// `LEAGUE_TIERS`: `broadcast` is weekly TV income.
pub static LEAGUE_TIERS: LazyLock<Value> = LazyLock::new(|| {
    json!([
        { "tier": 1, "name": "Premier Division", "prizeBase": 2_000_000, "prizeStep": 120_000, "broadcast": 90_000, "promoted": 0, "relegated": 3 },
        { "tier": 2, "name": "Championship", "prizeBase": 800_000, "prizeStep": 45_000, "broadcast": 60_000, "promoted": 3, "relegated": 3 },
        { "tier": 3, "name": "League One", "prizeBase": 300_000, "prizeStep": 18_000, "broadcast": 40_000, "promoted": 3, "relegated": 3 },
        { "tier": 4, "name": "League Two", "prizeBase": 120_000, "prizeStep": 8000, "broadcast": 28_000, "promoted": 3, "relegated": 0 }
    ])
});

/// `CUPS`.
pub static CUPS: LazyLock<Value> = LazyLock::new(|| {
    json!({
        "superCup": { "name": "Super Cup", "rounds": ["Final"], "weeks": [1], "prize": [250_000] },
        "nationalCup": { "name": "National Cup", "rounds": ["Round of 32", "Round of 16", "Quarter-Final", "Semi-Final", "Final"], "weeks": [4, 10, 16, 24, 30], "prize": [15_000, 40_000, 100_000, 250_000, 800_000] },
        "leagueCup": { "name": "League Cup", "rounds": ["Round of 16", "Quarter-Final", "Semi-Final", "Final"], "weeks": [6, 13, 21, 27], "prize": [10_000, 30_000, 90_000, 350_000] }
    })
});

/// `CONTINENTAL`.
pub static CONTINENTAL: LazyLock<Value> = LazyLock::new(|| {
    json!({
        "champions": { "name": "Champions League", "qualify": "Win the Premier Division", "prize": 5_000_000 },
        "europa": { "name": "Europa League", "qualify": "Finish 2nd-3rd in the Premier Division", "prize": 2_000_000 },
        "conference": { "name": "Conference League", "qualify": "Finish 4th-5th in the Premier Division", "prize": 900_000 }
    })
});

/// `ACADEMY_MIN_AGE`.
pub const ACADEMY_MIN_AGE: f64 = 13.0;
/// `ACADEMY_MAX_AGE`.
pub const ACADEMY_MAX_AGE: f64 = 21.0;

/// One `AGE_GROUPS` band, inclusive.
#[derive(Debug, Clone, Copy)]
pub struct AgeGroup {
    pub id: &'static str,
    pub min_age: f64,
    pub max_age: f64,
}

/// `AGE_GROUPS`: the single source of truth for youth age bands.
pub const AGE_GROUPS: [AgeGroup; 5] = [
    AgeGroup {
        id: "U13",
        min_age: 13.0,
        max_age: 14.0,
    },
    AgeGroup {
        id: "U15",
        min_age: 15.0,
        max_age: 16.0,
    },
    AgeGroup {
        id: "U17",
        min_age: 17.0,
        max_age: 18.0,
    },
    AgeGroup {
        id: "U19",
        min_age: 19.0,
        max_age: 20.0,
    },
    AgeGroup {
        id: "U21",
        min_age: 21.0,
        max_age: 21.0,
    },
];

fn competition_name(group_id: &str) -> &'static str {
    match group_id {
        "U13" => "U13 Regional League",
        "U15" => "U15 Regional League",
        "U17" => "U17 Regional League",
        "U19" => "U19 National Championship",
        _ => "U21 Reserve League",
    }
}

/// `YOUTH_COMPETITIONS`: one league per age band.
pub static YOUTH_COMPETITIONS: LazyLock<Value> = LazyLock::new(|| {
    AGE_GROUPS
        .iter()
        .map(|g| {
            json!({
                "id": g.id.to_lowercase(),
                "name": competition_name(g.id),
                "minAge": g.min_age,
                "maxAge": g.max_age
            })
        })
        .collect::<Vec<_>>()
        .into()
});

/// `YOUTH_CUPS`.
pub static YOUTH_CUPS: LazyLock<Value> = LazyLock::new(|| {
    let max = |id| age_group(id).map_or(Value::Null, |g| json!(g.max_age));
    json!([
        { "id": "national-youth-cup", "name": "National Youth Cup", "maxAge": max("U19"), "week": 12, "prestige": 3 },
        { "id": "elite-academy-cup", "name": "Elite Academy Cup", "maxAge": max("U17"), "week": 20, "prestige": 4, "minAcademyLevel": 3 },
        { "id": "youth-champions-league", "name": "Youth Champions League", "maxAge": max("U19"), "week": 26, "prestige": 6, "minPrestige": 70 }
    ])
});

/// `YOUTH_REGIONS`.
pub const YOUTH_REGIONS: [&str; 4] = ["North", "South", "East", "West"];

/// `STAFF_ROLES`.
pub static STAFF_ROLES: LazyLock<Value> = LazyLock::new(|| {
    json!({
        "coach": { "name": "First-Team Coach", "effect": "Improves senior training growth" },
        "headOfYouth": { "name": "Head of Youth", "effect": "Improves intake quality" },
        "recruiter": { "name": "Recruiter", "effect": "Improves recruitment battle odds" },
        "youthScout": { "name": "Youth Scout", "effect": "Finds better external prospects" },
        "talentAnalyst": { "name": "Talent Analyst", "effect": "Reveals hidden attributes" },
        "sportsScientist": { "name": "Sports Scientist", "effect": "Reduces injuries, speeds recovery" },
        "psychologist": { "name": "Club Psychologist", "effect": "Resolves personal-life problems" },
        "mentor": { "name": "Club Legend Mentor", "effect": "Boosts youth growth and loyalty" }
    })
});

/// `STORY_ARCHETYPES`.
pub static STORY_ARCHETYPES: LazyLock<Value> = LazyLock::new(|| {
    json!({
        "son-of-legend": { "name": "Son of a Legend", "story": "Carries a famous surname and the weight that comes with it.", "pressure": 1.4, "loyalty": 2, "ambition": 2 },
        "refugee": { "name": "Refugee", "story": "Fled conflict as a child; football was the constant.", "resilience": 1.5, "loyalty": 3, "homesick": 1.5 },
        "street-footballer": { "name": "Street Footballer", "story": "Learned the game on concrete cages, not academies.", "flair": 1.4, "discipline": -2 },
        "village-prodigy": { "name": "Village Prodigy", "story": "The best player his village has ever seen.", "homesick": 1.8, "loyalty": 2 },
        "late-developer": { "name": "Late Developer", "story": "Overlooked for years - his body is only now catching up.", "lateSpike": true },
        "sibling-of-pro": { "name": "Sibling of a Pro", "story": "An older sibling already plays professionally.", "ambition": 3, "pressure": 1.2 }
    })
});

/// `CAREER_GOALS`.
pub const CAREER_GOALS: [&str; 5] = [
    "Champions League football",
    "First-team playing time",
    "Stay close to home",
    "Financial security",
    "Become a club legend",
];

/// `DECISION_PROFILES`.
pub const DECISION_PROFILES: [&str; 4] = ["ambitious", "loyal", "professional", "financial"];

/// `PRESTIGE_MILESTONES`.
pub static PRESTIGE_MILESTONES: LazyLock<Value> = LazyLock::new(|| {
    json!([
        { "at": 50, "label": "Respected Academy", "effect": "National recruitment reach" },
        { "at": 70, "label": "Renowned Academy", "effect": "Sponsor investment bonus, Youth Champions League invite" },
        { "at": 90, "label": "Elite Academy Status", "effect": "Self-applications, reduced recruitment costs" },
        { "at": 100, "label": "Global Legacy Academy", "effect": "The best young players dream of joining you" }
    ])
});

/// `TRANSFER_WINDOWS`: inclusive week ranges.
pub const TRANSFER_WINDOWS: [(&str, f64, f64); 2] =
    [("Summer Window", 1.0, 5.0), ("Winter Window", 17.0, 20.0)];

/// `ATTRIBUTE_GROUPS`.
pub static ATTRIBUTE_GROUPS: LazyLock<Value> = LazyLock::new(|| {
    json!({
        "technical": ["shooting", "passing", "dribbling", "ballControl", "crossing"],
        "physical": ["pace", "stamina", "strength", "agility"],
        "mental": ["mentality", "decisions", "concentration", "bravery", "teamwork"],
        "goalkeeping": ["goalkeeping"]
    })
});

fn age_group(id: &str) -> Option<&'static AgeGroup> {
    AGE_GROUPS.iter().find(|g| g.id == id)
}

fn num(value: &Value) -> f64 {
    jsv::as_num(value).unwrap_or(f64::NAN)
}

/// Days since 1970-01-01 to a civil date (proleptic Gregorian), and back.
fn civil_from_days(days: i64) -> (i64, u32, u32) {
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z.rem_euclid(146_097);
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = (doy - (153 * mp + 2) / 5 + 1) as u32;
    let m = if mp < 10 { mp + 3 } else { mp - 9 } as u32;
    (yoe + era * 400 + i64::from(m <= 2), m, d)
}

/// Weekday of a `{ "$date": ISO }` value as JS `getDay()`, 0 = Sunday. The recorded and the
/// app's dates are local midnights; under recording the time zone is UTC.
fn js_get_day(date: &Value) -> Option<i64> {
    let iso = date.get("$date")?.as_str()?;
    let (y, rest) = iso.split_at_checked(4)?;
    let y: i64 = y.parse().ok()?;
    let m: i64 = rest.get(1..3)?.parse().ok()?;
    let d: i64 = rest.get(4..6)?.parse().ok()?;
    let (yy, mm) = if m <= 2 { (y - 1, m + 9) } else { (y, m - 3) };
    let era = yy.div_euclid(400);
    let yoe = yy.rem_euclid(400);
    let doy = (153 * mm + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    let days = era * 146_097 + doe - 719_468;
    debug_assert_eq!(civil_from_days(days), (y, m as u32, d as u32));
    Some((days + 4).rem_euclid(7))
}

/// Port of `gameDayFromDate` (`src/logic/constants.js:16`).
pub fn game_day_from_date(date: serde_json::Value) -> Result<serde_json::Value, String> {
    game_day_from_date_impl(date.into()).map(serde_json::Value::from)
}

fn game_day_from_date_impl(date: Value) -> Result<Value, String> {
    let js_day =
        js_get_day(&date).ok_or_else(|| "TypeError: date.getDay is not a function".to_string())?;
    Ok(json!(if js_day == 0 { 7 } else { js_day }))
}

/// Port of `focusForDay` (`src/logic/constants.js:21`).
pub fn focus_for_day(day: serde_json::Value) -> Result<serde_json::Value, String> {
    focus_for_day_impl(day.into()).map(serde_json::Value::from)
}

fn focus_for_day_impl(day: Value) -> Result<Value, String> {
    let list = WEEKLY_FOCUS
        .as_array()
        .map(Vec::as_slice)
        .unwrap_or_default();
    let found = list
        .iter()
        .find(|e| e.get("day").is_some_and(|d| d == &day));
    Ok(found.or(list.first()).cloned().unwrap_or(Value::Null))
}

/// Port of `maxDnaStrands` (`src/logic/constants.js:79`).
pub fn max_dna_strands(academy_level: Option<f64>) -> Result<serde_json::Value, String> {
    max_dna_strands_impl(academy_level).map(serde_json::Value::from)
}

fn max_dna_strands_impl(academy_level: Option<f64>) -> Result<Value, String> {
    Ok(json!(dna_strands(academy_level.unwrap_or(1.0))))
}

fn dna_strands(academy_level: f64) -> usize {
    if academy_level >= 5.0 {
        3
    } else if academy_level >= 4.0 {
        2
    } else {
        1
    }
}

fn active_dna(dna: &Value, academy_level: f64) -> Vec<String> {
    let primary = match dna.get("type") {
        Some(Value::String(s)) if !s.is_empty() => s.to_string(),
        _ => "technique".to_string(),
    };
    let secondary = dna
        .get("secondaryTypes")
        .and_then(Value::as_array)
        .map(Vec::as_slice)
        .unwrap_or_default();
    let mut out: Vec<String> = Vec::new();
    let all = std::iter::once(Value::from(primary)).chain(secondary.iter().cloned());
    let all: Vec<Value> = all.collect();
    for (index, id) in all.iter().enumerate() {
        let known = id.as_str().is_some_and(|s| DNA_TYPES.get(s).is_some());
        if known && all.iter().position(|x| x == id) == Some(index) {
            out.push(id.as_str().unwrap_or_default().to_string());
        }
    }
    out.truncate(dna_strands(academy_level));
    out
}

/// Port of `activeDnaTypes` (`src/logic/constants.js:85`).
pub fn active_dna_types(
    dna: Option<serde_json::Value>,
    academy_level: Option<f64>,
) -> Result<serde_json::Value, String> {
    active_dna_types_impl(dna.map(Value::from), academy_level).map(serde_json::Value::from)
}

fn active_dna_types_impl(dna: Option<Value>, academy_level: Option<f64>) -> Result<Value, String> {
    let dna = dna.unwrap_or_else(|| json!({}));
    Ok(json!(active_dna(&dna, academy_level.unwrap_or(1.0))))
}

/// Port of `dnaDisplayName` (`src/logic/constants.js:93`).
pub fn dna_display_name(
    dna: Option<serde_json::Value>,
    academy_level: Option<f64>,
) -> Result<serde_json::Value, String> {
    dna_display_name_impl(dna.map(Value::from), academy_level).map(serde_json::Value::from)
}

fn dna_display_name_impl(dna: Option<Value>, academy_level: Option<f64>) -> Result<Value, String> {
    let dna = dna.unwrap_or_else(|| json!({}));
    let names: Vec<String> = active_dna(&dna, academy_level.unwrap_or(1.0))
        .into_iter()
        .map(|id| match DNA_TYPES[id.as_str()]["name"].as_str() {
            Some(name) => name.to_string(),
            None => id,
        })
        .collect();
    Ok(json!(names.join(" / ")))
}

/// `getAgeGroup` on a number.
fn age_group_id(age: f64) -> &'static str {
    match AGE_GROUPS
        .iter()
        .find(|g| age >= g.min_age && age <= g.max_age)
    {
        Some(g) => g.id,
        None if age > ACADEMY_MAX_AGE => "SENIOR",
        None => AGE_GROUPS[0].id,
    }
}

/// Port of `getAgeGroup` (`src/logic/constants.js:168`).
pub fn get_age_group(age: serde_json::Value) -> Result<serde_json::Value, String> {
    get_age_group_impl(age.into()).map(serde_json::Value::from)
}

fn get_age_group_impl(age: Value) -> Result<Value, String> {
    Ok(json!(age_group_id(num(&age))))
}

/// Port of `ageGroupMinAge` (`src/logic/constants.js:178`).
pub fn age_group_min_age(group_id: serde_json::Value) -> Result<serde_json::Value, String> {
    age_group_min_age_impl(group_id.into()).map(serde_json::Value::from)
}

fn age_group_min_age_impl(group_id: Value) -> Result<Value, String> {
    let g = group_id.as_str().and_then(age_group);
    Ok(g.map_or_else(jsv::undefined, |g| json!(g.min_age)))
}

/// Port of `ageGroupMaxAge` (`src/logic/constants.js:179`).
pub fn age_group_max_age(group_id: serde_json::Value) -> Result<serde_json::Value, String> {
    age_group_max_age_impl(group_id.into()).map(serde_json::Value::from)
}

fn age_group_max_age_impl(group_id: Value) -> Result<Value, String> {
    let g = group_id.as_str().and_then(age_group);
    Ok(g.map_or_else(jsv::undefined, |g| json!(g.max_age)))
}

/// Port of `defaultYouthTactics` (`src/logic/constants.js:208`).
pub fn default_youth_tactics() -> Result<serde_json::Value, String> {
    default_youth_tactics_impl().map(serde_json::Value::from)
}

fn default_youth_tactics_impl() -> Result<Value, String> {
    let mut acc = jsv::Map::new();
    for comp in YOUTH_COMPETITIONS
        .as_array()
        .map(Vec::as_slice)
        .unwrap_or_default()
    {
        let id = comp["id"].as_str().unwrap_or_default().to_string();
        acc.insert(id, json!({ "formation": "4-3-3", "lineup": [] }));
    }
    Ok(Value::from(acc))
}

/// Port of `defaultFacilities` (`src/logic/constants.js:215`).
pub fn default_facilities() -> Result<serde_json::Value, String> {
    default_facilities_impl().map(serde_json::Value::from)
}

fn default_facilities_impl() -> Result<Value, String> {
    Ok(json!({ "trainingGround": 1, "youthCampus": 1, "medicalCenter": 1, "dataHub": 1 }))
}

/// Port of `defaultStadium` (`src/logic/constants.js:222`).
pub fn default_stadium() -> Result<serde_json::Value, String> {
    default_stadium_impl().map(serde_json::Value::from)
}

fn default_stadium_impl() -> Result<Value, String> {
    Ok(json!({ "name": "Home Stadium", "capacity": 2500 }))
}

/// `isTransferWindowOpen` on a number.
fn transfer_window_open(week: f64) -> bool {
    TRANSFER_WINDOWS
        .iter()
        .any(|&(_, from, to)| week >= from && week <= to)
}

/// Port of `isTransferWindowOpen` (`src/logic/constants.js:269`).
pub fn is_transfer_window_open(week: serde_json::Value) -> Result<serde_json::Value, String> {
    is_transfer_window_open_impl(week.into()).map(serde_json::Value::from)
}

fn is_transfer_window_open_impl(week: Value) -> Result<Value, String> {
    Ok(json!(transfer_window_open(num(&week))))
}

/// JS truthiness of a value used as `value || 1`.
fn or_one(value: &Value) -> f64 {
    let n = num(value);
    let truthy = match value {
        Value::Null => false,
        Value::Bool(b) => *b,
        Value::String(s) => !s.is_empty(),
        Value::Number(_) => n != 0.0 && !n.is_nan(),
        _ => !jsv::is_undefined(value),
    };
    if truthy { n } else { 1.0 }
}

/// Port of `toTwentyScale` (`src/logic/constants.js:279`).
pub fn to_twenty_scale(value: serde_json::Value) -> Result<serde_json::Value, String> {
    to_twenty_scale_impl(value.into()).map(serde_json::Value::from)
}

fn to_twenty_scale_impl(value: Value) -> Result<Value, String> {
    let scaled = jsv::round(or_one(&value) / 5.0);
    Ok(jsv::number(scaled.clamp(1.0, 20.0)))
}

/// `toGrade` on a number.
fn grade(value: f64) -> &'static str {
    match value {
        v if v >= 85.0 => "A",
        v if v >= 70.0 => "B",
        v if v >= 55.0 => "C",
        v if v >= 40.0 => "D",
        v if v >= 25.0 => "E",
        _ => "F",
    }
}

/// Port of `toGrade` (`src/logic/constants.js:281`).
pub fn to_grade(value: serde_json::Value) -> Result<serde_json::Value, String> {
    to_grade_impl(value.into()).map(serde_json::Value::from)
}

fn to_grade_impl(value: Value) -> Result<Value, String> {
    Ok(json!(grade(num(&value))))
}

/// The digit-group separator `Number.prototype.toLocaleString()` uses in the platform locale:
/// the browser's in WebAssembly, the operating system's natively (as Node does).
fn group_separator() -> &'static str {
    let locale = sys_locale::get_locale().unwrap_or_else(|| "en-US".to_string());
    let lang = locale
        .split(['-', '_'])
        .next()
        .unwrap_or("en")
        .to_lowercase();
    match lang.as_str() {
        "de" | "nl" | "it" | "es" | "pt" | "da" | "id" | "tr" | "el" | "ro" | "hr" | "sl"
        | "sr" | "vi" => ".",
        "fr" | "nb" | "no" | "sv" | "fi" | "pl" | "cs" | "sk" | "hu" | "ru" | "uk" | "bg"
        | "et" | "lv" | "lt" => "\u{a0}",
        _ => ",",
    }
}

/// `money` on a number: `$` + the rounded value in the platform's locale grouping.
fn format_money(value: f64) -> String {
    let rounded = jsv::round(value);
    if !rounded.is_finite() {
        return format!("${}", jsv::number_to_string(rounded));
    }
    let digits = format!("{:.0}", rounded.abs());
    let sep = group_separator();
    let mut grouped = String::with_capacity(digits.len() + digits.len() / 3);
    for (i, ch) in digits.chars().enumerate() {
        if i > 0 && (digits.len() - i) % 3 == 0 {
            grouped.push_str(sep);
        }
        grouped.push(ch);
    }
    // `(-0).toLocaleString()` is "-0", as `Math.round(-0.5)` gives.
    let sign = if rounded.is_sign_negative() { "-" } else { "" };
    format!("${sign}{grouped}")
}

/// Port of `money` (`src/logic/constants.js:290`).
pub fn money(value: serde_json::Value) -> Result<serde_json::Value, String> {
    money_impl(value.into()).map(serde_json::Value::from)
}

fn money_impl(value: Value) -> Result<Value, String> {
    Ok(json!(format_money(num(&value))))
}

/// Typed entry points for the other engine crates (not bridged to JS).
pub mod native {
    /// `activeDnaTypes`: the academy DNA strands in play at this academy level.
    pub fn active_dna_types(dna: &super::Value, academy_level: f64) -> Vec<String> {
        super::active_dna(dna, academy_level)
    }
    /// `getAgeGroup` on a number.
    pub fn age_group_id(age: f64) -> &'static str {
        super::age_group_id(age)
    }
    /// `isTransferWindowOpen` on a number.
    pub fn transfer_window_open(week: f64) -> bool {
        super::transfer_window_open(week)
    }
    /// `toGrade` on a number.
    pub fn grade(value: f64) -> &'static str {
        super::grade(value)
    }
    /// `money` on a number.
    pub fn format_money(value: f64) -> String {
        super::format_money(value)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn age_groups_clamp_below_and_go_senior_above() {
        assert_eq!(age_group_id(10.0), "U13");
        assert_eq!(age_group_id(16.0), "U15");
        assert_eq!(age_group_id(14.5), "U13");
        assert_eq!(age_group_id(22.0), "SENIOR");
    }

    #[test]
    fn weekday_of_known_dates() {
        // 2026-09-01 is a Tuesday, 2026-09-06 a Sunday.
        assert_eq!(
            js_get_day(&json!({ "$date": "2026-09-01T00:00:00.000Z" })),
            Some(2)
        );
        assert_eq!(
            js_get_day(&json!({ "$date": "2026-09-06T00:00:00.000Z" })),
            Some(0)
        );
    }

    #[test]
    fn dna_strands_dedupe_and_cap() {
        let dna = json!({ "type": "pace", "secondaryTypes": ["technique", "pace", "bogus", "mentality"] });
        assert_eq!(
            active_dna(&dna, 5.0),
            vec!["pace", "technique", "mentality"]
        );
        assert_eq!(active_dna(&dna, 1.0), vec!["pace"]);
    }

    #[test]
    fn grades_by_threshold() {
        assert_eq!(grade(85.0), "A");
        assert_eq!(grade(24.9), "F");
        assert!(transfer_window_open(17.0));
        assert!(!transfer_window_open(6.0));
    }
}
