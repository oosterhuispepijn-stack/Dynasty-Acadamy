//! Native timing: full simulated matches, no JS bridge.
#[global_allocator]
static GLOBAL: mimalloc::MiMalloc = mimalloc::MiMalloc;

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
    let n = 300;
    let t = Instant::now();
    let mut goals = 0.0;
    for _ in 0..n {
        let r = engine::r#match::native::match_engine::simulate(&home, &away, &json!({}));
        goals += r["homeGoals"].as_f64().unwrap_or(0.0) + r["awayGoals"].as_f64().unwrap_or(0.0);
    }
    println!(
        "Rust: {:.0} µs/match ({goals} goals)",
        t.elapsed().as_micros() as f64 / n as f64
    );
}
