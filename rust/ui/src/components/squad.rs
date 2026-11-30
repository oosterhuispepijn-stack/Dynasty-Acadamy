//! `Squad.jsx`: the first-team table with compare checkboxes.

use dioxus::prelude::*;
use jsv::{Value, get, items, num, to_str, truthy};

use super::common::{badge_class, display_position};
use super::{Face, age_of, seed_of};
use crate::state::Game;

#[component]
pub fn Squad() -> Element {
    let g = use_context::<Game>();
    let squad = get(&g.club.read(), "squad").clone();
    let compare = g.compare_ids.read().clone();
    rsx! {
        div {
            h2 { "First Team Squad" }
            table {
                thead { tr { th {} th { "Player" } th { "Pos" } th { "Age" } th { "Rating" } th { "Potential" } th { "Status" } } }
                tbody {
                    for p in items(&squad).iter().cloned() {
                        SquadRow { key: "{to_str(get(&p, \"id\"))}", selected: compare.iter().any(|id| jsv::same(id, get(&p, "id"))), p }
                    }
                }
            }
        }
    }
}

#[component]
fn SquadRow(p: Value, selected: bool) -> Element {
    let mut g = use_context::<Game>();
    let id = get(&p, "id").clone();
    let injury = get(&p, "injury");
    let status = if truthy(injury) && num(get(injury, "weeksOut")) > 0.0 {
        rsx! { span { class: "status-pill status-warn", "{to_str(get(injury, \"type\"))} ({to_str(get(injury, \"weeksOut\"))}w)" } }
    } else if num(get(&p, "suspension")) > 0.0 {
        rsx! { span { class: "status-pill status-down", "Suspended ({to_str(get(&p, \"suspension\"))}w)" } }
    } else {
        rsx! { span { class: "status-pill status-up", "Match Ready" } }
    };
    let open = p.clone();
    rsx! {
        tr { onclick: move |_| g.selected_player.set(open.clone()),
            td { onclick: move |e| e.stop_propagation(),
                input { r#type: "checkbox", title: "Add to comparison", checked: selected, onchange: move |_| g.toggle_compare(&id) }
            }
            td {
                div { style: "display: flex; align-items: center; gap: 10px;",
                    span { class: "shirt-number", "{super::common::shirt_number(&p)}" }
                    Face { seed: seed_of(&p), age: age_of(&p), size: 30.0, title: to_str(get(&p, "name")) }
                    span { style: "font-weight: 600;", "{to_str(get(&p, \"name\"))}" }
                }
            }
            td { span { class: "{super::common::pos_badge(&p)}", "{display_position(&p)}" } }
            td { "{to_str(get(&p, \"age\"))}" }
            td {
                div { style: "display: flex; align-items: center; gap: 12px;",
                    span { class: "rating-badge {badge_class(get(&p, \"skill\"))}", "{to_str(get(&p, \"skill\"))}" }
                    div { class: "progress-bar", style: "flex-grow: 1; height: 6px;",
                        div { class: "progress-fill", style: "width: {to_str(get(&p, \"skill\"))}%;" }
                    }
                }
            }
            td {
                div { style: "display: flex; align-items: center; gap: 12px;",
                    span { style: "min-width: 24px; font-weight: 600; color: var(--text-secondary);", "{to_str(get(&p, \"potential\"))}" }
                    div { class: "progress-bar", style: "flex-grow: 1; height: 6px; background: rgba(255, 255, 255, 0.02);",
                        div { class: "progress-fill", style: "width: {to_str(get(&p, \"potential\"))}%; background: var(--c-def);" }
                    }
                }
            }
            td { {status} }
        }
    }
}
