//! `Analytics.jsx`: season record, the weekly report, prospects and development trends.

use dioxus::prelude::*;
use jsv::{Value, get, items, num, path, same, to_str, truthy};

use super::common::ns;
use super::{Face, ResultsBars, age_of, seed_of};
use crate::js::{self, iff};
use crate::state::Game;

#[component]
fn ReportList(title: String, lines: Value, empty: String) -> Element {
    let list = items(&lines);
    rsx! {
        div { class: "card",
            h3 { "{title}" }
            if list.is_empty() {
                p { style: "color: var(--text-secondary); margin: 0; font-size: 0.85rem;", "{empty}" }
            }
            for (i, line) in list.iter().take(10).enumerate() {
                p { key: "{i}", style: "margin: 0 0 8px; font-size: 0.85rem; line-height: 1.5;", "• {to_str(line)}" }
            }
        }
    }
}

fn sort_desc(list: &mut [Value], key: impl Fn(&Value) -> f64) {
    crate::js::sort_by(list, |a, b| {
        (key(b) - key(a))
            .partial_cmp(&0.0)
            .unwrap_or(std::cmp::Ordering::Equal)
    });
}

/// `p.dynamicPotential || p.potential`.
fn potential(p: &Value) -> Value {
    let d = get(p, "dynamicPotential");
    if truthy(d) {
        d.clone()
    } else {
        get(p, "potential").clone()
    }
}

#[component]
pub fn Analytics() -> Element {
    let mut g = use_context::<Game>();
    let club = g.club.read().clone();
    let schedule = g.player_schedule();
    let wage_bill = g.wage_bill();
    let report = get(&g.world.read(), "weeklyReport").clone();
    let played: Vec<&Value> = items(&schedule)
        .iter()
        .filter(|m| truthy(get(m, "played")))
        .collect();
    let ours = |m: &Value| {
        if truthy(get(m, "isHome")) {
            get(m, "homeGoals").clone()
        } else {
            get(m, "awayGoals").clone()
        }
    };
    let theirs = |m: &Value| {
        if truthy(get(m, "isHome")) {
            get(m, "awayGoals").clone()
        } else {
            get(m, "homeGoals").clone()
        }
    };
    let wins = played
        .iter()
        .filter(|m| num(&ours(m)) > num(&theirs(m)))
        .count();
    let draws = played.iter().filter(|m| same(&ours(m), &theirs(m))).count();
    let losses = played.len() as i64 - wins as i64 - draws as i64;
    let squad = items(get(&club, "squad")).to_vec();
    let mut by_goals = squad.clone();
    sort_desc(&mut by_goals, |p| num(path(p, &["stats", "goals"])));
    let top = by_goals.first().cloned();
    let average_age = if squad.is_empty() {
        0.0
    } else {
        jsv::round(squad.iter().map(|p| num(get(p, "age"))).sum::<f64>() / squad.len() as f64)
    };
    let academy = items(get(&club, "academy")).to_vec();
    let injured = squad
        .iter()
        .chain(academy.iter())
        .filter(|p| truthy(get(p, "injury")) && num(path(p, &["injury", "weeksOut"])) > 0.0)
        .count();
    let mut prospects = academy.clone();
    sort_desc(&mut prospects, |p| num(&potential(p)));
    prospects.truncate(5);
    let trending: Vec<Value> = academy
        .iter()
        .filter(|p| !items(path(p, &["development", "trend"])).is_empty())
        .take(5)
        .cloned()
        .collect();
    let finance = get(&report, "finance").clone();
    let f = |keys: &[&str]| num(path(&finance, keys));
    let extra = f(&["extraIncome"]);
    let net = f(&["net"]) + jsv::or(get(&finance, "extraIncome"), 0.0);
    rsx! {
        div {
            h2 { "Analytics & Weekly Report" }
            div { class: "grid-container", style: "margin-bottom: 32px;",
                div { class: "card", h3 { "Record" } p { class: "stat-value", "{wins}-{draws}-{losses}" } }
                div { class: "card", h3 { "Weekly Wage Bill" } p { class: "stat-value", "{js::money(wage_bill)}" } }
                div { class: "card", h3 { "Average Squad Age" } p { class: "stat-value", "{ns(average_age)}" } }
                div { class: "card",
                    h3 { "Top Scorer" }
                    p { class: "stat-value", if let Some(t) = &top { "{to_str(path(t, &[\"stats\", \"goals\"]))}" } else { "0" } }
                    p { style: "color: var(--text-secondary);", if let Some(t) = &top { "{to_str(get(t, \"name\"))}" } else { "No players" } }
                }
            }
            ResultsBars { player_schedule: schedule.clone() }
            if truthy(&report) {
                h3 { style: "margin-bottom: 16px;", "Weekly Report — Season {to_str(get(&report, \"season\"))}, Week {to_str(get(&report, \"week\"))}" }
                div { style: "display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 20px; margin-bottom: 32px;",
                    ReportList { title: "Development", lines: get(&report, "development").clone(), empty: "No attribute gains this week." }
                    ReportList { title: "Youth Matches", lines: get(&report, "youth").clone(), empty: "No youth fixtures this week." }
                    ReportList { title: "Transfer Activity", lines: get(&report, "transfers").clone(), empty: "No transfer movement." }
                    ReportList { title: "Injury Report", lines: get(&report, "injuries").clone(), empty: "Fully fit squad." }
                    ReportList { title: "Alerts", lines: get(&report, "alerts").clone(), empty: "No recruitment or poaching alerts." }
                    if truthy(&finance) {
                        div { class: "card",
                            h3 { "Finance Summary" }
                            div { class: "control-row", span { "Income" } strong { style: "color: var(--success-color);", "+{js::money(f(&[\"income\", \"total\"]))}" } }
                            div { class: "control-row", span { "Expenses" } strong { style: "color: var(--danger-color);", "-{js::money(f(&[\"expenses\", \"total\"]))}" } }
                            if extra > 0.0 {
                                div { class: "control-row", span { "Prizes & compensation" } strong { style: "color: var(--success-color);", "+{js::money(extra)}" } }
                            }
                            div { class: "control-row", span { "Net" } strong { style: "color: {iff(f(&[\"net\"]) >= 0.0, \"var(--success-color)\", \"var(--danger-color)\")};", "{js::money(net)}" } }
                            if f(&["debt"]) > 0.0 {
                                div { class: "control-row", span { "Debt" } strong { style: "color: var(--danger-color);", "{js::money(f(&[\"debt\"]))}" } }
                            }
                        }
                    }
                }
            } else {
                div { class: "card", style: "margin-bottom: 32px;",
                    h3 { "Weekly Report" }
                    p { style: "color: var(--text-secondary); margin: 0;", "Advance to the end of the week (Sunday) to generate your first full report." }
                }
            }
            div { style: "display: grid; grid-template-columns: 1fr 1fr; gap: 20px;",
                div { class: "card",
                    h3 { "Top Potential Prospects" }
                    for p in prospects.iter().cloned() {
                        div { key: "{to_str(get(&p, \"id\"))}", class: "progress-item", style: "cursor: pointer;",
                            onclick: { let p = p.clone(); move |_| g.selected_player.set(p.clone()) },
                            div { class: "progress-label",
                                span { style: "display: flex; align-items: center; gap: 8px;",
                                    Face { seed: seed_of(&p), age: age_of(&p), size: 22.0, title: to_str(get(&p, "name")) }
                                    "{to_str(get(&p, \"name\"))}"
                                }
                                span { "{to_str(&potential(&p))}" }
                            }
                            div { class: "progress-bar", div { class: "progress-fill", style: "width: {to_str(&potential(&p))}%;" } }
                        }
                    }
                }
                div { class: "card",
                    h3 { "Development Trends (last youth ratings)" }
                    for p in trending.iter().cloned() {
                        {
                            let trend = items(path(&p, &["development", "trend"]));
                            let text = trend[trend.len().saturating_sub(6)..].iter().map(to_str).collect::<Vec<_>>().join(" · ");
                            rsx! {
                                div { key: "{to_str(get(&p, \"id\"))}", class: "control-row", style: "cursor: pointer;",
                                    onclick: { let p = p.clone(); move |_| g.selected_player.set(p.clone()) },
                                    span { style: "display: flex; align-items: center; gap: 8px;",
                                        Face { seed: seed_of(&p), age: age_of(&p), size: 24.0, title: to_str(get(&p, "name")) }
                                        "{to_str(get(&p, \"name\"))}"
                                    }
                                    strong { style: " font-size: 0.8rem;", "{text}" }
                                }
                            }
                        }
                    }
                    if injured > 0 {
                        p { style: "margin-top: 16px; font-size: 0.8rem; color: var(--danger-color);", "{injured} player{iff(injured == 1, \"\", \"s\")} currently injured" }
                    }
                }
            }
        }
    }
}
