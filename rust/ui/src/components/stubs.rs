//! Screens not ported yet: each renders an empty section.

use dioxus::prelude::*;

#[component]
pub fn Inbox() -> Element {
    rsx! { div { class: "stub-view" } }
}

#[component]
pub fn Squad() -> Element {
    rsx! { div { class: "stub-view" } }
}

#[component]
pub fn Academy() -> Element {
    rsx! { div { class: "stub-view" } }
}

#[component]
pub fn YouthCompetitions() -> Element {
    rsx! { div { class: "stub-view" } }
}

#[component]
pub fn Recruitment() -> Element {
    rsx! { div { class: "stub-view" } }
}

#[component]
pub fn League() -> Element {
    rsx! { div { class: "stub-view" } }
}

#[component]
pub fn Competitions() -> Element {
    rsx! { div { class: "stub-view" } }
}

#[component]
pub fn Scouting() -> Element {
    rsx! { div { class: "stub-view" } }
}

#[component]
pub fn Shortlist() -> Element {
    rsx! { div { class: "stub-view" } }
}

#[component]
pub fn Tactics() -> Element {
    rsx! { div { class: "stub-view" } }
}

#[component]
pub fn Training() -> Element {
    rsx! { div { class: "stub-view" } }
}

#[component]
pub fn MatchdayView() -> Element {
    rsx! { div { class: "stub-view" } }
}

#[component]
pub fn Transfers() -> Element {
    rsx! { div { class: "stub-view" } }
}

#[component]
pub fn Contracts() -> Element {
    rsx! { div { class: "stub-view" } }
}

#[component]
pub fn StaffScreen() -> Element {
    rsx! { div { class: "stub-view" } }
}

#[component]
pub fn Finances() -> Element {
    rsx! { div { class: "stub-view" } }
}

#[component]
pub fn Analytics() -> Element {
    rsx! { div { class: "stub-view" } }
}

#[component]
pub fn Facilities() -> Element {
    rsx! { div { class: "stub-view" } }
}

#[component]
pub fn Legacy() -> Element {
    rsx! { div { class: "stub-view" } }
}

#[component]
pub fn Settings() -> Element {
    rsx! { div { class: "stub-view" } }
}

#[component]
pub fn PlayerModal() -> Element {
    rsx! { div { class: "stub-view" } }
}

#[component]
pub fn PlayerCompareModal(players: Vec<jsv::Value>) -> Element {
    let _ = players;
    rsx! {}
}
