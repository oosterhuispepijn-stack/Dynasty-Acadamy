//! `Inbox.jsx`: club news, media and decisions, filterable by type.

use dioxus::prelude::*;
use jsv::{Value, get, items, to_str, truthy};

use super::Icon;
use crate::state::Game;

fn type_icon(kind: &str) -> &'static str {
    match kind {
        "media" => "bell",
        "private-life" => "home",
        "poaching" => "shield",
        "transfer" => "transfers",
        "board" => "legacy",
        "award" => "trophy",
        "result" => "matchday",
        "press" => "star",
        "story" => "contracts",
        "promise" => "handshake",
        "scouting" => "scouting",
        _ => "inbox",
    }
}

const FILTERS: [(&str, &str); 9] = [
    ("all", "All messages"),
    ("press", "Press conferences"),
    ("private-life", "Player welfare"),
    ("poaching", "Recruitment & poaching"),
    ("transfer", "Transfers"),
    ("result", "Results"),
    ("media", "Media"),
    ("board", "Board"),
    ("award", "Awards"),
];

#[component]
pub fn Inbox() -> Element {
    let mut g = use_context::<Game>();
    let mut filter = use_signal(|| "all".to_string());
    let inbox = get(&g.world.read(), "inbox").clone();
    let chosen = filter.read().clone();
    let list: Vec<Value> = items(&inbox)
        .iter()
        .filter(|i| chosen == "all" || get(i, "type") == chosen.as_str())
        .cloned()
        .collect();
    let unresolved = items(&inbox)
        .iter()
        .filter(|i| truthy(get(i, "actions")) && !truthy(get(i, "resolved")))
        .count();
    let need = if unresolved > 0 {
        format!(
            " {unresolved} {} a response.",
            if unresolved == 1 {
                "item needs"
            } else {
                "items need"
            }
        )
    } else {
        String::new()
    };
    rsx! {
        div {
            div { style: "display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;",
                div {
                    h2 { style: "margin-bottom: 8px;", "Inbox" }
                    p { style: "color: var(--text-secondary); margin: 0;", "Club news, media, and decisions.{need}" }
                }
                select { class: "text-input", style: "max-width: 220px;", value: "{chosen}", onchange: move |e| filter.set(e.value()),
                    for (id, label) in FILTERS { option { value: "{id}", selected: chosen == id, "{label}" } }
                }
            }
            if list.is_empty() {
                div { class: "card", h3 { "No messages" } p { style: "color: var(--text-secondary);", "News and events will land here as weeks pass." } }
            } else {
                div { style: "display: flex; flex-direction: column; gap: 16px;",
                    for item in list.iter().cloned() {
                        {
                            let actions = get(&item, "actions").clone();
                            let resolved = truthy(get(&item, "resolved"));
                            let has_actions = truthy(&actions);
                            let opacity = if resolved && has_actions { "0.65" } else { "1" };
                            rsx! {
                                div { key: "{to_str(get(&item, \"id\"))}", class: "card", style: "opacity: {opacity};",
                                    div { style: "display: flex; justify-content: space-between; align-items: baseline;",
                                        h3 { style: "margin: 0; display: flex; align-items: center; gap: 10px;",
                                            Icon { name: type_icon(get(&item, "type").as_str().unwrap_or("")), size: 16.0, style: "color: var(--spot-bright);" }
                                            "{to_str(get(&item, \"title\"))}"
                                        }
                                        span { style: "color: var(--text-secondary); font-size: 0.75rem; white-space: nowrap;", "S{to_str(get(&item, \"season\"))} W{to_str(get(&item, \"week\"))}" }
                                    }
                                    p { style: "color: var(--text-secondary); line-height: 1.6; margin: 12px 0;", "{to_str(get(&item, \"body\"))}" }
                                    if has_actions && !resolved {
                                        div { style: "display: flex; gap: 12px; flex-wrap: wrap;",
                                            for action in items(&actions).iter().cloned() {
                                                {
                                                    let item = item.clone();
                                                    let id = get(&action, "id").clone();
                                                    rsx! { button { key: "{to_str(&id)}", class: "table-action", onclick: move |_| g.inbox_action(&item, &id), "{to_str(get(&action, \"label\"))}" } }
                                                }
                                            }
                                        }
                                    }
                                    if has_actions && resolved {
                                        p { style: "margin: 0; font-size: 0.8rem; color: var(--success-color); font-weight: 600;", "Handled" }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
