//! `Dashboard.jsx`: this week's fixture, headline numbers, today's tasks, academy development.

use dioxus::prelude::*;
use jsv::{Value, get, items, num, to_str, truthy};

use super::{Face, age_of, seed_of};
use crate::js::{self, iff};
use crate::state::{Game, day_plan};

#[component]
pub fn Dashboard() -> Element {
    let mut g = use_context::<Game>();
    let club = g.club.read().clone();
    let next = g.current_week_match();
    let (week, day) = (g.week.cloned(), g.day.cloned());
    let plan = day_plan(day);
    let (tasks, _, _, _) = g.task_status();
    let completed = g.completed_task_ids.read().clone();
    let form = g.recent_form();
    let reports = items(&g.scout_reports.read()).len();
    let prospects: Vec<Value> = items(get(&club, "academy"))
        .iter()
        .take(3)
        .cloned()
        .collect();
    let match_day = if truthy(&next) {
        num(get(&next, "matchDay"))
    } else {
        6.0
    };
    let days_to = jsv::max(0.0, match_day - day);
    let wins = form.iter().filter(|r| **r == "W").count();
    let done = tasks
        .iter()
        .filter(|t| completed.contains(&to_str(get(t, "id"))))
        .count();
    let all_done = !tasks.is_empty() && done == tasks.len();
    let date = js::date_for(week, match_day);
    let date_text = js::locale_date(
        &date,
        "en-US",
        &[("weekday", "long"), ("month", "long"), ("day", "numeric")],
    );
    let kickoff = match match_day as i64 {
        5 => "20:30",
        6 => "15:30",
        7 => "17:30",
        _ => "20:15",
    };
    let played = truthy(get(&next, "played"));
    let opponent = if truthy(&next) {
        to_str(get(&next, "opponent"))
    } else {
        "No Fixture".into()
    };
    let countdown = if played {
        "OK".to_string()
    } else if days_to == 0.0 {
        "TODAY".into()
    } else {
        format!("{}d", jsv::number_to_string(days_to))
    };
    let progress = if tasks.is_empty() {
        0.0
    } else {
        done as f64 / tasks.len() as f64 * 100.0
    };
    rsx! {
        div { class: "dashboard-view",
            div { class: "hero-card",
                h3 { "League Match - Matchweek {jsv::number_to_string(week)}" }
                h2 { class: "hero-match-teams",
                    "{to_str(get(&club, \"name\"))} "
                    span { style: "opacity: 0.5; font-size: 1.5rem; margin: 0 20px;", "vs" }
                    " {opponent}"
                }
                div { style: "display: flex; gap: 40px; font-size: 0.875rem; font-weight: 700;",
                    p { "{date_text}" }
                    p { "{kickoff}" }
                    p { "{to_str(jsv::path(&club, &[\"stadium\", \"name\"]))}" }
                }
                div { class: "countdown-box", "{countdown}" }
                div { style: "display: flex; gap: 16px; margin-top: 32px;",
                    button { class: "hero-card-button primary", onclick: move |_| g.navigate("squad"), "Manage Squad" }
                    button { class: "hero-card-button secondary", onclick: move |_| g.navigate("matchday"), "Go To Matchday" }
                }
            }
            div { class: "grid-container", style: "margin-bottom: 40px;",
                div { class: "card",
                    h3 { "Academy Prestige" }
                    p { class: "stat-value", "{to_str(get(&club, \"prestige\"))}" }
                    p { style: "font-size: 0.75rem; color: var(--text-secondary);", "Reputation {to_str(get(&club, \"reputation\"))}" }
                }
                div { class: "card",
                    h3 { "Current Form" }
                    p { class: "stat-value", if form.is_empty() { "—" } else { "{wins}W" } }
                    p { style: "font-size: 0.75rem; color: var(--text-secondary);",
                        if form.is_empty() { "No matches played yet" } else { "Last {form.len()}: {form.join(\"-\")}" }
                    }
                }
                div { class: "card",
                    h3 { "Next Match" }
                    p { class: "stat-value", if played { "Played" } else { "{jsv::number_to_string(days_to)} Days" } }
                    p { style: "font-size: 0.75rem; color: var(--text-secondary);", "Current week fixture" }
                }
                div { class: "card",
                    h3 { "Scout Reports" }
                    p { class: "stat-value", "{reports}" }
                    p { style: "font-size: 0.75rem; color: var(--accent-color);", if reports > 0 { "Waiting for review" } else { "None active" } }
                }
            }
            div { class: "dashboard-lower-grid",
                div { class: "task-list",
                    div { class: "board-head",
                        h3 { "{to_str(get(&plan, \"name\"))} — {to_str(get(&plan, \"focus\"))}" }
                        span { class: "mono", style: "font-size: 0.75rem; font-weight: 600; color: {iff(all_done, \"var(--up)\", \"var(--paper-dim)\")};", "{done}/{tasks.len()} done" }
                    }
                    div { style: "height: 6px; background: rgba(255,255,255,0.08); border-radius: 3px; margin: 8px 0 12px; overflow: hidden;",
                        div { style: "width: {progress}%; height: 100%; background: {iff(all_done, \"var(--success-color)\", \"var(--accent-color)\")}; transition: width 0.3s ease;" }
                    }
                    p { style: "color: var(--text-secondary); font-size: 0.875rem; line-height: 1.5; margin: 0 0 12px;", "{to_str(get(&plan, \"summary\"))}" }
                    p { style: "color: {iff(all_done, \"var(--success-color)\", \"var(--text-secondary)\")}; font-size: 0.78rem; font-weight: 700; margin: 0 0 20px;",
                        if all_done { "✓ Today's tasks are complete - you can advance the day." } else { "Mandatory: complete today's tasks before you can advance the day." }
                    }
                    for task in tasks.iter().cloned() {
                        TaskItem { key: "{to_str(get(&task, \"id\"))}", done: completed.contains(&to_str(get(&task, "id"))), task }
                    }
                }
                div { class: "progress-container",
                    div { class: "board-head",
                        h3 { "Player Development" }
                        span { class: "kicker", "Academy" }
                    }
                    if prospects.is_empty() {
                        p { style: "color: var(--text-secondary); font-style: italic;", "No prospects in academy" }
                    }
                    for p in prospects.iter().cloned() {
                        div { key: "{to_str(get(&p, \"id\"))}", class: "progress-item", style: "cursor: pointer;",
                            onclick: { let p = p.clone(); move |_| g.selected_player.set(p.clone()) },
                            div { class: "progress-label",
                                span { style: "display: flex; align-items: center; gap: 8px;",
                                    Face { seed: seed_of(&p), age: age_of(&p), size: 22.0, title: to_str(get(&p, "name")) }
                                    "{to_str(get(&p, \"name\"))}"
                                }
                                span { class: "mono", style: "color: var(--paper); font-weight: 700;", "{jsv::number_to_string(jsv::min(99.0, (num(get(&p, \"skill\")) * 1.2).floor()))}%" }
                            }
                            div { class: "progress-bar",
                                div { class: "progress-fill", style: "width: {jsv::number_to_string(jsv::min(99.0, num(get(&p, \"skill\")) * 1.2))}%;" }
                            }
                        }
                    }
                }
            }
        }
    }
}

#[component]
fn TaskItem(task: Value, done: bool) -> Element {
    let mut g = use_context::<Game>();
    let view = to_str(get(&task, "view"));
    rsx! {
        div { class: if done { "task-item is-done" } else { "task-item" },
            div { style: "display: flex; align-items: flex-start; gap: 12px; min-width: 0;",
                span { class: if done { "task-check checked" } else { "task-check" }, "aria-hidden": "true",
                    if done {
                        svg { width: "12", height: "12", view_box: "0 0 12 12", fill: "none",
                            path { d: "M2.5 6.5L5 9L9.5 3.5", stroke: "currentColor", stroke_width: "2", stroke_linecap: "round", stroke_linejoin: "round" }
                        }
                    }
                }
                div { style: "min-width: 0;",
                    h4 { style: "margin: 0; font-size: 0.95rem; font-weight: 700; color: {iff(done, \"var(--paper-dim)\", \"var(--paper)\")};", "{to_str(get(&task, \"title\"))}" }
                    p { style: "margin: 3px 0 0; font-size: 0.82rem; color: var(--paper-dim); line-height: 1.45;", "{to_str(get(&task, \"description\"))}" }
                }
            }
            button { class: "table-action", style: if done { "background: transparent; color: var(--up); border-color: var(--up-wash);" } else { "" },
                onclick: move |_| g.navigate(&view),
                if done { "Done" } else { "{to_str(get(&task, \"action\"))}" }
            }
        }
    }
}
