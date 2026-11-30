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
            ("registration", "Registration", "contracts"),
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
            div { class: "sidebar-brand",
                span { class: "brand-mark", "DA" }
                span { class: "brand-name", "Dynasty Academy" }
                if let Some(label) = mode_label { span { class: "mode-badge", "{label}" } }
            }
            nav { class: "sidebar-nav",
                for (title, entries) in NAV_SECTIONS.iter().map(|(t, e)| (*t, e.iter().filter(|(id, _, _)| available.contains(id)).copied().collect::<Vec<_>>())).filter(|(_, e)| !e.is_empty()) {
                    div { key: "{title}", class: "nav-section",
                        p { class: "nav-section-title", "{title}" }
                        ul {
                            for (id, label, icon) in entries {
                                li { key: "{id}", class: if active_view == id { "active" } else { "" },
                                    onclick: move |_| { g.navigate(id); close(); },
                                    Icon { name: icon, size: 16.0, stroke_width: 1.6 }
                                    span { class: "nav-label", "{label}" }
                                    if id == "inbox" && unread_count > 0 {
                                        span { class: "nav-count", "{unread_count}" }
                                    }
                                }
                            }
                        }
                    }
                }
            }
            div { class: "sidebar-actions",
                button { class: "sidebar-control-button", onclick: move |_| { g.show_calendar_modal.set(true); close(); },
                    Icon { name: "calendar", size: 16.0, stroke_width: 1.6 } span { "View Calendar" }
                }
                div { class: "sidebar-action-row",
                    button { class: "sidebar-control-button", onclick: move |_| { g.save_game("Saved"); close(); }, "Save" }
                    button { class: "sidebar-control-button", onclick: move |_| { g.return_home(); close(); }, "Home" }
                }
            }
        }
    }
}
