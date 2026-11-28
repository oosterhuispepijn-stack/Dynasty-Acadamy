//! The drawn icon set (`src/components/Icon.jsx`): one stroke weight, currentColor.

use dioxus::prelude::*;

/// The SVG body of an icon, or `None` for an unknown name.
pub fn path(name: &str) -> Option<&'static str> {
    Some(match name {
        "dashboard" => {
            r##"<rect x="3" y="3" width="7" height="8" rx="1" /><rect x="14" y="3" width="7" height="5" rx="1" /><rect x="14" y="11" width="7" height="10" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" />"##
        }
        "inbox" => {
            r##"<path d="M3 13l2.5-8h13L21 13" /><path d="M3 13v6a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-6" /><path d="M3 13h5l1.5 2.5h5L16 13h5" />"##
        }
        "squad" => {
            r##"<circle cx="9" cy="8" r="3" /><path d="M3.5 20a5.5 5.5 0 0 1 11 0" /><path d="M16 5.2a3 3 0 0 1 0 5.6" /><path d="M16.5 14.6A5.5 5.5 0 0 1 20.5 20" />"##
        }
        "tactics" => {
            r##"<rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 3V2h6v1" /><path d="M12 7v10M8.5 9.5l3.5 3 3.5-3" /><circle cx="12" cy="7" r="0.6" fill="currentColor" stroke="none" />"##
        }
        "training" => {
            r##"<circle cx="12" cy="13" r="7" /><path d="M12 13V9" /><path d="M9.5 3h5" /><path d="M12 3v3" />"##
        }
        "academy" => {
            r##"<path d="M3 8l9-4 9 4-9 4-9-4z" /><path d="M6.5 10v4.5c0 1.4 2.5 2.5 5.5 2.5s5.5-1.1 5.5-2.5V10" /><path d="M21 8v5" />"##
        }
        "youth" => r##"<path d="M6 4v16" /><path d="M6 5h11l-2 3 2 3H6" />"##,
        "recruitment" => {
            r##"<circle cx="10" cy="9" r="4" /><path d="M3.5 20a6.5 6.5 0 0 1 13 0" /><path d="M18 6v6M15 9h6" />"##
        }
        "league" => {
            r##"<path d="M7 4h10v4a5 5 0 0 1-10 0V4z" /><path d="M7 5H4v2a3 3 0 0 0 3 3M17 5h3v2a3 3 0 0 1-3 3" /><path d="M10 13.5V17M14 13.5V17M8 20h8M9 20v-1.5a3 3 0 0 1 6 0V20" />"##
        }
        "competitions" => {
            r##"<circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 2.5 3 15 0 18M12 3c-3 2.5-3 15 0 18" />"##
        }
        "matchday" => {
            r##"<circle cx="12" cy="12" r="9" /><path d="M12 7.5l3.5 2.5-1.3 4h-4.4l-1.3-4L12 7.5z" /><path d="M12 3v4.5M19.5 9l-4 1M4.5 9l4 1M8.5 20l1.3-6M15.5 20l-1.3-6" />"##
        }
        "scouting" => r##"<circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L21 21" />"##,
        "shortlist" => r##"<path d="M7 3h10a1 1 0 0 1 1 1v17l-6-4-6 4V4a1 1 0 0 1 1-1z" />"##,
        "transfers" => r##"<path d="M4 8h13l-3-3M4 8l3 3" /><path d="M20 16H7l3 3M20 16l-3-3" />"##,
        "contracts" => {
            r##"<path d="M6 3h8l4 4v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" /><path d="M14 3v4h4M8 12h6M8 16h4" />"##
        }
        "staff" => {
            r##"<rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18" />"##
        }
        "finances" => {
            r##"<ellipse cx="12" cy="6.5" rx="7" ry="3" /><path d="M5 6.5v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5M5 11.5v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5" />"##
        }
        "facilities" => {
            r##"<path d="M4 21V6l8-3 8 3v15" /><path d="M4 21h16M9 9h2M13 9h2M9 13h2M13 13h2M9 17h6" />"##
        }
        "analytics" => r##"<path d="M4 4v16h16" /><path d="M8 16l3.5-4 3 2.5L20 8" />"##,
        "legacy" => {
            r##"<path d="M3 9l9-5 9 5" /><path d="M5 9v8M10 9v8M14 9v8M19 9v8M3 20h18" />"##
        }
        "settings" => {
            r##"<circle cx="12" cy="12" r="3" /><path d="M12 2.5v2.2M12 19.3v2.2M4.2 7l1.9 1.1M17.9 15.9l1.9 1.1M4.2 17l1.9-1.1M17.9 8.1l1.9-1.1" />"##
        }
        "calendar" => {
            r##"<rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 9h18M8 3v4M16 3v4" />"##
        }
        "home" => {
            r##"<path d="M4 11l8-7 8 7" /><path d="M6 10v10h12V10" /><path d="M10 20v-6h4v6" />"##
        }
        "save" => {
            r##"<path d="M12 3v11M8 10l4 4 4-4" /><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />"##
        }
        "close" => r##"<path d="M6 6l12 12M18 6L6 18" />"##,
        "check" => r##"<path d="M4 12l5 5L20 6" />"##,
        "chevronLeft" => r##"<path d="M15 5l-7 7 7 7" />"##,
        "chevronRight" => r##"<path d="M9 5l7 7-7 7" />"##,
        "menu" => r##"<path d="M4 7h16M4 12h16M4 17h16" />"##,
        "plus" => r##"<path d="M12 5v14M5 12h14" />"##,
        "star" => {
            r##"<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5z" />"##
        }
        "shield" => r##"<path d="M12 3l7 2.5v5c0 5-3.2 8.5-7 10-3.8-1.5-7-5-7-10v-5L12 3z" />"##,
        "trophy" => {
            r##"<path d="M7 4h10v4a5 5 0 0 1-10 0V4z" /><path d="M7 5H4v2a3 3 0 0 0 3 3M17 5h3v2a3 3 0 0 1-3 3" /><path d="M10 13.5V17M14 13.5V17M8 20h8M9 20v-1.5a3 3 0 0 1 6 0V20" />"##
        }
        "cross" => r##"<path d="M12 5v14M5 12h14" transform="rotate(45 12 12)" />"##,
        "injury" => {
            r##"<rect x="3.5" y="3.5" width="17" height="17" rx="4" /><path d="M12 8v8M8 12h8" />"##
        }
        "card" => r##"<rect x="6" y="3.5" width="12" height="17" rx="1.5" />"##,
        "swap" => r##"<path d="M4 8h13l-3-3M4 8l3 3" /><path d="M20 16H7l3 3M20 16l-3-3" />"##,
        "goal" => {
            r##"<path d="M3 20V8l9-4 9 4v12" /><path d="M3 20h18M8 20v-6h8v6" /><path d="M3 11h18" />"##
        }
        "whistle" => {
            r##"<path d="M12 10h9v3a4 4 0 0 1-4 4h-3l-1.5 2.5A4 4 0 1 1 8 13h4v-3z" /><circle cx="8" cy="15" r="1" fill="currentColor" stroke="none" />"##
        }
        "bell" => {
            r##"<path d="M6 10a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6z" /><path d="M10 20a2 2 0 0 0 4 0" />"##
        }
        "loan" => r##"<path d="M4 12h12l-4-4M16 12l-4 4" /><path d="M20 4v16" />"##,
        "handshake" => {
            r##"<path d="M3 10l4-3 5 3 2-1.5L21 11" /><path d="M7 13l3 3 2-1 2 2 2-1.5" /><path d="M3 10v5M21 11v5" />"##
        }
        _ => return None,
    })
}

/// `<Icon name size />`.
#[component]
pub fn Icon(
    name: String,
    #[props(default = 18.0)] size: f64,
    #[props(default = 1.8)] stroke_width: f64,
    #[props(default)] class: String,
    #[props(default)] style: String,
    #[props(default)] title: String,
) -> Element {
    let Some(body) = path(&name) else {
        return rsx! {};
    };
    let inner = if title.is_empty() {
        body.to_string()
    } else {
        format!("<title>{title}</title>{body}")
    };
    rsx! {
        svg {
            width: "{size}", height: "{size}", view_box: "0 0 24 24", fill: "none", stroke: "currentColor",
            stroke_width: "{stroke_width}", stroke_linecap: "round", stroke_linejoin: "round", class: "{class}",
            style: "flex: none; {style}",
            role: if title.is_empty() { None } else { Some("img") },
            "aria-hidden": if title.is_empty() { Some("true") } else { None },
            "aria-label": if title.is_empty() { None } else { Some(title.clone()) },
            dangerous_inner_html: "{inner}",
        }
    }
}

/// `<MatchEvent type size />`: drawn marks for the live feed; cards are filled chips.
#[component]
pub fn MatchEvent(kind: String, #[props(default = 15.0)] size: f64) -> Element {
    if kind == "yellow-card" || kind == "red-card" {
        let bg = if kind == "red-card" {
            "var(--down)"
        } else {
            "var(--warn)"
        };
        let w = size * 0.66;
        return rsx! { span { "aria-hidden": "true", style: "display: inline-block; width: {w}px; height: {size}px; border-radius: 2px; background: {bg};" } };
    }
    let (name, color) = match kind.as_str() {
        "goal" => ("matchday", "var(--paper)"),
        "injury" => ("injury", "var(--down)"),
        "chance" => ("star", "var(--paper-dim)"),
        "sub" => ("swap", "var(--paper-dim)"),
        "tactic" => ("tactics", "var(--paper-dim)"),
        _ => ("chevronRight", "var(--paper-dim)"),
    };
    rsx! { Icon { name: name, size: size, style: "color: {color};" } }
}
