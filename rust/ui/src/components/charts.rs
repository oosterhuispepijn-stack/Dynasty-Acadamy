//! Data views drawn in SVG for the Floodlight UI (ADR-025): the academy pipeline, the league
//! points race, results by goal difference, and the weekly cash composition. Every chart reads the
//! game's own state, respects what the game reveals (a U13's potential stays hidden), and keeps one
//! accent: the thing that matters to you.

use dioxus::prelude::*;
use jsv::{Value, get, items, nn_v, num, to_str, truthy};

use super::common::ns;
use crate::state::Game;

const CHALK: &str = "#e9e6dc";
const GRID: &str = "rgba(255, 255, 255, 0.08)";
const LABEL: &str = "fill: var(--paper-faint); font-family: var(--font-mono); font-size: 11px;";

/// Grade letter to the middle of its rating band, for players the game only grades.
fn grade_center(skill: f64) -> f64 {
    match engine::constants::native::grade(skill) {
        "A" => 90.0,
        "B" => 77.0,
        "C" => 62.0,
        "D" => 47.0,
        _ => 32.0,
    }
}

/// One prospect on the pipeline: (x of the dot, runway end or range, graded, label).
struct Dot {
    player: Value,
    rating: f64,
    runway: Option<(f64, f64)>,
    graded: bool,
    title: String,
}

fn dot_for(p: &Value) -> Dot {
    let visibility = engine::player::native::visibility(num(get(p, "age")));
    let skill = num(get(p, "skill"));
    let name = to_str(get(p, "name"));
    let potential = num(nn_v(get(p, "dynamicPotential"), get(p, "potential")));
    if !truthy(get(&visibility, "showRating")) {
        let grade = engine::constants::native::grade(skill);
        return Dot {
            player: p.clone(),
            rating: grade_center(skill),
            runway: None,
            graded: true,
            title: format!("{name} — graded {grade}"),
        };
    }
    let show = get(&visibility, "showPotential");
    let runway = if show == &jsv::json!(true) {
        Some((potential, potential))
    } else if show == "range" {
        let low = jsv::max(1.0, (num(get(p, "potential")) / 10.0).floor() * 10.0 - 5.0);
        Some((low, jsv::min(99.0, low + 15.0)))
    } else {
        None
    };
    let reach = match runway {
        Some((a, b)) if a == b => format!(", potential {}", ns(a)),
        Some((a, b)) => format!(", potential {}–{}", ns(a), ns(b)),
        None => String::new(),
    };
    Dot {
        player: p.clone(),
        rating: skill,
        runway,
        graded: false,
        title: format!("{name} — rating {}{reach}", ns(skill)),
    }
}

/// The academy pipeline: one lane per age group, each prospect at their rating with a runway to
/// what they could become. The prospect with the most headroom on show carries the accent.
#[component]
pub fn AcademyPipeline(academy: Value, #[props(default = 640.0)] width: f64) -> Element {
    let mut g = use_context::<Game>();
    let groups = engine::youth::native::split_by_age_group(&academy);
    let lanes: Vec<(String, Vec<Dot>)> = groups
        .iter()
        .map(|(k, v)| (k.to_string(), items(v).iter().map(dot_for).collect()))
        .collect();
    let star = lanes
        .iter()
        .flat_map(|(_, d)| d.iter())
        .filter_map(|d| d.runway.map(|(_, hi)| (hi, to_str(get(&d.player, "id")))))
        .fold(None::<(f64, String)>, |best, (hi, id)| match best {
            Some((b, _)) if b >= hi => best,
            _ => Some((hi, id)),
        })
        .map(|(_, id)| id);
    let (left, right, lane_h, top) = (72.0, width - 20.0, 40.0, 8.0);
    let x = |v: f64| left + (jsv::max(20.0, jsv::min(100.0, v)) - 20.0) / 80.0 * (right - left);
    let height = top + lanes.len() as f64 * lane_h + 28.0;
    let axis_y = top + lanes.len() as f64 * lane_h;
    let total: usize = lanes.iter().map(|(_, d)| d.len()).sum();
    rsx! {
        div { class: "chart-panel",
            div { class: "chart-head",
                h3 { "Academy pipeline" }
                span { class: "chart-note", "{total} prospects · rating, with the runway to potential where scouting shows it" }
            }
            svg { class: "chart", view_box: "0 0 {width} {height}", role: "img", "aria-label": "Academy prospects by age group, rating and potential",
                for v in [40.0, 60.0, 80.0] {
                    line { x1: "{x(v)}", x2: "{x(v)}", y1: "{top}", y2: "{axis_y}", stroke: GRID, stroke_width: "1" }
                    text { x: "{x(v)}", y: "{axis_y + 18.0}", text_anchor: "middle", style: LABEL, "{v}" }
                }
                for (i, (lane, dots)) in lanes.iter().enumerate() {
                    {
                        let cy = top + i as f64 * lane_h + lane_h / 2.0;
                        rsx! {
                            g { key: "{lane}",
                                line { x1: "{left}", x2: "{right}", y1: "{cy}", y2: "{cy}", stroke: GRID, stroke_width: "1" }
                                text { x: "0", y: "{cy - 2.0}", style: "fill: var(--paper-dim); font-family: var(--font-text); font-size: 13px; font-weight: 500;", "{lane}" }
                                text { x: "0", y: "{cy + 13.0}", style: LABEL, "{dots.len()}" }
                                for (j, d) in dots.iter().enumerate() {
                                    {
                                        let offset = [0.0, -9.0, 9.0, -4.5, 4.5][j % 5];
                                        let y = cy + offset;
                                        let id = to_str(get(&d.player, "id"));
                                        let lead = star.as_deref() == Some(id.as_str());
                                        let ink = if lead { "var(--spot)" } else { CHALK };
                                        let open = d.player.clone();
                                        let runway = d.runway;
                                        rsx! {
                                            g { key: "{id}", class: "chart-dot", style: "cursor: pointer;", onclick: move |_| g.selected_player.set(open.clone()),
                                                title { "{d.title}" }
                                                if let Some((lo, hi)) = runway {
                                                    line { x1: "{x(d.rating)}", x2: "{x(hi)}", y1: "{y}", y2: "{y}", stroke: if lead { "var(--spot)" } else { "rgba(255, 255, 255, 0.28)" }, stroke_width: "2", stroke_linecap: "round",
                                                        stroke_dasharray: if lo == hi { "none" } else { "2 4" } }
                                                    circle { cx: "{x(hi)}", cy: "{y}", r: "2.5", fill: if lead { "var(--spot)" } else { "rgba(255, 255, 255, 0.45)" } }
                                                }
                                                circle { cx: "{x(d.rating)}", cy: "{y}", r: "5.5",
                                                    fill: if d.graded { "var(--ink-750)" } else { ink }, stroke: ink, stroke_width: if d.graded { "1.5" } else { "0" } }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
                text { x: "{right}", y: "{axis_y + 18.0}", text_anchor: "end", style: LABEL, "rating" }
            }
            div { class: "chart-legend",
                span { i { class: "swatch dot" } "Current rating" }
                span { i { class: "swatch runway" } "Runway to potential" }
                span { i { class: "swatch graded" } "U13: graded only" }
                span { i { class: "swatch lead" } "Highest ceiling" }
            }
        }
    }
}

/// Cumulative points per team after each matchweek, from the schedule.
fn points_by_week(schedule: &Value) -> (Vec<(String, Vec<f64>)>, usize) {
    let mut table: Vec<(String, Vec<f64>)> = Vec::new();
    let mut played_weeks = 0;
    for w in items(schedule) {
        let matches = items(get(w, "matches"));
        if !matches.iter().any(|m| truthy(get(m, "played"))) {
            continue;
        }
        played_weeks += 1;
        for row in table.iter_mut() {
            let last = *row.1.last().unwrap_or(&0.0);
            row.1.push(last);
        }
        for m in matches.iter().filter(|m| truthy(get(m, "played"))) {
            let (h, a) = (num(get(m, "homeGoals")), num(get(m, "awayGoals")));
            for (side, pts) in [
                (
                    "home",
                    if h > a {
                        3.0
                    } else if h == a {
                        1.0
                    } else {
                        0.0
                    },
                ),
                (
                    "away",
                    if a > h {
                        3.0
                    } else if h == a {
                        1.0
                    } else {
                        0.0
                    },
                ),
            ] {
                let name = to_str(get(m, side));
                let row = match table.iter().position(|r| r.0 == name) {
                    Some(i) => i,
                    None => {
                        table.push((name, vec![0.0; played_weeks]));
                        table.len() - 1
                    }
                };
                if let Some(last) = table[row].1.last_mut() {
                    *last += pts;
                }
            }
        }
    }
    (table, played_weeks)
}

/// The league as a points race: your line in amber, the top three in chalk, the rest as context.
#[component]
pub fn PointsRace(schedule: Value, club_name: String) -> Element {
    let (mut table, weeks) = points_by_week(&schedule);
    if weeks == 0 {
        return rsx! {
            div { class: "chart-panel",
                div { class: "chart-head", h3 { "Points race" } }
                p { class: "chart-empty", "The race starts with your first league result." }
            }
        };
    }
    crate::js::sort_by(&mut table, |a, b| {
        b.1.last()
            .partial_cmp(&a.1.last())
            .unwrap_or(std::cmp::Ordering::Equal)
    });
    let max = table
        .iter()
        .filter_map(|r| r.1.last())
        .fold(3.0_f64, |m, v| m.max(*v));
    let (left, right, top, bottom) = (36.0, 960.0, 8.0, 196.0);
    let x = |i: usize| {
        if weeks <= 1 {
            left
        } else {
            left + i as f64 / (weeks - 1) as f64 * (right - left)
        }
    };
    let y = |v: f64| bottom - v / max * (bottom - top);
    let path = |pts: &[f64]| {
        pts.iter()
            .enumerate()
            .map(|(i, v)| format!("{:.1},{:.1}", x(i), y(*v)))
            .collect::<Vec<_>>()
            .join(" ")
    };
    let mine = table.iter().position(|r| r.0 == club_name);
    let step = (max / 4.0).ceil().max(1.0);
    let ticks: Vec<f64> = (0..=4)
        .map(|i| i as f64 * step)
        .filter(|v| *v <= max)
        .collect();
    let leader = table
        .first()
        .map(|r| (r.0.clone(), *r.1.last().unwrap_or(&0.0)));
    let my_points = mine.map(|i| *table[i].1.last().unwrap_or(&0.0));
    rsx! {
        div { class: "chart-panel",
            div { class: "chart-head",
                h3 { "Points race" }
                if let (Some(p), Some((name, lead))) = (my_points, leader.clone()) {
                    span { class: "chart-note",
                        if Some(name.as_str()) == Some(club_name.as_str()) { "You lead on {ns(p)} points after {weeks} matchweeks" } else { "{ns(lead - p)} behind {name} after {weeks} matchweeks" }
                    }
                }
            }
            svg { class: "chart", view_box: "0 0 1000 224", role: "img", "aria-label": "Cumulative league points by matchweek",
                for v in ticks.iter().copied() {
                    line { x1: "{left}", x2: "{right}", y1: "{y(v)}", y2: "{y(v)}", stroke: GRID, stroke_width: "1" }
                    text { x: "{left - 8.0}", y: "{y(v) + 4.0}", text_anchor: "end", style: LABEL, "{v}" }
                }
                text { x: "{left}", y: "216", style: LABEL, "MW 1" }
                text { x: "{right}", y: "216", text_anchor: "end", style: LABEL, "MW {weeks}" }
                for (i, (name, pts)) in table.iter().enumerate().rev() {
                    if Some(i) != mine {
                        polyline { key: "{name}", points: "{path(pts)}", fill: "none", stroke_linejoin: "round",
                            stroke: if i == 0 { "var(--c-def)" } else if i < 3 { "rgba(255, 255, 255, 0.6)" } else { "rgba(255, 255, 255, 0.14)" },
                            stroke_width: if i == 0 { "2" } else if i < 3 { "1.5" } else { "1" } }
                    }
                }
                if let Some(i) = mine {
                    polyline { points: "{path(&table[i].1)}", fill: "none", stroke: "var(--spot)", stroke_width: "2.5", stroke_linejoin: "round" }
                    circle { cx: "{x(weeks - 1)}", cy: "{y(*table[i].1.last().unwrap_or(&0.0))}", r: "4", fill: "var(--spot)" }
                }
            }
            div { class: "chart-legend",
                span { i { class: "swatch lead" } "{club_name}" }
                span { i { class: "swatch line leader" } "Leader" }
                span { i { class: "swatch line" } "Top three" }
                span { i { class: "swatch faint" } "Rest of the division" }
            }
        }
    }
}

/// Goal difference per matchweek: up for wins, down for defeats, a tick for draws.
#[component]
pub fn ResultsBars(player_schedule: Value, #[props(default = 1000.0)] width: f64) -> Element {
    let rows: Vec<(f64, Option<f64>)> = items(&player_schedule)
        .iter()
        .map(|m| {
            if !truthy(get(m, "played")) {
                return (num(get(m, "week")), None);
            }
            let home = truthy(get(m, "isHome"));
            let (ours, theirs) = if home {
                (get(m, "homeGoals"), get(m, "awayGoals"))
            } else {
                (get(m, "awayGoals"), get(m, "homeGoals"))
            };
            (num(get(m, "week")), Some(num(ours) - num(theirs)))
        })
        .collect();
    let played = rows.iter().filter(|r| r.1.is_some()).count();
    if played == 0 {
        return rsx! {
            div { class: "chart-panel",
                div { class: "chart-head", h3 { "Results by goal difference" } }
                p { class: "chart-empty", "Each league result lands here as a bar: above the line for a win, below for a defeat." }
            }
        };
    }
    let max = rows
        .iter()
        .filter_map(|r| r.1)
        .fold(2.0_f64, |m, v| m.max(v.abs()));
    let n = rows.len().max(1) as f64;
    let (left, right, mid, half) = (8.0, width - 8.0, 64.0, 52.0);
    let slot = (right - left) / n;
    rsx! {
        div { class: "chart-panel",
            div { class: "chart-head",
                h3 { "Results by goal difference" }
                span { class: "chart-note", "{played} of {rows.len()} league matches played" }
            }
            svg { class: "chart", view_box: "0 0 {width} 140", role: "img", "aria-label": "Goal difference in each league match",
                line { x1: "{left}", x2: "{right}", y1: "{mid}", y2: "{mid}", stroke: "rgba(255, 255, 255, 0.18)", stroke_width: "1" }
                for (i, (week, gd)) in rows.iter().copied().enumerate() {
                    {
                        let cx = left + slot * (i as f64 + 0.5);
                        let w = (slot * 0.56).max(3.0);
                        rsx! {
                            match gd {
                                Some(d) if d != 0.0 => {
                                    let h = d.abs() / max * half;
                                    let y = if d > 0.0 { mid - h } else { mid };
                                    let fill = if d > 0.0 { "var(--up)" } else { "var(--down)" };
                                    rsx! { rect { key: "{i}", x: "{cx - w / 2.0}", y: "{y}", width: "{w}", height: "{h}", rx: "2", fill: fill, title { "Matchweek {week}: {d:+}" } } }
                                }
                                Some(_) => rsx! { rect { key: "{i}", x: "{cx - w / 2.0}", y: "{mid - 1.5}", width: "{w}", height: "3", rx: "1.5", fill: "var(--paper-dim)", title { "Matchweek {week}: draw" } } },
                                None => rsx! { circle { key: "{i}", cx: "{cx}", cy: "{mid}", r: "1.5", fill: "rgba(255, 255, 255, 0.18)" } },
                            }
                        }
                    }
                }
                text { x: "{left}", y: "134", style: LABEL, "MW 1" }
                text { x: "{right}", y: "134", text_anchor: "end", style: LABEL, "MW {rows.len()}" }
            }
        }
    }
}

/// Weekly money in and out as two stacked bars on one scale, with a ranked legend.
#[component]
pub fn CashComposition(income: Value, expenses: Value) -> Element {
    if !truthy(&income) || !truthy(&expenses) {
        return rsx! {};
    }
    let part = |v: &Value, keys: &[(&'static str, &'static str)]| -> Vec<(&'static str, f64)> {
        let mut out: Vec<(&'static str, f64)> = keys
            .iter()
            .map(|(k, label)| (*label, jsv::or(get(v, k), 0.0)))
            .filter(|(_, x)| *x > 0.0)
            .collect();
        crate::js::sort_by(&mut out, |a, b| {
            b.1.partial_cmp(&a.1).unwrap_or(std::cmp::Ordering::Equal)
        });
        out
    };
    let ins = part(
        &income,
        &[
            ("tickets", "Ticket sales"),
            ("merchandise", "Merchandise"),
            ("broadcast", "Broadcast"),
            ("sponsorship", "Sponsorship"),
        ],
    );
    let outs = part(
        &expenses,
        &[
            ("squadWages", "Player wages"),
            ("academyWages", "Academy wages"),
            ("staffWages", "Staff wages"),
            ("maintenance", "Maintenance"),
            ("academyCosts", "Academy running"),
            ("scoutingCosts", "Scouting"),
            ("debtInterest", "Debt interest"),
        ],
    );
    let total_in: f64 = ins.iter().map(|p| p.1).sum();
    let total_out: f64 = outs.iter().map(|p| p.1).sum();
    let scale = total_in.max(total_out).max(1.0);
    // Money in runs through greens, money out through reds; the biggest line is the brightest.
    let greens: [&str; 7] = [
        "#4fd17b", "#3fae66", "#318c52", "#256b3f", "#1c5231", "#163f26", "#11321e",
    ];
    let reds: [&str; 7] = [
        "#e5534b", "#c2453e", "#a03832", "#7f2c27", "#62221e", "#4b1a17", "#3a1412",
    ];
    let net = total_in - total_out;
    let bar = |parts: &[(&'static str, f64)],
               shades: [&'static str; 7]|
     -> Vec<(&'static str, f64, &'static str)> {
        parts
            .iter()
            .enumerate()
            .map(|(i, (l, v))| (*l, v / scale * 100.0, shades[i % shades.len()]))
            .collect()
    };
    rsx! {
        div { class: "chart-panel",
            div { class: "chart-head",
                h3 { "Weekly cash" }
                span { class: "chart-note", style: if net >= 0.0 { "color: var(--up);" } else { "color: var(--down);" },
                    "Net {crate::js::money(net)} a week" }
            }
            for (title, total, parts) in [("Income", total_in, bar(&ins, greens)), ("Expenses", total_out, bar(&outs, reds))] {
                div { class: "stack-row",
                    span { class: "stack-label", "{title}" }
                    div { class: "stack-track",
                        for (label, width, shade) in parts {
                            span { class: "stack-seg", style: "width: {width}%; background: {shade};", title: "{label}" }
                        }
                    }
                    span { class: "stack-total", "{crate::js::money(total)}" }
                }
            }
            div { class: "stack-legend",
                for (title, parts, shades) in [("Income", ins.clone(), greens), ("Expenses", outs.clone(), reds)] {
                    div {
                        p { class: "stack-legend-title", "{title}" }
                        for (i, (label, value)) in parts.iter().enumerate() {
                            div { class: "stack-legend-row",
                                i { class: "swatch", style: "background: {shades[i % shades.len()]};" }
                                span { "{label}" }
                                strong { "{crate::js::money(*value)}" }
                            }
                        }
                    }
                }
            }
        }
    }
}
