//! Dynasty Academy in the browser: the React app's screens in Dioxus over the Rust engine.

use dioxus::prelude::*;

fn main() {
    dioxus::LaunchBuilder::web().with_cfg(dioxus::web::Config::new().rootname("root")).launch(App);
}

#[component]
fn App() -> Element {
    let world = use_signal(|| engine::game::native::create_world(&jsv::json!("Dynasty FC"), 2.0, jsv::json!("academy-director"), "dynasty"));
    let clubs = jsv::items(jsv::get(&world.read(), "aiClubs")).len();
    rsx! { div { id: "probe", "AI clubs: {clubs}" } }
}
