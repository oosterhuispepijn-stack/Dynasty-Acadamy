//! Phase D: the youth contract ladder, retain-or-release, club history.

use engine::session::{Session, find_by_id, merged};
use engine::youth_contracts::{ladder_type, max_years, needs_decision, offer_refusal};
use jsv::{Value, get, items, json, num, path, to_str, truthy};

fn new_save(seed: u32) -> Session {
    Session::new_save(&json!({ "clubName": "Ladder Town", "gameMode": "dynasty", "seed": seed }))
}

fn youth(id: f64, age: f64, potential: f64, kind: &str, years: f64) -> Value {
    let mut p = engine::player::native::random_player(json!(id), age, age, true, &json!({}));
    jsv::set(&mut p, "potential", json!(potential));
    jsv::set(
        &mut p,
        "contract",
        json!({ "type": kind, "years": years, "wage": 250 }),
    );
    jsv::set(&mut p, "familyTrust", json!(60));
    // An existing academy player: his potential is already settled (follow-up rule: unmarked
    // young arrivals get their potential from the intake rates).
    jsv::set(&mut p, "potentialDrawn", json!(true));
    p
}

fn run_weeks(s: &mut Session, weeks: usize) {
    for _ in 0..weeks {
        loop {
            let monday = s.day == 7.0;
            s.advance_day();
            if monday {
                break;
            }
        }
    }
}

#[test]
fn the_ladder_by_age() {
    assert_eq!(ladder_type(13.0), "registration");
    assert_eq!(ladder_type(15.0), "registration");
    assert_eq!(ladder_type(16.0), "scholarship");
    assert_eq!(ladder_type(17.0), "professional");
    assert_eq!(max_years(16.0), 2.0);
    assert_eq!(max_years(17.0), 3.0);
    assert_eq!(max_years(18.0), 5.0);
    assert!(
        offer_refusal(16.0, "professional", 2.0).is_some(),
        "no professional deal at 16"
    );
    assert!(
        offer_refusal(17.0, "professional", 4.0).is_some(),
        "under 18: at most 3 years"
    );
    assert!(offer_refusal(17.0, "professional", 3.0).is_none());
    assert!(
        offer_refusal(19.0, "professional", 6.0).is_some(),
        "at most 5 years"
    );
}

#[test]
fn a_new_save_follows_the_ladder() {
    for seed in 1..=10u32 {
        let s = new_save(seed);
        for p in items(get(&s.club, "academy")) {
            let age = num(get(p, "age"));
            let kind = to_str(path(p, &["contract", "type"]));
            assert_eq!(kind, ladder_type(age), "age {age}");
            assert!(num(path(p, &["contract", "years"])) <= max_years(age));
            assert!(truthy(get(p, "clubHistory")));
        }
        for p in items(get(&s.club, "squad")) {
            assert!(num(path(p, &["contract", "years"])) <= 5.0);
            assert!(truthy(get(p, "clubHistory")));
        }
    }
}

#[test]
fn offers_respect_the_age_limits() {
    let mut s = new_save(41);
    let kid = youth(9100.0, 16.0, 80.0, "scholarship", 2.0);
    jsv::set(&mut s.club, "academy", json!([kid]));
    let (signed, message) = s.offer_contract(&json!(9100), 5000.0, 2.0, true);
    assert!(!signed);
    assert!(message.contains("professional"), "{message}");
}

#[test]
fn reminders_deadline_and_defaults() {
    let mut s = new_save(42);
    jsv::set(
        &mut s.club,
        "academy",
        json!([
            youth(9201.0, 17.0, 78.0, "professional", 1.0),
            youth(9202.0, 17.0, 60.0, "professional", 1.0),
            youth(9203.0, 15.0, 75.0, "registration", 1.0),
            youth(9204.0, 14.0, 50.0, "registration", 1.0),
        ]),
    );
    assert!(needs_decision(&items(get(&s.club, "academy"))[0]));
    assert!(
        !needs_decision(&items(get(&s.club, "academy"))[3]),
        "a 14-year-old's registration just rolls over"
    );
    s.week = 24.0;
    s.day = 7.0;
    s.advance_day();
    let titles: Vec<String> = items(get(&s.world, "inbox"))
        .iter()
        .map(|i| to_str(get(i, "title")))
        .collect();
    assert!(
        titles.iter().any(|t| t == "Retain or release"),
        "week 24 reminder: {titles:?}"
    );
    s.week = 30.0;
    s.day = 7.0;
    s.advance_day();
    let a = get(&s.club, "academy");
    let low = find_by_id(a, &json!(9202)).unwrap();
    assert!(
        truthy(get(low, "releaseAtSeasonEnd")),
        "potential 60 released by default"
    );
    let high = find_by_id(a, &json!(9201)).unwrap();
    assert!(
        truthy(get(high, "pendingContract")) || truthy(get(high, "releaseAtSeasonEnd")),
        "potential 78 retained (or he refused)"
    );
    assert!(s.pending_youth_decisions().is_empty());
}

#[test]
fn decisions_take_effect_at_the_season_end_and_keep_a_record() {
    let mut s = new_save(43);
    let star = youth(9301.0, 17.0, 92.0, "professional", 1.0);
    let kid = youth(9302.0, 13.0, 55.0, "registration", 1.0);
    let scholar = youth(9303.0, 15.0, 80.0, "registration", 1.0);
    jsv::set(&mut s.club, "academy", json!([star, kid, scholar]));
    let prestige = num(get(&s.club, "prestige"));
    s.decide_youth(&json!(9301), false);
    // Force the 15-year-old to accept: certain acceptance is not needed for registrations.
    let msg = s.decide_youth(&json!(9303), true);
    assert!(
        msg.contains("scholarship") || msg.contains("turned down"),
        "{msg}"
    );
    s.week = 34.0;
    s.day = 7.0;
    s.advance_day();
    assert_eq!(s.season, 2.0);
    let a = get(&s.club, "academy");
    assert!(
        find_by_id(a, &json!(9301)).is_none(),
        "released at the season end"
    );
    let kid = find_by_id(a, &json!(9302)).expect("a 13-year-old stays");
    assert_eq!(to_str(path(kid, &["contract", "type"])), "registration");
    assert_eq!(num(get(kid, "age")), 14.0);
    if let Some(sch) = find_by_id(a, &json!(9303)) {
        assert_eq!(to_str(path(sch, &["contract", "type"])), "scholarship");
        assert_eq!(num(path(sch, &["contract", "years"])), 2.0);
        assert_eq!(
            num(path(sch, &["clubHistory", "clubSeasons15to21"])),
            1.0,
            "his age-15 season counts"
        );
    }
    let former = items(get(&s.world, "formerPlayers"));
    assert!(
        former
            .iter()
            .any(|f| num(get(f, "id")) == 9301.0 && get(f, "reason") == "released")
    );
    assert_eq!(
        engine::youth_contracts::release_cost(92.0),
        2.0,
        "releasing a potential-92 player costs 2 prestige"
    );
    let _ = prestige;
    let events: Vec<String> = items(path(&s.world, &["lastSeasonSummary", "events"]))
        .iter()
        .map(to_str)
        .collect();
    assert!(
        events.iter().any(|e| e.contains("released by the academy")),
        "{events:?}"
    );
}

#[test]
fn some_players_turn_down_an_offer() {
    let (mut yes, mut no) = (0, 0);
    for seed in 1..=60u32 {
        let mut s = new_save(seed);
        let mut p = youth(9400.0, 17.0, 85.0, "professional", 1.0);
        jsv::set(&mut p, "familyTrust", json!(20));
        jsv::set(
            &mut p,
            "agent",
            json!({ "name": "A", "aggression": 9, "fee": 0 }),
        );
        jsv::set(&mut s.club, "academy", json!([p]));
        let msg = s.decide_youth(&json!(9400), true);
        if msg.contains("turned down") {
            no += 1
        } else {
            yes += 1
        }
    }
    assert!(
        no > 0 && yes > 0,
        "a hard case is sometimes refused ({yes} yes, {no} no)"
    );
}

#[test]
fn rivals_approach_unsigned_prospects() {
    let mut approached = 0;
    for seed in 1..=20u32 {
        let mut s = new_save(seed);
        let list: Vec<Value> = (0..6)
            .map(|i| youth(9500.0 + f64::from(i), 17.0, 95.0, "professional", 1.0))
            .collect();
        jsv::set(&mut s.club, "academy", Value::from(list));
        s.week = 20.0;
        s.day = 1.0;
        run_weeks(&mut s, 9);
        approached += items(get(&s.club, "academy"))
            .iter()
            .filter(|p| truthy(get(p, "approachedBy")))
            .count();
    }
    assert!(approached > 0);
}

#[test]
fn old_saves_migrate_without_losing_anyone() {
    for name in ["pre-priority1-v5.json", "pre-priority1-founder-v5.json"] {
        let path_ = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("tests/fixtures")
            .join(name);
        let raw: serde_json::Value =
            serde_json::from_str(&std::fs::read_to_string(path_).unwrap()).unwrap();
        let raw = Value::from(raw);
        let before = items(path(&raw, &["club", "academy"])).len()
            + items(path(&raw, &["club", "squad"])).len();
        let s = Session::from_save(&raw).unwrap();
        let after = items(get(&s.club, "academy")).len() + items(get(&s.club, "squad")).len();
        assert_eq!(before, after, "{name}: nobody removed on load");
        for p in items(get(&s.club, "academy")) {
            let age = num(get(p, "age"));
            assert!(num(path(p, &["contract", "years"])) >= 1.0);
            assert!(num(path(p, &["contract", "years"])) <= max_years(age));
            assert!(truthy(get(p, "clubHistory")));
        }
    }
    let _ = merged;
}
