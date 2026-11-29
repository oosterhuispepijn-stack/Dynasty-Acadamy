//! `PlayerModal.jsx`: a player's profile on one screen.

use dioxus::prelude::*;
use engine::constants::{ATTRIBUTE_GROUPS, STORY_ARCHETYPES};
use jsv::{Value, get, items, json, nn, nn_v, num, path, same, to_str, truthy};

use super::common::{attr_color, estimate, ns, or_text, twenty};
use super::{Face, Icon, age_of, seed_of};
use crate::data::{ATTRIBUTE_LABELS, GROUP_LABELS, PERSONALITY_LABELS};
use crate::js::{self, iff};
use crate::state::Game;

#[component]
fn SectionLabel(children: Element) -> Element {
    rsx! { h3 { style: "font-size: 0.65rem; font-weight: 600; color: var(--text-secondary); margin: 0 0 6px;", {children} } }
}

/// `AttrRow`: a label and a 1-20 score (or a masked display).
#[component]
fn AttrRow(label: String, score: f64, display: Option<String>) -> Element {
    let (shown, color) = match display {
        Some(text) => (text, "var(--text-secondary)"),
        None => (ns(score), attr_color(score)),
    };
    rsx! {
        div { style: "display: flex; justify-content: space-between; align-items: center; padding: 2px 0; font-size: 0.76rem;",
            span { style: "color: var(--text-secondary);", "{label}" }
            span { style: "font-weight: 600; color: {color}; min-width: 18px; text-align: right;", "{shown}" }
        }
    }
}

#[component]
fn KeyFact(label: String, value: String, #[props(default)] accent: bool) -> Element {
    rsx! {
        div { style: "text-align: center; padding: 6px 4px; background: rgba(255, 255, 255, 0.02); border-radius: 10px;",
            p { style: "font-size: 0.95rem; font-weight: 600; margin: 0; color: {iff(accent, \"var(--accent-color)\", \"var(--text-color)\")};", "{value}" }
            p { style: "font-size: 0.58rem; color: var(--text-secondary); margin: 0;", "{label}" }
        }
    }
}

#[component]
fn RatingDial(label: String, display: String, #[props(default)] accent: bool) -> Element {
    let bg = iff(
        accent,
        "var(--accent-gradient)",
        "rgba(255, 255, 255, 0.05)",
    );
    rsx! {
        div { style: "width: 64px; height: 64px; border-radius: 16px; background: {bg}; display: flex; flex-direction: column; align-items: center; justify-content: center; flex-shrink: 0;",
            span { style: "font-size: 1.3rem; font-weight: 600; color: {iff(accent, \"var(--plate-ink)\", \"var(--text-color)\")}; line-height: 1;", "{display}" }
            span { style: "font-size: 0.55rem; font-weight: 600; color: {iff(accent, \"var(--plate-ink)\", \"var(--text-secondary)\")}; margin-top: 2px;", "{label}" }
        }
    }
}

/// `AttributeRadar`: the six headline attributes as a hexagon.
#[component]
fn AttributeRadar(attributes: Value) -> Element {
    let v = |k: &str| {
        let x = get(&attributes, k);
        if truthy(x) { num(x) } else { 50.0 }
    };
    let values = [
        v("pace"),
        v("shooting"),
        v("passing"),
        v("dribbling"),
        v("defending"),
        v("physical"),
    ];
    let labels = ["PAC", "SHO", "PAS", "DRI", "DEF", "PHY"];
    let (center, radius) = (65.0, 42.0);
    let coords = |i: usize, val: f64| {
        let angle = std::f64::consts::PI / 3.0 * i as f64 - std::f64::consts::PI / 2.0;
        let n = jsv::max(10.0, jsv::min(100.0, val)) / 100.0;
        format!(
            "{:.1},{:.1}",
            center + radius * n * angle.cos(),
            center + radius * n * angle.sin()
        )
    };
    let points = values
        .iter()
        .enumerate()
        .map(|(i, val)| coords(i, *val))
        .collect::<Vec<_>>()
        .join(" ");
    let outer = (0..6)
        .map(|i| coords(i, 100.0))
        .collect::<Vec<_>>()
        .join(" ");
    rsx! {
        div { style: "display: flex; flex-direction: column; align-items: center; justify-content: center;",
            SectionLabel { "Hex Radar" }
            svg { width: "130", height: "130", view_box: "0 0 130 130", style: "overflow: visible;",
                polygon { points: "{outer}", fill: "none", stroke: "rgba(255, 255, 255, 0.15)", stroke_width: "1" }
                polygon { points: "{points}", fill: "rgba(255, 255, 255, 0.25)", stroke: "var(--accent-color)", stroke_width: "2" }
                for (i, label) in labels.iter().enumerate() {
                    {
                        let angle = std::f64::consts::PI / 3.0 * i as f64 - std::f64::consts::PI / 2.0;
                        let (lx, ly) = (center + (radius + 12.0) * angle.cos(), center + (radius + 12.0) * angle.sin());
                        rsx! { text { key: "{label}", x: "{lx}", y: "{ly}", fill: "var(--text-secondary)", font_size: "8", font_weight: "800", text_anchor: "middle", dominant_baseline: "middle", "{label}" } }
                    }
                }
            }
        }
    }
}

fn hidden_row(label: &str, value: String) -> Element {
    rsx! {
        div { style: "display: flex; justify-content: space-between; font-size: 0.76rem; padding: 2px 0;",
            span { style: "color: var(--text-secondary);", "{label}" }
            strong { "{value}" }
        }
    }
}

#[component]
pub fn PlayerModal() -> Element {
    let mut g = use_context::<Game>();
    let player = g.selected_player.read().clone();
    if !truthy(&player) {
        return rsx! {};
    }
    let in_compare = g
        .compare_ids
        .read()
        .iter()
        .any(|id| same(id, get(&player, "id")));
    let attributes = get(&player, "attributes");
    let attributes = if truthy(attributes) {
        attributes.clone()
    } else {
        json!({})
    };
    let visibility = engine::player::native::visibility(num(get(&player, "age")));
    let scout_level = nn(get(&player, "scoutedLevel"), 3.0);
    let masked = truthy(get(&player, "isExternalRecruit")) && scout_level < 3.0;
    let hidden = get(&player, "hidden");
    let hidden = if truthy(hidden) {
        hidden.clone()
    } else {
        json!({})
    };
    let position = super::common::display_position(&player);
    let gk = engine::player::native::is_goalkeeper(get(&player, "position"));
    let mut physical: Vec<Value> = items(get(&ATTRIBUTE_GROUPS, "physical")).to_vec();
    if gk {
        physical.push(json!("goalkeeping"));
    }
    let columns = [
        (
            "technical",
            items(get(&ATTRIBUTE_GROUPS, "technical")).to_vec(),
        ),
        ("physical", physical),
        ("mental", items(get(&ATTRIBUTE_GROUPS, "mental")).to_vec()),
    ];
    let pros_cons = if masked {
        json!({ "pros": [], "cons": [], "note": "Scout this player further before drawing firm strengths and weaknesses." })
    } else {
        engine::player_display::native::pros_and_cons(&player)
    };
    let note = get(&pros_cons, "note").clone();
    let pros = items(get(&pros_cons, "pros")).to_vec();
    let cons = items(get(&pros_cons, "cons")).to_vec();
    let potential = nn_v(get(&player, "dynamicPotential"), get(&player, "potential")).clone();
    let overall = if masked {
        estimate(get(&player, "skill"), scout_level).0
    } else if truthy(get(&visibility, "showRating")) {
        to_str(get(&player, "skill"))
    } else {
        "?".into()
    };
    let show_potential = get(&visibility, "showPotential");
    let potential_display = if masked {
        estimate(&potential, scout_level).0
    } else if show_potential == &json!(true) {
        to_str(&potential)
    } else if show_potential == "range" {
        format!(
            "~{}",
            ns((num(get(&player, "potential")) / 10.0).floor() * 10.0)
        )
    } else {
        "?".into()
    };
    let attr_display = |value: f64| -> Option<String> {
        if !masked {
            return None;
        }
        if scout_level <= 0.0 {
            return Some("??".into());
        }
        let (label, exact, unknown) = estimate(&jsv::number(value), scout_level);
        if unknown {
            return Some("??".into());
        }
        if exact {
            return None;
        }
        let mut parts = label
            .split('-')
            .map(|x| x.parse::<f64>().unwrap_or(f64::NAN));
        let (low, high) = (
            parts.next().unwrap_or(f64::NAN),
            parts.next().unwrap_or(f64::NAN),
        );
        Some(format!("{}-{}", ns(twenty(low)), ns(twenty(high))))
    };
    let tier = if masked {
        format!("Scouting {}/3", ns(scout_level))
    } else {
        engine::player::native::potential_tier(&player).to_string()
    };
    let archetype = get(&player, "archetype");
    let archetype_name = if !masked && truthy(archetype) {
        Some(to_str(path(
            &STORY_ARCHETYPES,
            &[&to_str(archetype), "name"],
        )))
    } else {
        None
    };
    let contract = get(&player, "contract");
    let scholarship = get(contract, "type") == "youth-scholarship";
    let wage = get(contract, "wage");
    let agent = get(&player, "agent");
    let agent_name = if truthy(agent) {
        to_str(get(agent, "name"))
            .split(' ')
            .next()
            .unwrap_or("")
            .to_string()
    } else {
        "None".into()
    };
    let value_text = if masked {
        "Unknown".to_string()
    } else {
        js::money(engine::player::native::market_value(&player))
    };
    let stat = |k: &str| nn(path(&player, &["stats", k]), 0.0);
    let career = |k: &str| nn(path(&player, &["careerStats", k]), 0.0) + stat(k);
    let avg = path(&player, &["stats", "avgRating"]);
    let avg = if truthy(avg) {
        to_str(avg)
    } else {
        "—".into()
    };
    let level_note = if scout_level < 3.0 {
        format!("(scouting {}/3)", ns(scout_level))
    } else {
        String::new()
    };
    let h = |k: &str| num(get(&hidden, k));
    let work = if scout_level >= 1.0 {
        (if h("workRate") >= 70.0 {
            "High"
        } else if h("workRate") >= 40.0 {
            "Average"
        } else {
            "Low"
        })
        .to_string()
    } else {
        "???".into()
    };
    let big = if scout_level >= 2.0 {
        (if h("bigMatchMentality") >= 65.0 {
            "Thrives"
        } else if h("bigMatchMentality") >= 40.0 {
            "Steady"
        } else {
            "Shrinks"
        })
        .to_string()
    } else {
        "???".into()
    };
    let injury_risk = if scout_level >= 2.0 {
        (if h("injurySusceptibility") >= 65.0 {
            "Fragile"
        } else if h("injurySusceptibility") >= 35.0 {
            "Normal"
        } else {
            "Iron man"
        })
        .to_string()
    } else {
        "???".into()
    };
    let chemistry = if scout_level >= 3.0 {
        to_str(get(&hidden, "teamChemistry"))
    } else {
        "???".into()
    };
    let media = if scout_level >= 3.0 {
        (if h("controversy") >= 40.0 {
            "Newsworthy"
        } else if h("controversy") >= 20.0 {
            "Normal"
        } else {
            "Model Citizen"
        })
        .to_string()
    } else {
        "???".into()
    };
    let injury = get(&player, "injury");
    let promises = engine::promises::native::active(&player);
    let broken = items(get(&player, "promises"))
        .iter()
        .filter(|p| get(p, "kept") == &json!(false))
        .count();
    let log = items(get(&player, "storyLog"));
    let log: Vec<Value> = log[log.len().saturating_sub(2)..].to_vec();
    let id = get(&player, "id").clone();
    rsx! {
        div { class: "modal", onclick: move |_| g.selected_player.set(Value::Null),
            div { class: "modal-content player-modal-content", onclick: move |e| e.stop_propagation(),
                div { style: "display: flex; align-items: center; justify-content: space-between; gap: 20px; margin-bottom: 14px;",
                    div { style: "display: flex; align-items: center; gap: 16px; min-width: 0;",
                        span { class: "shirt-number large", "{super::common::shirt_number(&player)}" }
                        Face { seed: seed_of(&player), age: age_of(&player), size: 56.0, title: to_str(get(&player, "name")) }
                        div { style: "min-width: 0;",
                            h2 { style: "margin: 0; font-size: 1.6rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;", "{to_str(get(&player, \"name\"))}" }
                            div { style: "display: flex; gap: 6px; margin-top: 6px; flex-wrap: wrap;",
                                span { class: "stat-badge", style: "padding: 2px 8px; font-size: 0.65rem; background: rgba(255, 255, 255, 0.08); color: var(--paper); font-weight: 600;", "{position}" }
                                span { class: "stat-badge", style: "padding: 2px 8px; font-size: 0.65rem;", "{to_str(get(&player, \"age\"))} yrs" }
                                span { class: "stat-badge", style: "padding: 2px 8px; font-size: 0.65rem; background: rgba(255, 255, 255, 0.12);", "{tier}" }
                                if let Some(name) = archetype_name {
                                    span { class: "stat-badge", style: "padding: 2px 8px; font-size: 0.65rem; background: rgba(255, 255, 255, 0.05); color: var(--paper);", "{name}" }
                                }
                            }
                        }
                    }
                    div { style: "display: flex; align-items: center; gap: 14px; flex-shrink: 0;",
                        div { style: "display: flex; gap: 10px;",
                            RatingDial { label: "Overall", display: overall }
                            RatingDial { label: "Potential", display: potential_display, accent: true }
                        }
                        div { style: "display: flex; flex-direction: column; gap: 8px;",
                            button { class: "compare-toggle-button",
                                style: "background: {iff(in_compare, \"var(--accent-color)\", \"rgba(255, 255, 255, 0.05)\")}; color: {iff(in_compare, \"var(--plate-ink)\", \"var(--text-secondary)\")};",
                                onclick: move |_| g.toggle_compare(&id),
                                if in_compare { "In comparison" } else { "Compare" }
                            }
                            button { class: "round-close-button", style: "width: 28px; height: 28px; font-size: 16px; align-self: flex-end;", onclick: move |_| g.selected_player.set(Value::Null), "×" }
                        }
                    }
                }
                div { style: "display: grid; grid-template-columns: repeat(7, 1fr); gap: 8px; margin-bottom: 16px;",
                    KeyFact { label: "Value", value: value_text }
                    KeyFact { label: if scholarship { "Scholarship" } else { "Wage/wk" }, value: if scholarship { "—".to_string() } else { js::money(if truthy(wage) { num(wage) } else { 0.0 }) } }
                    KeyFact { label: "Contract", value: format!("{}y", or_text(get(contract, "years"), "0")) }
                    KeyFact { label: "Form", value: or_text(get(&player, "form"), "50") }
                    KeyFact { label: "Morale", value: or_text(get(&player, "morale"), "75") }
                    KeyFact { label: "Fitness", value: or_text(get(&player, "fitness"), "100") }
                    KeyFact { label: "Agent", value: agent_name }
                }
                div { style: "display: grid; grid-template-columns: repeat(3, 1fr) 1.1fr 1fr; gap: 16px; margin-bottom: 16px;",
                    for (group, names) in columns.iter().cloned() {
                        div { key: "{group}",
                            SectionLabel { "{to_str(get(&GROUP_LABELS, group))}" }
                            for key in names.iter().map(to_str) {
                                {
                                    let raw = get(&attributes, &key);
                                    let value = if truthy(raw) { num(raw) } else { 1.0 };
                                    rsx! { AttrRow { key: "{key}", label: to_str(get(&ATTRIBUTE_LABELS, &key)), score: twenty(value), display: attr_display(value) } }
                                }
                            }
                        }
                    }
                    div {
                        SectionLabel { "Personality" }
                        for (key, label) in PERSONALITY_LABELS.as_object().into_iter().flat_map(|o| o.iter()).map(|(k, v)| (k.to_string(), to_str(v))) {
                            AttrRow { key: "{key}", label, score: nn(path(&player, &["personality", &key]), 1.0), display: if masked { Some("??".to_string()) } else { None } }
                        }
                    }
                    if !masked { AttributeRadar { attributes: attributes.clone() } }
                }
                div { style: "display: grid; grid-template-columns: 1fr 1fr 1.2fr 0.9fr; gap: 18px;",
                    div {
                        SectionLabel { "Hidden {level_note}" }
                        {hidden_row("Work Rate", work)}
                        {hidden_row("Big Match", big)}
                        {hidden_row("Injury Risk", injury_risk)}
                        {hidden_row("Chemistry", chemistry)}
                        {hidden_row("Media Risk", media)}
                        if truthy(injury) && num(get(injury, "weeksOut")) > 0.0 {
                            p { style: "margin-top: 8px;",
                                span { class: "status-pill status-down", "{to_str(get(injury, \"type\"))} ({to_str(get(injury, \"weeksOut\"))}w)" }
                            }
                        }
                        if !promises.is_empty() {
                            div { style: "margin-top: 8px;",
                                for pr in promises.iter().cloned() {
                                    p { key: "{to_str(get(&pr, \"id\"))}", style: "margin: 0 0 2px; font-size: 0.7rem; color: var(--paper-dim); font-weight: 600; display: flex; align-items: center; gap: 6px;",
                                        Icon { name: "handshake", size: 13.0, style: "color: var(--paper-faint);" }
                                        " {to_str(&engine::promises::native::label(get(&pr, \"type\")))} — due S{to_str(get(&pr, \"deadlineSeason\"))} W{to_str(get(&pr, \"deadlineWeek\"))}"
                                    }
                                }
                            }
                        }
                        if broken > 0 {
                            p { style: "margin-top: 4px; font-size: 0.68rem; color: var(--down);", "{broken} broken promise{iff(broken == 1, \"\", \"s\")}" }
                        }
                    }
                    div {
                        SectionLabel { "Season / Career" }
                        {hidden_row("Apps", format!("{} / {}", ns(stat("appearances")), ns(career("appearances"))))}
                        {hidden_row("Goals", format!("{} / {}", ns(stat("goals")), ns(career("goals"))))}
                        {hidden_row("Assists", format!("{} / {}", ns(stat("assists")), ns(career("assists"))))}
                        {hidden_row("Avg Rating", avg)}
                        div { style: "display: flex; justify-content: space-between; font-size: 0.76rem; padding: 2px 0;",
                            span { style: "color: var(--text-secondary);", "Cards" }
                            strong {
                                span { style: "display: inline-flex; gap: 10px;",
                                    span { style: "color: var(--warn);", "{ns(stat(\"yellowCards\"))} YC" }
                                    span { style: "color: var(--down);", "{ns(stat(\"redCards\"))} RC" }
                                }
                            }
                        }
                    }
                    div { style: "padding: 12px 16px; background: rgba(255, 255, 255, 0.02); border-radius: 16px; border: 1px solid rgba(255, 255, 255, 0.05);",
                        SectionLabel { "Pros & Cons" }
                        if truthy(&note) {
                            p { style: "margin: 0; font-size: 0.74rem; color: var(--text-secondary); line-height: 1.4;", "{to_str(&note)}" }
                        } else {
                            if pros.is_empty() && cons.is_empty() {
                                p { style: "margin: 0; font-size: 0.74rem; color: var(--text-secondary);", "A steady, unremarkable profile — nothing stands out either way." }
                            }
                            for (i, text) in pros.iter().enumerate() {
                                p { key: "pro-{i}", style: "margin: 0 0 4px; font-size: 0.76rem; color: var(--success-color); font-weight: 600;", "+ {to_str(text)}" }
                            }
                            for (i, text) in cons.iter().enumerate() {
                                p { key: "con-{i}", style: "margin: 0 0 4px; font-size: 0.76rem; color: var(--danger-color); font-weight: 600;", "− {to_str(text)}" }
                            }
                        }
                    }
                    div { style: "padding: 12px 16px; background: rgba(255, 255, 255, 0.02); border-radius: 16px; border: 1px solid rgba(255, 255, 255, 0.05);",
                        SectionLabel { "Personal Story" }
                        p { style: "margin: 0; line-height: 1.35; font-size: 0.72rem;", "\"{to_str(get(&player, \"story\"))}\"" }
                        for (i, entry) in log.iter().enumerate() {
                            p { key: "{i}", style: "margin: 6px 0 0; font-size: 0.65rem; color: var(--text-secondary); line-height: 1.3;", "• {to_str(entry)}" }
                        }
                    }
                }
            }
        }
    }
}
