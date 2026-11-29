//! `FormationPitch.jsx` and `LineupPickerModal.jsx`: the editable pitch and the slot picker.

use dioxus::prelude::*;
use jsv::{Value, get, items, num, same, to_str, truthy};

use super::common::display_position;
use super::{Face, age_of, seed_of};
use crate::data::POSITION_LABELS;
use crate::js::iff;

#[component]
fn PlayerToken(
    slot: Value,
    entry: Value,
    on_assign: EventHandler<()>,
    on_name: Option<EventHandler<Value>>,
) -> Element {
    let (x, y) = (to_str(get(&slot, "x")), to_str(get(&slot, "y")));
    let role = to_str(get(&slot, "role"));
    let token_style = format!(
        "position: absolute; left: {x}%; top: {y}%; transform: translate(-50%, -50%); text-align: center; width: 72px;"
    );
    if !truthy(&entry) {
        return rsx! {
            div { class: "formation-token", style: "{token_style}",
                div { class: "formation-token-avatar", title: "Assign a player to this slot", onclick: move |_| on_assign.call(()),
                    style: "width: 32px; height: 32px; border-radius: 50%; margin: 0 auto; cursor: pointer; background: rgba(255,255,255,0.12); border: 2px dashed rgba(255,255,255,0.35);" }
                span { style: "font-size: 0.55rem; color: rgba(255,255,255,0.5); font-weight: 600;", "{role}" }
            }
        };
    }
    let player = get(&entry, "player").clone();
    let fit = truthy(get(&entry, "naturalFit"));
    let name = to_str(get(&player, "name"));
    let short = name.split(' ').next_back().unwrap_or("").to_string();
    let oop = if fit { "" } else { " - out of position" };
    let title = format!(
        "{name} ({}) - {} OVR{oop}. Click to change.",
        display_position(&player),
        to_str(get(&player, "skill"))
    );
    let (bg, color, border) = if fit {
        (
            "var(--spot)",
            "var(--plate-ink)",
            "2px solid rgba(15,15,15,0.55)",
        )
    } else {
        ("rgba(255,255,255,0.18)", "#ffffff", "2px dashed #ffffff")
    };
    let number = super::common::shirt_number(&player);
    let cursor = if on_name.is_some() {
        "pointer"
    } else {
        "default"
    };
    let clicked = player.clone();
    rsx! {
        div { class: "formation-token", style: "{token_style}",
            div { class: "formation-token-avatar", title: "{title}", onclick: move |_| on_assign.call(()),
                style: "width: 34px; height: 34px; border-radius: 50%; margin: 0 auto; cursor: pointer; background: {bg}; display: flex; align-items: center; justify-content: center; color: {color}; font-family: var(--font-figure); font-weight: 600; font-size: 1.05rem; border: {border}; box-shadow: 0 4px 10px rgba(0,0,0,0.4);",
                "{number}"
            }
            div { class: "formation-token-name", title: "View profile",
                onclick: move |_| if let Some(h) = on_name { h.call(clicked.clone()) },
                style: "margin-top: 3px; font-size: 0.62rem; font-weight: 600; color: white; cursor: {cursor}; text-shadow: 0 1px 3px rgba(0,0,0,0.9); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;",
                "{short}"
            }
            if !fit {
                div { style: "font-size: 0.55rem; color: #ffffff; font-weight: 600; text-shadow: 0 1px 3px rgba(0,0,0,0.9);", "OOP" }
            }
        }
    }
}

/// `FormationPitch`: the formation's slots with the resolved lineup on them.
#[component]
pub fn FormationPitch(
    squad: Value,
    formation_id: Value,
    lineup_ids: Value,
    on_slot_click: EventHandler<usize>,
    on_player_click: Option<EventHandler<Value>>,
) -> Element {
    let entries =
        engine::lineup::native::resolve_lineup_entries(&squad, &formation_id, &lineup_ids);
    let slots =
        engine::formation_layouts::native::formation_slots(formation_id.as_str().unwrap_or(""));
    rsx! {
        div { style: "position: relative; width: 100%; padding-top: 145%; border-radius: 18px; overflow: hidden; background: #2f8a4c; border: 1px solid var(--rule-strong);",
            div { style: "position: absolute; inset: 0;",
                div { style: "position: absolute; inset: 0; background: repeating-linear-gradient(180deg, rgba(255,255,255,0.045) 0, rgba(255,255,255,0.045) 10%, transparent 10%, transparent 20%);" }
                div { style: "position: absolute; left: 3%; right: 3%; top: 3%; bottom: 3%; border: 2px solid rgba(255,255,255,0.55);" }
                div { style: "position: absolute; left: 3%; right: 3%; top: 50%; height: 2px; background: rgba(255,255,255,0.55);" }
                div { style: "position: absolute; left: 50%; top: 50%; width: 24%; padding-top: 24%; transform: translate(-50%, -50%); border: 2px solid rgba(255,255,255,0.55); border-radius: 50%;" }
                div { style: "position: absolute; left: 50%; top: 50%; width: 6px; height: 6px; margin-left: -3px; margin-top: -3px; background: rgba(255,255,255,0.55); border-radius: 50%;" }
                div { style: "position: absolute; left: 37%; right: 37%; top: 3%; height: 5.5%; border: 2px solid rgba(255,255,255,0.55); border-top: none;" }
                div { style: "position: absolute; left: 37%; right: 37%; bottom: 3%; height: 5.5%; border: 2px solid rgba(255,255,255,0.55); border-bottom: none;" }
                div { style: "position: absolute; left: 50%; top: 12.5%; width: 4px; height: 4px; margin-left: -2px; background: rgba(255,255,255,0.55); border-radius: 50%;" }
                div { style: "position: absolute; left: 50%; bottom: 12.5%; width: 4px; height: 4px; margin-left: -2px; background: rgba(255,255,255,0.55); border-radius: 50%;" }
                div { style: "position: absolute; left: 21%; right: 21%; top: 3%; height: 15%; border: 2px solid rgba(255,255,255,0.55); border-top: none;" }
                div { style: "position: absolute; left: 21%; right: 21%; bottom: 3%; height: 15%; border: 2px solid rgba(255,255,255,0.55); border-bottom: none;" }
                for (i, slot) in items(slots).iter().cloned().enumerate() {
                    PlayerToken { key: "{i}", slot, entry: entries.get(i).cloned().unwrap_or(Value::Undefined),
                        on_assign: move |_| on_slot_click.call(i), on_name: on_player_click }
                }
            }
        }
    }
}

/// `LineupPickerModal`: the squad sorted by fit for one role.
#[component]
pub fn LineupPickerModal(
    squad: Value,
    role: Value,
    lineup_ids: Value,
    current_player_id: Value,
    on_select: EventHandler<Value>,
    on_clear: EventHandler<()>,
    on_close: EventHandler<()>,
) -> Element {
    let fit = |p: &Value| engine::player::native::fit_score(get(p, "position"), &role);
    let mut sorted: Vec<Value> = items(&squad).to_vec();
    crate::js::sort_by(&mut sorted, |a, b| {
        let (fa, fb) = (fit(a), fit(b));
        let d = if fa != fb {
            fb - fa
        } else {
            num(get(b, "skill")) - num(get(a, "skill"))
        };
        d.partial_cmp(&0.0).unwrap_or(std::cmp::Ordering::Equal)
    });
    let role_label = {
        let l = get(&POSITION_LABELS, &to_str(&role));
        if truthy(l) { to_str(l) } else { to_str(&role) }
    };
    rsx! {
        div { class: "modal", onclick: move |_| on_close.call(()),
            div { class: "modal-content", style: "max-width: 520px; max-height: 80vh; overflow-y: auto; padding: 28px; border-radius: 24px; position: relative;", onclick: move |e| e.stop_propagation(),
                button { onclick: move |_| on_close.call(()),
                    style: "position: absolute; right: 16px; top: 16px; background: rgba(255,255,255,0.05); color: white; border: none; border-radius: 50%; width: 30px; height: 30px; padding: 0; display: flex; align-items: center; justify-content: center; font-size: 16px; cursor: pointer;",
                    "×"
                }
                h3 { style: "margin: 0 0 4px;", "Select {role_label}" }
                p { style: "color: var(--text-secondary); font-size: 0.8rem; margin: 0 0 16px;",
                    "Choosing a player already in the lineup swaps the two. Injured, suspended, or loaned-out players will be automatically substituted on matchday."
                }
                if truthy(&current_player_id) {
                    button { class: "table-action", style: "margin-bottom: 16px; width: 100%;", onclick: move |_| on_clear.call(()), "Clear this slot" }
                }
                div { style: "display: flex; flex-direction: column; gap: 6px;",
                    for player in sorted.iter().cloned() {
                        {
                            let id = get(&player, "id").clone();
                            let slot = items(&lineup_ids).iter().position(|x| same(x, &id));
                            let here = same(&id, &current_player_id);
                            let elsewhere = slot.is_some() && !here;
                            let score = fit(&player);
                            let fit_text = if score == 3.0 { "" } else if score > 0.0 { " (can cover)" } else { " (out of position)" };
                            let injury = get(&player, "injury");
                            let unavailable = if truthy(injury) && num(get(injury, "weeksOut")) > 0.0 {
                                Some(format!("{} ({}w)", to_str(get(injury, "type")), to_str(get(injury, "weeksOut"))))
                            } else if num(get(&player, "suspension")) > 0.0 {
                                Some(format!("Suspended ({}w)", to_str(get(&player, "suspension"))))
                            } else if truthy(get(&player, "loanedTo")) {
                                Some("On loan".to_string())
                            } else {
                                None
                            };
                            let bg = iff(here, "rgba(200, 245, 96, 0.15)", "rgba(255,255,255,0.03)");
                            rsx! {
                                button { key: "{to_str(&id)}", onclick: move |_| on_select.call(id.clone()),
                                    style: "display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; border-radius: 12px; border: none; text-align: left; cursor: pointer; background: {bg}; color: var(--text-color);",
                                    span { style: "display: flex; align-items: center; gap: 10px;",
                                        Face { seed: seed_of(&player), age: age_of(&player), size: 28.0, title: to_str(get(&player, "name")) }
                                        span {
                                            strong { "{to_str(get(&player, \"name\"))}" }
                                            span { style: "color: var(--text-secondary); font-size: 0.75rem; margin-left: 8px;", "{to_str(get(&player, \"position\"))}{fit_text}" }
                                        }
                                    }
                                    span { style: "display: flex; align-items: center; gap: 10px; font-size: 0.7rem;",
                                        if let Some(text) = unavailable { span { style: "color: var(--danger-color); font-weight: 600;", "{text}" } }
                                        if here { span { style: "color: var(--accent-color); font-weight: 600;", "Here" } }
                                        if elsewhere { span { style: "color: var(--text-secondary);", "starting elsewhere" } }
                                        strong { "{to_str(get(&player, \"skill\"))} OVR" }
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
