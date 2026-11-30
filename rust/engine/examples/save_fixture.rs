//! Writes a save in the current format for the migration tests:
//!   cargo run --example save_fixture -- tests/fixtures/<name>.json [weeks] [mode]
//! The committed `pre-priority1-v5.json` was written before any Priority 1 rule (seed 7,
//! dynasty, played to week 12 by the autopilot).
use engine::session::Session;
use jsv::json;

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let out = args.get(1).cloned().unwrap_or_else(|| "save.json".into());
    let weeks: f64 = args.get(2).and_then(|w| w.parse().ok()).unwrap_or(12.0);
    let mode = args.get(3).cloned().unwrap_or_else(|| "dynasty".into());
    let mut s =
        Session::new_save(&json!({ "clubName": "Fixture Town", "gameMode": mode, "seed": 7 }));
    while s.week < weeks {
        while jsv::truthy(&s.due_unplayed_fixture()) {
            let r = s.play_instant();
            if !jsv::truthy(jsv::get(&r, "ok")) {
                break;
            }
        }
        engine::sim::autopilot(&mut s);
        s.advance_day();
    }
    let text = serde_json::to_string(&serde_json::Value::from(s.to_save())).expect("json");
    std::fs::write(&out, text).expect("write");
    println!("wrote {out}");
}
