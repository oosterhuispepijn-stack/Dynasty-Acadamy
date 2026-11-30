//! Phase F: academy intake realism, measured on the generator itself.

use engine::intake::{generate, modifier, rates};
use engine::session::Session;
use jsv::{Value, get, items, json, num, path};

fn neutral_club(level: f64) -> Value {
    json!({ "academyLevel": level, "prestige": 50, "facilities": { "youthCampus": 3 }, "staff": {}, "staffList": [] })
}

/// (share 80+, share 90+, golden seasons, strong seasons) over `seasons` intakes of 6.
fn measure(difficulty: &str, level: f64, seasons: usize) -> (f64, f64, usize, usize) {
    engine::rng::set_seed(serde_json::json!(7)).ok();
    let world = json!({ "difficulty": difficulty });
    let club = neutral_club(level);
    let (mut n, mut p80, mut p90, mut golden, mut strong) =
        (0usize, 0usize, 0usize, 0usize, 0usize);
    for s in 0..seasons {
        let (players, class) = generate((s * 10) as f64, 6.0, &json!({}), &world, &club);
        golden += usize::from(class == "golden");
        strong += usize::from(class == "strong");
        for p in players {
            n += 1;
            let pot = num(get(&p, "potential"));
            p80 += usize::from(pot >= 80.0);
            p90 += usize::from(pot >= 90.0);
        }
    }
    (p80 as f64 / n as f64, p90 as f64 / n as f64, golden, strong)
}

fn close(actual: f64, target: f64) -> bool {
    (actual - target).abs() <= target * 0.2
}

#[test]
fn intake_hits_the_difficulty_targets_at_level_3() {
    for (difficulty, t80, t90) in engine::constants::rules::INTAKE_TARGETS {
        let (a80, a90, _, _) = measure(difficulty, 3.0, 40_000);
        println!(
            "{difficulty}: 80+ {:.2}% (target {:.1}%), 90+ {:.2}% (target {:.1}%)",
            a80 * 100.0,
            t80 * 100.0,
            a90 * 100.0,
            t90 * 100.0
        );
        assert!(close(a80, t80), "{difficulty} 80+: {a80:.4} vs {t80}");
        assert!(close(a90, t90), "{difficulty} 90+: {a90:.4} vs {t90}");
    }
}

#[test]
fn academy_level_multiplies_the_rates() {
    for (level, mult) in [(1.0, 0.5), (2.0, 0.75), (4.0, 1.3), (5.0, 1.6)] {
        let (a80, a90, _, _) = measure("academy-director", level, 30_000);
        assert!(close(a80, 0.12 * mult), "level {level} 80+: {a80:.4}");
        assert!(close(a90, 0.02 * mult), "level {level} 90+: {a90:.4}");
    }
}

#[test]
fn staff_campus_and_reputation_move_the_rates_at_most_30_percent() {
    let best = json!({ "academyLevel": 3, "prestige": 100, "facilities": { "youthCampus": 5 }, "staffList": [{ "role": "headOfYouth", "attributes": { "youthDevelopment": 20, "judgingPotential": 20 }, "skill": 99 }] });
    let worst = json!({ "academyLevel": 3, "prestige": 0, "facilities": { "youthCampus": 1 } });
    assert!(modifier(&best) <= 1.3 + 1e-9);
    assert!(modifier(&worst) >= 0.7 - 1e-9);
    assert!(
        (modifier(&neutral_club(3.0)) - 1.0).abs() < 1e-9,
        "the neutral club is exactly neutral"
    );
    let (r80, _) = rates(&json!({ "difficulty": "academy-director" }), &best);
    assert!(r80 <= 0.12 * 1.3 + 1e-9);
}

#[test]
fn golden_and_strong_classes_come_at_their_rates() {
    let (_, _, golden, strong) = measure("academy-director", 3.0, 12_000);
    let (g, s) = (golden as f64 / 12_000.0, strong as f64 / 12_000.0);
    assert!(close(g, 1.0 / 12.0), "golden {g:.3}");
    assert!(close(s, 0.25), "strong {s:.3}");
}

#[test]
fn a_golden_generation_spans_age_groups() {
    engine::rng::set_seed(serde_json::json!(3)).ok();
    let world = json!({ "difficulty": "academy-director" });
    let mut seen = 0;
    for s in 0..400 {
        let (players, class) =
            generate((s * 10) as f64, 6.0, &json!({}), &world, &neutral_club(3.0));
        if class != "golden" {
            continue;
        }
        seen += 1;
        let mut groups: Vec<&str> = players
            .iter()
            .map(|p| engine::constants::native::age_group_id(num(get(p, "age"))))
            .collect();
        groups.sort_unstable();
        groups.dedup();
        assert!(groups.len() >= 2, "{groups:?}");
    }
    assert!(seen > 0);
}

#[test]
fn existing_potentials_are_kept_on_load() {
    let file = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("tests/fixtures/pre-priority1-v5.json");
    let raw = Value::from(
        serde_json::from_str::<serde_json::Value>(&std::fs::read_to_string(file).unwrap()).unwrap(),
    );
    let before: Vec<(f64, f64)> = items(path(&raw, &["club", "academy"]))
        .iter()
        .map(|p| (num(get(p, "id")), num(get(p, "potential"))))
        .collect();
    let s = Session::from_save(&raw).unwrap();
    for (id, pot) in before {
        let p = engine::session::find_by_id(get(&s.club, "academy"), &json!(id)).unwrap();
        assert_eq!(num(get(p, "potential")), pot);
    }
}
