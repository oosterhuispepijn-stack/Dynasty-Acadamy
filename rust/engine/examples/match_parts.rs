//! Where a simulated match spends its time.
use engine::r#match::native::match_engine as me;
use jsv::json;
use std::time::Instant;

fn main() {
    engine::rng::set_seed(serde_json::json!(2024)).ok();
    let squad = |base: u32| -> Vec<jsv::Value> {
        (0..16)
            .map(|i| {
                engine::player::native::random_player(
                    json!(base + i),
                    19.0,
                    31.0,
                    false,
                    &json!({}),
                )
            })
            .collect()
    };
    let home = json!({ "name": "H", "squad": squad(1), "tactics": engine::constants::DEFAULT_TACTICS.clone() });
    let away = json!({ "name": "A", "squad": squad(100), "tactics": { "formation": "4-4-2" } });
    let n = 100;
    let (mut create, mut minute, mut drain, mut refresh, mut fin) =
        (0u128, 0u128, 0u128, 0u128, 0u128);
    for _ in 0..n {
        let t = Instant::now();
        let mut s = me::create_live(&home, &away, &json!({}));
        create += t.elapsed().as_nanos();
        for _ in 0..90 {
            let t = Instant::now();
            me::simulate_live_minute(&mut s);
            minute += t.elapsed().as_nanos();
            let t = Instant::now();
            me::drain_fitness(&mut s);
            drain += t.elapsed().as_nanos();
            let t = Instant::now();
            me::refresh_live_strengths(&mut s);
            refresh += t.elapsed().as_nanos();
        }
        let t = Instant::now();
        let _ = me::finalize_live(&s);
        fin += t.elapsed().as_nanos();
    }
    let us = |x: u128| x as f64 / n as f64 / 1000.0;
    println!(
        "per match µs: create {:.0}, minutes {:.0}, drain {:.0}, refresh {:.0}, finalize {:.0}",
        us(create),
        us(minute),
        us(drain),
        us(refresh),
        us(fin)
    );
    let t = Instant::now();
    for _ in 0..10_000 {
        let _ = me::tactical_modifiers(
            &json!({ "formation": "4-4-2" }),
            &json!({}),
            &json!(null),
            &json!(1),
        );
    }
    println!(
        "tacticalModifiers: {:.2} µs",
        t.elapsed().as_nanos() as f64 / 10_000.0 / 1000.0
    );
    let t = Instant::now();
    for _ in 0..10_000 {
        let _ = engine::rng::native::rand();
    }
    println!("rand: {:.0} ns", t.elapsed().as_nanos() as f64 / 10_000.0);
}
