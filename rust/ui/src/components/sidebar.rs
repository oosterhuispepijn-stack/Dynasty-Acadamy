//! `Sidebar.jsx`: the navigation rail, filtered to the game mode's views.

use dioxus::prelude::*;

use super::Icon;
use crate::state::Game;

/// A sidebar section: its title and (view id, label, icon) entries.
type Section = (
    &'static str,
    &'static [(&'static str, &'static str, &'static str)],
);

const NAV_SECTIONS: &[Section] = &[
    (
        "Club",
        &[
            ("dashboard", "Dashboard", "dashboard"),
            ("inbox", "Inbox", "inbox"),
            ("squad", "Squad", "squad"),
            ("tactics", "Tactics", "tactics"),
            ("training", "Training", "training"),
        ],
    ),
    (
        "Academy",
        &[
            ("academy", "Academy", "academy"),
            ("youth-competitions", "Youth Competitions", "youth"),
            ("recruitment", "Recruitment", "recruitment"),
        ],
    ),
    (
        "Competition",
        &[
            ("league", "League", "league"),
            ("competitions", "Cups & Europe", "competitions"),
            ("matchday", "Matchday", "matchday"),
        ],
    ),
    (
        "Business",
        &[
            ("scouting", "Scouting", "scouting"),
            ("shortlist", "Shortlist", "shortlist"),
            ("transfers", "Transfers", "transfers"),
            ("contracts", "Contracts", "contracts"),
            ("staff", "Staff", "staff"),
            ("finances", "Finances", "finances"),
            ("facilities", "Facilities", "facilities"),
        ],
    ),
    (
        "Legacy",
        &[
            ("analytics", "Analytics & Report", "analytics"),
            ("legacy", "Legacy & History", "legacy"),
            ("settings", "Settings", "settings"),
        ],
    ),
];

#[component]
pub fn Sidebar(
    active_view: String,
    game_mode: String,
    unread_count: usize,
    mobile_open: bool,
) -> Element {
    let mut g = use_context::<Game>();
    let mode_label = match game_mode.as_str() {
        "coach" => Some("Coach Mode"),
        "founder" => Some("Founder Mode"),
        "manager" => Some("Manager Mode"),
        _ => None,
    };
    let available = engine::game_modes::native::available_views(&game_mode);
    let mut close = move || g.mobile_sidebar_open.set(false);
    rsx! {
        if mobile_open { div { class: "sidebar-backdrop", onclick: move |_| close() } }
        aside { id: "sidebar", class: if mobile_open { "mobile-open" } else { "" },
            div { class: "sidebar-actions",
                if let Some(label) = mode_label { div { class: "mode-badge", "{label}" } }
                button { class: "sidebar-control-button", onclick: move |_| { g.return_home(); close(); }, "Home" }
                button { class: "sidebar-control-button", onclick: move |_| { g.save_game("Saved"); close(); }, "Save" }
            }
            nav { style: "flex-grow: 1; overflow-y: auto;",
                for (title, entries) in NAV_SECTIONS.iter().map(|(t, e)| (*t, e.iter().filter(|(id, _, _)| available.contains(id)).copied().collect::<Vec<_>>())).filter(|(_, e)| !e.is_empty()) {
                    div { key: "{title}",
                        p { style: "font-size: 0.62rem; font-weight: 800; letter-spacing: 1.5px; text-transform: uppercase; color: var(--text-secondary); margin: 14px 0 4px 16px;", "{title}" }
                        ul {
                            for (id, label, icon) in entries {
                                li { key: "{id}", class: if active_view == id { "active" } else { "" }, style: "position: relative;",
                                    onclick: move |_| { g.navigate(id); close(); },
                                    Icon { name: icon, size: 17.0 }
                                    "{label}"
                                    if id == "inbox" && unread_count > 0 {
                                        span { style: "margin-left: auto; background: var(--danger-color, #ef4444); color: white; border-radius: 10px; font-size: 0.65rem; font-weight: 800; padding: 2px 8px;", "{unread_count}" }
                                    }
                                    if active_view == id {
                                        div { style: "position: absolute; left: -24px; width: 4px; height: 24px; background: #0a0e17; border-radius: 0 4px 4px 0;" }
                                    }
                                }
                                if id == "league" {
                                    div { style: "padding: 4px 16px 8px 44px;",
                                        button { class: "text-button", style: "width: 100%; padding: 7px; font-size: 0.75rem; display: flex; align-items: center; justify-content: center; gap: 6px;",
                                            onclick: move |_| { g.show_calendar_modal.set(true); close(); },
                                            Icon { name: "calendar", size: 14.0 } " View Calendar"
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
}
