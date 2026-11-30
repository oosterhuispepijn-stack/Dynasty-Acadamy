//! Where a typed match spends its time.
#[global_allocator]
static GLOBAL: mimalloc::MiMalloc = mimalloc::MiMalloc;

use engine::r#match::native::match_engine::Live;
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
    let n = 500;
    let (mut c, mut s, mut f) = (0u128, 0u128, 0u128);
    for _ in 0..n {
        let t = Instant::now();
        let mut live = Live::create(&home, &away, &json!({}));
        c += t.elapsed().as_nanos();
        let t = Instant::now();
        live.step(90.0);
        s += t.elapsed().as_nanos();
        let t = Instant::now();
        std::hint::black_box(live.finalize());
        f += t.elapsed().as_nanos();
    }
    let us = |x: u128| x as f64 / n as f64 / 1000.0;
    println!(
        "per match µs: create {:.0}, 90 minutes {:.0}, finalize {:.0}",
        us(c),
        us(s),
        us(f)
    );
    let me = &home["squad"];
    let t = Instant::now();
    for _ in 0..n {
        std::hint::black_box(engine::r#match::native::match_engine::get_best_eleven(
            me,
            &json!("4-3-3"),
            &jsv::Value::Null,
        ));
    }
    println!(
        "getBestEleven {:.1} µs",
        t.elapsed().as_nanos() as f64 / n as f64 / 1000.0
    );
    let t = Instant::now();
    for _ in 0..n {
        std::hint::black_box(engine::r#match::native::match_engine::tactical_modifiers(
            &json!({"formation":"4-3-3"}),
            &json!({}),
            &jsv::Value::Null,
            &json!(1),
        ));
    }
    println!(
        "tacticalModifiers {:.1} µs",
        t.elapsed().as_nanos() as f64 / n as f64 / 1000.0
    );
}

#[allow(dead_code)]
fn unused() {}
