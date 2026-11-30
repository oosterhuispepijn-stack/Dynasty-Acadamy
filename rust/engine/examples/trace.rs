//! Debug trace of one save: per week confidence, squad, available, debt, position.
//!   cargo run --release --example trace -- <seed> <seasons> <difficulty> [mode]
use engine::session::Session;
use jsv::{get, items, json, num, path, truthy};
fn main() {
    let a: Vec<String> = std::env::args().collect();
    let seed: u32 = a.get(1).and_then(|x| x.parse().ok()).unwrap_or(1);
    let seasons: f64 = a.get(2).and_then(|x| x.parse().ok()).unwrap_or(2.0);
    let diff = a
        .get(3)
        .cloned()
        .unwrap_or_else(|| "academy-director".into());
    let mode = a.get(4).cloned().unwrap_or_else(|| "dynasty".into());
    let mut s = Session::new_save(
        &json!({ "clubName": "Trace FC", "gameMode": mode, "difficulty": diff, "seed": seed }),
    );
    while s.season < 1.0 + seasons && !truthy(get(&s.world, "gameOver")) {
        engine::sim::autopilot(&mut s);
        let r = s.advance_day();
        if truthy(&r) && (s.week as i64) % 2 == 0 {
            let squad = items(get(&s.club, "squad"));
            let injured = squad.iter().filter(|p| truthy(get(p, "injury"))).count();
            let susp = squad
                .iter()
                .filter(|p| num(get(p, "suspension")) > 0.0)
                .count();
            println!(
                "s{} w{:>2} conf {:>3} warn {:<7} squad {:>2} inj {} susp {} avail {:>2} elig {:>2} bal {:>9.0} debt {:>9.0} pos {:>2} tier {}",
                s.season,
                s.week,
                num(get(&s.world, "boardConfidence")),
                jsv::to_str(path(&s.world, &["board", "warning"])),
                squad.len(),
                injured,
                susp,
                engine::sim::available_seniors(&s),
                engine::registration::eligible_squad(&s.club, false).len(),
                num(get(&s.club, "balance")),
                num(get(&s.club, "debt")),
                engine::board::league_position(&s),
                num(get(&s.world, "playerTier"))
            );
        }
    }
    println!("gameOver: {}", jsv::to_str(get(&s.world, "gameOver")));
}
