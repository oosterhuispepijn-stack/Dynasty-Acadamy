//! `Tactics.jsx`: opponent analysis, formation pitch, style, team talk, sliders and DNA.

use dioxus::prelude::*;
use engine::constants::{DNA_TYPES, FORMATIONS, PLAYING_STYLES, TEAM_TALKS};
use jsv::{Value, get, items, json, nn_v, num, or, path, to_str, truthy};

use super::common::ns;
use super::formation_pitch::{FormationPitch, LineupPickerModal};
use crate::js::j;
use crate::state::Game;

const SLIDERS: [(&str, &str, &str, &str); 5] = [
    ("pressingHeight", "Pressing Height", "Deep", "High press"),
    ("teamWidth", "Team Width", "Narrow", "Wide"),
    ("tempo", "Tempo", "Slow build-up", "Fast"),
    ("passRisk", "Pass Risk", "Safe", "Killer balls"),
    ("defensiveLine", "Defensive Line", "Low block", "High line"),
];

fn strength_band(strength: f64) -> &'static str {
    if strength >= 82.0 {
        "Elite"
    } else if strength >= 70.0 {
        "Strong"
    } else if strength >= 58.0 {
        "Average"
    } else if strength >= 46.0 {
        "Below Average"
    } else {
        "Weak"
    }
}

const SELECTED: &str =
    "background: var(--accent-color); color: var(--plate-ink); font-weight: 600;";

#[component]
pub fn Tactics() -> Element {
    let mut g = use_context::<Game>();
    let mut editing = use_signal(|| None::<usize>);
    let club = g.club.read().clone();
    let dna = get(&club, "dna").clone();
    let squad = get(&club, "squad").clone();
    let tactics = get(&club, "tactics");
    let tactics = if truthy(tactics) {
        tactics.clone()
    } else {
        engine::constants::DEFAULT_TACTICS.clone()
    };
    let opponent = g.upcoming_opponent();
    let allow_dna = engine::game_modes::native::has_dynasty_scope(
        get(&club, "gameMode").as_str().unwrap_or(""),
    );
    let mut best: Vec<Value> = items(&squad).to_vec();
    crate::js::sort_by(&mut best, |a, b| {
        (num(get(b, "skill")) - num(get(a, "skill")))
            .partial_cmp(&0.0)
            .unwrap_or(std::cmp::Ordering::Equal)
    });
    best.truncate(11);
    let average = if best.is_empty() {
        0.0
    } else {
        jsv::round(best.iter().map(|p| num(get(p, "skill"))).sum::<f64>() / best.len() as f64)
    };
    let formation_id = get(&tactics, "formation").clone();
    let formation = get(&FORMATIONS, &to_str(&formation_id));
    let formation = if truthy(formation) {
        formation.clone()
    } else {
        get(&FORMATIONS, "4-3-3").clone()
    };
    let style = get(&PLAYING_STYLES, &to_str(get(&tactics, "style"))).clone();
    let level = or(get(&club, "academyLevel"), 1.0);
    let strands = engine::constants::native::active_dna_types(&dna, level);
    let max_strands = num(&j(engine::constants::max_dna_strands(Some(level))));
    let dna_fits = items(get(&formation, "dnaFit"))
        .iter()
        .any(|t| strands.contains(&to_str(t)));
    let style_fits = get(&style, "requires")
        .as_str()
        .is_some_and(|r| strands.iter().any(|x| x == r));
    let opponent_style = if truthy(&opponent) {
        get(&PLAYING_STYLES, &to_str(get(&opponent, "tacticalProfile"))).clone()
    } else {
        Value::Null
    };
    let lineup = get(&tactics, "lineup");
    let lineup = if lineup.is_array()
        && items(lineup).len() == engine::lineup::native::lineup_size(&formation_id)
    {
        lineup.clone()
    } else {
        Value::from(engine::lineup::native::build_auto_lineup(
            &squad,
            &formation_id,
        ))
    };
    let counters = items(get(&formation, "counters"))
        .iter()
        .map(to_str)
        .collect::<Vec<_>>()
        .join(", ");
    let counters = if counters.is_empty() {
        "none".to_string()
    } else {
        counters
    };
    let current_tactics = tactics.clone();
    let pick_lineup = lineup.clone();
    let dna_type = to_str(get(&dna, "type"));
    let strands_label = strands
        .iter()
        .map(|id| {
            let n = path(&DNA_TYPES, &[id, "name"]);
            if truthy(n) { to_str(n) } else { id.clone() }
        })
        .collect::<Vec<_>>()
        .join(" / ");
    let strands_for_click = strands.clone();
    let on_dna = Callback::new(move |id: String| {
        if max_strands <= 1.0 {
            g.update_dna("type", Value::from(id));
            return;
        }
        let dna = get(&g.club.read(), "dna").clone();
        if id == to_str(get(&dna, "type")) {
            return;
        }
        let secondary = get(&dna, "secondaryTypes");
        let secondary: Vec<Value> = if secondary.is_array() {
            items(secondary).to_vec()
        } else {
            Vec::new()
        };
        if secondary.iter().any(|t| t == id.as_str()) {
            g.update_dna(
                "secondaryTypes",
                Value::from(
                    secondary
                        .into_iter()
                        .filter(|t| t != id.as_str())
                        .collect::<Vec<_>>(),
                ),
            );
            return;
        }
        if (strands_for_click.len() as f64) < max_strands {
            let mut next = secondary;
            next.push(Value::from(id));
            g.update_dna("secondaryTypes", Value::from(next));
        }
    });
    rsx! {
        div {
            h2 { "Tactics" }
            if truthy(&opponent) {
                div { class: "card", style: "margin-bottom: 24px; border-color: var(--rule-strong);",
                    h3 { style: "margin-bottom: 4px;", "Opponent Analysis — {to_str(get(&opponent, \"name\"))}" }
                    p { style: "color: var(--text-secondary); font-size: 0.85rem; margin-bottom: 16px;", "Your upcoming fixture. Use this to pick a formation and style before Saturday." }
                    div { style: "display: flex; gap: 32px; flex-wrap: wrap;",
                        for (label, value) in [
                            ("Strength", format!("{} ({})", strength_band(num(get(&opponent, "strength"))), to_str(get(&opponent, "strength")))),
                            ("League Tier", format!("Tier {}", to_str(get(&opponent, "tier")))),
                            ("Preferred Style", { let n = get(&opponent_style, "name"); if truthy(n) { to_str(n) } else { "Unknown".into() } }),
                            ("Reputation", to_str(get(&opponent, "prestige"))),
                        ] {
                            div {
                                p { style: "color: var(--text-secondary); font-size: 0.7rem; margin: 0;", "{label}" }
                                p { style: "font-weight: 600; font-size: 1.1rem; margin: 4px 0 0;", "{value}" }
                            }
                        }
                    }
                }
            }
            div { class: "grid-container", style: "margin-bottom: 32px;",
                div { class: "card",
                    h3 { "Best XI Average Rating" }
                    p { class: "stat-value", "{ns(average)}" }
                }
                div { class: "card",
                    h3 { "Formation Shape" }
                    p { class: "stat-value", "{to_str(&formation_id)}" }
                    p { style: "color: var(--text-secondary); font-size: 0.8rem;", "Counters: {counters}" }
                }
                if allow_dna {
                    div { class: "card",
                        h3 { "DNA Synergy" }
                        p { class: "stat-value", if dna_fits || style_fits { "✓" } else { "—" } }
                        p { style: "color: var(--text-secondary); font-size: 0.8rem;",
                            if dna_fits { "Formation fits your academy DNA. " }
                            if style_fits { "Playing style fits your DNA." }
                            if !dna_fits && !style_fits { "No DNA bonus with this setup." }
                        }
                    }
                }
            }
            div { class: "tactics-split", style: "display: grid; grid-template-columns: minmax(260px, 380px) 1fr; gap: 24px; margin-bottom: 24px; align-items: start;",
                div { class: "card", style: "padding: 16px;",
                    div { style: "display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 12px;",
                        h3 { style: "margin: 0;", "{to_str(&formation_id)} on the Pitch" }
                        button { class: "table-action", style: "font-size: 0.68rem; padding: 4px 10px;", onclick: move |_| g.update_tactics("lineup", json!([])), "Reset to Best XI" }
                    }
                    FormationPitch { squad: squad.clone(), formation_id: formation_id.clone(), lineup_ids: lineup.clone(),
                        on_slot_click: move |i| editing.set(Some(i)), on_player_click: move |p| g.selected_player.set(p) }
                    p { style: "color: var(--text-secondary); font-size: 0.72rem; margin-top: 12px; line-height: 1.4;",
                        "Click a player's circle to swap them out. Orange rings mark players out of their natural position; click a name for their full profile."
                    }
                }
                div { class: "card",
                    h3 { style: "margin-bottom: 16px;", "Formation" }
                    div { style: "display: flex; gap: 8px; flex-wrap: wrap;",
                        for id in FORMATIONS.as_object().into_iter().flat_map(|o| o.keys()).map(|k| k.to_string()) {
                            button { key: "{id}", class: "table-action", style: if formation_id == id.as_str() { SELECTED } else { "" },
                                onclick: { let id = id.clone(); move |_| g.update_tactics("formation", Value::from(id.clone())) }, "{id}" }
                        }
                    }
                    h3 { style: "margin: 24px 0 16px;", "Playing Style" }
                    div { style: "display: flex; gap: 8px; flex-wrap: wrap;",
                        for (id, s) in PLAYING_STYLES.as_object().into_iter().flat_map(|o| o.iter()).map(|(k, v)| (k.to_string(), v.clone())) {
                            button { key: "{id}", class: "table-action", title: "Fits {to_str(path(&DNA_TYPES, &[&to_str(get(&s, \"requires\")), \"name\"]))} DNA",
                                style: if get(&current_tactics, "style") == id.as_str() { SELECTED } else { "" },
                                onclick: { let id = id.clone(); move |_| g.update_tactics("style", Value::from(id.clone())) }, "{to_str(get(&s, \"name\"))}" }
                        }
                    }
                    h3 { style: "margin: 24px 0 16px;", "Pre-Match Team Talk" }
                    div { style: "display: flex; gap: 8px; flex-wrap: wrap;",
                        for (id, talk) in TEAM_TALKS.as_object().into_iter().flat_map(|o| o.iter()).map(|(k, v)| (k.to_string(), v.clone())) {
                            button { key: "{id}", class: "table-action", style: if get(&current_tactics, "teamTalk") == id.as_str() { SELECTED } else { "" },
                                onclick: { let id = id.clone(); move |_| g.update_tactics("teamTalk", Value::from(id.clone())) }, "{to_str(get(&talk, \"name\"))}" }
                        }
                    }
                }
            }
            div { style: "display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 24px;",
                div { class: "card",
                    h3 { style: "margin-bottom: 20px;", "Tactical Instructions" }
                    for (key, label, low, high) in SLIDERS {
                        div { key: "{key}", style: "margin-bottom: 20px;",
                            label { class: "control-row",
                                span { "{label}" }
                                strong { "{to_str(nn_v(get(&current_tactics, key), &json!(50)))}" }
                            }
                            input { r#type: "range", min: "0", max: "100", value: "{to_str(nn_v(get(&current_tactics, key), &json!(50)))}",
                                oninput: move |e| g.update_tactics(key, jsv::number(num(&Value::from(e.value())))) }
                            div { style: "display: flex; justify-content: space-between; font-size: 0.7rem; color: var(--text-secondary);",
                                span { "{low}" } span { "{high}" }
                            }
                        }
                    }
                }
                if allow_dna {
                    div { class: "card",
                        h3 { style: "margin-bottom: 16px;", "Academy DNA" }
                        p { style: "color: var(--text-secondary); font-size: 0.85rem; margin-bottom: 16px;",
                            "Your DNA shapes the archetypes your academy produces and which formations/styles get a synergy bonus. Level 4 academies unlock a second strand; Level 5 unlocks a third."
                        }
                        div { class: "control-row", style: "margin-bottom: 12px;",
                            span { "Active Strands" }
                            strong { "{strands_label} ({strands.len()}/{ns(max_strands)})" }
                        }
                        div { style: "display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 24px;",
                            for (id, kind) in DNA_TYPES.as_object().into_iter().flat_map(|o| o.iter()).map(|(k, v)| (k.to_string(), v.clone())) {
                                {
                                    let active = strands.contains(&id);
                                    let primary = id == dna_type;
                                    let style = if active {
                                        format!("background: {}; color: {}; font-weight: 600;", if primary { "var(--accent-color)" } else { "rgba(255, 255, 255, 0.18)" }, if primary { "var(--plate-ink)" } else { "var(--secondary-color)" })
                                    } else {
                                        String::new()
                                    };
                                    let title = if primary { format!("Primary strand: {}", to_str(get(&kind, "description"))) } else { to_str(get(&kind, "description")) };
                                    let suffix = if primary { " Primary" } else if active { " Strand" } else { "" };
                                    rsx! {
                                        button { key: "{id}", class: "table-action", title: "{title}", style: "{style}",
                                            onclick: { let id = id.clone(); move |_| on_dna.call(id.clone()) }, "{to_str(get(&kind, \"name\"))}{suffix}" }
                                    }
                                }
                            }
                        }
                        if max_strands > 1.0 {
                            p { style: "color: var(--text-secondary); font-size: 0.8rem; margin-top: -12px;", "Click an inactive DNA type to add it as a secondary strand. Click a secondary strand again to remove it." }
                        }
                        label { class: "control-row",
                            span { "Academy Focus" }
                            strong { "{to_str(get(&dna, \"academyFocus\"))}" }
                        }
                        input { r#type: "range", min: "20", max: "100", value: "{to_str(get(&dna, \"academyFocus\"))}",
                            oninput: move |e| g.update_dna("academyFocus", jsv::number(num(&Value::from(e.value())))) }
                        p { style: "color: var(--text-secondary); font-size: 0.8rem; margin-top: 8px;", "Higher focus accelerates academy development." }
                    }
                }
            }
            if let Some(slot) = editing.cloned() {
                LineupPickerModal {
                    squad: squad.clone(),
                    role: engine::lineup::native::role_for_slot_index(&formation_id, &jsv::number(slot as f64)),
                    lineup_ids: pick_lineup.clone(),
                    current_player_id: items(&pick_lineup).get(slot).cloned().unwrap_or(Value::Undefined),
                    on_select: { let lineup = pick_lineup.clone(); move |id: Value| { g.update_tactics("lineup", Value::from(engine::lineup::native::assign_slot(&lineup, slot, &id))); editing.set(None); } },
                    on_clear: { let lineup = pick_lineup.clone(); move |_| { g.update_tactics("lineup", Value::from(engine::lineup::native::clear_slot(&lineup, slot))); editing.set(None); } },
                    on_close: move |_| editing.set(None),
                }
            }
        }
    }
}
