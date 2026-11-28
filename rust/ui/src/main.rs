//! Dynasty Academy in the browser: the React app's screens in Dioxus over the Rust engine.

mod app;
mod components;
mod data;
mod js;
mod state;

fn main() {
    dioxus::LaunchBuilder::web()
        .with_cfg(dioxus::web::Config::new().rootname("root"))
        .launch(app::App);
}
