//! `Dashboard.jsx`: this week's fixture, headline numbers, today's tasks, academy development.

use dioxus::prelude::*;
use jsv::{Value, get, items, num, path, to_str, truthy};

use super::{AcademyPipeline, ResultsBars};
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
    let competition = if truthy(get(&next, "competition")) {
        to_str(get(&next, "competition"))
    } else {
        "League".to_string()
    };
    let opponent = if truthy(&next) {
        to_str(get(&next, "opponent"))
    } else {
        "No Fixture".into()
    };
    let (count_big, count_label) = if played {
        ("FT".to_string(), "Played")
    } else if days_to == 0.0 {
        ("Today".to_string(), "Kick-off")
    } else {
        (
            jsv::number_to_string(days_to),
            if days_to == 1.0 {
                "day to go"
            } else {
                "days to go"
            },
        )
    };
    let progress = if tasks.is_empty() {
        0.0
    } else {
        done as f64 / tasks.len() as f64 * 100.0
    };
    rsx! {
        div { class: "dashboard-view",
            div { class: "dash-top",
                div { class: "hero-card fixture-ticket",
                    div { class: "ticket-main",
                        h2 { class: "hero-match-teams",
                            span { class: "ticket-team", "{to_str(get(&club, \"name\"))}" }
                            span { class: "ticket-v", "v" }
                            span { class: "ticket-team", "{opponent}" }
                        }
                        div { class: "hero-meta",
                            p { strong { "Matchweek {jsv::number_to_string(week)}" } " · " span { class: if competition == "League" { "" } else { "comp-cup" }, "{competition}" } }
                            p { "{date_text} · {kickoff} · {to_str(jsv::path(&club, &[\"stadium\", \"name\"]))}" }
                        }
                        div { class: "ticket-actions",
                            button { class: "hero-card-button primary", onclick: move |_| g.navigate("squad"), "Manage Squad" }
                            button { class: "hero-card-button secondary", onclick: move |_| g.navigate("matchday"), "Go To Matchday" }
                        }
                    }
                    div { class: "ticket-stub",
                        div { class: "countdown-box",
                            span { class: "countdown-figure", "{count_big}" }
                            span { class: "countdown-label", "{count_label}" }
                        }
                    }
                }
                div { class: "task-list",
                    div { class: "board-head",
                        h3 { "{to_str(get(&plan, \"name\"))} — {to_str(get(&plan, \"focus\"))}" }
                        span { class: "mono", style: "font-size: 0.75rem; font-weight: 600; color: {iff(all_done, \"var(--up)\", \"var(--paper-dim)\")};", "{done}/{tasks.len()} done" }
                    }
                    div { style: "height: 6px; background: rgba(255, 255, 255, 0.08); border-radius: 3px; margin: 8px 0 12px; overflow: hidden;",
                        div { class: "task-progress-fill", style: "transform: scaleX({progress / 100.0}); background: {iff(all_done, \"var(--success-color)\", \"var(--accent-color)\")};" }
                    }
                    p { style: "color: var(--text-secondary); font-size: 0.875rem; line-height: 1.5; margin: 0 0 12px;", "{to_str(get(&plan, \"summary\"))}" }
                    p { style: "color: {iff(all_done, \"var(--success-color)\", \"var(--text-secondary)\")}; font-size: 0.78rem; font-weight: 600; margin: 0 0 20px;",
                        if all_done { "Today's tasks are done. You can advance the day." } else { "Complete today's tasks to advance the day." }
                    }
                    for task in tasks.iter().cloned() {
                        TaskItem { key: "{to_str(get(&task, \"id\"))}", done: completed.contains(&to_str(get(&task, "id"))), task }
                    }
                }
            }
            div { class: "stat-strip",
                div { class: "stat-cell",
                    span { class: "stat-label", "Academy prestige" }
                    span { class: "stat-value", "{to_str(get(&club, \"prestige\"))}" }
                    span { class: "stat-sub", "Reputation {to_str(get(&club, \"reputation\"))}" }
                }
                div { class: "stat-cell",
                    span { class: "stat-label", "Current form" }
                    if form.is_empty() {
                        span { class: "stat-value", "—" }
                        span { class: "stat-sub", "No matches played yet" }
                    } else {
                        span { class: "form-row",
                            for (i, r) in form.iter().enumerate() {
                                span { key: "{i}", class: "form-chip form-{r}", title: "{r}", "{r}" }
                            }
                        }
                        span { class: "stat-sub", "{wins} won of the last {form.len()}" }
                    }
                }
                div { class: "stat-cell",
                    span { class: "stat-label", "Next match" }
                    span { class: "stat-value", if played { "Played" } else { "{jsv::number_to_string(days_to)} days" } }
                    span { class: "stat-sub", "This week's fixture" }
                }
                div { class: "stat-cell",
                    span { class: "stat-label", "Scout reports" }
                    span { class: "stat-value", "{reports}" }
                    span { class: "stat-sub", if reports > 0 { "Waiting for review" } else { "None active" } }
                }
            }
            div { class: "dash-bottom",
                AcademyPipeline { academy: get(&club, "academy").clone() }
                ResultsBars { player_schedule: g.player_schedule(), width: 560.0 }
            }
            BoardPanel {}
        }
    }
}

/// The board (Phase G): confidence, the season's objectives with their state now, the long-term
/// objective and any warning.
#[component]
fn BoardPanel() -> Element {
    let g = use_context::<Game>();
    let s = g.session();
    let board = get(&s.world, "board").clone();
    if !truthy(&board) {
        return rsx! {};
    }
    let confidence = jsv::nn(get(&s.world, "boardConfidence"), 60.0);
    let warning = to_str(get(&board, "warning"));
    let (tone, note) = match warning.as_str() {
        "final" => ("var(--down)", "Final warning: no transfer fees or upgrades"),
        "warning" => (
            "var(--warn)",
            "Warning: transfer fees capped, upgrades frozen",
        ),
        _ => ("var(--up)", "No restrictions"),
    };
    let rows: Vec<(String, bool, String)> = items(get(&board, "objectives"))
        .iter()
        .map(|o| {
            let (_, on_track, progress) = engine::board::objective_state(&s, o, false);
            (to_str(get(o, "label")), on_track, progress)
        })
        .collect();
    let multi = to_str(path(&board, &["multi", "label"]));
    rsx! {
        div { class: "card", style: "margin-top: 24px;",
            div { style: "display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 12px; margin-bottom: 14px;",
                h3 { style: "margin: 0;", "Board" }
                div { style: "display: flex; align-items: baseline; gap: 10px;",
                    span { class: "stat-label", "Confidence" }
                    strong { style: "font-size: 1.4rem; color: {tone};", "{jsv::number_to_string(confidence.round())}" }
                    span { style: "font-size: 0.8rem; color: var(--text-secondary);", "{note}" }
                }
            }
            p { style: "font-size: 0.8rem; color: var(--text-secondary); margin: 0 0 10px;", "Reviews at weeks 12, 24 and 34. Long-term: {multi}." }
            for (i, (label, on_track, progress)) in rows.into_iter().enumerate() {
                div { key: "{i}", style: "display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-top: 1px solid var(--rule); font-size: 0.86rem;",
                    span { "{label}" }
                    span { style: "white-space: nowrap; color: {iff(on_track, \"var(--up)\", \"var(--down)\")};", "{progress}" }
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
                    h4 { style: "margin: 0; font-size: 0.95rem; font-weight: 600; color: {iff(done, \"var(--paper-dim)\", \"var(--paper)\")};", "{to_str(get(&task, \"title\"))}" }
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
