//! Phase C: one fixture calendar with rest days, playable continental games, daily fitness.

use engine::calendar::{abs_day, clashes, resolve_rest};
use engine::session::Session;
use jsv::{Value, get, items, json, num, path, to_str, truthy};

fn new_save(seed: u32) -> Session {
    Session::new_save(&json!({ "clubName": "Calendar City", "gameMode": "dynasty", "seed": seed }))
}

fn with_campaign(s: &mut Session, id: &str) {
    let campaign = engine::league::native::create_continental_campaign(&json!(id));
    jsv::set(&mut s.world, "continental", campaign);
    s.sync_calendar();
}

fn overdue(s: &Session) -> Vec<Value> {
    let now = abs_day(s.week, s.day);
    s.player_fixtures()
        .into_iter()
        .filter(|f| {
            !truthy(get(f, "played")) && abs_day(num(get(f, "week")), num(get(f, "day"))) < now
        })
        .collect()
}

/// 100 seeded seasons (50 seeds x 2), half of them with a Champions League campaign: no two
/// matches of the club without a rest day, and no senior fixture left unplayed.
#[test]
fn hundred_seasons_without_clashes_or_unplayed_fixtures() {
    let mut continental = 0;
    for seed in 1..=50u32 {
        let mut s = new_save(seed);
        if seed % 2 == 0 {
            with_campaign(&mut s, "champions");
        }
        let target = s.season + 2.0;
        while s.season < target {
            let fixtures = s.player_fixtures();
            assert!(
                clashes(&fixtures).is_empty(),
                "seed {seed} s{} w{}: {:?}",
                s.season,
                s.week,
                clashes(&fixtures)
            );
            assert!(
                overdue(&s).is_empty(),
                "seed {seed}: overdue {:?}",
                overdue(&s)
            );
            if s.week == 34.0 && s.day == 7.0 {
                // The last day: everything this season is played once today's games are.
                while truthy(&s.due_fixture()) {
                    assert!(truthy(get(&s.play_instant(), "ok")));
                }
                assert!(
                    s.player_fixtures().iter().all(|f| truthy(get(f, "played"))),
                    "seed {seed}: season ends with unplayed fixtures"
                );
            }
            let due = s.due_fixture();
            if get(&due, "competition") == "continental" {
                continental += 1;
            }
            engine::sim::autopilot(&mut s);
            s.advance_day();
            if seed % 2 == 0
                && s.week == 1.0
                && s.day == 1.0
                && !truthy(get(&s.world, "continental"))
            {
                with_campaign(&mut s, "europa");
            }
        }
    }
    assert!(
        continental >= 100,
        "continental games were played ({continental})"
    );
}

#[test]
fn match_days_follow_the_calendar() {
    let mut s = new_save(3);
    with_campaign(&mut s, "champions");
    for f in s.player_fixtures() {
        let day = num(get(&f, "day"));
        match get(&f, "competition").as_str() {
            Some("league") => assert!(day == 6.0 || day == 7.0, "league on {day}"),
            Some("continental") => assert_eq!(day, 2.0),
            _ => assert!((3.0..=5.0).contains(&day), "cup on {day}"),
        }
    }
    // Every league match of every club is on a weekend.
    for w in items(&s.schedule) {
        for m in items(get(w, "matches")) {
            let d = num(get(m, "matchDay"));
            assert!(d == 6.0 || d == 7.0);
        }
    }
}

/// A Tuesday continental game and a Wednesday cup tie in one week: the tie moves to Thursday.
#[test]
fn a_cup_tie_after_a_continental_game_moves_to_thursday() {
    let mut list = vec![
        json!({ "key": "league-29", "competition": "league", "week": 29, "day": 7, "played": false }),
        json!({ "key": "continental-5", "competition": "continental", "week": 30, "day": 2, "played": false }),
        json!({ "key": "nationalCup-4", "competition": "nationalCup", "week": 30, "day": 3, "played": false }),
        json!({ "key": "league-30", "competition": "league", "week": 30, "day": 6, "played": false }),
    ];
    assert_eq!(clashes(&list).len(), 1);
    resolve_rest(&mut list);
    assert!(clashes(&list).is_empty());
    assert_eq!(num(get(&list[2], "day")), 4.0);
    assert_eq!(num(get(&list[3], "day")), 6.0);
    // A Thursday tie with a Saturday league game, then a Friday one: Saturday moves to Sunday.
    let mut list = vec![
        json!({ "key": "a", "competition": "leagueCup", "week": 5, "day": 5, "played": true }),
        json!({ "key": "b", "competition": "league", "week": 5, "day": 6, "played": false }),
    ];
    resolve_rest(&mut list);
    assert_eq!(num(get(&list[1], "day")), 7.0);
}

#[test]
fn a_continental_game_is_a_real_match() {
    let mut s = new_save(5);
    with_campaign(&mut s, "champions");
    let first = s
        .player_fixtures()
        .into_iter()
        .find(|f| get(f, "competition") == "continental")
        .expect("group game");
    assert_eq!(
        (num(get(&first, "week")), num(get(&first, "day"))),
        (8.0, 2.0)
    );
    while abs_day(s.week, s.day) < abs_day(8.0, 2.0) {
        engine::sim::autopilot(&mut s);
        s.advance_day();
    }
    let apps = |s: &Session| -> f64 {
        items(get(&s.club, "squad"))
            .iter()
            .map(|p| num(path(p, &["stats", "appearances"])))
            .sum()
    };
    let before = apps(&s);
    let due = s.due_fixture();
    assert_eq!(get(&due, "competition"), "continental");
    let r = s.play_instant();
    assert!(truthy(get(&r, "ok")), "{}", to_str(get(&r, "message")));
    assert!(apps(&s) >= before + 11.0, "appearances counted");
    let campaign = get(&s.world, "continental");
    assert_eq!(items(get(campaign, "groupResults")).len(), 1);
    assert!(truthy(get(&items(get(campaign, "fixtures"))[0], "played")));
}

#[test]
fn advancing_never_skips_a_due_fixture() {
    let mut s = new_save(6);
    let first = s.next_fixture();
    s.week = num(get(&first, "week"));
    s.day = num(get(&first, "day"));
    assert!(truthy(&s.due_fixture()));
    s.advance_day();
    let same = s
        .player_fixtures()
        .into_iter()
        .find(|f| get(f, "key") == get(&first, "key"))
        .unwrap();
    assert!(
        truthy(get(&same, "played")),
        "the due fixture was played before the day moved on"
    );
}

#[test]
fn an_old_campaign_without_fixtures_gets_them_on_load() {
    let mut s = new_save(7);
    let campaign = engine::league::native::create_continental_campaign(&json!("conference"));
    jsv::set(&mut s.world, "continental", campaign);
    assert!(!get(get(&s.world, "continental"), "fixtures").is_array());
    let text = serde_json::to_string(&serde_json::Value::from(s.to_save())).unwrap();
    let loaded = Session::from_save(&Value::from(
        serde_json::from_str::<serde_json::Value>(&text).unwrap(),
    ))
    .unwrap();
    let fixtures = items(path(&loaded.world, &["continental", "fixtures"]));
    assert_eq!(fixtures.len(), 3, "three group games");
}

#[test]
fn bans_are_served_per_match() {
    let mut s = new_save(8);
    let banned = get(&items(get(&s.club, "squad"))[0], "id").clone();
    let squad: Vec<Value> = items(get(&s.club, "squad"))
        .iter()
        .map(|p| {
            if jsv::same(get(p, "id"), &banned) {
                engine::session::merged(p, json!({ "suspension": 2 }))
            } else {
                p.clone()
            }
        })
        .collect();
    jsv::set(&mut s.club, "squad", Value::from(squad));
    let ban = |s: &Session| {
        num(get(
            engine::session::find_by_id(get(&s.club, "squad"), &banned).unwrap(),
            "suspension",
        ))
    };
    let mut played = 0;
    while played < 2 {
        if truthy(&s.due_fixture()) {
            assert!(truthy(get(&s.play_instant(), "ok")));
            played += 1;
            assert_eq!(ban(&s), 2.0 - f64::from(played));
        } else {
            s.advance_day();
        }
    }
    // A week passing does not shorten a ban any more.
    let mut s2 = new_save(9);
    let squad: Vec<Value> = items(get(&s2.club, "squad"))
        .iter()
        .map(|p| engine::session::merged(p, json!({ "suspension": 3 })))
        .collect();
    jsv::set(&mut s2.club, "squad", Value::from(squad));
    let tick =
        engine::game::native::weekly_tick(&s2.club, &s2.world, &json!(1), &json!(1), &json!(500));
    assert!(
        items(path(&tick, &["club", "squad"]))
            .iter()
            .all(|p| num(get(p, "suspension")) == 3.0)
    );
}

/// Calibration: two matches a week with the same XI tire it out and injure more players than
/// rotating two XIs (each playing once a week).
#[test]
fn rotation_beats_playing_the_same_eleven_twice_a_week() {
    let (mut same_fitness, mut rotate_fitness) = (0.0, 0.0);
    let (mut same_injuries, mut rotate_injuries) = (0usize, 0usize);
    // 100 seeds: injuries are rare events, so a smaller sample is too noisy for the ratio.
    let seeds = 100u32;
    for seed in 1..=seeds {
        for rotate in [false, true] {
            let mut s = new_save(seed);
            let squad: Vec<Value> = (0..22)
                .map(|i| {
                    let pos = [
                        "GK", "CB", "CB", "LB", "RB", "CM", "CM", "CAM", "LW", "RW", "ST",
                    ][i % 11];
                    let mut p = engine::player::native::random_player(
                        json!(5000 + i),
                        24.0,
                        28.0,
                        false,
                        &json!({}),
                    );
                    jsv::set(&mut p, "position", json!(pos));
                    jsv::set(&mut p, "skill", json!(70));
                    jsv::set(&mut p, "fitness", json!(100));
                    p
                })
                .collect();
            jsv::set(&mut s.club, "squad", Value::from(squad));
            let ids = |half: usize| -> Value {
                Value::from(
                    (0..11)
                        .map(|i| json!(5000 + half * 11 + i))
                        .collect::<Vec<_>>(),
                )
            };
            let opponent = s.build_opponent_team(&json!("Nobody FC"));
            let mut injuries = 0usize;
            let mut kickoff = 0.0;
            for week in 0..6 {
                for (m, rest_days) in [(0usize, 3), (1usize, 4)] {
                    let half = if rotate { m } else { 0 };
                    let mut tactics = jsv::spread(get(&s.club, "tactics"));
                    tactics.insert("formation", json!("4-3-3"));
                    tactics.insert("lineup", ids(half));
                    jsv::set(&mut s.club, "tactics", Value::from(tactics));
                    if week >= 4 {
                        let xi = ids(half);
                        kickoff += items(get(&s.club, "squad"))
                            .iter()
                            .filter(|p| items(&xi).iter().any(|id| jsv::same(id, get(p, "id"))))
                            .map(|p| num(get(p, "fitness")))
                            .sum::<f64>()
                            / 11.0;
                    }
                    let team = json!({ "name": get(&s.club, "name"), "squad": get(&s.club, "squad"), "tactics": get(&s.club, "tactics") });
                    let result = engine::r#match::native::match_engine::simulate(
                        &team,
                        &opponent,
                        &json!({}),
                    );
                    injuries += items(get(&result, "injuries")).len();
                    let squad = engine::match_flow::native::apply_result_to_squad(
                        get(&s.club, "squad"),
                        &result,
                        &json!(true),
                    );
                    jsv::set(&mut s.club, "squad", Value::from(squad));
                    for _ in 0..rest_days {
                        s.daily_recovery();
                    }
                }
            }
            if rotate {
                rotate_fitness += kickoff / 4.0;
                rotate_injuries += injuries;
            } else {
                same_fitness += kickoff / 4.0;
                same_injuries += injuries;
            }
        }
    }
    let (same_fitness, rotate_fitness) = (
        same_fitness / f64::from(seeds),
        rotate_fitness / f64::from(seeds),
    );
    println!(
        "kick-off fitness weeks 5-6: same XI {same_fitness:.1}, rotated {rotate_fitness:.1}; injuries {same_injuries} vs {rotate_injuries}"
    );
    assert!(
        rotate_fitness >= 90.0,
        "rotated XIs stay fresh ({rotate_fitness:.1})"
    );
    assert!(
        same_fitness <= rotate_fitness - 15.0,
        "the same XI tires ({same_fitness:.1} vs {rotate_fitness:.1})"
    );
    assert!(
        same_injuries as f64 >= rotate_injuries as f64 * 1.2,
        "more injuries with the same XI ({same_injuries} vs {rotate_injuries})"
    );
}
