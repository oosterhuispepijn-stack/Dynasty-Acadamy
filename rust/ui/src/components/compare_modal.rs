//! `PlayerCompareModal.jsx`: up to four players side by side, with a group radar.

use dioxus::prelude::*;
use engine::constants::ATTRIBUTE_GROUPS;
use jsv::{Value, get, items, json, nn, nn_v, num, path, to_str, truthy};

use super::common::{attr_color, display_position, ns, twenty};
use super::{Face, age_of, seed_of};
use crate::data::{ATTRIBUTE_LABELS, GROUP_LABELS, PERSONALITY_LABELS};
use crate::js;
use crate::state::Game;

const PLAYER_COLORS: [&str; 4] = ["#3b82f6", "#ec4899", "#f59e0b", "#10b981"];
const RADAR_SIZE: f64 = 230.0;
const RADAR_CENTER: f64 = RADAR_SIZE / 2.0;
const RADAR_RADIUS: f64 = 84.0;

fn polar(angle_deg: f64, radius: f64) -> (f64, f64) {
    let a = std::f64::consts::PI / 180.0 * (angle_deg - 90.0);
    (
        RADAR_CENTER + radius * a.cos(),
        RADAR_CENTER + radius * a.sin(),
    )
}

fn pts(points: &[(f64, f64)]) -> String {
    points
        .iter()
        .map(|(x, y)| format!("{},{}", ns(*x), ns(*y)))
        .collect::<Vec<_>>()
        .join(" ")
}

#[component]
fn SectionLabel(children: Element) -> Element {
    rsx! { h3 { style: "font-size: 0.65rem; font-weight: 800; color: var(--text-secondary); text-transform: uppercase; letter-spacing: 1px; margin: 18px 0 6px;", {children} } }
}

fn group_average(p: &Value, names: &[Value]) -> f64 {
    let attrs = get(p, "attributes");
    let sum: f64 = names
        .iter()
        .map(|n| {
            let v = get(attrs, &to_str(n));
            twenty(if truthy(v) { num(v) } else { 1.0 })
        })
        .sum();
    sum / names.len() as f64
}

/// One row's cell text: plain, or coloured.
#[derive(Clone, PartialEq)]
struct Cell {
    text: String,
    color: Option<&'static str>,
}

#[component]
fn CompareRow(
    label: String,
    ids: Vec<String>,
    scores: Vec<Option<f64>>,
    displays: Vec<Cell>,
    #[props(default = true)] higher_is_better: bool,
    #[props(default)] show_bar: bool,
    #[props(default = 20.0)] bar_max: f64,
    #[props(default)] colors: Vec<&'static str>,
) -> Element {
    let known: Vec<f64> = scores.iter().flatten().copied().collect();
    let best = if known.is_empty() {
        None
    } else if higher_is_better {
        Some(known.iter().copied().fold(f64::NEG_INFINITY, f64::max))
    } else {
        Some(known.iter().copied().fold(f64::INFINITY, f64::min))
    };
    let tie =
        !known.is_empty() && known.iter().filter(|s| Some(**s) == best).count() == known.len();
    let base = scores.first().copied().flatten();
    rsx! {
        div { class: "compare-row", style: "display: grid; grid-template-columns: 170px repeat({ids.len()}, 1fr); align-items: center; padding: 5px 0; font-size: 0.78rem; border-bottom: 1px solid rgba(255,255,255,0.03); border-radius: 6px;",
            span { style: "color: var(--text-secondary); padding-left: 8px;", "{label}" }
            for (i, id) in ids.iter().enumerate() {
                {
                    let score = scores[i];
                    let is_best = !tie && score.is_some() && score == best;
                    let diff = match (i > 0, score, base) { (true, Some(s), Some(b)) => s - b, _ => 0.0 };
                    let cell = displays[i].clone();
                    let weight = if is_best { 900 } else { 600 };
                    let color = if is_best { "var(--success-color)" } else { "var(--text-color)" };
                    let bg = if is_best { "rgba(16, 185, 129, 0.08)" } else { "transparent" };
                    let border = if is_best { "1px solid rgba(16, 185, 129, 0.22)" } else { "1px solid transparent" };
                    let diff_text = if diff > 0.0 { format!("+{}", ns(diff)) } else { ns(diff) };
                    let diff_color = if diff > 0.0 { "var(--success-color)" } else { "var(--danger-color)" };
                    let bar_color = colors.get(i).copied().unwrap_or(if is_best { "var(--success-color)" } else { "var(--text-secondary)" });
                    rsx! {
                        div { key: "{id}", style: "display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; padding: 6px 4px; margin: 0 4px; border-radius: 8px; background: {bg}; border: {border}; transition: all 0.2s ease;",
                            div { style: "display: flex; align-items: center; gap: 6px;",
                                span { style: "font-weight: {weight}; color: {color};",
                                    if let Some(c) = cell.color { span { style: "color: {c};", "{cell.text}" } } else { "{cell.text}" }
                                }
                                if i > 0 && diff != 0.0 {
                                    span { style: "font-size: 0.65rem; font-weight: 800; color: {diff_color};", "{diff_text}" }
                                }
                            }
                            if show_bar && score.is_some() {
                                div { style: "width: 48px; height: 5px; background: rgba(255,255,255,0.08); border-radius: 2.5px; overflow: hidden;",
                                    div { style: "width: {ns(jsv::max(0.0, jsv::min(100.0, score.unwrap_or(0.0) / bar_max * 100.0)))}%; height: 100%; background: {bar_color};" }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

fn plain(text: String) -> Cell {
    Cell { text, color: None }
}

#[component]
pub fn PlayerCompareModal(players: Vec<Value>) -> Element {
    let mut g = use_context::<Game>();
    if players.len() < 2 {
        return rsx! {};
    }
    let colors: Vec<&'static str> = (0..players.len())
        .map(|i| PLAYER_COLORS[i % PLAYER_COLORS.len()])
        .collect();
    let any_gk = players
        .iter()
        .any(|p| engine::player::native::is_goalkeeper(get(p, "position")));
    let mut columns: Vec<(&str, Vec<Value>)> = ["technical", "physical", "mental"]
        .iter()
        .map(|g| (*g, items(get(&ATTRIBUTE_GROUPS, g)).to_vec()))
        .collect();
    if any_gk {
        columns.push((
            "goalkeeping",
            items(get(&ATTRIBUTE_GROUPS, "goalkeeping")).to_vec(),
        ));
    }
    let step = 360.0 / columns.len() as f64;
    let ids: Vec<String> = players.iter().map(|p| to_str(get(p, "id"))).collect();
    let vis = |p: &Value| engine::player::native::visibility(num(get(p, "age")));
    let potential = |p: &Value| nn_v(get(p, "dynamicPotential"), get(p, "potential")).clone();
    let row = |scores: Vec<Option<f64>>| -> Vec<Cell> {
        scores
            .iter()
            .map(|s| plain(s.map_or_else(|| "—".to_string(), ns)))
            .collect()
    };
    let stat = |p: &Value, k: &str| nn(path(p, &["stats", k]), 0.0);
    let overall_scores: Vec<Option<f64>> = players
        .iter()
        .map(|p| truthy(get(&vis(p), "showRating")).then(|| num(get(p, "skill"))))
        .collect();
    let overall_cells: Vec<Cell> = players
        .iter()
        .map(|p| {
            plain(if truthy(get(&vis(p), "showRating")) {
                to_str(get(p, "skill"))
            } else {
                "?".into()
            })
        })
        .collect();
    let potential_scores: Vec<Option<f64>> = players
        .iter()
        .map(|p| (get(&vis(p), "showPotential") == &json!(true)).then(|| num(&potential(p))))
        .collect();
    let potential_cells: Vec<Cell> = players
        .iter()
        .map(|p| {
            let show = get(&vis(p), "showPotential").clone();
            plain(if show == json!(true) {
                to_str(&potential(p))
            } else if show == "range" {
                format!("~{}", ns((num(get(p, "potential")) / 10.0).floor() * 10.0))
            } else {
                "?".into()
            })
        })
        .collect();
    let values: Vec<f64> = players
        .iter()
        .map(engine::player::native::market_value)
        .collect();
    let wages: Vec<Option<f64>> = players
        .iter()
        .map(|p| Some(jsv::or(path(p, &["contract", "wage"]), 0.0)))
        .collect();
    let wage_cells: Vec<Cell> = players
        .iter()
        .map(|p| {
            plain(if path(p, &["contract", "type"]) == "youth-scholarship" {
                "—".into()
            } else {
                js::money(jsv::or(path(p, &["contract", "wage"]), 0.0))
            })
        })
        .collect();
    let years: Vec<Option<f64>> = players
        .iter()
        .map(|p| Some(nn(path(p, &["contract", "years"]), 0.0)))
        .collect();
    let avg: Vec<Option<f64>> = players
        .iter()
        .map(|p| {
            let v = path(p, &["stats", "avgRating"]);
            truthy(v).then(|| num(v))
        })
        .collect();
    let avg_cells: Vec<Cell> = players
        .iter()
        .map(|p| {
            let v = path(p, &["stats", "avgRating"]);
            plain(if truthy(v) { to_str(v) } else { "—".into() })
        })
        .collect();
    let field = |k: &str, d: f64| -> Vec<Option<f64>> {
        players.iter().map(|p| Some(nn(get(p, k), d))).collect()
    };
    rsx! {
        div { class: "modal", onclick: move |_| g.show_compare_modal.set(false),
            div { class: "modal-content compare-modal-content", onclick: move |e| e.stop_propagation(),
                button { class: "round-close-button", style: "position: absolute; right: 20px; top: 20px; z-index: 1;", onclick: move |_| g.show_compare_modal.set(false), "×" }
                h2 { style: "margin: 0 0 16px; font-size: 1.4rem;", "Compare Players" }
                div { style: "display: grid; grid-template-columns: 170px repeat({players.len()}, 1fr); gap: 8px; margin-bottom: 16px;",
                    div {}
                    for (i, p) in players.iter().cloned().enumerate() {
                        div { key: "{ids[i]}", style: "text-align: center; position: relative; background: rgba(255, 255, 255, 0.02); border: 1px solid rgba(255, 255, 255, 0.05); border-top: 4px solid {colors[i]}; border-radius: 12px; padding: 16px 8px 12px; margin: 0 4px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.15);",
                            button { class: "remove-player-button", title: "Remove from comparison", style: "position: absolute; top: 4px; right: 4px;",
                                onclick: { let id = get(&p, "id").clone(); move |_| g.remove_from_compare(&id) }, "×" }
                            Face { seed: seed_of(&p), age: age_of(&p), size: 40.0, title: to_str(get(&p, "name")), style: "margin: 0 auto 6px;" }
                            div { style: "display: flex; align-items: center; justify-content: center; gap: 6px;",
                                span { style: "width: 8px; height: 8px; border-radius: 50%; background: {colors[i]}; flex-shrink: 0;" }
                                span { style: "font-weight: 800; font-size: 0.9rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;", "{to_str(get(&p, \"name\"))}" }
                            }
                            div { style: "font-size: 0.68rem; color: var(--text-secondary); margin-top: 4px;",
                                "{display_position(&p)} • {to_str(get(&p, \"age\"))}y • {engine::player::native::potential_tier(&p)}"
                            }
                        }
                    }
                }
                div { style: "display: flex; justify-content: center; margin: 4px 0 8px;",
                    svg { width: "{RADAR_SIZE}", height: "{RADAR_SIZE}", style: "overflow: visible; flex-shrink: 0;",
                        for level in [0.25, 0.5, 0.75, 1.0] {
                            polygon { key: "{level}", points: "{pts(&(0..columns.len()).map(|i| polar(i as f64 * step, RADAR_RADIUS * level)).collect::<Vec<_>>())}",
                                fill: "none", stroke: "rgba(255,255,255,0.08)", stroke_width: if level == 1.0 { "1.5" } else { "1" } }
                        }
                        for (i, (group, _)) in columns.iter().enumerate() {
                            {
                                let (ox, oy) = polar(i as f64 * step, RADAR_RADIUS);
                                let (lx, ly) = polar(i as f64 * step, RADAR_RADIUS + 16.0);
                                let label = to_str(get(&GROUP_LABELS, group));
                                rsx! {
                                    g { key: "{label}",
                                        line { x1: "{RADAR_CENTER}", y1: "{RADAR_CENTER}", x2: "{ox}", y2: "{oy}", stroke: "rgba(255,255,255,0.08)", stroke_width: "1" }
                                        text { x: "{lx}", y: "{ly}", text_anchor: "middle", dominant_baseline: "middle", font_size: "9", font_weight: "700", fill: "var(--text-secondary)", "{label}" }
                                    }
                                }
                            }
                        }
                        circle { cx: "{RADAR_CENTER}", cy: "{RADAR_CENTER}", r: "2.5", fill: "rgba(255,255,255,0.25)" }
                        for (pi, p) in players.iter().enumerate() {
                            {
                                let points: Vec<(f64, f64)> = columns.iter().enumerate().map(|(i, (_, names))| polar(i as f64 * step, RADAR_RADIUS * (group_average(p, names) / 20.0))).collect();
                                let color = colors[pi];
                                rsx! {
                                    g { key: "{to_str(get(p, \"name\"))}",
                                        polygon { points: "{pts(&points)}", fill: "{color}", fill_opacity: "0.18", stroke: "{color}", stroke_width: "2.5" }
                                        for (i, (x, y)) in points.iter().enumerate() {
                                            circle { key: "{i}", cx: "{x}", cy: "{y}", r: "3", fill: "{color}", stroke: "#0f172a", stroke_width: "1" }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
                CompareRow { label: "Overall", ids: ids.clone(), scores: overall_scores, displays: overall_cells }
                CompareRow { label: "Potential", ids: ids.clone(), scores: potential_scores, displays: potential_cells }
                CompareRow { label: "Market Value", ids: ids.clone(), scores: values.iter().map(|v| Some(*v)).collect::<Vec<_>>(), displays: values.iter().map(|v| plain(js::money(*v))).collect::<Vec<_>>() }
                CompareRow { label: "Wage/wk", ids: ids.clone(), scores: wages, displays: wage_cells, higher_is_better: false }
                CompareRow { label: "Contract Left", ids: ids.clone(), scores: years.clone(), displays: years.iter().map(|y| plain(format!("{}y", ns(y.unwrap_or(0.0))))).collect::<Vec<_>>() }
                CompareRow { label: "Form", ids: ids.clone(), scores: field("form", 50.0), displays: row(field("form", 50.0)), show_bar: true, bar_max: 100.0, colors: colors.clone() }
                CompareRow { label: "Morale", ids: ids.clone(), scores: field("morale", 75.0), displays: row(field("morale", 75.0)), show_bar: true, bar_max: 100.0, colors: colors.clone() }
                CompareRow { label: "Fitness", ids: ids.clone(), scores: field("fitness", 100.0), displays: row(field("fitness", 100.0)), show_bar: true, bar_max: 100.0, colors: colors.clone() }
                for (group, names) in columns.iter().cloned() {
                    SectionLabel { key: "{group}-label", "{to_str(get(&GROUP_LABELS, group))}" }
                    for key in names.iter().map(to_str) {
                        {
                            let scores: Vec<Option<f64>> = players.iter().map(|p| { let v = path(p, &["attributes", &key]); Some(twenty(if truthy(v) { num(v) } else { 1.0 })) }).collect();
                            let cells: Vec<Cell> = scores.iter().map(|s| { let s = s.unwrap_or(1.0); Cell { text: ns(s), color: Some(attr_color(s)) } }).collect();
                            rsx! { CompareRow { key: "{group}-{key}", label: to_str(get(&ATTRIBUTE_LABELS, &key)), ids: ids.clone(), scores: scores.clone(), displays: cells, show_bar: true, colors: colors.clone() } }
                        }
                    }
                }
                SectionLabel { "Personality" }
                for (key, label) in PERSONALITY_LABELS.as_object().into_iter().flat_map(|o| o.iter()).map(|(k, v)| (k.to_string(), to_str(v))) {
                    {
                        let scores: Vec<Option<f64>> = players.iter().map(|p| Some(nn(path(p, &["personality", &key]), 1.0))).collect();
                        rsx! { CompareRow { key: "{key}", label, ids: ids.clone(), scores: scores.clone(), displays: row(scores), show_bar: true, colors: colors.clone() } }
                    }
                }
                SectionLabel { "Season / Career" }
                CompareRow { label: "Appearances", ids: ids.clone(), scores: players.iter().map(|p| Some(stat(p, "appearances"))).collect::<Vec<_>>(), displays: row(players.iter().map(|p| Some(stat(p, "appearances"))).collect()) }
                CompareRow { label: "Goals", ids: ids.clone(), scores: players.iter().map(|p| Some(stat(p, "goals"))).collect::<Vec<_>>(), displays: row(players.iter().map(|p| Some(stat(p, "goals"))).collect()) }
                CompareRow { label: "Assists", ids: ids.clone(), scores: players.iter().map(|p| Some(stat(p, "assists"))).collect::<Vec<_>>(), displays: row(players.iter().map(|p| Some(stat(p, "assists"))).collect()) }
                CompareRow { label: "Avg Rating", ids: ids.clone(), scores: avg, displays: avg_cells }
            }
        }
    }
}
