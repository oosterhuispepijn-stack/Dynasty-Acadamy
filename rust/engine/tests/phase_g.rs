//! Phase G: board objectives, reviews, warnings, Legend-only dismissal, spending limits.

use engine::session::Session;
use jsv::{Value, get, items, json, num, path, to_str, truthy};

fn new_save(seed: u32, difficulty: &str) -> Session {
    Session::new_save(
        &json!({ "clubName": "Board United", "gameMode": "dynasty", "difficulty": difficulty, "seed": seed }),
    )
}

fn review_at(s: &mut Session, week: f64) {
    // The review itself (advancing the calendar would also play the skipped fixtures).
    s.week = week;
    s.board_week(week);
}

fn titles(s: &Session) -> Vec<String> {
    items(get(&s.world, "inbox"))
        .iter()
        .map(|i| to_str(get(i, "title")))
        .collect()
}

#[test]
fn a_new_save_has_season_and_long_term_objectives() {
    let s = new_save(61, "academy-director");
    let board = get(&s.world, "board");
    let ids: Vec<String> = items(get(board, "objectives"))
        .iter()
        .map(|o| to_str(get(o, "id")))
        .collect();
    for id in [
        "league",
        "cup",
        "finances",
        "debuts",
        "youth",
        "infrastructure",
    ] {
        assert!(ids.contains(&id.to_string()), "{id} in {ids:?}");
    }
    assert_eq!(
        to_str(path(board, &["multi", "id"])),
        "promotion",
        "a tier-2 club is asked for promotion"
    );
    assert_eq!(to_str(get(board, "warning")), "none");
}

#[test]
fn objectives_scale_with_the_club() {
    let s2 = new_save(62, "academy-director");
    let mut s4 = new_save(62, "academy-director");
    jsv::set(&mut s4.world, "playerTier", json!(4));
    jsv::set(&mut s4.world, "board", Value::Null);
    s4.ensure_board();
    let youth = |s: &Session| {
        num(get(
            items(path(&s.world, &["board", "objectives"]))
                .iter()
                .find(|o| get(o, "id") == "youth")
                .unwrap(),
            "target",
        ))
    };
    assert!(
        youth(&s4) > youth(&s2),
        "a tier-4 club is asked for more youth minutes"
    );
}

#[test]
fn reviews_happen_in_weeks_12_24_and_34() {
    let mut s = new_save(63, "academy-director");
    review_at(&mut s, 11.0);
    assert!(items(path(&s.world, &["board", "reviews"])).is_empty());
    review_at(&mut s, 12.0);
    review_at(&mut s, 24.0);
    let reviews = items(path(&s.world, &["board", "reviews"]));
    assert_eq!(reviews.len(), 2);
    assert_eq!(num(get(&reviews[0], "week")), 12.0);
    assert!(titles(&s).iter().any(|t| t == "Board review"));
}

#[test]
fn warnings_below_35_and_20() {
    let mut s = new_save(64, "academy-director");
    // 25: even six objectives on track (+6) and a won match (+3) leave it below 35.
    jsv::set(&mut s.world, "boardConfidence", json!(25));
    review_at(&mut s, 12.0);
    let warning = to_str(path(&s.world, &["board", "warning"]));
    assert!(warning == "warning" || warning == "final", "{warning}");
    jsv::set(&mut s.world, "boardConfidence", json!(12));
    review_at(&mut s, 24.0);
    assert_eq!(to_str(path(&s.world, &["board", "warning"])), "final");
}

#[test]
fn only_legend_mode_dismisses_and_only_after_a_final_warning() {
    for (difficulty, can) in [
        ("legend", true),
        ("academy-director", false),
        ("youth-coach", false),
    ] {
        let mut s = new_save(65, difficulty);
        // At 3 without an earlier final warning: a final warning, not a dismissal.
        jsv::set(&mut s.world, "boardConfidence", json!(3));
        review_at(&mut s, 12.0);
        assert!(
            !truthy(get(&s.world, "gameOver")),
            "{difficulty}: no dismissal without a final warning first"
        );
        assert_eq!(to_str(path(&s.world, &["board", "warning"])), "final");
        // Still at or below 5 at the next review.
        jsv::set(&mut s.world, "boardConfidence", json!(2));
        review_at(&mut s, 24.0);
        assert_eq!(truthy(get(&s.world, "gameOver")), can, "{difficulty}");
    }
}

#[test]
fn low_confidence_limits_spending() {
    let mut s = new_save(66, "academy-director");
    jsv::set(&mut s.club, "balance", json!(1_000_000));
    jsv::set(&mut s.world, "boardConfidence", json!(60));
    assert!(s.spending_block("upgrade", 0.0).is_none());
    assert!(s.spending_block("transfer", 900_000.0).is_none());
    jsv::set(&mut s.world, "boardConfidence", json!(30));
    assert!(
        s.spending_block("upgrade", 0.0).is_some(),
        "upgrades frozen below 35"
    );
    assert!(
        s.spending_block("transfer", 150_000.0).is_none(),
        "a fee within 20% of the balance"
    );
    assert!(s.spending_block("transfer", 300_000.0).is_some());
    jsv::set(&mut s.world, "boardConfidence", json!(15));
    assert!(
        s.spending_block("transfer", 10_000.0).is_some(),
        "no fees below 20"
    );
    // The bid path honours it.
    s.generate_scout_reports();
    let target = items(&s.scout_reports)[0].clone();
    s.add_scout_target(get(&target, "id"));
    let (signed, message) = s.bid_on_target(get(&target, "id"), num(get(&target, "askingPrice")));
    assert!(!signed);
    assert!(message.contains("board"), "{message}");
}

#[test]
fn cup_results_move_confidence() {
    let mut s = new_save(67, "academy-director");
    let before = num(get(&s.world, "boardConfidence"));
    s.board_cup_result(true);
    assert_eq!(num(get(&s.world, "boardConfidence")), before + 1.0);
    s.board_cup_result(false);
    assert_eq!(num(get(&s.world, "boardConfidence")), before);
}

#[test]
fn old_saves_get_a_board_on_load() {
    let file = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("tests/fixtures/pre-priority1-v5.json");
    let raw = Value::from(
        serde_json::from_str::<serde_json::Value>(&std::fs::read_to_string(file).unwrap()).unwrap(),
    );
    assert!(!truthy(path(&raw, &["world", "board"])));
    let s = Session::from_save(&raw).unwrap();
    assert_eq!(items(path(&s.world, &["board", "objectives"])).len(), 6);
}

#[test]
fn the_season_review_and_long_term_objective_run_through_a_rollover() {
    let mut s = new_save(68, "academy-director");
    while s.season < 2.0 {
        engine::sim::autopilot(&mut s);
        s.advance_day();
    }
    let board = get(&s.world, "board");
    assert_eq!(num(get(board, "season")), 2.0, "new season's objectives");
    let reviews = items(get(board, "reviews"));
    assert_eq!(reviews.len(), 3, "weeks 12, 24 and 34 reviewed");
    assert!(titles(&s).iter().any(|t| t == "Board: season review"));
    assert!(truthy(get(board, "multi")));
}
