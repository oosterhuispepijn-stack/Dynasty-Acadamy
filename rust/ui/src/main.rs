//! Dynasty Academy in the browser: the React app's screens in Dioxus over the Rust engine.

mod app;
mod components;
mod data;
mod js;
mod state;

fn main() {
    // A panic in wasm otherwise surfaces only as "RuntimeError: unreachable"; log its message.
    std::panic::set_hook(Box::new(|info| {
        web_sys::console::error_1(&format!("panicked: {info}").into());
    }));
    dioxus::LaunchBuilder::web()
        .with_cfg(dioxus::web::Config::new().rootname("root"))
        .launch(app::App);
}
