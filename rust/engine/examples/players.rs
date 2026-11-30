//! Native timing: generate players the way the engine does, no JS bridge.
#[global_allocator]
static GLOBAL: mimalloc::MiMalloc = mimalloc::MiMalloc;

use jsv::json;
use std::time::Instant;

fn main() {
    let n = 20_000;
    engine::rng::set_seed(serde_json::json!(2024)).ok();
    let t = Instant::now();
    let mut skill = 0.0;
    for i in 0..n {
        let p = engine::player::native::random_player(json!(i), 19.0, 31.0, false, &json!({}));
        skill += p["skill"].as_f64().unwrap_or(0.0);
    }
    let per = t.elapsed().as_nanos() as f64 / n as f64;
    println!(
        "seeded:   {per:.0} ns/player (avg skill {:.1})",
        skill / n as f64
    );
    engine::rng::set_seed(serde_json::json!(null)).ok();
    let t = Instant::now();
    for i in 0..n {
        let _ = engine::player::native::random_player(json!(i), 19.0, 31.0, false, &json!({}));
    }
    println!(
        "unseeded: {:.0} ns/player",
        t.elapsed().as_nanos() as f64 / n as f64
    );
}
