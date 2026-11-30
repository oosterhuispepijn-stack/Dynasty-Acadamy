#[global_allocator]
static GLOBAL: mimalloc::MiMalloc = mimalloc::MiMalloc;

use engine::r#match::native::match_engine as me;
use jsv::json;
use std::time::Instant;

fn time<T>(label: &str, n: u32, mut f: impl FnMut() -> T) {
    let t = Instant::now();
    for _ in 0..n {
        std::hint::black_box(f());
    }
    println!(
        "{label}: {:.1} µs",
        t.elapsed().as_nanos() as f64 / n as f64 / 1000.0
    );
}

fn main() {
    engine::rng::set_seed(serde_json::json!(2024)).ok();
    let squad: Vec<jsv::Value> = (0..16)
        .map(|i| engine::player::native::random_player(json!(i), 19.0, 31.0, false, &json!({})))
        .collect();
    let sq = json!(squad);
    let p = squad[0].clone();
    time("clone player", 2000, || p.clone());
    time("serialize player", 2000, || {
        serde_json::to_string(&p).map(|s| s.len()).unwrap_or(0)
    });
    time("getBestEleven", 200, || {
        me::get_best_eleven(&sq, &json!("4-3-3"), &json!(null))
    });
    time("formation layout", 2000, || {
        engine::formation_layouts::get_formation_slots(serde_json::json!("4-3-3"))
    });
    time("fit score", 20000, || {
        engine::player::native::fit_score(&json!("CB"), &json!("LB"))
    });
    let team = json!({ "name": "H", "squad": sq, "tactics": {} });
    time("createLive", 50, || {
        me::create_live(&team, &team, &json!({}))
    });
}
