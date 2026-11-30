//! Follow-ups after Priority 1: relegation clauses, free agents, results judged against
//! expectation, prospects on the intake rates, compensation on young signings.

use engine::session::{Session, find_by_id};
use jsv::{Value, get, items, json, num, path, truthy};

fn new_save(seed: u32, mode: &str, difficulty: &str) -> Session {
    Session::new_save(
        &json!({ "clubName": "Follow FC", "gameMode": mode, "difficulty": difficulty, "seed": seed }),
    )
}

#[test]
fn relegation_cuts_player_and_staff_wages() {
    let mut s = new_save(91, "dynasty", "academy-director");
    let bill = |s: &Session| -> f64 {
        items(get(&s.club, "squad"))
            .iter()
            .map(|p| num(path(p, &["contract", "wage"])))
            .sum()
    };
    let staff = |s: &Session| -> f64 {
        jsv::values(get(&s.club, "staff"))
            .map(|x| num(get(x, "wage")))
            .sum()
    };
    let (b, st) = (bill(&s), staff(&s));
    let line = s.apply_relegation_clause();
    assert!(line.contains("25%"));
    assert!((bill(&s) - b * 0.75).abs() <= items(get(&s.club, "squad")).len() as f64);
    assert!((staff(&s) - st * 0.75).abs() <= 2.0);
}

#[test]
fn free_agents_sign_for_wages_in_a_window() {
    let mut s = new_save(92, "founder", "football-genius");
    let pool = items(get(&s.world, "freeAgents")).to_vec();
    assert_eq!(pool.len(), 8, "a pool from the first window");
    let id = get(&pool[0], "id").clone();
    let balance = num(get(&s.club, "balance"));
    s.week = 10.0;
    assert!(s.sign_free_agent(&id).contains("transfer window"));
    s.week = 2.0;
    let before = items(get(&s.club, "squad")).len();
    let msg = s.sign_free_agent(&id);
    assert!(msg.contains("free agent"), "{msg}");
    assert_eq!(items(get(&s.club, "squad")).len(), before + 1);
    assert_eq!(num(get(&s.club, "balance")), balance, "no fee");
    assert!(find_by_id(get(&s.world, "freeAgents"), &id).is_none());
}

#[test]
fn results_are_judged_against_expectation() {
    let s = new_save(93, "dynasty", "legend");
    let xi = engine::r#match::native::match_engine::get_best_eleven(
        get(&s.club, "squad"),
        path(&s.club, &["tactics", "formation"]),
        path(&s.club, &["tactics", "lineup"]),
    );
    let ours = engine::r#match::native::match_engine::calculate_strength(&xi);
    let target = num(get(
        items(path(&s.world, &["board", "objectives"]))
            .iter()
            .find(|o| get(o, "id") == "league")
            .unwrap(),
        "target",
    ));
    let d = |opp: f64, letter: &str| {
        engine::board::match_confidence_delta(
            &s.world,
            &s.club,
            &json!({ "strength": opp }),
            letter,
            target,
        )
    };
    assert_eq!(
        d(ours + 10.0, "L"),
        -1.0,
        "losing to a stronger side costs little"
    );
    assert_eq!(
        d(ours - 10.0, "L"),
        -3.0,
        "losing to a weaker side costs more"
    );
    assert_eq!(d(ours + 10.0, "W"), 3.0);
    assert_eq!(d(ours, "D"), 0.0);
    // Far below the board's target costs a point more.
    let low = engine::board::match_confidence_delta(
        &s.world,
        &s.club,
        &json!({ "strength": ours }),
        "D",
        (target + 4.0).min(18.0),
    );
    if target + 4.0 <= 18.0 {
        assert_eq!(low, -1.0);
    }
}

#[test]
fn prospects_follow_the_intake_rates_and_existing_players_keep_theirs() {
    // New saves' starting academies and scout reports: no more 50%+ of 80+ potentials.
    let (mut n, mut high) = (0usize, 0usize);
    for seed in 1..=40u32 {
        let mut s = new_save(seed, "dynasty", "academy-director");
        s.generate_scout_reports();
        for p in items(get(&s.club, "academy"))
            .iter()
            .chain(items(&s.scout_reports))
        {
            if num(get(p, "age")) <= 18.0 {
                n += 1;
                high += usize::from(num(get(p, "potential")) >= 80.0);
                assert!(truthy(get(p, "potentialDrawn")) || truthy(get(p, "intakeClass")));
            }
        }
    }
    let share = high as f64 / n as f64;
    assert!(
        share < 0.2,
        "80+ share of new prospects {share:.2} (was over 0.5)"
    );
    // An existing save keeps every potential on load.
    let file = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("tests/fixtures/pre-priority1-v5.json");
    let raw = Value::from(
        serde_json::from_str::<serde_json::Value>(&std::fs::read_to_string(file).unwrap()).unwrap(),
    );
    let before: Vec<f64> = items(path(&raw, &["club", "academy"]))
        .iter()
        .map(|p| num(get(p, "potential")))
        .collect();
    let s = Session::from_save(&raw).unwrap();
    let after: Vec<f64> = items(get(&s.club, "academy"))
        .iter()
        .map(|p| num(get(p, "potential")))
        .collect();
    assert_eq!(before, after);
}

#[test]
fn a_young_signing_pays_training_compensation() {
    let young = json!({ "age": 19 });
    assert_eq!(
        engine::compensation::signing_compensation(&young),
        40_000.0 * 5.0
    );
    assert_eq!(
        engine::compensation::signing_compensation(&json!({ "age": 25 })),
        0.0
    );
    let mut checked = false;
    for seed in 95..140u32 {
        let mut s = new_save(seed, "dynasty", "youth-coach");
        jsv::set(&mut s.club, "balance", json!(50_000_000));
        s.generate_scout_reports();
        for target in items(&s.scout_reports)
            .to_vec()
            .into_iter()
            .filter(|p| num(get(p, "age")) <= 21.0)
        {
            s.add_scout_target(get(&target, "id"));
            let price = (num(get(&target, "askingPrice")) * 1.5).round();
            let before = num(get(&s.club, "balance"));
            let (signed, msg) = s.bid_on_target(get(&target, "id"), price);
            if signed {
                let comp = engine::compensation::signing_compensation(&target);
                assert!(msg.contains("training compensation"), "{msg}");
                assert_eq!(before - num(get(&s.club, "balance")), price + comp);
                checked = true;
                break;
            }
        }
        if checked {
            break;
        }
    }
    assert!(checked, "a young player was signed");
}

/// Administration is an embargo with an exception: free agents on no more than the squad's
/// median wage (so a club in administration can still field a squad).
#[test]
fn administration_allows_cheap_free_agents_only() {
    let mut s = new_save(96, "dynasty", "academy-director");
    let f = engine::session::merged(get(&s.world, "finance"), json!({ "administration": true }));
    jsv::set(&mut s.world, "finance", f);
    s.week = 2.0;
    let mut wages: Vec<f64> = items(get(&s.club, "squad"))
        .iter()
        .map(|p| num(path(p, &["contract", "wage"])))
        .collect();
    wages.sort_by(f64::total_cmp);
    let median = wages[wages.len() / 2];
    let pool: Vec<Value> = vec![
        engine::session::merged(
            &items(get(&s.world, "freeAgents"))[0],
            json!({ "id": 99001, "askingWage": median * 2.0 }),
        ),
        engine::session::merged(
            &items(get(&s.world, "freeAgents"))[1],
            json!({ "id": 99002, "askingWage": (median * 0.5).round() }),
        ),
    ];
    jsv::set(&mut s.world, "freeAgents", Value::from(pool));
    assert!(s.sign_free_agent(&json!(99001)).contains("median"));
    assert!(s.sign_free_agent(&json!(99002)).contains("free agent"));
}

/// Free agents sit below the league's level (they were up to rating 97 at first).
#[test]
fn free_agents_are_below_the_league_level() {
    for seed in 1..=10u32 {
        let s = new_save(seed, "dynasty", "academy-director");
        let tier = num(get(&s.world, "playerTier"));
        let clubs: Vec<f64> = items(get(&s.world, "aiClubs"))
            .iter()
            .filter(|c| num(get(c, "tier")) == tier)
            .map(|c| num(get(c, "strength")))
            .collect();
        let level = clubs.iter().sum::<f64>() / clubs.len() as f64;
        for p in items(get(&s.world, "freeAgents")) {
            assert!(
                num(get(p, "skill")) <= level + 0.5,
                "free agent {} above league level {level:.0}",
                num(get(p, "skill"))
            );
        }
    }
}
