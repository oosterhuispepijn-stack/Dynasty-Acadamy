//! `Academy.jsx` (age groups with promotion) and `Training.jsx` (focus and mentors).

use dioxus::prelude::*;
use jsv::{Value, get, items, nn, nn_v, num, path, same, to_str, truthy};

use super::common::{display_position, ns};
use super::{AcademyPipeline, Face, Icon, age_of, seed_of};
use crate::js::iff;
use crate::state::Game;

fn group_description(id: &str) -> &'static str {
    match id {
        "U13" => "Ages 13-14. Partial visibility: raw grades only. Potential unknown.",
        "U15" => "Ages 15-16. Potential revealed as a range. Personalities are emerging.",
        "U17" => {
            "Ages 17-18. Mentoring, loans, professional contracts, and first-team promotion unlock here."
        }
        "U19" => "Ages 19-20. Polished prospects on the cusp of senior football.",
        "U21" => "Age 21. Reserve bridge to senior football.",
        _ => "",
    }
}

fn grade(v: &Value) -> &'static str {
    engine::constants::native::grade(num(v))
}

#[component]
fn PotentialCell(player: Value) -> Element {
    let visibility = engine::player::native::visibility(num(get(&player, "age")));
    if truthy(get(&visibility, "grades")) {
        return rsx! { span { class: "stat-badge", style: "background: rgba(255, 255, 255, 0.1); color: var(--paper);", "{grade(get(&player, \"potential\"))}" } };
    }
    if get(&visibility, "showPotential") == "range" {
        let low = jsv::max(
            1.0,
            (num(get(&player, "potential")) / 10.0).floor() * 10.0 - 5.0,
        );
        return rsx! { span { style: "color: var(--paper); font-weight: 600;", "{ns(low)}–{ns(jsv::min(99.0, low + 15.0))}" } };
    }
    let potential = to_str(nn_v(
        get(&player, "dynamicPotential"),
        get(&player, "potential"),
    ));
    rsx! {
        div { style: "display: flex; align-items: center; gap: 12px;",
            span { style: "min-width: 24px; font-weight: 600; color: var(--paper);", "{potential}" }
            div { class: "progress-bar", style: "flex-grow: 1; height: 6px; background: rgba(255, 255, 255, 0.05);",
                div { class: "progress-fill", style: "width: {potential}%; background: var(--accent-color);" }
            }
        }
    }
}

#[component]
fn RatingCell(player: Value) -> Element {
    let visibility = engine::player::native::visibility(num(get(&player, "age")));
    if !truthy(get(&visibility, "showRating")) {
        return rsx! { span { class: "stat-badge", style: "background: rgba(255, 255, 255, 0.1); color: var(--secondary-color);", "{grade(get(&player, \"skill\"))}" } };
    }
    let skill = to_str(get(&player, "skill"));
    rsx! {
        div { style: "display: flex; align-items: center; gap: 12px;",
            span { style: "min-width: 24px; font-weight: 600;", "{skill}" }
            div { class: "progress-bar", style: "flex-grow: 1; height: 6px;",
                div { class: "progress-fill", style: "width: {skill}%; background: var(--secondary-color);" }
            }
        }
    }
}

#[component]
fn AcademyRow(p: Value, selected: bool) -> Element {
    let mut g = use_context::<Game>();
    let check = engine::youth::native::promotion_check(&p);
    let allowed = truthy(get(&check, "allowed"));
    let morale = nn(get(&p, "morale"), 75.0);
    let morale_color = if morale >= 65.0 {
        "var(--success-color)"
    } else if morale < 45.0 {
        "var(--danger-color)"
    } else {
        "var(--text-color)"
    };
    let contract = if path(&p, &["contract", "type"]) == "professional" {
        "Pro contract"
    } else {
        "Scholarship"
    };
    let last = path(&p, &["development", "lastMatchRating"]);
    let last = if truthy(last) {
        format!(" • Last match: {}", to_str(last))
    } else {
        String::new()
    };
    let injury = get(&p, "injury");
    let injured = truthy(injury) && num(get(injury, "weeksOut")) > 0.0;
    let id = get(&p, "id").clone();
    let (id1, id2, open) = (id.clone(), id.clone(), p.clone());
    let title = if allowed {
        "Promote to first team".to_string()
    } else {
        to_str(get(&check, "reason"))
    };
    rsx! {
        tr { onclick: move |_| g.selected_player.set(open.clone()),
            td { onclick: move |e| e.stop_propagation(),
                input { r#type: "checkbox", title: "Add to comparison", checked: selected, onchange: move |_| g.toggle_compare(&id1) }
            }
            td {
                div { style: "display: flex; align-items: center; gap: 10px;",
                    Face { seed: seed_of(&p), age: age_of(&p), size: 30.0, title: to_str(get(&p, "name")) }
                    div {
                        div { style: "font-weight: 600;",
                            "{to_str(get(&p, \"name\"))}"
                            if truthy(get(&p, "loanedTo")) { span { class: "stat-badge", style: "margin-left: 8px; font-size: 0.6rem;", "On loan" } }
                            if injured { Icon { name: "injury", size: 14.0, title: "Injured", style: "margin-left: 8px; color: var(--down); vertical-align: middle;" } }
                            if truthy(path(&p, &["protection", "wonderkidStatus"])) { Icon { name: "shield", size: 14.0, title: "Wonderkid Protection", style: "margin-left: 6px; color: var(--up); vertical-align: middle;" } }
                            if num(get(&p, "potential")) >= 88.0 { Icon { name: "star", size: 14.0, title: "Elite potential", style: "margin-left: 6px; color: var(--tier-good); vertical-align: middle;" } }
                        }
                        div { style: "font-size: 0.7rem; color: var(--text-secondary);", "{contract}{last}" }
                    }
                }
            }
            td { span { class: "{super::common::pos_badge(&p)}", "{display_position(&p)}" } }
            td { "{to_str(get(&p, \"age\"))}" }
            td { RatingCell { player: p.clone() } }
            td { PotentialCell { player: p.clone() } }
            td { span { style: "font-weight: 600; color: {morale_color};", "{ns(morale)}" } }
            td {
                button { title: "{title}", disabled: !allowed,
                    style: "background: {iff(allowed, \"var(--accent-color)\", \"rgba(255, 255, 255, 0.06)\")}; color: {iff(allowed, \"var(--plate-ink)\", \"var(--text-secondary)\")}; border: none; border-radius: 10px; padding: 6px 14px; font-size: 0.75rem; font-weight: 600; cursor: {iff(allowed, \"pointer\", \"not-allowed\")};",
                    onclick: move |e| { e.stop_propagation(); if allowed { g.promote_player(&id2); } },
                    if allowed { "Promote" } else { "Not ready" }
                }
            }
        }
    }
}

#[component]
pub fn Academy() -> Element {
    let g = use_context::<Game>();
    let academy = get(&g.club.read(), "academy").clone();
    let compare = g.compare_ids.read().clone();
    let groups = engine::youth::native::split_by_age_group(&academy);
    let count = items(&academy).len();
    rsx! {
        div {
            h2 { style: "margin-bottom: 8px;", "Youth Academy" }
            p { style: "color: var(--text-secondary); margin-bottom: 24px;", "{count} prospects across the age groups. Promotion requires age 17+, a professional contract, and a 45+ rating." }
            if count > 0 { AcademyPipeline { academy: academy.clone(), width: 1000.0 } }
            RetainRelease { academy: academy.clone() }
            for (id, players) in groups.iter().map(|(k, v)| (k.to_string(), v.clone())).filter(|(_, v)| !items(v).is_empty()) {
                div { key: "{id}", style: "margin-bottom: 36px;",
                    h3 { style: "margin-bottom: 4px;", "{id} " span { style: "font-size: 0.75rem; color: var(--text-secondary); font-weight: 400;", "({items(&players).len()} players)" } }
                    p { style: "color: var(--text-secondary); font-size: 0.78rem; margin-bottom: 12px;", "{group_description(&id)}" }
                    table {
                        thead { tr { th {} th { "Prospect" } th { "Pos" } th { "Age" } th { "Rating" } th { "Potential" } th { "Morale" } th { "Action" } } }
                        tbody {
                            for p in items(&players).iter().cloned() {
                                AcademyRow { key: "{to_str(get(&p, \"id\"))}", selected: compare.iter().any(|x| same(x, get(&p, "id"))), p }
                            }
                        }
                    }
                }
            }
            if count == 0 {
                div { class: "card", p { style: "color: var(--text-secondary); margin: 0;", "The academy is empty. New intakes arrive each season." } }
            }
        }
    }
}

/// Retain or release (Phase D): academy players whose deal ends this season, with the
/// manager's decision or the buttons to make it before the week-30 deadline.
#[component]
fn RetainRelease(academy: Value) -> Element {
    let mut g = use_context::<Game>();
    let mut message = use_signal(String::new);
    let expiring: Vec<Value> = items(&academy)
        .iter()
        .filter(|p| engine::youth_contracts::needs_decision(p))
        .cloned()
        .collect();
    if expiring.is_empty() {
        return rsx! {};
    }
    let week = g.week.cloned();
    let deadline = engine::constants::rules::RETAIN_DEADLINE_WEEK;
    let open = week <= deadline;
    let when = if open {
        format!(
            "Decide by the end of week {} (now week {}). Undecided players are retained at potential {}+ and released otherwise.",
            jsv::number_to_string(deadline),
            jsv::number_to_string(week),
            jsv::number_to_string(engine::constants::rules::ACADEMY_RETAIN_POTENTIAL)
        )
    } else {
        "The deadline has passed; decisions take effect at the end of the season.".to_string()
    };
    rsx! {
        div { class: "card", style: "margin-bottom: 28px;",
            h3 { style: "margin-bottom: 4px;", "Retain or release" }
            p { style: "color: var(--text-secondary); font-size: 0.8rem; margin-bottom: 12px;", "{when}" }
            if !message.read().is_empty() {
                p { style: "font-size: 0.82rem; margin-bottom: 10px;", "{message}" }
            }
            table {
                thead { tr { th { "Prospect" } th { "Age" } th { "Deal" } th { "Potential" } th { "Next season" } } }
                tbody {
                    for p in expiring.into_iter() {
                        {
                            let id = get(&p, "id").clone();
                            let id2 = id.clone();
                            let leaving = truthy(get(&p, "releaseAtSeasonEnd"));
                            let pending = get(&p, "pendingContract").clone();
                            let approached = to_str(get(&p, "approachedBy"));
                            rsx! {
                                tr { key: "{to_str(&id)}",
                                    td { "{to_str(get(&p, \"name\"))}"
                                        if truthy(get(&p, "approachedBy")) {
                                            span { style: "display: block; font-size: 0.72rem; color: var(--warn);", "Approached by {approached}" }
                                        }
                                    }
                                    td { "{to_str(get(&p, \"age\"))}" }
                                    td { "{to_str(path(&p, &[\"contract\", \"type\"]))}" }
                                    td { "{to_str(get(&p, \"potential\"))}" }
                                    td {
                                        if leaving {
                                            span { style: "color: var(--down);", if get(&p, "releaseReason") == "rejected" { "Turned down the offer: leaves" } else { "Released: leaves" } }
                                        } else if truthy(&pending) {
                                            span { style: "color: var(--up);", "Retained: {to_str(get(&pending, \"years\"))}-year {to_str(get(&pending, \"type\"))}" }
                                        } else if open {
                                            div { style: "display: flex; gap: 6px; flex-wrap: wrap;",
                                                button { class: "table-action", onclick: move |_| { let m = g.decide_youth(&id, true); message.set(m); }, "Retain" }
                                                button { class: "table-action", onclick: move |_| { let m = g.decide_youth(&id2, false); message.set(m); }, "Release" }
                                            }
                                        } else {
                                            span { style: "color: var(--text-secondary);", "Default at season end" }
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

const FOCUS_OPTIONS: [(&str, &str); 9] = [
    ("", "Balanced"),
    ("pace", "Pace"),
    ("shooting", "Shooting"),
    ("passing", "Passing"),
    ("dribbling", "Dribbling"),
    ("defending", "Defending"),
    ("physical", "Physical"),
    ("mentality", "Mentality"),
    ("goalkeeping", "Goalkeeping"),
];

/// The select's value as the handler's `e.target.value || null`.
fn or_null(v: String) -> Value {
    if v.is_empty() {
        Value::Null
    } else {
        Value::from(v)
    }
}

#[component]
pub fn Training() -> Element {
    let mut g = use_context::<Game>();
    let club = g.club.read().clone();
    let squad = items(get(&club, "squad")).to_vec();
    let trainees: Vec<Value> = items(get(&club, "academy"))
        .iter()
        .cloned()
        .chain(squad.iter().filter(|p| num(get(p, "age")) <= 23.0).cloned())
        .collect();
    let mut mentors: Vec<(String, String)> = items(get(&club, "staffList"))
        .iter()
        .filter(|s| get(s, "role") == "mentor")
        .map(|s| (to_str(get(s, "id")), to_str(get(s, "name"))))
        .collect();
    mentors.extend(
        squad
            .iter()
            .filter(|p| {
                nn(path(p, &["personality", "leadership"]), 0.0) >= 13.0
                    && num(get(p, "age")) >= 28.0
            })
            .map(|p| {
                (
                    format!("player-{}", to_str(get(p, "id"))),
                    format!("{} (senior player)", to_str(get(p, "name"))),
                )
            }),
    );
    rsx! {
        div {
            h2 { style: "margin-bottom: 8px;", "Training Centre" }
            p { style: "color: var(--text-secondary); margin-bottom: 24px;",
                "Individual development plans: a focus attribute speeds up targeted growth; mentors boost growth and loyalty. Injured players do not train."
            }
            table { class: "training-table",
                thead { tr { th { "Player" } th { "Age" } th { "OVR → POT" } th { "Condition" } th { "Individual Focus" } th { "Mentor" } } }
                tbody {
                    for p in trainees.iter().cloned() {
                        {
                            let work = num(path(&p, &["hidden", "workRate"]));
                            let work = if work >= 70.0 { "High" } else if work >= 40.0 { "Average" } else { "Low" };
                            let last = path(&p, &["development", "lastMatchRating"]);
                            let last = if truthy(last) { format!(" • Last youth rating: {}", to_str(last)) } else { String::new() };
                            let injury = get(&p, "injury").clone();
                            let injured = truthy(&injury) && num(get(&injury, "weeksOut")) > 0.0;
                            let fitness = nn(get(&p, "fitness"), 100.0);
                            let focus = get(&p, "trainingFocus");
                            let focus = if truthy(focus) { to_str(focus) } else { String::new() };
                            let mentor = get(&p, "mentorId");
                            let mentor = if truthy(mentor) { to_str(mentor) } else { String::new() };
                            let gk = engine::player::native::is_goalkeeper(get(&p, "position"));
                            let (id1, id2, open) = (get(&p, "id").clone(), get(&p, "id").clone(), p.clone());
                            rsx! {
                                tr { key: "{to_str(get(&p, \"id\"))}",
                                    td {
                                        div { style: "display: flex; align-items: center; gap: 10px;",
                                            Face { seed: seed_of(&p), age: age_of(&p), size: 30.0, title: to_str(get(&p, "name")) }
                                            div {
                                                div { style: "font-weight: 600; cursor: pointer;", onclick: move |_| g.selected_player.set(open.clone()), "{to_str(get(&p, \"name\"))}" }
                                                div { style: "font-size: 0.72rem; color: var(--text-secondary);", "{display_position(&p)} • Work rate: {work}{last}" }
                                            }
                                        }
                                    }
                                    td { "{to_str(get(&p, \"age\"))}" }
                                    td { class: "mono", style: "font-weight: 600;", "{to_str(get(&p, \"skill\"))} " span { style: "color: var(--paper-dim);", "→ {to_str(nn_v(get(&p, \"dynamicPotential\"), get(&p, \"potential\")))}" } }
                                    td {
                                        if injured {
                                            span { class: "status-pill status-warn", "{to_str(get(&injury, \"type\"))} ({to_str(get(&injury, \"weeksOut\"))}w)" }
                                        } else {
                                            span { class: "status-pill", style: "color: {iff(fitness < 60.0, \"var(--warn)\", \"var(--up)\")};", "Fitness {ns(fitness)}%" }
                                        }
                                    }
                                    td {
                                        select { class: "text-input", style: "padding: 6px 10px; max-width: 160px;", value: "{focus}", onchange: move |e| g.set_training_focus(&id1, or_null(e.value())),
                                            for (value, label) in FOCUS_OPTIONS.iter().filter(|(v, _)| *v != "goalkeeping" || gk) {
                                                option { key: "{value}", value: "{value}", selected: focus == *value, "{label}" }
                                            }
                                        }
                                    }
                                    td {
                                        select { class: "text-input", style: "padding: 6px 10px; max-width: 200px;", value: "{mentor}", onchange: move |e| g.set_mentor(&id2, or_null(e.value())),
                                            option { value: "", selected: mentor.is_empty(), "No mentor" }
                                            for (id, name) in mentors.iter() {
                                                option { key: "{id}", value: "{id}", selected: mentor == *id, "{name}" }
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
