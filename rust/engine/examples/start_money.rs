//! Weekly money of every starting setup: cargo run --release --example start_money
use engine::session::Session;
use jsv::{get, items, json, num, path};
fn main() {
    for mode in ["dynasty", "founder"] {
        for diff in [
            "youth-coach",
            "academy-director",
            "dynasty-architect",
            "football-genius",
            "legend",
        ] {
            let s = Session::new_save(&json!({ "gameMode": mode, "difficulty": diff, "seed": 5 }));
            let config = engine::difficulty::native::config(&s.world);
            let f = engine::economy::native::weekly_finances(
                &s.club,
                &s.world,
                &json!({ "incomeMultiplier": engine::difficulty::native::factor(config, "income") }),
            );
            let inc = num(path(&f, &["income", "total"]));
            let wages = num(path(&f, &["expenses", "squadWages"]));
            let squad = items(get(&s.club, "squad"));
            let avg_age: f64 =
                squad.iter().map(|p| num(get(p, "age"))).sum::<f64>() / squad.len() as f64;
            let avg_skill: f64 =
                squad.iter().map(|p| num(get(p, "skill"))).sum::<f64>() / squad.len() as f64;
            println!(
                "{mode:8} {diff:18} income {inc:>7.0} wages {wages:>7.0} ({:>3.0}%) costs {:>7.0} net {:>7.0} | squad {} age {avg_age:.1} skill {avg_skill:.1} balance {}",
                wages * 100.0 / inc,
                num(path(&f, &["expenses", "total"])),
                num(get(&f, "net")),
                squad.len(),
                num(get(&s.club, "balance"))
            );
        }
    }
}
