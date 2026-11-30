//! Seeded full match, printed as JSON, to compare with the JS engine.
use jsv::json;

fn main() {
    let seed: u32 = std::env::args()
        .nth(1)
        .and_then(|s| s.parse().ok())
        .unwrap_or(42);
    engine::rng::set_seed(serde_json::json!(seed)).ok();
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
    let away = json!({ "name": "A", "squad": squad(100), "tactics": { "formation": "4-4-2", "style": "gegenpressing", "teamTalk": "demanding" } });
    let result = engine::r#match::native::match_engine::simulate(
        &home,
        &away,
        &json!({ "aiSides": ["away"], "bigMatch": true }),
    );
    println!("{}", serde_json::to_string(&result).unwrap_or_default());
}
