//! Phase H: training compensation, appearance payments, sell-on, buy-back, add-ons, illegal
//! approaches.

use engine::compensation::{is_graduate, poaching_payment, training_compensation};
use engine::session::{Session, find_by_id};
use jsv::{Value, get, items, json, num, path, to_str, truthy};

fn new_save(seed: u32) -> Session {
    Session::new_save(&json!({ "clubName": "Clause City", "gameMode": "dynasty", "seed": seed }))
}

fn graduate(id: i64, seasons: f64) -> Value {
    let mut p = engine::player::native::random_player(json!(id), 20.0, 20.0, false, &json!({}));
    jsv::set(&mut p, "homegrown", json!(true));
    jsv::set(&mut p, "skill", json!(70));
    jsv::set(
        &mut p,
        "clubHistory",
        json!({ "clubSeasons15to21": seasons, "countrySeasons15to21": seasons, "hgStatusSet": true }),
    );
    p
}

fn clauses(s: &Session) -> Vec<Value> {
    items(get(&s.world, "transferClauses")).to_vec()
}

#[test]
fn training_compensation_by_level_and_seasons() {
    for (level, rate) in [
        (1.0, 10_000.0),
        (2.0, 20_000.0),
        (3.0, 40_000.0),
        (4.0, 70_000.0),
        (5.0, 100_000.0),
    ] {
        let club = json!({ "academyLevel": level });
        assert_eq!(training_compensation(&club, &graduate(1, 3.0)), rate * 3.0);
        assert_eq!(
            training_compensation(&club, &graduate(1, 0.0)),
            rate,
            "at least one season"
        );
    }
}

#[test]
fn a_raid_pays_training_compensation_instead_of_the_old_training_share_and_only_once() {
    let club = json!({ "academyLevel": 3 });
    let p = graduate(2, 2.0);
    let (training, development) = poaching_payment(&club, &p);
    assert_eq!(training, 80_000.0);
    assert_eq!(
        development,
        (engine::player::native::market_value(&p) * 0.35 * 0.4).round()
    );
    let mut paid = p.clone();
    jsv::set(&mut paid, "trainingCompPaid", json!(true));
    assert_eq!(poaching_payment(&club, &paid).0, 0.0, "never paid twice");
}

#[test]
fn selling_a_graduate_leaves_appearance_addon_and_buy_back_clauses() {
    let mut s = new_save(71);
    let g = graduate(9700, 3.0);
    let mut squad = items(get(&s.club, "squad")).to_vec();
    squad.push(g.clone());
    jsv::set(&mut s.club, "squad", Value::from(squad));
    s.sell_player(&json!(9700), 0.0);
    let kinds: Vec<String> = clauses(&s).iter().map(|c| to_str(get(c, "type"))).collect();
    assert!(
        kinds.contains(&"appearances".into())
            && kinds.contains(&"addon".into())
            && kinds.contains(&"buyBack".into()),
        "{kinds:?}"
    );
    // A bought-in senior's sale: only the add-on.
    let mut s2 = new_save(72);
    let other = items(get(&s2.club, "squad"))
        .iter()
        .find(|p| !is_graduate(p))
        .cloned()
        .unwrap();
    s2.sell_player(get(&other, "id"), 0.0);
    let kinds: Vec<String> = clauses(&s2)
        .iter()
        .map(|c| to_str(get(c, "type")))
        .collect();
    assert_eq!(kinds, vec!["addon".to_string()]);
}

#[test]
fn milestones_are_paid_once_and_clauses_expire() {
    let mut s = new_save(73);
    s.record_departure(
        &graduate(9800, 3.0),
        &json!("Nobody United"),
        1_000_000.0,
        "sale",
    );
    let mut paid_total = 0.0;
    let mut paid_each: Vec<(String, f64)> = Vec::new();
    for season in 1..=12 {
        s.season = f64::from(season);
        let before = num(get(&s.club, "balance"));
        let lines = s.process_transfer_clauses();
        paid_total += num(get(&s.club, "balance")) - before;
        for l in &lines {
            paid_each.push((l.clone(), f64::from(season)));
        }
    }
    // 25k + 50k + 100k appearance payments and a 100k add-on, each once.
    assert_eq!(paid_total, 275_000.0, "{paid_each:?}");
    assert!(clauses(&s).is_empty(), "everything paid or expired");
}

#[test]
fn buy_back_brings_the_graduate_home_once_and_expires() {
    let mut s = new_save(74);
    let g = graduate(9900, 3.0);
    let mut squad = items(get(&s.club, "squad")).to_vec();
    squad.push(g);
    jsv::set(&mut s.club, "squad", Value::from(squad));
    s.sell_player(&json!(9900), 0.0);
    let clause = clauses(&s)
        .into_iter()
        .find(|c| get(c, "type") == "buyBack")
        .unwrap();
    let price = num(get(&clause, "price"));
    jsv::set(&mut s.club, "balance", json!(price + 1_000_000.0));
    s.week = 10.0;
    assert!(
        s.activate_buy_back(get(&clause, "id"))
            .contains("transfer window")
    );
    s.week = 18.0;
    let msg = s.activate_buy_back(get(&clause, "id"));
    assert!(msg.contains("back"), "{msg}");
    assert!(find_by_id(get(&s.club, "squad"), &json!(9900)).is_some());
    assert!(
        !clauses(&s).iter().any(|c| get(c, "type") == "buyBack"),
        "used once"
    );
    // An unused buy-back lapses after three seasons.
    let mut s2 = new_save(75);
    s2.record_departure(&graduate(9901, 3.0), &json!("X"), 500_000.0, "sale");
    s2.season = 4.0;
    s2.process_transfer_clauses();
    assert!(!clauses(&s2).iter().any(|c| get(c, "type") == "buyBack"));
}

#[test]
fn a_walkout_pays_training_compensation() {
    let mut s = new_save(76);
    let mut p = graduate(9950, 2.0);
    jsv::set(&mut p, "age", json!(17));
    let before = num(get(&s.club, "balance"));
    let line = s.walkout_compensation(&p).unwrap();
    assert!(line.contains("training compensation"));
    let level = num(get(&s.club, "academyLevel"));
    assert_eq!(
        num(get(&s.club, "balance")) - before,
        training_compensation(&json!({ "academyLevel": level }), &p)
    );
    assert!(clauses(&s).iter().any(|c| get(c, "type") == "appearances"));
}

#[test]
fn illegal_approaches_are_fined_and_logged() {
    let mut s = new_save(77);
    jsv::set(
        &mut s.world,
        "pendingIllegal",
        json!([{ "offender": "Rival FC", "player": "Kid" }]),
    );
    s.settle_pending_departures();
    let log = items(get(&s.world, "disciplinary"));
    assert_eq!(log.len(), 1);
    assert_eq!(num(get(&log[0], "fine")), 50_000.0);
    assert_eq!(num(get(&log[0], "compensation")), 25_000.0);
    assert!(items(get(&s.world, "pendingIllegal")).is_empty());
}

#[test]
fn raids_in_the_tick_leave_appearance_clauses() {
    let mut found = false;
    for seed in 1..=40u32 {
        let mut s = new_save(seed);
        let academy: Vec<Value> = items(get(&s.club, "academy")).iter().map(|p| engine::session::merged(p, json!({ "potential": 95, "dynamicPotential": 95, "skill": 70, "homegrownAttachment": 0 }))).collect();
        jsv::set(&mut s.club, "academy", Value::from(academy));
        for _ in 0..10 {
            s.day = 7.0;
            s.advance_day();
            if clauses(&s).iter().any(|c| get(c, "reason") == "poached") {
                found = true;
            }
        }
        if found {
            break;
        }
    }
    assert!(found);
}

/// Regression: the new-season steps' changes to the world survive a rollover with no academy
/// events (they were overwritten by the rollover's copy).
#[test]
fn new_season_world_changes_survive_a_quiet_rollover() {
    let mut s = new_save(78);
    jsv::set(&mut s.club, "academy", json!([]));
    s.week = 34.0;
    s.day = 7.0;
    s.advance_day();
    assert_eq!(s.season, 2.0);
    assert_eq!(num(path(&s.world, &["board", "season"])), 2.0);
    assert!(truthy(path(&s.world, &["board", "objectives"])));
}
