//! Phase E: squad registration and homegrown rules.

use engine::registration::{
    auto_list, capacity, eligible_squad, is_club_trained, is_exempt, is_homegrown, validate,
};
use engine::session::{Session, find_by_id, merged};
use jsv::{Value, get, items, json, num, path, to_str, truthy};

fn new_save(seed: u32) -> Session {
    Session::new_save(&json!({ "clubName": "List Rovers", "gameMode": "dynasty", "seed": seed }))
}

fn senior(id: i64, skill: f64, club: f64, country: f64) -> Value {
    let mut p = engine::player::native::random_player(json!(id), 25.0, 25.0, false, &json!({}));
    jsv::set(&mut p, "skill", json!(skill));
    jsv::set(
        &mut p,
        "clubHistory",
        json!({ "clubSeasons15to21": club, "countrySeasons15to21": country, "hgStatusSet": true }),
    );
    p
}

fn refs(v: &[Value]) -> Vec<&Value> {
    v.iter().collect()
}

#[test]
fn places_shrink_with_missing_homegrown_players() {
    let ct: Vec<Value> = (0..8).map(|i| senior(i, 60.0, 3.0, 3.0)).collect();
    let assoc: Vec<Value> = (10..18).map(|i| senior(i, 60.0, 0.0, 3.0)).collect();
    assert_eq!(capacity(&refs(&ct)), 25, "8 club-trained");
    let mut mix: Vec<Value> = ct[..4].to_vec();
    mix.extend(assoc[..4].iter().cloned());
    assert_eq!(
        capacity(&refs(&mix)),
        25,
        "4 club-trained + 4 association-trained"
    );
    let mut two: Vec<Value> = ct[..2].to_vec();
    two.extend(assoc.iter().cloned());
    assert_eq!(
        capacity(&refs(&two)),
        23,
        "only 4 association-trained count: 2 + 4 = 6 of 8"
    );
    assert_eq!(capacity(&[]), 17, "no homegrown player: 8 places lost");
}

#[test]
fn the_automatic_list_is_legal_and_strong() {
    let mut squad: Vec<Value> = (0..30)
        .map(|i| senior(i, 50.0 + i as f64, 0.0, 0.0))
        .collect();
    squad.extend((100..105).map(|i| senior(i, 40.0, 3.0, 3.0)));
    let ids = auto_list(&squad);
    assert!(validate(&squad, &ids).is_ok());
    // 5 club-trained -> 5 counted, 22 places; the 17 best foreigners fill the rest.
    assert_eq!(ids.len(), 22);
    assert!(
        ids.iter().any(|id| num(id) == 29.0),
        "the best player is listed"
    );
    let mut too_many = ids.clone();
    too_many.push(json!(0));
    assert!(validate(&squad, &too_many).is_err());
}

#[test]
fn unregistered_players_cannot_play() {
    let mut s = new_save(51);
    let star = items(get(&s.club, "squad"))
        .iter()
        .filter(|p| !is_exempt(p))
        .max_by(|a, b| num(get(a, "skill")).total_cmp(&num(get(b, "skill"))))
        .cloned()
        .unwrap();
    let id = get(&star, "id").clone();
    s.set_registered(&id, false, false).unwrap();
    assert!(
        !eligible_squad(&s.club, false)
            .iter()
            .any(|p| jsv::same(get(p, "id"), &id))
    );
    // Even in a manual line-up.
    let auto = engine::r#match::native::match_engine::get_best_eleven(
        get(&s.club, "squad"),
        &json!("4-3-3"),
        &json!(null),
    );
    let mut lineup: Vec<Value> = auto
        .iter()
        .map(|sl| path(sl, &["player", "id"]).clone())
        .collect();
    lineup[10] = id.clone();
    let mut tactics = jsv::spread(get(&s.club, "tactics"));
    tactics.insert("formation", json!("4-3-3"));
    tactics.insert("lineup", Value::from(lineup));
    jsv::set(&mut s.club, "tactics", Value::from(tactics));
    let mut played = false;
    for _ in 0..3 {
        while !truthy(&s.due_fixture()) {
            s.advance_day();
        }
        let prep = s.prepare_match();
        let team = if truthy(get(&prep, "isPlayerHome")) {
            get(&prep, "homeTeam")
        } else {
            get(&prep, "awayTeam")
        };
        assert!(
            !items(get(team, "squad"))
                .iter()
                .any(|p| jsv::same(get(p, "id"), &id))
        );
        let r = s.play_instant();
        assert!(truthy(get(&r, "ok")));
        let stats = num(path(
            find_by_id(get(&s.club, "squad"), &id).unwrap(),
            &["stats", "appearances"],
        ));
        played |= stats > 0.0;
    }
    assert!(!played, "an unregistered player never appears");
}

#[test]
fn under_22s_need_no_place_and_emergencies_bring_in_the_academy() {
    let mut s = new_save(52);
    jsv::set(
        &mut s.club,
        "registration",
        json!({ "domestic": [], "continental": [], "confirmedWindow": null }),
    );
    let eligible = eligible_squad(&s.club, false);
    assert!(
        eligible
            .iter()
            .all(|p| is_exempt(p) || num(get(p, "age")) >= 16.0 && num(get(p, "age")) <= 21.0)
    );
    // With an empty list only the under-22s are left: fewer than 14, so academy 16+ join.
    let seniors_exempt = items(get(&s.club, "squad"))
        .iter()
        .filter(|p| is_exempt(p))
        .count();
    if seniors_exempt < 14 {
        let academy_cover = items(get(&s.club, "academy"))
            .iter()
            .filter(|p| num(get(p, "age")) >= 16.0)
            .count();
        assert_eq!(eligible.len(), seniors_exempt + academy_cover);
    }
}

#[test]
fn lists_lock_outside_the_window_and_auto_register_at_the_deadline() {
    let mut s = new_save(53);
    let squad = items(get(&s.club, "squad")).to_vec();
    let listed = items(path(&s.club, &["registration", "domestic"])).to_vec();
    assert!(validate(&squad, &listed).is_ok());
    s.week = 10.0;
    assert!(
        s.set_registered(&listed[0], false, false).is_err(),
        "no removals outside a window"
    );
    s.week = 5.0;
    s.day = 7.0;
    jsv::set(
        &mut s.club,
        "registration",
        json!({ "domestic": [], "continental": [], "confirmedWindow": null }),
    );
    s.advance_day();
    let titles: Vec<String> = items(get(&s.world, "inbox"))
        .iter()
        .map(|i| to_str(get(i, "title")))
        .collect();
    assert!(
        titles.iter().any(|t| t == "Squad registered automatically"),
        "{titles:?}"
    );
    assert!(!items(path(&s.club, &["registration", "domestic"])).is_empty());
    // A confirmed, legal list is left alone.
    let mut s = new_save(54);
    s.week = 20.0;
    s.confirm_registration().unwrap();
    s.day = 7.0;
    s.advance_day();
    let titles: Vec<String> = items(get(&s.world, "inbox"))
        .iter()
        .map(|i| to_str(get(i, "title")))
        .collect();
    assert!(!titles.iter().any(|t| t == "Squad registered automatically"));
}

#[test]
fn migration_marks_homegrown_players_and_fills_ai_squads() {
    let mut hg = 0usize;
    let mut total = 0usize;
    for name in ["pre-priority1-v5.json", "pre-priority1-founder-v5.json"] {
        let file = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("tests/fixtures")
            .join(name);
        let raw = Value::from(
            serde_json::from_str::<serde_json::Value>(&std::fs::read_to_string(file).unwrap())
                .unwrap(),
        );
        let s = Session::from_save(&raw).unwrap();
        for p in items(get(&s.club, "squad"))
            .iter()
            .chain(items(get(&s.club, "academy")))
        {
            if truthy(get(p, "homegrown")) {
                assert!(is_club_trained(p), "homegrown: true counts as club-trained");
            }
        }
        for c in items(get(&s.world, "aiClubs")) {
            let n = items(get(c, "squad")).len();
            assert!((22..=28).contains(&n), "AI squad of {n}");
            for p in items(get(c, "squad")) {
                total += 1;
                hg += usize::from(is_homegrown(p));
            }
        }
        assert!(truthy(get(&s.club, "registration")));
    }
    let share = hg as f64 / total as f64;
    assert!(
        (0.62..=0.78).contains(&share),
        "about 70% of AI seniors homegrown ({share:.2})"
    );
}

#[test]
fn the_founder_objective_counts_the_final_xi() {
    let xi: Vec<Value> = (0..11)
        .map(|i| senior(i, 70.0, if i < 9 { 3.0 } else { 0.0 }, 3.0))
        .collect();
    let club = json!({ "gameMode": "founder", "squad": xi.clone() });
    let done = engine::objectives::native::evaluate(
        &json!({ "club": club.clone(), "competitionId": "champions", "won": true, "season": 4, "week": 33, "xi": xi.clone() }),
    );
    assert!(
        truthy(get(&done, "completed")),
        "9 of 11 club-trained (82%)"
    );
    let weaker: Vec<Value> = xi
        .iter()
        .enumerate()
        .map(|(i, p)| {
            if i < 7 {
                p.clone()
            } else {
                merged(
                    p,
                    json!({ "clubHistory": { "clubSeasons15to21": 0, "countrySeasons15to21": 3 } }),
                )
            }
        })
        .collect();
    let not = engine::objectives::native::evaluate(
        &json!({ "club": club, "competitionId": "champions", "won": true, "season": 4, "week": 33, "xi": weaker }),
    );
    assert!(
        !truthy(get(&not, "completed")),
        "7 of 11 (64%) is not enough"
    );
}

#[test]
fn lists_stay_legal_through_seasons() {
    for seed in 1..=6u32 {
        let mut s = new_save(seed);
        while s.season < 3.0 {
            engine::sim::autopilot(&mut s);
            s.advance_day();
            if s.day == 1.0 {
                let squad = items(get(&s.club, "squad")).to_vec();
                let ids = items(path(&s.club, &["registration", "domestic"])).to_vec();
                assert!(
                    validate(&squad, &ids).is_ok(),
                    "seed {seed} s{} w{}",
                    s.season,
                    s.week
                );
            }
        }
    }
}
