//! Academy intake realism (Priority 1, Phase F).
//!
//! Each season's intake draws every player's potential from the difficulty's target rates
//! (`rules::INTAKE_TARGETS`, at academy level 3 with neutral staff), multiplied by the academy
//! level, a capped staff / youth campus / reputation modifier and the intake's class: golden
//! (about 1 season in 12), strong (about 1 in 4) or standard. Nothing is guaranteed: a golden
//! class only raises the odds. A golden generation spreads over at least two age groups.
//! Potential stays uncertain: every season academy players aged 15-20 may stall (80+) or break
//! through (below 75) on their dynamic potential. Existing players' potential is never rewritten.

use crate::constants::rules::*;
use jsv::{Value, get, items, json, nn, num, number, path};

/// The difficulty's (80+, 90+) target shares.
pub fn targets(difficulty: &str) -> (f64, f64) {
    INTAKE_TARGETS
        .iter()
        .find(|(id, _, _)| *id == difficulty)
        .map_or((INTAKE_TARGETS[1].1, INTAKE_TARGETS[1].2), |(_, a, b)| {
            (*a, *b)
        })
}

/// The staff, youth campus and reputation modifier: 1 +/- at most 30%.
pub fn modifier(club: &Value) -> f64 {
    let ability = crate::staff::native::system_ability(
        club,
        &json!("headOfYouth"),
        &[json!("youthDevelopment"), json!("judgingPotential")],
    );
    let ability = if ability > 0.0 {
        ability
    } else {
        INTAKE_NEUTRAL_YOUTH_ABILITY
    };
    let campus = nn(
        path(club, &["facilities", "youthCampus"]),
        INTAKE_NEUTRAL_CAMPUS,
    );
    let prestige = nn(get(club, "prestige"), INTAKE_NEUTRAL_PRESTIGE);
    let shift = (ability - INTAKE_NEUTRAL_YOUTH_ABILITY) * INTAKE_YOUTH_ABILITY_WEIGHT
        + (campus - INTAKE_NEUTRAL_CAMPUS) * INTAKE_CAMPUS_WEIGHT
        + (prestige - INTAKE_NEUTRAL_PRESTIGE) * INTAKE_PRESTIGE_WEIGHT;
    1.0 + shift.clamp(-INTAKE_MODIFIER_CAP, INTAKE_MODIFIER_CAP)
}

/// The academy level's multiplier.
pub fn level_multiplier(level: f64) -> f64 {
    let i = (level.round().clamp(1.0, 5.0) - 1.0) as usize;
    INTAKE_LEVEL_MULTIPLIER[i]
}

/// The class multiplier; the standard class balances the long-run average to 1.
pub fn class_multiplier(class: &str) -> f64 {
    let (g, gm) = INTAKE_GOLDEN;
    let (s, sm) = INTAKE_STRONG;
    match class {
        "golden" => gm,
        "strong" => sm,
        _ => (1.0 - g * gm - s * sm) / (1.0 - g - s),
    }
}

/// Draws this season's class.
pub fn draw_class() -> &'static str {
    let r = crate::rng::native::rand();
    if r < INTAKE_GOLDEN.0 {
        "golden"
    } else if r < INTAKE_GOLDEN.0 + INTAKE_STRONG.0 {
        "strong"
    } else {
        "standard"
    }
}

/// One potential from the (80+, 90+) rates: 90-99 skewed low, 80-89, or 50-79 skewed high.
pub fn draw_potential(p80: f64, p90: f64) -> f64 {
    let u = crate::rng::native::rand();
    let r = crate::rng::native::rand();
    if u < p90 {
        90.0 + (r * r * 10.0).floor().min(9.0)
    } else if u < p80 {
        80.0 + (r * 10.0).floor().min(9.0)
    } else {
        let span = 80.0 - INTAKE_POTENTIAL_FLOOR;
        INTAKE_POTENTIAL_FLOOR + ((1.0 - (1.0 - r).powf(1.4)) * span).floor().min(span - 1.0)
    }
}

/// The intake rates for a club now: (80+, 90+), class excluded.
pub fn rates(world: &Value, club: &Value) -> (f64, f64) {
    let difficulty = get(world, "difficulty")
        .as_str()
        .unwrap_or("academy-director");
    let (p80, p90) = targets(difficulty);
    let m = level_multiplier(nn(get(club, "academyLevel"), 1.0)) * modifier(club);
    ((p80 * m).min(0.95), (p90 * m).min(0.95))
}

/// A season's intake: `count` players from the usual generator with their potential drawn from
/// the rates. Returns (players, class).
pub fn generate(
    start_id: f64,
    count: f64,
    options: &Value,
    world: &Value,
    club: &Value,
) -> (Vec<Value>, &'static str) {
    let class = draw_class();
    let (p80, p90) = rates(world, club);
    let cm = class_multiplier(class);
    let mut intake = crate::player::native::academy_intake(start_id, count, options);
    for p in &mut intake {
        let potential = draw_potential((p80 * cm).min(0.95), (p90 * cm).min(0.95));
        let potential = potential.max(num(get(p, "skill")) + 5.0).min(99.0);
        jsv::set(p, "potential", number(potential));
        jsv::set(p, "dynamicPotential", number(potential));
        jsv::set(p, "intakeClass", Value::from(class));
    }
    if class == "golden" {
        spread_ages(&mut intake);
    }
    (intake, class)
}

/// A golden generation covers at least two age groups: if it all sits in one, the second half
/// of the class is moved to the neighbouring group.
fn spread_ages(intake: &mut [Value]) {
    let group = |p: &Value| crate::constants::native::age_group_id(num(get(p, "age")));
    let mut groups: Vec<&str> = intake.iter().map(group).collect();
    groups.sort_unstable();
    groups.dedup();
    if groups.len() >= GOLDEN_MIN_AGE_GROUPS || intake.len() < 2 {
        return;
    }
    let half = intake.len() / 2;
    for p in intake.iter_mut().skip(half) {
        let age = num(get(p, "age"));
        let next = if age <= 14.0 { age + 2.0 } else { age - 2.0 };
        jsv::set(p, "age", number(next.clamp(13.0, 16.0)));
    }
}

/// Every season, academy players aged 15-20 may stall or break through (dynamic potential).
pub fn season_uncertainty(academy: &Value) -> Value {
    Value::from(
        items(academy)
            .iter()
            .map(|p| {
                let age = num(get(p, "age"));
                if !(15.0..=20.0).contains(&age) {
                    return p.clone();
                }
                let dynamic = nn(get(p, "dynamicPotential"), num(get(p, "potential")));
                let skill = num(get(p, "skill"));
                let (stall, rise) = (POTENTIAL_STALL, POTENTIAL_BREAKTHROUGH);
                let next = if dynamic >= 80.0 && crate::rng::native::chance(stall.0) {
                    dynamic - crate::rng::native::rand_int(stall.1, stall.2)
                } else if dynamic < 75.0 && crate::rng::native::chance(rise.0) {
                    dynamic + crate::rng::native::rand_int(rise.1, rise.2)
                } else {
                    return p.clone();
                };
                let mut m = jsv::spread(p);
                m.insert("dynamicPotential", number(next.clamp(skill, 99.0)));
                Value::from(m)
            })
            .collect::<Vec<_>>(),
    )
}

/// A prospect's potential from the difficulty's rates and the club's scouting modifier (no
/// academy-level or class multiplier: these players come from elsewhere).
fn redraw(p: &Value, world: &Value, club: &Value) -> Value {
    let difficulty = get(world, "difficulty")
        .as_str()
        .unwrap_or("academy-director");
    let (t80, t90) = targets(difficulty);
    let m = modifier(club);
    let potential = draw_potential(t80 * m, t90 * m)
        .max(num(get(p, "skill")) + 5.0)
        .min(99.0);
    let mut out = jsv::spread(p);
    out.insert("potential", number(potential));
    out.insert("dynamicPotential", number(potential));
    out.insert("potentialDrawn", json!(true));
    Value::from(out)
}

fn needs_draw(p: &Value) -> bool {
    num(get(p, "age")) <= 18.0
        && !jsv::truthy(get(p, "potentialDrawn"))
        && !jsv::truthy(get(p, "intakeClass"))
}

fn mark(p: &Value) -> Value {
    let mut out = jsv::spread(p);
    out.insert("potentialDrawn", json!(true));
    Value::from(out)
}

impl crate::session::Session {
    /// Young players who join from outside the intake (scout reports, missions, recruitment
    /// targets, self-applications, a new save's starting academy) get their potential from the
    /// same rates as the intake, once. On an existing save's first load every current player is
    /// only marked, so no existing potential changes.
    pub fn normalize_prospects(&mut self) {
        let first = !jsv::truthy(get(&self.world, "prospectsMigrated"));
        let (world, club) = (self.world.clone(), self.club.clone());
        let fix = |p: &Value| {
            if first {
                mark(p)
            } else if needs_draw(p) {
                redraw(p, &world, &club)
            } else {
                p.clone()
            }
        };
        let academy = Value::from(
            items(get(&self.club, "academy"))
                .iter()
                .map(fix)
                .collect::<Vec<_>>(),
        );
        jsv::set(&mut self.club, "academy", academy);
        self.scout_reports = Value::from(
            items(&self.scout_reports)
                .iter()
                .map(fix)
                .collect::<Vec<_>>(),
        );
        self.transfer_targets = Value::from(
            items(&self.transfer_targets)
                .iter()
                .map(fix)
                .collect::<Vec<_>>(),
        );
        let targets: Vec<Value> = items(get(&self.world, "recruitmentTargets"))
            .iter()
            .map(|t| {
                let mut m = jsv::spread(t);
                m.insert("player", fix(get(t, "player")));
                Value::from(m)
            })
            .collect();
        jsv::set(&mut self.world, "recruitmentTargets", Value::from(targets));
        jsv::set(&mut self.world, "prospectsMigrated", json!(true));
    }
}
