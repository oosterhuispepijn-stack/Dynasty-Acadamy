//! Phase I: the repaired economy and the financial regulations.

use engine::session::Session;
use jsv::{Value, get, items, json, num, path, truthy};

fn new_save(seed: u32, mode: &str, difficulty: &str) -> Session {
    Session::new_save(
        &json!({ "clubName": "Ledger Town", "gameMode": mode, "difficulty": difficulty, "seed": seed }),
    )
}

fn patch_ledger(s: &mut Session, fields: Value) {
    let next = engine::session::merged(get(&s.world, "finance"), fields);
    jsv::set(&mut s.world, "finance", next);
}

fn weekly(s: &Session) -> Value {
    let config = engine::difficulty::native::config(&s.world);
    engine::economy::native::weekly_finances(
        &s.club,
        &s.world,
        &json!({ "incomeMultiplier": engine::difficulty::native::factor(config, "income") }),
    )
}

/// Bug: training raised a contracted player's wage to skill x 100 every week, so wage bills
/// crept up mid-contract (a Founder club went from 34k to 81k a week in one season).
#[test]
fn development_does_not_raise_a_contracted_wage() {
    let mut p = engine::player::native::random_player(json!(1), 19.0, 19.0, false, &json!({}));
    jsv::set(
        &mut p,
        "contract",
        json!({ "wage": 1000, "years": 3, "type": "professional" }),
    );
    jsv::set(&mut p, "skill", json!(60));
    let developed = engine::player::native::develop(&p, 0.5, &json!({})).unwrap();
    assert_eq!(num(path(&developed, &["contract", "wage"])), 1000.0);
}

#[test]
fn every_start_is_compliant_and_breaks_even() {
    for mode in ["dynasty", "founder"] {
        for difficulty in [
            "youth-coach",
            "academy-director",
            "dynasty-architect",
            "football-genius",
            "legend",
        ] {
            let s = new_save(81, mode, difficulty);
            let f = weekly(&s);
            let income = num(path(&f, &["income", "total"]));
            let wages = num(path(&f, &["expenses", "squadWages"]));
            assert!(
                num(get(&f, "net")) >= 0.0,
                "{mode} {difficulty}: net {}",
                num(get(&f, "net"))
            );
            let (ratio, _, limit) = s.cost_ratios();
            assert!(
                ratio <= limit,
                "{mode} {difficulty}: ratio {ratio:.2} over {limit}"
            );
            if mode == "founder" {
                assert!(
                    wages <= income * 0.6 + 1.0,
                    "{difficulty}: founder wages {wages} of {income}"
                );
                let squad = items(get(&s.club, "squad"));
                assert!((18..=20).contains(&squad.len()));
                let age =
                    squad.iter().map(|p| num(get(p, "age"))).sum::<f64>() / squad.len() as f64;
                assert!(age <= 22.0, "a young squad ({age:.1})");
            }
        }
    }
}

#[test]
fn breaches_bring_a_warning_then_a_restriction_then_a_deduction() {
    let mut s = new_save(82, "dynasty", "academy-director");
    for breach in 1..=3 {
        // A season where wages took all the revenue.
        patch_ledger(
            &mut s,
            json!({ "revenue": 1_000_000, "wages": 2_000_000, "graceSeason": null }),
        );
        s.week = 34.0;
        let lines = s.finance_season_end();
        match breach {
            1 => assert!(lines.iter().any(|l| l.contains("warning")), "{lines:?}"),
            2 => {
                assert!(truthy(path(&s.world, &["finance", "restricted"])));
                assert!(s.spending_block("transfer", 1000.0).is_some());
            }
            _ => {
                assert_eq!(num(path(&s.world, &["pointsDeduction", "points"])), 6.0);
                assert_eq!(
                    num(path(&s.world, &["pointsDeduction", "season"])),
                    s.season + 1.0
                );
            }
        }
    }
    // A compliant season resets the count.
    patch_ledger(&mut s, json!({ "revenue": 1_000_000, "wages": 400_000 }));
    s.finance_season_end();
    assert_eq!(num(path(&s.world, &["finance", "breaches"])), 0.0);
}

#[test]
fn heavy_debt_means_administration_not_game_over() {
    let mut s = new_save(83, "dynasty", "academy-director");
    jsv::set(&mut s.club, "debt", json!(5_000_000));
    patch_ledger(&mut s, json!({ "revenue": 3_000_000, "wages": 1_000_000 }));
    s.finance_season_end();
    assert!(truthy(path(&s.world, &["finance", "administration"])));
    assert_eq!(num(path(&s.world, &["pointsDeduction", "points"])), 9.0);
    assert!(
        s.spending_block("upgrade", 0.0).is_some(),
        "spending frozen"
    );
    assert!(s.spending_block("transfer", 1.0).is_some());
    assert!(
        s.wage_pressure_block(1000.0, 2000.0).is_some(),
        "no wage rises"
    );
    assert!(!truthy(get(&s.world, "gameOver")));
    // Debt under half a season's revenue: out of administration.
    jsv::set(&mut s.club, "debt", json!(100_000));
    patch_ledger(&mut s, json!({ "revenue": 3_000_000, "wages": 1_000_000 }));
    s.finance_season_end();
    assert!(!truthy(path(&s.world, &["finance", "administration"])));
}

#[test]
fn a_deduction_counts_in_the_table() {
    let mut s = new_save(84, "dynasty", "academy-director");
    jsv::set(
        &mut s.world,
        "pointsDeduction",
        json!({ "season": 1, "points": 9 }),
    );
    let teams = engine::league::native::teams_for_tier(
        get(&s.world, "aiClubs"),
        &json!(2),
        get(&s.club, "name"),
        &json!(2),
    );
    let table = engine::league::native::sort_table(&Value::from(
        engine::league::native::table_from_schedule(&s.schedule, &Value::from(teams)),
    ));
    let after = engine::finance::apply_deduction(table, &s.world, get(&s.club, "name"), 1.0);
    let ours = after
        .iter()
        .find(|r| jsv::same(get(r, "name"), get(&s.club, "name")))
        .unwrap();
    assert_eq!(num(get(ours, "points")), -9.0);
    assert_eq!(engine::board::league_position(&s), 18.0);
    s.season = 2.0;
    let _ = &mut s;
}

#[test]
fn transfer_fees_are_spread_over_the_contract_and_agent_fees_count() {
    let mut s = new_save(85, "dynasty", "academy-director");
    let (before, _, _) = s.cost_ratios();
    s.record_transfer_fee(&json!(1), 5_000_000.0, 10.0);
    let a = items(path(&s.world, &["finance", "amortisation"]));
    assert_eq!(num(get(&a[0], "years")), 5.0, "at most 5 years");
    let (after, _, _) = s.cost_ratios();
    assert!(after > before);
    s.record_agent_fee(20_000.0);
    assert_eq!(num(path(&s.world, &["finance", "agentFees"])), 20_000.0);
}

#[test]
fn old_saves_get_one_grace_season() {
    let file = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("tests/fixtures/pre-priority1-v5.json");
    let raw = Value::from(
        serde_json::from_str::<serde_json::Value>(&std::fs::read_to_string(file).unwrap()).unwrap(),
    );
    let mut s = Session::from_save(&raw).unwrap();
    assert_eq!(num(path(&s.world, &["finance", "graceSeason"])), s.season);
    patch_ledger(&mut s, json!({ "revenue": 1_000_000, "wages": 5_000_000 }));
    let lines = s.finance_season_end();
    assert!(lines.iter().any(|l| l.contains("grace")), "{lines:?}");
    assert_eq!(num(path(&s.world, &["finance", "breaches"])), 0.0);
}
