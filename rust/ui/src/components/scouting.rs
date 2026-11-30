//! `Scouting.jsx` (reports, overseas missions, academy targets) and `Shortlist.jsx`.

use dioxus::prelude::*;
use engine::player::POSITIONS;
use engine::scouting_missions::data::SCOUT_COUNTRIES;
use jsv::{Value, get, items, json, nn, nn_v, num, to_str, truthy};

use super::common::{display_position, estimate, ns};
use super::{Face, age_of, seed_of};
use crate::js::{self, iff, usd};
use crate::state::Game;

const REVEAL_LABELS: [&str; 4] = ["Unknown", "Glimpsed", "Assessed", "Fully Scouted"];

/// `scoutAccuracy(watched, staffRevealLevel)`.
fn accuracy(watched: &Value, level: f64) -> f64 {
    engine::scouting::native::scout_accuracy(nn(watched, 1.0), level)
}

fn scouted(value: &Value, accuracy: f64) -> String {
    to_str(get(
        &engine::scouting::native::scouted_estimate(num(value), accuracy),
        "label",
    ))
}

fn accuracy_color(a: f64) -> &'static str {
    if a >= 85.0 {
        "var(--success-color)"
    } else if a >= 50.0 {
        "var(--text-color)"
    } else {
        "var(--text-secondary)"
    }
}

/// `Number(text) || 0`.
fn number_or_zero(text: &str) -> f64 {
    let n = num(&Value::from(text));
    if n.is_nan() { 0.0 } else { n }
}

#[component]
fn ScoutMissions() -> Element {
    let mut g = use_context::<Game>();
    let first = to_str(get(&items(&SCOUT_COUNTRIES)[0], "id"));
    let mut country = use_signal(|| first);
    let mut budget = use_signal(|| "25000".to_string());
    let mut brief = use_signal(Vec::<String>::new);
    let missions = get(&g.world.read(), "scoutMissions").clone();
    let message = g.scout_mission_message.read().clone();
    let balance = num(get(&g.club.read(), "balance"));
    let amount = number_or_zero(&budget.read());
    let (count, _, quality) =
        engine::scouting_missions::native::quote(amount, &Value::from(country.read().clone()));
    let can_send = amount >= engine::scouting_missions::MIN_SCOUT_BUDGET && amount <= balance;
    let chosen = brief.read().clone();
    rsx! {
        div { style: "margin-bottom: 40px;",
            h3 { style: "margin-bottom: 8px;", "Overseas Scouting Missions" }
            p { style: "color: var(--text-secondary); margin: 0 0 16px; font-size: 0.85rem;",
                "Send scouts abroad with a budget and a position brief. They file a report in {ns(engine::scouting_missions::MISSION_DURATION_WEEKS)} weeks — more money finds more, and better, prospects. Markets vary: talent-rich nations cost more per find."
            }
            div { class: "card", style: "margin-bottom: 16px; display: grid; gap: 16px;",
                div { style: "display: flex; gap: 16px; flex-wrap: wrap; align-items: flex-end;",
                    label { style: "font-size: 0.75rem; color: var(--text-secondary);",
                        "Country"
                        select { class: "text-input", style: "display: block; margin-top: 4px; min-width: 200px;", value: "{country}", onchange: move |e| country.set(e.value()),
                            for c in items(&SCOUT_COUNTRIES).iter() {
                                option { key: "{to_str(get(c, \"id\"))}", value: "{to_str(get(c, \"id\"))}", selected: *country.read() == to_str(get(c, "id")), "{to_str(get(c, \"name\"))} — {to_str(get(c, \"region\"))}" }
                            }
                        }
                    }
                    label { style: "font-size: 0.75rem; color: var(--text-secondary);",
                        "Budget"
                        input { class: "text-input", style: "display: block; width: 160px; margin-top: 4px;", r#type: "number", min: "{ns(engine::scouting_missions::MIN_SCOUT_BUDGET)}", step: "5000", value: "{budget}", oninput: move |e| budget.set(e.value()) }
                    }
                    div { style: "font-size: 0.78rem; color: var(--text-secondary);",
                        "Expected report:" br {}
                        strong { style: "color: var(--paper);", "~{ns(count)} prospect{iff(count == 1.0, \"\", \"s\")} · {quality}" }
                    }
                }
                div {
                    p { style: "margin: 0 0 6px; font-size: 0.72rem; color: var(--text-secondary); font-weight: 600;",
                        "Position brief "
                        if chosen.is_empty() { span { style: "font-weight: 400; text-transform: none;", "(none selected = scout any position)" } }
                    }
                    div { style: "display: flex; flex-wrap: wrap; gap: 6px;",
                        for pos in POSITIONS.iter().copied() {
                            {
                                let on = chosen.iter().any(|p| p == pos);
                                rsx! {
                                    button { key: "{pos}", r#type: "button", class: "stat-badge",
                                        style: "cursor: pointer; font-size: 0.7rem; padding: 4px 10px; background: {iff(on, \"var(--accent-color)\", \"rgba(255, 255, 255, 0.05)\")}; color: {iff(on, \"var(--plate-ink)\", \"var(--text-secondary)\")}; font-weight: {iff(on, \"600\", \"600\")};",
                                        onclick: move |_| brief.with_mut(|b| if let Some(i) = b.iter().position(|p| p == pos) { b.remove(i); } else { b.push(pos.to_string()); }),
                                        "{pos}"
                                    }
                                }
                            }
                        }
                    }
                }
                div { style: "display: flex; align-items: center; gap: 16px; flex-wrap: wrap;",
                    button { class: "primary-action", disabled: !can_send,
                        onclick: move |_| {
                            let positions = Value::from(brief.read().iter().map(|p| Value::from(p.clone())).collect::<Vec<_>>());
                            let amount = jsv::number(num(&Value::from(budget.read().clone())));
                            g.start_scout_mission(&Value::from(country.read().clone()), &amount, &positions);
                        },
                        if amount > balance { "Not enough funds" } else { "Send Scouts ({js::money(amount)})" }
                    }
                    if !message.is_empty() { span { style: "color: var(--paper); font-weight: 600; font-size: 0.85rem;", "{message}" } }
                }
            }
            if !items(&missions).is_empty() {
                div { class: "card",
                    p { style: "margin: 0 0 10px; font-size: 0.72rem; color: var(--text-secondary); font-weight: 600;", "Active missions" }
                    for m in items(&missions).iter().cloned() {
                        {
                            let positions = items(get(&m, "positions"));
                            let brief_text = if positions.is_empty() { "Any position".to_string() } else { positions.iter().map(to_str).collect::<Vec<_>>().join(", ") };
                            let weeks = num(get(&m, "weeksRemaining"));
                            rsx! {
                                div { key: "{to_str(get(&m, \"id\"))}", class: "control-row",
                                    span {
                                        strong { "{to_str(get(engine::scouting_missions::native::scout_country(get(&m, \"country\")), \"name\"))}" }
                                        " · {js::money(num(get(&m, \"budget\")))}"
                                        span { style: "color: var(--text-secondary); font-size: 0.75rem; margin-left: 8px;", "{brief_text}" }
                                    }
                                    strong { style: "color: var(--paper); font-size: 0.8rem;", "{to_str(get(&m, \"weeksRemaining\"))} week{iff(weeks == 1.0, \"\", \"s\")} to report" }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

#[component]
pub fn Scouting() -> Element {
    let mut g = use_context::<Game>();
    let reports = g.scout_reports.read().clone();
    let shortlisted: Vec<Value> = items(&g.transfer_targets.read())
        .iter()
        .map(|p| get(p, "id").clone())
        .collect();
    let targets: Vec<Value> = items(get(&g.world.read(), "recruitmentTargets"))
        .iter()
        .filter(|t| get(t, "status") == "monitoring" || get(t, "status") == "battle")
        .cloned()
        .collect();
    let level = g.reveal_level();
    rsx! {
        div {
            div { style: "display: flex; justify-content: space-between; align-items: center; margin-bottom: 32px;",
                div {
                    h2 { style: "margin-bottom: 8px;", "Scouting" }
                    p { style: "color: var(--text-secondary); margin: 0;", "Find youth prospects and first-team targets. Scouting costs time, not money — reports sharpen every week a prospect stays on your radar." }
                }
                button { class: "primary-action", onclick: move |_| g.generate_scout_reports(), "Send Scouts Out" }
            }
            ScoutMissions {}
            if items(&reports).is_empty() {
                div { class: "card",
                    h3 { "No Active Reports" }
                    p { style: "color: var(--text-secondary); line-height: 1.6;", "Send your scouts out to start tracking a fresh batch of players. Leave them on this list — accuracy improves with time, for free." }
                }
            } else {
                table {
                    thead { tr { th { "Player" } th { "Pos" } th { "Age" } th { "Grade" } th { "Potential" } th { "Price" } th { "Accuracy" } th { "Action" } } }
                    tbody {
                        for player in items(&reports).iter().cloned() {
                            {
                                let a = accuracy(get(&player, "watched"), level);
                                let id = get(&player, "id").clone();
                                let listed = shortlisted.iter().any(|x| jsv::same(x, &id));
                                let (id1, id2, open) = (id.clone(), id.clone(), player.clone());
                                rsx! {
                                    tr { key: "{to_str(&id)}", style: "cursor: pointer;", onclick: move |_| g.selected_player.set(open.clone()),
                                        td { div { style: "display: flex; align-items: center; gap: 10px;", Face { seed: seed_of(&player), age: age_of(&player), size: 28.0, title: to_str(get(&player, "name")) } strong { "{to_str(get(&player, \"name\"))}" } } }
                                        td { span { class: "{super::common::pos_badge(&player)}", "{display_position(&player)}" } }
                                        td { "{to_str(get(&player, \"age\"))}" }
                                        td { "{scouted(get(&player, \"scoutGrade\"), a)}" }
                                        td { "{scouted(get(&player, \"potential\"), a)}" }
                                        td { "{usd(num(get(&player, \"askingPrice\")))}" }
                                        td { span { style: "color: {accuracy_color(a)}; font-weight: 600; font-size: 0.75rem;", "{engine::scouting::native::accuracy_tier(a)} ({ns(a)}%)" } }
                                        td { onclick: move |e| e.stop_propagation(),
                                            div { style: "display: flex; gap: 6px;",
                                                button { class: "table-action", disabled: listed, onclick: move |_| g.add_scout_target(&id1), if listed { "Shortlisted" } else { "Shortlist" } }
                                                button { class: "table-action", title: "Say no — stop tracking this player", onclick: move |_| g.dismiss_scouted_player(&id2), "Say No" }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
            h3 { style: "margin: 40px 0 12px;", "Academy Recruitment Targets" }
            p { style: "color: var(--text-secondary); margin: 0 0 16px; font-size: 0.85rem;", "Prospects your academy is chasing (see Recruitment to act on them). Their hidden attributes reveal the same way — free, just watched over time." }
            if targets.is_empty() {
                div { class: "card", p { style: "color: var(--text-secondary); margin: 0;", "No active academy recruitment targets. Scout external talent from the Recruitment screen to begin." } }
            } else {
                table {
                    thead { tr { th { "Player" } th { "Pos" } th { "Age" } th { "Current Club" } th { "Rating / Potential" } th { "Scouting" } } }
                    tbody {
                        for target in targets.iter().cloned() {
                            {
                                let player = get(&target, "player").clone();
                                let level = nn(get(&player, "scoutedLevel"), 0.0);
                                let rating = estimate(get(&player, "skill"), level).0;
                                let potential = estimate(nn_v(get(&player, "dynamicPotential"), get(&player, "potential")), level).0;
                                let label = REVEAL_LABELS.get(level as usize).copied().filter(|_| level >= 0.0 && level.fract() == 0.0).unwrap_or(REVEAL_LABELS[0]);
                                let watched = get(&target, "watched");
                                let watched = if truthy(watched) { to_str(watched) } else { "0".into() };
                                let mut open = jsv::spread(&player);
                                open.insert("watched", get(&target, "watched").clone());
                                open.insert("isExternalRecruit", json!(true));
                                let open = Value::from(open);
                                rsx! {
                                    tr { key: "{to_str(get(&player, \"id\"))}", style: "cursor: pointer;", onclick: move |_| g.selected_player.set(open.clone()),
                                        td { div { style: "display: flex; align-items: center; gap: 10px;", Face { seed: seed_of(&player), age: age_of(&player), size: 28.0, title: to_str(get(&player, "name")) } strong { "{to_str(get(&player, \"name\"))}" } } }
                                        td { span { class: "{super::common::pos_badge(&player)}", "{display_position(&player)}" } }
                                        td { "{to_str(get(&player, \"age\"))}" }
                                        td { "{to_str(get(&target, \"currentClub\"))}" }
                                        td { "{rating} / {potential}" }
                                        td { style: "font-size: 0.75rem;", "{label} (watched {watched}w)" }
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

const ACCURACY_FILTERS: [(&str, &str, f64); 4] = [
    ("any", "Any accuracy", 0.0),
    ("rough", "Rough or better", 0.0),
    ("good", "Good or better", 50.0),
    ("excellent", "Excellent only", 85.0),
];

#[component]
fn ShortlistRow(player: Value, balance: f64, window_open: bool, level: f64) -> Element {
    let mut g = use_context::<Game>();
    let asking = num(get(&player, "askingPrice"));
    let mut bid = use_signal(move || asking);
    let a = accuracy(get(&player, "watched"), level);
    let goal = get(&player, "careerGoal");
    let goal = if truthy(goal) {
        to_str(goal)
    } else {
        "—".into()
    };
    let id = get(&player, "id").clone();
    let (id1, id2, open) = (id.clone(), id.clone(), player.clone());
    let current = bid.cloned();
    rsx! {
        tr { style: "cursor: pointer;", onclick: move |_| g.selected_player.set(open.clone()),
            td {
                div { style: "display: flex; align-items: center; gap: 10px;",
                    Face { seed: seed_of(&player), age: age_of(&player), size: 30.0, title: to_str(get(&player, "name")) }
                    div {
                        strong { "{to_str(get(&player, \"name\"))}" }
                        div { style: "font-size: 0.72rem; color: var(--text-secondary);", "Career goal: {goal}" }
                    }
                }
            }
            td { span { class: "{super::common::pos_badge(&player)}", "{display_position(&player)}" } }
            td { "{to_str(get(&player, \"age\"))}" }
            td { "{scouted(get(&player, \"skill\"), a)}" }
            td { "{scouted(get(&player, \"potential\"), a)}" }
            td { "{js::money(asking)}" }
            td { span { style: "color: {accuracy_color(a)}; font-weight: 600; font-size: 0.75rem;", "{engine::scouting::native::accuracy_tier(a)} ({ns(a)}%)" } }
            td { onclick: move |e| e.stop_propagation(),
                div { style: "display: flex; gap: 8px; align-items: center;",
                    input { class: "text-input", style: "width: 110px; padding: 6px 10px;", r#type: "number", value: "{ns(current)}", oninput: move |e| bid.set(number_or_nan(&e.value())) }
                    button { class: "table-action", disabled: !window_open || balance < current, onclick: move |_| g.bid_on_target(&id1, bid.cloned()),
                        if !window_open { "Window closed" } else if balance < current { "No funds" } else { "Bid" }
                    }
                    button { class: "table-action", title: "Say no — remove from shortlist", onclick: move |_| g.dismiss_scouted_player(&id2), "Say No" }
                }
            }
        }
    }
}

/// `Number(text)`.
fn number_or_nan(text: &str) -> f64 {
    num(&Value::from(text))
}

#[component]
pub fn Shortlist() -> Element {
    let g = use_context::<Game>();
    let mut max_price = use_signal(String::new);
    let mut max_age = use_signal(String::new);
    let mut position = use_signal(|| "all".to_string());
    let mut accuracy_filter = use_signal(|| "any".to_string());
    let targets = g.transfer_targets.read().clone();
    let balance = num(get(&g.club.read(), "balance"));
    let week = g.week.cloned();
    let level = g.reveal_level();
    let window_open = engine::constants::native::transfer_window_open(week);
    let mut positions: Vec<String> = Vec::new();
    for p in items(&targets) {
        let pos = to_str(get(p, "position"));
        if !positions.contains(&pos) {
            positions.push(pos);
        }
    }
    positions.sort();
    let min_accuracy = ACCURACY_FILTERS
        .iter()
        .find(|f| f.0 == accuracy_filter.read().as_str())
        .map_or(0.0, |f| f.2);
    let (price, age, pos) = (
        max_price.read().clone(),
        max_age.read().clone(),
        position.read().clone(),
    );
    let filtered: Vec<Value> = items(&targets)
        .iter()
        .filter(|p| {
            if !price.is_empty() && num(get(p, "askingPrice")) > number_or_nan(&price) {
                return false;
            }
            if !age.is_empty() && num(get(p, "age")) > number_or_nan(&age) {
                return false;
            }
            if pos != "all" && get(p, "position") != pos.as_str() {
                return false;
            }
            accuracy(get(p, "watched"), level) >= min_accuracy
        })
        .cloned()
        .collect();
    let any_filter =
        !price.is_empty() || !age.is_empty() || pos != "all" || *accuracy_filter.read() != "any";
    rsx! {
        div {
            div { style: "margin-bottom: 24px;",
                h2 { style: "margin-bottom: 8px;", "Shortlist" }
                p { style: "color: var(--text-secondary); margin: 0;", "Every player you've shortlisted from Scouting, in one place. Filter to find who you're looking for, then negotiate a bid." }
            }
            div { class: "card", style: "margin-bottom: 24px; display: flex; gap: 16px; flex-wrap: wrap; align-items: flex-end;",
                label { style: "font-size: 0.75rem; color: var(--text-secondary);",
                    "Max price"
                    input { class: "text-input", style: "display: block; width: 140px; margin-top: 4px;", r#type: "number", placeholder: "Any", value: "{price}", oninput: move |e| max_price.set(e.value()) }
                }
                label { style: "font-size: 0.75rem; color: var(--text-secondary);",
                    "Max age"
                    input { class: "text-input", style: "display: block; width: 100px; margin-top: 4px;", r#type: "number", placeholder: "Any", value: "{age}", oninput: move |e| max_age.set(e.value()) }
                }
                label { style: "font-size: 0.75rem; color: var(--text-secondary);",
                    "Position"
                    select { class: "text-input", style: "display: block; margin-top: 4px;", value: "{pos}", onchange: move |e| position.set(e.value()),
                        option { value: "all", selected: pos == "all", "Any position" }
                        for p in positions.iter() { option { key: "{p}", value: "{p}", selected: pos == *p, "{p}" } }
                    }
                }
                label { style: "font-size: 0.75rem; color: var(--text-secondary);",
                    "Scouting accuracy"
                    select { class: "text-input", style: "display: block; margin-top: 4px;", value: "{accuracy_filter}", onchange: move |e| accuracy_filter.set(e.value()),
                        for (id, label, _) in ACCURACY_FILTERS { option { key: "{id}", value: "{id}", selected: *accuracy_filter.read() == id, "{label}" } }
                    }
                }
                if any_filter {
                    button { class: "table-action", onclick: move |_| { max_price.set(String::new()); max_age.set(String::new()); position.set("all".into()); accuracy_filter.set("any".into()); }, "Clear filters" }
                }
            }
            if items(&targets).is_empty() {
                div { class: "card", p { style: "color: var(--text-secondary); margin: 0;", "Shortlist players from Scouting first. Bids near asking price get accepted; lowballs get countered or rejected. The player must also agree personal terms." } }
            } else if filtered.is_empty() {
                div { class: "card", p { style: "color: var(--text-secondary); margin: 0;", "No shortlisted players match these filters." } }
            } else {
                table {
                    thead { tr { th { "Target" } th { "Pos" } th { "Age" } th { "Rating" } th { "Potential" } th { "Asking" } th { "Accuracy" } th { "Your Bid" } } }
                    tbody {
                        for p in filtered.iter().cloned() {
                            ShortlistRow { key: "{to_str(get(&p, \"id\"))}", player: p, balance, window_open, level }
                        }
                    }
                }
            }
        }
    }
}
