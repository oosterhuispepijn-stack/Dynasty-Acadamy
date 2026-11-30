//! Headless simulation report (Priority 1, Phase A).
//!
//!   cargo run --release --example sim -- [--seasons 20] [--seeds 1-8] [--mode dynasty]
//!       [--difficulty academy-director]
//!
//! Prints a Markdown report: intake potential, academy development by 23, squad sizes,
//! income against wages per tier, debt, fixtures and sackings.
#[global_allocator]
static GLOBAL: mimalloc::MiMalloc = mimalloc::MiMalloc;

use engine::sim::{RunConfig, RunStats, pct, run};
use std::collections::BTreeMap;

fn arg(name: &str, default: &str) -> String {
    let args: Vec<String> = std::env::args().collect();
    args.iter()
        .position(|a| a == name)
        .and_then(|i| args.get(i + 1).cloned())
        .unwrap_or_else(|| default.to_string())
}

fn seeds(spec: &str) -> Vec<u32> {
    match spec.split_once('-') {
        Some((a, b)) => (a.parse().unwrap_or(1)..=b.parse().unwrap_or(1)).collect(),
        None => spec.split(',').filter_map(|x| x.parse().ok()).collect(),
    }
}

fn main() {
    let seasons: u32 = arg("--seasons", "20").parse().unwrap_or(20);
    let seed_list = seeds(&arg("--seeds", "1-8"));
    let mode = arg("--mode", "dynasty");
    let difficulty = arg("--difficulty", "academy-director");
    let started = std::time::Instant::now();
    let runs: Vec<(u32, RunStats)> = std::thread::scope(|scope| {
        let handles: Vec<_> = seed_list
            .iter()
            .map(|&seed| {
                let cfg = RunConfig {
                    seed,
                    seasons,
                    mode: mode.clone(),
                    difficulty: difficulty.clone(),
                };
                std::thread::Builder::new()
                    .stack_size(64 << 20)
                    .spawn_scoped(scope, move || {
                        let out = std::panic::catch_unwind(|| run(&cfg));
                        match out {
                            Ok(stats) => stats,
                            Err(e) => RunStats {
                                panicked: Some(
                                    e.downcast_ref::<String>()
                                        .cloned()
                                        .or_else(|| e.downcast_ref::<&str>().map(|s| s.to_string()))
                                        .unwrap_or_default(),
                                ),
                                ..RunStats::default()
                            },
                        }
                    })
                    .expect("thread")
            })
            .collect();
        seed_list
            .iter()
            .copied()
            .zip(handles.into_iter().map(|h| h.join().unwrap_or_default()))
            .collect()
    });
    print_report(
        &runs,
        seasons,
        &mode,
        &difficulty,
        started.elapsed().as_secs_f64(),
    );
}

fn print_report(runs: &[(u32, RunStats)], seasons: u32, mode: &str, difficulty: &str, secs: f64) {
    println!(
        "## Simulation: {mode}, {difficulty}, {} seeds x {seasons} seasons ({secs:.0}s)\n",
        runs.len()
    );
    let panics: Vec<_> = runs.iter().filter(|(_, r)| r.panicked.is_some()).collect();
    let sacked = runs.iter().filter(|(_, r)| r.sacked).count();
    let played: usize = runs.iter().map(|(_, r)| r.seasons.len()).sum();
    println!(
        "- Seasons completed: {played}; panics: {}; sackings: {sacked}",
        panics.len()
    );
    for (seed, r) in &panics {
        println!(
            "  - seed {seed} panicked: {}",
            r.panicked.clone().unwrap_or_default()
        );
    }
    let all: Vec<_> = runs.iter().flat_map(|(_, r)| r.seasons.iter()).collect();
    let clashes: usize = all.iter().map(|s| s.same_day_clashes).sum();
    let no_xi: usize = all.iter().map(|s| s.no_legal_xi_days).sum();
    let fixtures: usize = all.iter().map(|s| s.league_fixtures).sum();
    let cup: usize = all.iter().map(|s| s.cup_ties).sum();
    let overdue: usize = all.iter().map(|s| s.overdue_days).sum();
    let continental: usize = all.iter().map(|s| s.continental_played).sum();
    let unplayed: usize = all
        .iter()
        .map(|s| s.league_fixtures.saturating_sub(s.league_played))
        .sum();
    println!(
        "- League fixtures scheduled: {fixtures}; unplayed at season end: {unplayed}; cup ties played: {cup}; continental games: {continental}; match pairs without a rest day: {clashes}; fixture-days overdue: {overdue}"
    );
    let admin = all.iter().filter(|s| s.administration).count();
    println!("- Days with fewer than 11 available seniors: {no_xi}; seasons ending in administration: {admin}
");

    let intake: Vec<_> = runs.iter().flat_map(|(_, r)| r.intake.values()).collect();
    println!("### Academy intake ({} players)\n", intake.len());
    println!("| Potential | 60+ | 70+ | 80+ | 90+ |");
    println!("|---|---|---|---|---|");
    println!(
        "| Share | {:.1}% | {:.1}% | {:.1}% | {:.1}% |\n",
        pct(&intake, |t| t.intake_potential >= 60.0),
        pct(&intake, |t| t.intake_potential >= 70.0),
        pct(&intake, |t| t.intake_potential >= 80.0),
        pct(&intake, |t| t.intake_potential >= 90.0)
    );
    let grown: Vec<_> = intake.iter().filter(|t| t.seen_at_23).collect();
    println!(
        "Development by 23 ({} of {} intake players followed to 23 at the club; the rest left or are younger):\n",
        grown.len(),
        intake.len()
    );
    println!("| Skill by 23 | 65+ | 80+ | 90+ |");
    println!("|---|---|---|---|");
    println!(
        "| Followed to 23 | {:.1}% | {:.1}% | {:.1}% |",
        pct(&grown, |t| t.best_by_23 >= 65.0),
        pct(&grown, |t| t.best_by_23 >= 80.0),
        pct(&grown, |t| t.best_by_23 >= 90.0)
    );
    let old_enough: Vec<_> = intake
        .iter()
        .filter(|t| t.intake_season + 9.0 <= f64::from(seasons))
        .collect();
    println!(
        "| All intakes old enough ({}) | {:.1}% | {:.1}% | {:.1}% |\n",
        old_enough.len(),
        pct(&old_enough, |t| t.best_by_23 >= 65.0),
        pct(&old_enough, |t| t.best_by_23 >= 80.0),
        pct(&old_enough, |t| t.best_by_23 >= 90.0)
    );

    println!("### Squads and money per tier (season averages)\n");
    println!(
        "| Tier | Seasons | Squad | Academy | AI squad min-max | Income/season | Senior wages/season | Wages % income | All costs/season | End balance | End debt | In debt |"
    );
    println!("|---|---|---|---|---|---|---|---|---|---|---|---|");
    let mut by_tier: BTreeMap<i64, Vec<&engine::sim::SeasonStats>> = BTreeMap::new();
    for s in &all {
        by_tier.entry(s.tier as i64).or_default().push(s);
    }
    for (tier, list) in by_tier {
        let n = list.len() as f64;
        let avg = |f: &dyn Fn(&engine::sim::SeasonStats) -> f64| {
            list.iter().map(|s| f(s)).sum::<f64>() / n
        };
        let income = avg(&|s| s.income);
        let wages = avg(&|s| s.squad_wages);
        println!(
            "| {tier} | {} | {:.1} | {:.1} | {}-{} | {:.0}k | {:.0}k | {:.0}% | {:.0}k | {:.0}k | {:.0}k | {:.0}% |",
            list.len(),
            avg(&|s| s.squad as f64),
            avg(&|s| s.academy as f64),
            list.iter().map(|s| s.ai_squad_min).min().unwrap_or(0),
            list.iter().map(|s| s.ai_squad_max).max().unwrap_or(0),
            income / 1000.0,
            wages / 1000.0,
            if income > 0.0 {
                wages * 100.0 / income
            } else {
                0.0
            },
            avg(&|s| s.all_expenses) / 1000.0,
            avg(&|s| s.balance) / 1000.0,
            avg(&|s| s.debt) / 1000.0,
            pct(&list, |s| s.debt > 0.0)
        );
    }
    println!();
}
