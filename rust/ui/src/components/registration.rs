//! Squad registration (Phase E): the senior lists for league and cups and for continental
//! games, with the homegrown rules and the window deadlines.

use dioxus::prelude::*;
use engine::constants::rules::{LIST_CLUB_TRAINED_MIN, LIST_HOMEGROWN_MIN, SQUAD_LIST_PLACES};
use engine::registration::{capacity, is_club_trained, is_exempt, is_homegrown, window_key};
use jsv::{Value, get, items, num, path, same, to_str, truthy};

use super::common::{display_position, pos_badge};
use crate::state::Game;

fn listed(squad: &[Value], ids: &[Value]) -> Vec<Value> {
    squad
        .iter()
        .filter(|p| !is_exempt(p) && ids.iter().any(|id| same(id, get(p, "id"))))
        .cloned()
        .collect()
}

#[component]
pub fn Registration() -> Element {
    let mut g = use_context::<Game>();
    let mut message = use_signal(String::new);
    let club = g.club.read().clone();
    let world = g.world.read().clone();
    let (season, week) = (g.season.cloned(), g.week.cloned());
    let squad = items(get(&club, "squad")).to_vec();
    let domestic = items(path(&club, &["registration", "domestic"])).to_vec();
    let continental_ids = items(path(&club, &["registration", "continental"])).to_vec();
    let has_continental = truthy(get(&world, "continental"));
    let on = listed(&squad, &domestic);
    let refs: Vec<&Value> = on.iter().collect();
    let cap = capacity(&refs);
    let ct = on.iter().filter(|p| is_club_trained(p)).count();
    let hg = on.iter().filter(|p| is_homegrown(p)).count();
    let window = window_key(season, week);
    let confirmed = path(&club, &["registration", "confirmedWindow"]).as_str() == window.as_deref();
    let status = match &window {
        Some(_) => {
            let end = engine::constants::TRANSFER_WINDOWS
                .iter()
                .find(|(_, a, b)| week >= *a && week <= *b)
                .map_or(0.0, |w| w.2);
            if confirmed {
                format!("Lists confirmed for this window. You can still change them until the end of week {}.", jsv::number_to_string(end))
            } else {
                format!("The window is open: confirm your lists by the end of week {}, or the strongest legal lists are registered for you.", jsv::number_to_string(end))
            }
        }
        None => "Lists are locked until the next transfer window. A player can only be added if a legal place is free.".to_string(),
    };
    let mut rows = squad.clone();
    rows.sort_by(|a, b| num(get(b, "skill")).total_cmp(&num(get(a, "skill"))));
    rsx! {
        div {
            h2 { style: "margin-bottom: 8px;", "Squad registration" }
            p { style: "color: var(--text-secondary); margin-bottom: 16px; max-width: 760px;",
                "Up to {SQUAD_LIST_PLACES} senior places. A full list needs {LIST_HOMEGROWN_MIN} homegrown players, at least {LIST_CLUB_TRAINED_MIN} of them club-trained; every missing one costs a place. Players aged 21 or under need no place. Unregistered players cannot play." }
            div { class: "card", style: "margin-bottom: 20px; display: flex; flex-wrap: wrap; gap: 24px; align-items: center;",
                div { span { class: "stat-label", "Places used " } strong { "{on.len()} / {cap}" } }
                div { span { class: "stat-label", "Homegrown listed " } strong { "{hg}" } }
                div { span { class: "stat-label", "Club-trained listed " } strong { "{ct}" } }
                div { style: "flex: 1 1 280px; color: var(--text-secondary); font-size: 0.82rem;", "{status}" }
                div { style: "display: flex; gap: 8px; flex-wrap: wrap;",
                    button { class: "table-action", onclick: move |_| { g.auto_register(); message.set("Strongest legal lists registered.".into()); }, "Auto-register" }
                    if window.is_some() {
                        button { class: "primary-action", onclick: move |_| { let m = g.confirm_registration(); message.set(m); }, "Confirm lists" }
                    }
                }
            }
            if !message.read().is_empty() {
                p { style: "font-size: 0.85rem; margin-bottom: 12px;", "{message}" }
            }
            table {
                thead { tr {
                    th { "Player" } th { "Pos" } th { "Age" } th { "Rating" } th { "Status" } th { "League & cups" }
                    if has_continental { th { "Continental" } }
                } }
                tbody {
                    for p in rows.into_iter() {
                        {
                            let id = get(&p, "id").clone();
                            let (id_d, id_c) = (id.clone(), id.clone());
                            let exempt = is_exempt(&p);
                            let in_d = domestic.iter().any(|x| same(x, &id));
                            let in_c = continental_ids.iter().any(|x| same(x, &id));
                            let trained = if is_club_trained(&p) { "Club-trained" } else if is_homegrown(&p) { "Homegrown" } else { "" };
                            let pos = display_position(&p);
                            rsx! {
                                tr { key: "{to_str(&id)}",
                                    td { "{to_str(get(&p, \"name\"))}" }
                                    td { span { class: "{pos_badge(&p)}", "{pos}" } }
                                    td { "{to_str(get(&p, \"age\"))}" }
                                    td { "{to_str(get(&p, \"skill\"))}" }
                                    td { style: "color: var(--text-secondary);", "{trained}" }
                                    td {
                                        if exempt {
                                            span { style: "color: var(--text-secondary);", "No place needed (U22)" }
                                        } else {
                                            button { class: "table-action", style: if in_d { "color: var(--up);" } else { "color: var(--text-secondary);" },
                                                onclick: move |_| { let m = g.set_registered(&id_d, !in_d, false); message.set(m); },
                                                if in_d { "Registered" } else { "Not registered" } }
                                        }
                                    }
                                    if has_continental {
                                        td {
                                            if exempt {
                                                span { style: "color: var(--text-secondary);", "U22" }
                                            } else {
                                                button { class: "table-action", style: if in_c { "color: var(--up);" } else { "color: var(--text-secondary);" },
                                                    onclick: move |_| { let m = g.set_registered(&id_c, !in_c, true); message.set(m); },
                                                    if in_c { "Registered" } else { "Not registered" } }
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
}
