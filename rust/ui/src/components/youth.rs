//! `YouthCompetitions.jsx`: age-group tables, watched fixtures, youth tactics, cups and awards.

use dioxus::prelude::*;
use engine::constants::FORMATIONS;
use jsv::{Value, get, items, json, num, path, same, to_str, truthy};

use super::common::ns;
use super::formation_pitch::{FormationPitch, LineupPickerModal};
use super::{Face, MatchEvent, age_of, seed_of};
use crate::js::iff;
use crate::state::Game;

const SELECTED: &str =
    "background: var(--accent-color); color: var(--plate-ink); font-weight: 600;";
const HIGHLIGHT_TYPES: [&str; 3] = ["goal", "red-card", "injury"];

/// Table rows with their positions.
type Rows = Vec<(Value, usize)>;

/// `visibleRows`: the top eight plus a window around the manager's row.
fn visible_rows(table: &[Value], player_team: &Value) -> (Rows, Rows, bool) {
    let index = table.iter().position(|r| same(get(r, "name"), player_team));
    let top: Vec<(Value, usize)> = table
        .iter()
        .take(8)
        .cloned()
        .enumerate()
        .map(|(i, r)| (r, i + 1))
        .collect();
    let Some(index) = index.filter(|i| *i >= 8) else {
        return (top, Vec::new(), false);
    };
    let start = 8.max(index.saturating_sub(2));
    let end = table.len().min(index + 3);
    let middle = table[start..end]
        .iter()
        .cloned()
        .enumerate()
        .map(|(i, r)| (r, start + i + 1))
        .collect();
    (top, middle, start > 8)
}

#[component]
fn MatchReportPanel(preview: Value, mode: Signal<String>, player_team: Value) -> Element {
    let report = get(&preview, "report").clone();
    let opponent = get(&preview, "opponent").clone();
    let home = truthy(get(&preview, "isHome"));
    let (home_name, away_name) = if home {
        (player_team.clone(), opponent)
    } else {
        (opponent, player_team.clone())
    };
    let current = mode.read().clone();
    let highlights = current == "highlights";
    let events: Vec<Value> = items(get(&report, "events"))
        .iter()
        .filter(|e| !highlights || HIGHLIGHT_TYPES.contains(&get(e, "type").as_str().unwrap_or("")))
        .cloned()
        .collect();
    let reel = if highlights {
        " in the highlights reel"
    } else {
        ""
    };
    rsx! {
        div { class: "card", style: "margin-top: 16px;",
            div { style: "display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 8px;",
                h3 { style: "margin: 0;", "{to_str(&home_name)} {to_str(get(&report, \"homeGoals\"))} - {to_str(get(&report, \"awayGoals\"))} {to_str(&away_name)}" }
                div { style: "display: flex; gap: 6px;",
                    button { class: "table-action", style: if highlights { SELECTED } else { "" }, onclick: move |_| mode.set("highlights".into()), "Highlights" }
                    button { class: "table-action", style: if current == "full" { SELECTED } else { "" }, onclick: move |_| mode.set("full".into()), "Full Report" }
                }
            }
            div { style: "max-height: 260px; overflow-y: auto; margin-top: 12px;",
                if events.is_empty() { p { style: "color: var(--text-secondary);", "No major moments{reel}." } }
                for (i, event) in events.iter().cloned().enumerate() {
                    div { key: "{i}", style: "display: flex; gap: 12px; margin-bottom: 10px; font-size: 0.82rem;",
                        span { style: "min-width: 38px; font-weight: 600; color: var(--text-secondary);", "{to_str(get(&event, \"minute\"))}'" }
                        span { MatchEvent { kind: to_str(get(&event, "type")) } }
                        span { style: "color: {iff(get(&event, \"team\") == \"home\", \"var(--accent-color)\", \"var(--text-color)\")};", "{to_str(get(&event, \"text\"))}" }
                    }
                }
            }
        }
    }
}

#[component]
fn YouthTactics(group_id: String, players: Value, tactics: Value) -> Element {
    let mut g = use_context::<Game>();
    let mut editing = use_signal(|| None::<usize>);
    let formation = get(&tactics, "formation");
    let formation = if truthy(formation) {
        formation.clone()
    } else {
        json!("4-3-3")
    };
    let lineup = get(&tactics, "lineup");
    let lineup = if lineup.is_array()
        && items(lineup).len() == engine::lineup::native::lineup_size(&formation)
    {
        lineup.clone()
    } else {
        Value::from(engine::lineup::native::build_auto_lineup(
            &players, &formation,
        ))
    };
    let count = items(&players).len();
    let (g1, g2, g3, g4) = (
        group_id.clone(),
        group_id.clone(),
        group_id.clone(),
        group_id.clone(),
    );
    rsx! {
        div { style: "display: grid; grid-template-columns: minmax(240px, 340px) 1fr; gap: 20px; align-items: start;",
            div { class: "card", style: "padding: 16px;",
                div { style: "display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 12px;",
                    h3 { style: "margin: 0;", "{to_str(&formation)} on the Pitch" }
                    button { class: "table-action", style: "font-size: 0.68rem; padding: 4px 10px;", onclick: move |_| g.update_youth_tactics(&g1, "lineup", json!([])), "Reset to Best XI" }
                }
                FormationPitch { squad: players.clone(), formation_id: formation.clone(), lineup_ids: lineup.clone(),
                    on_slot_click: move |i| editing.set(Some(i)), on_player_click: move |p| g.selected_player.set(p) }
                p { style: "color: var(--text-secondary); font-size: 0.72rem; margin-top: 12px; line-height: 1.4;",
                    "Click a player's circle to swap them out. This lineup is used both for the weekly result and for any match you choose to watch."
                }
            }
            div { class: "card",
                h3 { style: "margin-bottom: 16px;", "Formation" }
                div { style: "display: flex; gap: 8px; flex-wrap: wrap;",
                    for id in FORMATIONS.as_object().into_iter().flat_map(|o| o.keys()).map(|k| k.to_string()) {
                        button { key: "{id}", class: "table-action", style: if formation == id.as_str() { SELECTED } else { "" },
                            onclick: { let (id, group) = (id.clone(), g2.clone()); move |_| g.update_youth_tactics(&group, "formation", Value::from(id.clone())) }, "{id}" }
                    }
                }
                p { style: "color: var(--text-secondary); font-size: 0.8rem; margin-top: 16px;", "{count} player{iff(count == 1, \"\", \"s\")} registered in this age group." }
            }
            if let Some(slot) = editing.cloned() {
                LineupPickerModal {
                    squad: players.clone(),
                    role: engine::lineup::native::role_for_slot_index(&formation, &jsv::number(slot as f64)),
                    lineup_ids: lineup.clone(),
                    current_player_id: items(&lineup).get(slot).cloned().unwrap_or(Value::Undefined),
                    on_select: { let (lineup, group) = (lineup.clone(), g3.clone()); move |id: Value| { g.update_youth_tactics(&group, "lineup", Value::from(engine::lineup::native::assign_slot(&lineup, slot, &id))); editing.set(None); } },
                    on_clear: { let (lineup, group) = (lineup.clone(), g4.clone()); move |_| { g.update_youth_tactics(&group, "lineup", Value::from(engine::lineup::native::clear_slot(&lineup, slot))); editing.set(None); } },
                    on_close: move |_| editing.set(None),
                }
            }
        }
    }
}

#[component]
pub fn YouthCompetitions() -> Element {
    let mut g = use_context::<Game>();
    let mut active = use_signal(|| "u17".to_string());
    let mut tab = use_signal(|| "standings".to_string());
    let mut report_mode = use_signal(|| "highlights".to_string());
    let mut preview_error = use_signal(String::new);
    let youth = get(&g.world.read(), "youth").clone();
    let academy = get(&g.club.read(), "academy").clone();
    let youth_tactics = get(&g.club.read(), "youthTactics").clone();
    let youth_tactics = if truthy(&youth_tactics) {
        youth_tactics
    } else {
        jsv::undefined()
    };
    let week = g.week.cloned();
    let groups = engine::youth::native::split_by_age_group(&academy);
    let group = active.read().clone();
    let league = path(&youth, &["tables", &group]).clone();
    let table = if truthy(&league) {
        engine::league::native::sort_table(get(&league, "table"))
    } else {
        Vec::new()
    };
    let (top, middle, gap) = if truthy(&league) {
        visible_rows(&table, get(&league, "playerTeam"))
    } else {
        (Vec::new(), Vec::new(), false)
    };
    let pending = path(&youth, &["pendingResults", &group]).clone();
    let watched = truthy(&pending) && num(get(&pending, "week")) == week;
    let group_tactics = get(&youth_tactics, &group);
    let group_tactics = if truthy(group_tactics) {
        group_tactics.clone()
    } else {
        json!({ "formation": "4-3-3", "lineup": [] })
    };
    let group_players = groups
        .get(group.to_uppercase().as_str())
        .cloned()
        .unwrap_or_else(|| json!([]));
    let region = get(&youth, "region");
    let region = if truthy(region) {
        to_str(region)
    } else {
        "regional".into()
    };
    let league_name = get(&league, "name");
    let league_name = if truthy(league_name) {
        to_str(league_name)
    } else {
        "League".into()
    };
    let league_region = get(&league, "region");
    let league_region = if truthy(league_region) {
        to_str(league_region)
    } else {
        String::new()
    };
    let player_team = get(&league, "playerTeam").clone();
    let tables: Vec<(String, Value)> = get(&youth, "tables")
        .as_object()
        .into_iter()
        .flat_map(|o| o.iter())
        .map(|(k, v)| (k.to_string(), v.clone()))
        .collect();
    let awards = get(&youth, "awards").clone();
    let error = preview_error.read().clone();
    let current_tab = tab.read().clone();
    let row = |(r, pos): (Value, usize)| {
        let user = same(get(&r, "name"), &player_team);
        let gd = num(get(&r, "gf")) - num(get(&r, "ga"));
        let name_style = if user {
            "color: var(--accent-color);"
        } else {
            ""
        };
        rsx! {
            tr { key: "{to_str(get(&r, \"name\"))}", style: "background: {iff(user, \"rgba(255, 255, 255, 0.08)\", \"transparent\")}; font-weight: {iff(user, \"700\", \"400\")};",
                td { "{pos}" }
                td { style: "{name_style}", "{to_str(get(&r, \"name\"))}" }
                td { style: "text-align: center;", "{to_str(get(&r, \"played\"))}" }
                td { style: "text-align: center;", "{ns(gd)}" }
                td { style: "text-align: center; font-weight: 600;", "{to_str(get(&r, \"points\"))}" }
            }
        }
    };
    rsx! {
        div {
            h2 { style: "margin-bottom: 8px;", "Youth Competitions" }
            p { style: "color: var(--text-secondary); margin-bottom: 24px;",
                "Each age group plays a home-and-away season in your {region} division. A team needs at least 5 registered players or its fixtures are skipped."
            }
            div { style: "display: flex; gap: 8px; margin-bottom: 16px; flex-wrap: wrap;",
                for (id, comp) in tables.iter().cloned() {
                    {
                        let players = groups.get(id.to_uppercase().as_str()).map_or(0, |v| items(v).len());
                        rsx! {
                            button { key: "{id}", class: "table-action", style: if group == id { SELECTED } else { "" },
                                onclick: { let id = id.clone(); move |_| { active.set(id.clone()); preview_error.set(String::new()); } },
                                "{to_str(get(&comp, \"name\"))} ({players} players)"
                            }
                        }
                    }
                }
            }
            div { style: "display: flex; gap: 8px; margin-bottom: 24px;",
                button { class: "table-action", style: if current_tab == "standings" { SELECTED } else { "" }, onclick: move |_| tab.set("standings".into()), "Standings" }
                button { class: "table-action", style: if current_tab == "tactics" { SELECTED } else { "" }, onclick: move |_| tab.set("tactics".into()), "Tactics" }
            }
            if current_tab == "tactics" {
                YouthTactics { group_id: group.clone(), players: group_players.clone(), tactics: group_tactics.clone() }
            }
            if current_tab == "standings" {
                div { style: "display: grid; grid-template-columns: 1.4fr 1fr; gap: 32px;",
                    div { class: "card", style: "padding: 0; overflow: hidden;",
                        div { style: "padding: 24px 24px 12px;",
                            h3 { style: "margin: 0;", "{league_name} Standings" }
                            p { style: "color: var(--text-secondary); font-size: 0.75rem; margin: 4px 0 0;", "{league_region} Division • {table.len()} teams" }
                        }
                        table { style: "border: none;",
                            thead { tr { th { "Pos" } th { "Team" } th { style: "text-align: center;", "P" } th { style: "text-align: center;", "GD" } th { style: "text-align: center;", "Pts" } } }
                            tbody {
                                for entry in top.into_iter() { {row(entry)} }
                                if gap { tr { td { colspan: "5", style: "text-align: center; color: var(--text-secondary); padding: 6px 0;", "⋯" } } }
                                for entry in middle.into_iter() { {row(entry)} }
                            }
                        }
                    }
                    div { style: "display: flex; flex-direction: column; gap: 20px;",
                        div { class: "card",
                            h3 { style: "margin-bottom: 8px;", "This Week's Fixture" }
                            if !error.is_empty() { p { style: "color: var(--danger-color); font-size: 0.8rem; margin: 0 0 10px;", "{error}" } }
                            if !watched {
                                button { class: "table-action", style: "width: 100%;",
                                    onclick: move |_| {
                                        preview_error.set(String::new());
                                        let group = active.read().clone();
                                        let result = g.preview_youth_match(&Value::from(group));
                                        if truthy(get(&result, "error")) {
                                            preview_error.set(to_str(get(&result, "error")));
                                        } else {
                                            report_mode.set("highlights".into());
                                        }
                                    },
                                    "Watch This Week's Fixture"
                                }
                            }
                            if watched {
                                MatchReportPanel { preview: pending.clone(), mode: report_mode, player_team: player_team.clone() }
                            }
                            if !watched {
                                p { style: "color: var(--text-secondary); font-size: 0.72rem; margin-top: 10px; margin-bottom: 0;", "Unwatched fixtures still resolve automatically when the week advances." }
                            }
                        }
                        div { class: "card",
                            h3 { "Youth Cups" }
                            for cup in items(get(&youth, "cups")).iter().cloned() {
                                {
                                    let won = truthy(get(&cup, "won"));
                                    let status = if !truthy(get(&cup, "played")) { "Upcoming".to_string() } else if won { "Won".into() } else { format!("Out (R{})", ns(num(get(&cup, "roundsWon")) + 1.0)) };
                                    rsx! {
                                        div { key: "{to_str(get(&cup, \"id\"))}", class: "control-row",
                                            span { "{to_str(get(&cup, \"name\"))} " span { style: "font-size: 0.7rem; color: var(--text-secondary);", "(week {to_str(get(&cup, \"week\"))})" } }
                                            strong { style: "color: {iff(won, \"var(--success-color)\", \"var(--text-secondary)\")};", "{status}" }
                                        }
                                    }
                                }
                            }
                        }
                        div { class: "card",
                            h3 { "Squad Development Ratings" }
                            for p in items(&group_players).iter().take(8).cloned() {
                                {
                                    let stats = get(&p, "youthStats").clone();
                                    let or0 = |k: &str| { let v = get(&stats, k); if truthy(v) { to_str(v) } else { "0".into() } };
                                    let avg = get(&stats, "avgRating");
                                    let avg = if truthy(avg) { format!("{} avg", to_str(avg)) } else { "—".into() };
                                    let grade = |k: &str| { let v = path(&p, &["development", k]); if truthy(v) { to_str(v) } else { "-".into() } };
                                    let open = p.clone();
                                    rsx! {
                                        div { key: "{to_str(get(&p, \"id\"))}", class: "control-row", style: "cursor: pointer;", onclick: move |_| g.selected_player.set(open.clone()),
                                            span { style: "display: flex; align-items: center; gap: 8px;",
                                                Face { seed: seed_of(&p), age: age_of(&p), size: 24.0, title: to_str(get(&p, "name")) }
                                                span { "{to_str(get(&p, \"name\"))} " span { style: "font-size: 0.7rem; color: var(--text-secondary);", "({or0(\"matches\")} matches, {or0(\"goals\")} goals)" } }
                                            }
                                            strong { "{avg}" span { style: "margin-left: 8px; font-size: 0.7rem; color: var(--paper);", "T:{grade(\"tacticalGrade\")} M:{grade(\"mentalGrade\")}" } }
                                        }
                                    }
                                }
                            }
                            if items(&group_players).is_empty() { p { style: "color: var(--text-secondary); margin: 0;", "No players in this age group." } }
                        }
                        if truthy(&awards) {
                            div { class: "card",
                                h3 { "Last Season's Awards" }
                                for (award, name) in awards.as_object().into_iter().flat_map(|o| o.iter()).filter(|(_, n)| truthy(n)).map(|(k, v)| (k.to_string(), to_str(v))) {
                                    div { key: "{award}", class: "control-row", span { "{award}" } strong { "{name}" } }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
