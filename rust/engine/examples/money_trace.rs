//! Weekly income/expense breakdown of one save: cargo run --release --example money_trace -- <seed> <seasons> <mode> <difficulty>
use engine::session::Session;
use jsv::{get, items, json, num, path, truthy};
fn main() {
    let a: Vec<String> = std::env::args().collect();
    let seed: u32 = a.get(1).and_then(|x| x.parse().ok()).unwrap_or(1);
    let seasons: f64 = a.get(2).and_then(|x| x.parse().ok()).unwrap_or(2.0);
    let mode = a.get(3).cloned().unwrap_or_else(|| "founder".into());
    let diff = a
        .get(4)
        .cloned()
        .unwrap_or_else(|| "academy-director".into());
    let mut s = Session::new_save(&json!({ "gameMode": mode, "difficulty": diff, "seed": seed }));
    while s.season < 1.0 + seasons {
        let bal = num(get(&s.club, "balance")) - num(get(&s.club, "debt"));
        engine::sim::autopilot(&mut s);
        let r = s.advance_day();
        if truthy(&r) && ((s.week as i64) % 3 == 0 || s.week == 1.0) {
            let f = path(&s.world, &["weeklyReport", "finance"]);
            let e = |k: &str| num(path(f, &["expenses", k]));
            println!(
                "s{} w{:>2} net {:>8.0} inc {:>7.0} | sq {:>6.0} ac {:>5.0} st {:>5.0} mt {:>5.0} acc {:>5.0} sc {:>4.0} int {:>6.0} | extra {:>7.0} | dBal {:>9.0} | squad {} acad {} lvl {} fac {}",
                s.season,
                s.week,
                num(get(f, "net")),
                num(path(f, &["income", "total"])),
                e("squadWages"),
                e("academyWages"),
                e("staffWages"),
                e("maintenance"),
                e("academyCosts"),
                e("scoutingCosts"),
                e("debtInterest"),
                num(get(f, "extraIncome")),
                num(get(&s.club, "balance")) - num(get(&s.club, "debt")) - bal,
                items(get(&s.club, "squad")).len(),
                items(get(&s.club, "academy")).len(),
                num(get(&s.club, "academyLevel")),
                jsv::values(get(&s.club, "facilities"))
                    .map(num)
                    .sum::<f64>()
            );
        }
    }
}
