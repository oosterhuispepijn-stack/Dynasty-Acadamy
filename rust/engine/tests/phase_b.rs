//! Phase B: existing bugs, each confirmed by a test that failed before the fix.

use engine::session::Session;
use jsv::{Value, get, items, json, num, path, to_str};

fn new_save(seed: u32) -> Session {
    Session::new_save(&json!({ "clubName": "Bug Rovers", "gameMode": "dynasty", "seed": seed }))
}

/// B1: accepting an incoming offer with a sell-on stores the clause, exactly once.
#[test]
fn accepted_offer_with_sell_on_stores_the_clause_once() {
    let mut s = new_save(31);
    let player = items(get(&s.club, "squad"))[3].clone();
    let offer = json!({ "id": "o-sell", "playerId": get(&player, "id"), "playerName": get(&player, "name"), "from": "Harbor Town", "amount": 400000, "sellOn": 10 });
    jsv::set(&mut s.world, "incomingOffers", json!([offer]));
    s.respond_to_offer(&json!("o-sell"), true);
    // Answering the same offer again does nothing: it is gone.
    s.respond_to_offer(&json!("o-sell"), true);
    let clauses = items(get(&s.world, "sellOnClauses"));
    assert_eq!(clauses.len(), 1, "one clause stored");
    let c = &clauses[0];
    assert_eq!(num(get(c, "sellOnPct")), 10.0);
    assert_eq!(to_str(get(c, "buyer")), "Harbor Town");
    assert_eq!(num(get(c, "originalFee")), 400000.0);
    assert!(jsv::same(get(c, "playerId"), get(&player, "id")));
}

/// B1: an offer without a sell-on stores nothing.
#[test]
fn accepted_offer_without_sell_on_stores_nothing() {
    let mut s = new_save(32);
    let player = items(get(&s.club, "squad"))[3].clone();
    let offer = json!({ "id": "o-plain", "playerId": get(&player, "id"), "playerName": get(&player, "name"), "from": "Harbor Town", "amount": 400000, "sellOn": 0 });
    jsv::set(&mut s.world, "incomingOffers", json!([offer]));
    s.respond_to_offer(&json!("o-plain"), true);
    assert!(items(get(&s.world, "sellOnClauses")).is_empty());
}

/// B2: every academy raid that announces "15% sell-on retained" stores a 15% clause.
#[test]
fn poaching_stores_the_announced_sell_on() {
    let mut raids = 0;
    for seed in 1..=40u32 {
        let mut s = new_save(seed);
        // A whole academy of unprotected wonderkids: raids become likely.
        let academy: Vec<Value> = items(get(&s.club, "academy"))
            .iter()
            .map(|p| {
                let mut m = jsv::spread(p);
                m.insert("potential", json!(95));
                m.insert("dynamicPotential", json!(95));
                m.insert("skill", json!(70));
                m.insert("homegrownAttachment", json!(0));
                Value::from(m)
            })
            .collect();
        jsv::set(&mut s.club, "academy", Value::from(academy));
        for _ in 0..20 {
            let before = items(get(&s.world, "sellOnClauses")).len();
            s.day = 7.0;
            s.advance_day();
            let announced = items(path(&s.world, &["weeklyReport", "alerts"]))
                .iter()
                .filter(|a| to_str(a).contains("ACADEMY RAID"))
                .count();
            let stored: Vec<&Value> = items(get(&s.world, "sellOnClauses"))[..]
                .iter()
                .skip(before)
                .collect();
            assert_eq!(stored.len(), announced, "seed {seed}: one clause per raid");
            assert!(stored.iter().all(|c| num(get(c, "sellOnPct")) == 15.0));
            raids += announced;
        }
    }
    assert!(raids > 0, "the scenario produced at least one raid");
}

fn academy_player(id: f64, age: f64, potential: f64, years: f64) -> Value {
    let mut p = engine::player::native::random_player(json!(id), age, age, true, &json!({}));
    jsv::set(&mut p, "potential", json!(potential));
    jsv::set(&mut p, "dynamicPotential", json!(potential));
    let mut c = jsv::spread(get(&p, "contract"));
    c.insert("years", json!(years));
    jsv::set(&mut p, "contract", Value::from(c));
    p
}

/// B3: an academy player whose contract runs out is renewed for a year at potential 70+,
/// otherwise released, and the season review lists both.
#[test]
fn expiring_academy_contracts_renew_or_release() {
    let mut s = new_save(33);
    let keep = academy_player(9001.0, 16.0, 75.0, 1.0);
    let go = academy_player(9002.0, 16.0, 62.0, 1.0);
    let running = academy_player(9003.0, 16.0, 50.0, 3.0);
    jsv::set(&mut s.club, "academy", json!([keep, go, running]));
    let out =
        engine::game::native::season_end(&s.club, &s.world, &json!(1), &s.schedule, &json!(9100));
    let academy = items(path(&out, &["club", "academy"]));
    let find = |id: f64| academy.iter().find(|p| num(get(p, "id")) == id);
    let kept = find(9001.0).expect("potential 75 is retained");
    assert_eq!(num(path(kept, &["contract", "years"])), 1.0);
    assert!(find(9002.0).is_none(), "potential 62 is released");
    assert_eq!(
        num(path(
            find(9003.0).expect("still under contract"),
            &["contract", "years"]
        )),
        2.0
    );
    let events: Vec<String> = items(path(&out, &["summary", "events"]))
        .iter()
        .map(to_str)
        .collect();
    assert!(
        events
            .iter()
            .any(|e| e.contains("retained") && e.contains("1-year")),
        "{events:?}"
    );
    assert!(events.iter().any(|e| e.contains("released")), "{events:?}");
}

/// B4: a new save's contracts are spread over 1-4 years (under-18s at most 3).
#[test]
fn starting_contracts_are_staggered() {
    let mut all_years: Vec<f64> = Vec::new();
    for seed in 1..=10u32 {
        let s = new_save(seed);
        for p in items(get(&s.club, "squad"))
            .iter()
            .chain(items(get(&s.club, "academy")))
        {
            let years = num(path(p, &["contract", "years"]));
            assert!((1.0..=4.0).contains(&years), "years {years}");
            if num(get(p, "age")) < 18.0 {
                assert!(years <= 3.0, "an under-18 has at most 3 years");
            }
            all_years.push(years);
        }
        // Not everyone expires together: at least three different lengths in each squad.
        let mut squad_years: Vec<i64> = items(get(&s.club, "squad"))
            .iter()
            .map(|p| num(path(p, &["contract", "years"])) as i64)
            .collect();
        squad_years.sort_unstable();
        squad_years.dedup();
        assert!(squad_years.len() >= 3, "seed {seed}: {squad_years:?}");
    }
    for y in [1.0, 2.0, 3.0, 4.0] {
        assert!(all_years.contains(&y), "some contract of {y} years");
    }
}
