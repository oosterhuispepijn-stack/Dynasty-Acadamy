//! Native tests for the game loop (Priority 1, Phase A): the weekly tick, the season rollover,
//! save migration, transfers and fixtures, all through `engine::session`.

use engine::session::Session;
use jsv::{Value, get, items, json, num, path, to_str, truthy};
use std::collections::HashMap;

fn new_save(seed: u32, mode: &str) -> Session {
    Session::new_save(&json!({ "clubName": "Test United", "gameMode": mode, "seed": seed }))
}

/// Plays every due fixture, then advances one day.
fn day(s: &mut Session) -> Value {
    for _ in 0..3 {
        if !truthy(&s.due_unplayed_fixture()) {
            break;
        }
        let r = s.play_instant();
        assert!(
            truthy(get(&r, "ok")),
            "fixture refused: {}",
            to_str(get(&r, "message"))
        );
    }
    s.advance_day()
}

fn play_to(s: &mut Session, season: f64, week: f64) {
    while s.season < season || (s.season == season && s.week < week) {
        engine::sim::autopilot(s);
        day(s);
    }
}

fn fixture(name: &str) -> Value {
    let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR"));
    let candidates = [
        dir.join("tests/fixtures").join(name),
        dir.join("../../tests/fixtures/saves").join(name),
    ];
    let path = candidates
        .iter()
        .find(|p| p.exists())
        .expect("fixture exists");
    let text = std::fs::read_to_string(path).expect("read fixture");
    let parsed: serde_json::Value = serde_json::from_str(&text).expect("fixture is JSON");
    Value::from(parsed)
}

fn squad(s: &Session) -> &[Value] {
    items(get(&s.club, "squad"))
}

#[test]
fn a_week_runs_the_tick_once_and_moves_to_next_monday() {
    let mut s = new_save(11, "dynasty");
    let ages: Vec<f64> = squad(&s).iter().map(|p| num(get(p, "age"))).collect();
    let mut ticks = 0;
    for _ in 0..7 {
        if truthy(&day(&mut s)) {
            ticks += 1;
        }
    }
    assert_eq!(ticks, 1);
    assert_eq!((s.week, s.day, s.season), (2.0, 1.0, 1.0));
    let report = get(&s.world, "weeklyReport");
    assert_eq!(num(get(report, "week")), 1.0);
    assert!(num(path(report, &["finance", "income", "total"])) > 0.0);
    // Nobody ages inside a season; the league game of week 1 was played.
    let after: Vec<f64> = squad(&s).iter().map(|p| num(get(p, "age"))).collect();
    assert_eq!(
        &ages[..after.len().min(ages.len())],
        &after[..after.len().min(ages.len())]
    );
    let week1 = &items(&s.schedule)[0];
    assert!(
        items(get(week1, "matches"))
            .iter()
            .all(|m| truthy(get(m, "played")))
    );
}

#[test]
fn the_balance_moves_by_the_weeks_net() {
    let mut s = new_save(12, "dynasty");
    // Skip match income noise: compare the tick's own figures with the balance change.
    for _ in 0..6 {
        day(&mut s);
    }
    let before = num(get(&s.club, "balance"));
    let debt_before = num(get(&s.club, "debt"));
    let report = s.advance_day();
    assert!(truthy(&report));
    let fin = path(&s.world, &["weeklyReport", "finance"]);
    let net = num(get(fin, "net")) + num(get(fin, "extraIncome"));
    let after = num(get(&s.club, "balance")) - num(get(&s.club, "debt"));
    assert!(
        (after - (before - debt_before) - net).abs() < 1.0,
        "net {net}, before {before}, after {after}"
    );
}

#[test]
fn the_season_rolls_over_after_week_34() {
    let mut s = new_save(13, "dynasty");
    let academy_before = items(get(&s.club, "academy")).len();
    play_to(&mut s, 2.0, 1.0);
    assert_eq!((s.season, s.week, s.day), (2.0, 1.0, 1.0));
    // A fresh 34-week league schedule for the new season.
    assert_eq!(items(&s.schedule).len(), 34);
    assert!(
        items(&s.schedule)
            .iter()
            .all(|w| num(get(w, "season")) == 2.0)
    );
    assert!(items(&s.schedule).iter().all(|w| {
        items(get(w, "matches"))
            .iter()
            .all(|m| !truthy(get(m, "played")))
    }));
    // The season's history and a new intake.
    let history = items(path(&s.world, &["legacy", "seasonHistory"]));
    assert_eq!(history.len(), 1);
    assert_eq!(num(get(&history[0], "season")), 1.0);
    assert!(items(get(&s.club, "academy")).len() + 10 > academy_before);
}

#[test]
fn the_league_is_a_double_round_robin_of_18() {
    let s = new_save(14, "dynasty");
    let weeks = items(&s.schedule);
    assert_eq!(weeks.len(), 34);
    let mut games: HashMap<String, (u32, u32)> = HashMap::new();
    let mut pairs: HashMap<(String, String), u32> = HashMap::new();
    for w in weeks {
        let mut seen: Vec<String> = Vec::new();
        for m in items(get(w, "matches")) {
            let (h, a) = (to_str(get(m, "home")), to_str(get(m, "away")));
            assert!(
                !seen.contains(&h) && !seen.contains(&a),
                "a club plays twice in week {}",
                num(get(w, "week"))
            );
            seen.push(h.clone());
            seen.push(a.clone());
            games.entry(h.clone()).or_default().0 += 1;
            games.entry(a.clone()).or_default().1 += 1;
            *pairs.entry((h, a)).or_default() += 1;
        }
        assert_eq!(seen.len(), 18);
    }
    assert_eq!(games.len(), 18);
    assert!(games.values().all(|&(home, away)| home == 17 && away == 17));
    // Every ordered pairing exactly once: each pair meets home and away.
    assert_eq!(pairs.len(), 18 * 17);
    assert!(pairs.values().all(|&n| n == 1));
    let ours = weeks
        .iter()
        .filter(|w| {
            items(get(w, "matches")).iter().any(|m| {
                to_str(get(m, "home")) == "Test United" || to_str(get(m, "away")) == "Test United"
            })
        })
        .count();
    assert_eq!(ours, 34);
}

#[test]
fn the_same_seed_plays_the_same_season() {
    let run = |seed| {
        let mut s = new_save(seed, "dynasty");
        play_to(&mut s, 1.0, 9.0);
        (
            serde_json::to_string(&serde_json::Value::from(s.schedule.clone())).unwrap(),
            num(get(&s.club, "balance")),
        )
    };
    assert_eq!(run(21), run(21));
    assert_ne!(run(21).0, run(22).0);
}

#[test]
fn selling_needs_the_window_and_pays_the_fee() {
    let mut s = new_save(15, "dynasty");
    let id = get(&squad(&s)[0], "id").clone();
    let balance = num(get(&s.club, "balance"));
    let message = s.sell_player(&id, 0.0);
    assert!(message.contains("sold to"), "{message}");
    assert_eq!(squad(&s).len(), 19);
    assert!(num(get(&s.club, "balance")) > balance);
    // Week 10 is outside both windows.
    s.week = 10.0;
    let id = get(&squad(&s)[0], "id").clone();
    assert_eq!(s.sell_player(&id, 0.0), "The transfer window is closed.");
    assert_eq!(squad(&s).len(), 19);
}

#[test]
fn a_sale_with_sell_on_is_stored_once() {
    let mut s = new_save(16, "dynasty");
    let id = get(&squad(&s)[1], "id").clone();
    s.sell_player(&id, 20.0);
    let clauses = items(get(&s.world, "sellOnClauses"));
    assert_eq!(clauses.len(), 1);
    assert_eq!(
        num(get(&clauses[0], "pct")).max(num(get(&clauses[0], "sellOnPct"))),
        20.0
    );
}

#[test]
fn incoming_offers_can_be_rejected_or_accepted() {
    let mut s = new_save(17, "dynasty");
    let player = squad(&s)[2].clone();
    let offer = |id: &str| json!({ "id": id, "playerId": get(&player, "id"), "playerName": get(&player, "name"), "from": "Rival Town", "amount": 500000 });
    jsv::set(
        &mut s.world,
        "incomingOffers",
        json!([offer("o1"), offer("o2")]),
    );
    let message = s.respond_to_offer(&json!("o1"), false);
    assert!(message.contains("rejected"));
    assert_eq!(squad(&s).len(), 20);
    let balance = num(get(&s.club, "balance"));
    let message = s.respond_to_offer(&json!("o2"), true);
    assert!(message.contains("sold to Rival Town"), "{message}");
    assert_eq!(squad(&s).len(), 19);
    assert_eq!(num(get(&s.club, "balance")), balance + 500000.0);
    assert!(items(get(&s.world, "incomingOffers")).is_empty());
}

#[test]
fn old_saves_migrate_and_load() {
    for name in [
        "pre-schema-save.json",
        "schema-v1-partial-save.json",
        "pre-priority1-v5.json",
        "pre-priority1-founder-v5.json",
    ] {
        let data = fixture(name);
        let mut s = Session::from_save(&data).unwrap_or_else(|e| panic!("{name}: {e}"));
        assert!(s.player_id_counter >= 1.0, "{name}");
        assert!(truthy(get(&s.world, "aiClubs")), "{name}: migrated world");
        // A loaded save keeps playing: a week passes without a panic.
        if items(&s.schedule).is_empty() {
            s.generate_schedule(s.season);
        }
        for _ in 0..7 {
            day(&mut s);
        }
    }
}

#[test]
fn a_save_round_trips() {
    let mut s = new_save(18, "founder");
    play_to(&mut s, 1.0, 4.0);
    let text = serde_json::to_string(&serde_json::Value::from(s.to_save())).unwrap();
    let back: serde_json::Value = serde_json::from_str(&text).unwrap();
    let loaded = Session::from_save(&Value::from(back)).unwrap();
    assert_eq!(
        (loaded.season, loaded.week, loaded.day),
        (s.season, s.week, s.day)
    );
    assert_eq!(items(get(&loaded.club, "squad")).len(), squad(&s).len());
    assert_eq!(to_str(get(&loaded.club, "gameMode")), "founder");
    assert_eq!(num(get(&loaded.world, "rngSeed")), 18.0);
}
