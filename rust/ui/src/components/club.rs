//! `Contracts.jsx`, `Facilities.jsx` and `Settings.jsx`.

use dioxus::prelude::*;
use engine::constants::{ACADEMY_LEVELS, DIFFICULTIES};
use jsv::{Value, get, items, json, nn, num, path, to_str, truthy};

use super::common::{display_position, ns};
use super::{Face, age_of, seed_of};
use crate::js::{self, iff, j, s};
use crate::state::Game;

fn wage_demand(player: &Value, club: &Value) -> f64 {
    engine::player::native::wage_demand(player, jsv::or(get(club, "prestige"), 50.0))
}

#[component]
fn ContractRow(player: Value, is_academy: bool) -> Element {
    let mut g = use_context::<Game>();
    let club = g.club.read().clone();
    let demand = wage_demand(&player, &club);
    let mut wage = use_signal(move || demand);
    let mut years = use_signal(|| 3.0);
    let scholar = path(&player, &["contract", "type"]) != "professional";
    let u17 = num(&j(engine::constants::age_group_min_age(s(&json!("U17")))));
    let can_go_pro = scholar && num(get(&player, "age")) >= u17;
    let agent = get(&player, "agent");
    let agent = if truthy(agent) {
        format!("Agent: {}", to_str(get(agent, "name")))
    } else {
        "No agent".into()
    };
    let years_left = nn(path(&player, &["contract", "years"]), 3.0);
    let id = get(&player, "id").clone();
    let open = player.clone();
    rsx! {
        tr {
            td {
                div { style: "display: flex; align-items: center; gap: 10px;",
                    Face { seed: seed_of(&player), age: age_of(&player), size: 30.0, title: to_str(get(&player, "name")) }
                    div {
                        div { style: "font-weight: 600; cursor: pointer;", onclick: move |_| g.selected_player.set(open.clone()), "{to_str(get(&player, \"name\"))}" }
                        div { style: "font-size: 0.72rem; color: var(--text-secondary);", "{agent} • Goal: {to_str(get(&player, \"careerGoal\"))}" }
                    }
                }
            }
            td { span { class: "{super::common::pos_badge(&player)}", "{display_position(&player)}" } }
            td { "{to_str(get(&player, \"age\"))}" }
            td {
                if scholar { span { style: "color: var(--paper); font-size: 0.75rem; font-weight: 600;", "Scholarship" } } else { "{js::money(num(path(&player, &[\"contract\", \"wage\"])))}/w" }
                div { style: "font-size: 0.72rem; color: {iff(years_left <= 1.0, \"var(--danger-color)\", \"var(--text-secondary)\")};", "{ns(nn(path(&player, &[\"contract\", \"years\"]), 0.0))}y left" }
            }
            td { style: "font-size: 0.8rem;", "{js::money(demand)}/w" }
            td {
                if can_go_pro || !scholar {
                    div { style: "display: flex; gap: 8px; align-items: center; flex-wrap: wrap;",
                        input { class: "text-input", style: "width: 110px; padding: 6px 10px;", r#type: "number", value: "{ns(wage.cloned())}", oninput: move |e| wage.set(num(&Value::from(e.value()))) }
                        select { class: "text-input", style: "width: 70px; padding: 6px;", value: "{ns(years.cloned())}", onchange: move |e| years.set(num(&Value::from(e.value()))),
                            for y in 1..=5 { option { key: "{y}", value: "{y}", selected: years.cloned() == f64::from(y), "{y}y" } }
                        }
                        button { class: "table-action", onclick: move |_| g.offer_contract(&id, wage.cloned(), years.cloned(), is_academy), if scholar { "Offer Pro Deal" } else { "Renew" } }
                    }
                } else {
                    span { style: "font-size: 0.75rem; color: var(--text-secondary);", "Pro contract at 17" }
                }
            }
        }
    }
}

fn sorted(list: &Value, key: impl Fn(&Value, &Value) -> f64) -> Vec<Value> {
    let mut out = items(list).to_vec();
    crate::js::sort_by(&mut out, |a, b| {
        key(a, b)
            .partial_cmp(&0.0)
            .unwrap_or(std::cmp::Ordering::Equal)
    });
    out
}

#[component]
pub fn Contracts() -> Element {
    let g = use_context::<Game>();
    let club = g.club.read().clone();
    let message = g.contract_message.read().clone();
    let expiring = items(get(&club, "squad"))
        .iter()
        .filter(|p| nn(path(p, &["contract", "years"]), 3.0) <= 1.0)
        .count();
    let years = |p: &Value| nn(path(p, &["contract", "years"]), 0.0);
    let squad = sorted(get(&club, "squad"), |a, b| years(a) - years(b));
    let academy = sorted(get(&club, "academy"), |a, b| {
        num(get(b, "age")) - num(get(a, "age"))
    });
    rsx! {
        div {
            h2 { style: "margin-bottom: 8px;", "Contracts" }
            p { style: "color: var(--text-secondary); margin-bottom: 16px;",
                "Wage demands reflect personality, agents, career goals, and your prestige. Aggressive agents may block renewals."
                if expiring > 0 { strong { style: "color: var(--danger-color);", " {expiring} senior contract{iff(expiring == 1, \"\", \"s\")} {iff(expiring == 1, \"expires\", \"expire\")} this season." } }
            }
            if !message.is_empty() { p { style: "color: var(--paper); font-weight: 600; margin-bottom: 16px;", "{message}" } }
            h3 { style: "margin-bottom: 12px;", "First Team" }
            table { style: "margin-bottom: 40px;",
                thead { tr { th { "Player" } th { "Pos" } th { "Age" } th { "Current" } th { "Demand" } th { "Offer" } } }
                tbody { for p in squad.iter().cloned() { ContractRow { key: "{to_str(get(&p, \"id\"))}", player: p, is_academy: false } } }
            }
            h3 { style: "margin-bottom: 12px;", "Academy (scholarships → professional deals)" }
            table {
                thead { tr { th { "Player" } th { "Pos" } th { "Age" } th { "Current" } th { "Demand" } th { "Offer" } } }
                tbody { for p in academy.iter().cloned() { ContractRow { key: "{to_str(get(&p, \"id\"))}", player: p, is_academy: true } } }
            }
        }
    }
}

fn facility_label(key: &str) -> &'static str {
    match key {
        "trainingGround" => "Training Ground",
        "youthCampus" => "Youth Campus",
        "medicalCenter" => "Medical Center",
        "dataHub" => "Data Hub",
        _ => "",
    }
}

fn facility_description(key: &str) -> &'static str {
    match key {
        "trainingGround" => "Improves senior player growth.",
        "youthCampus" => "Raises the quality of academy development.",
        "medicalCenter" => "Supports fitness and availability.",
        "dataHub" => "Improves scouting and analysis quality.",
        _ => "",
    }
}

fn max_strands(level: f64) -> f64 {
    num(&j(engine::constants::max_dna_strands(Some(level))))
}

#[component]
pub fn Facilities() -> Element {
    let mut g = use_context::<Game>();
    let club = g.club.read().clone();
    let world = g.world.read().clone();
    let balance = num(get(&club, "balance"));
    let cost_multiplier = if truthy(path(&club, &["hardcoreRules", "expensiveFacilityUpgrades"])) {
        150_000.0
    } else {
        75_000.0
    };
    let level = jsv::or(get(&club, "academyLevel"), 1.0);
    let levels = items(&ACADEMY_LEVELS);
    let current = levels
        .get((level - 1.0) as usize)
        .cloned()
        .unwrap_or(Value::Undefined);
    let next = levels
        .get(level as usize)
        .cloned()
        .filter(|_| level >= 0.0 && level.fract() == 0.0);
    let slots = max_strands(level);
    let next_slots = next
        .as_ref()
        .map_or(slots, |n| max_strands(num(get(n, "level"))));
    let academy_upgrade = get(&world, "academyUpgrade").clone();
    let facility_upgrade = get(&world, "facilityUpgrade").clone();
    let unlock_note = if next.is_some() && next_slots > slots {
        format!(" - next level unlocks {}", ns(next_slots))
    } else {
        String::new()
    };
    rsx! {
        div {
            h2 { "Club Facilities" }
            div { class: "card", style: "margin-bottom: 32px; border-color: var(--rule-strong);",
                div { style: "display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 16px;",
                    div {
                        h3 { style: "margin: 0;", "Academy Infrastructure — Level {ns(level)}: {to_str(get(&current, \"name\"))}" }
                        p { style: "color: var(--text-secondary); margin: 8px 0 0; font-size: 0.85rem;", "Current unlocks: {to_str(get(&current, \"unlocks\"))}" }
                        p { style: "color: var(--text-secondary); margin: 4px 0 0; font-size: 0.85rem;",
                            "Academy DNA capacity: " strong { style: "color: var(--text-color);", "{ns(slots)}" } " active strand{iff(slots == 1.0, \"\", \"s\")}{unlock_note}"
                        }
                        if let Some(n) = &next {
                            p { style: "color: var(--text-secondary); margin: 4px 0 0; font-size: 0.85rem;",
                                "Next: " strong { style: "color: var(--text-color);", "{to_str(get(n, \"name\"))}" }
                                " — unlocks {to_str(get(n, \"unlocks\"))} ({js::money(num(get(n, \"cost\")))}, {to_str(get(n, \"upgradeWeeks\"))} weeks of construction)"
                            }
                        }
                    }
                    if truthy(&academy_upgrade) {
                        span { style: "color: var(--paper); font-weight: 600;", "Upgrading — {to_str(get(&academy_upgrade, \"weeksLeft\"))} week{js::sfx(num(get(&academy_upgrade, \"weeksLeft\")))} left" }
                    } else if let Some(n) = &next {
                        {
                            let cost = num(get(n, "cost"));
                            rsx! {
                                button { class: "primary-action", disabled: balance < cost, onclick: move |_| g.upgrade_academy(),
                                    if balance < cost { "Need {js::money(cost)}" } else { "Begin Upgrade — {js::money(cost)}" }
                                }
                            }
                        }
                    } else {
                        span { style: "color: var(--success-color); font-weight: 600;", "Global Talent Centre — maxed" }
                    }
                }
                div { class: "progress-bar", style: "margin-top: 20px;", div { class: "progress-fill", style: "width: {ns(level / 5.0 * 100.0)}%;" } }
            }
            div { class: "grid-container",
                for (key, value) in get(&club, "facilities").as_object().into_iter().flat_map(|o| o.iter()).map(|(k, v)| (k.to_string(), num(v))) {
                    {
                        let cost = value * cost_multiplier;
                        let maxed = value >= 5.0;
                        let active = get(&facility_upgrade, "facilityKey") == key.as_str();
                        let weeks = engine::club_systems::native::facility_upgrade_weeks(&Value::from(key.clone()), &jsv::number(value + 1.0));
                        let busy = truthy(&facility_upgrade);
                        let k = key.clone();
                        rsx! {
                            div { class: "card", key: "{key}",
                                h3 { "{facility_label(&key)}" }
                                p { class: "stat-value", "Level {ns(value)}" }
                                p { style: "color: var(--text-secondary); min-height: 40px;", "{facility_description(&key)}" }
                                if !maxed && !active { p { style: "color: var(--text-secondary); font-size: 0.78rem;", "{ns(weeks)} weeks of construction" } }
                                if active { p { style: "color: var(--paper); font-weight: 600;", "{to_str(get(&facility_upgrade, \"weeksLeft\"))} week{js::sfx(num(get(&facility_upgrade, \"weeksLeft\")))} remaining" } }
                                div { class: "progress-bar", style: "margin: 20px 0;", div { class: "progress-fill", style: "width: {ns(value * 20.0)}%;" } }
                                button { class: "table-action", disabled: maxed || balance < cost || busy, onclick: move |_| g.upgrade_facility(&k),
                                    if maxed { "Max Level" } else if active { "Construction underway" } else { "Upgrade {js::money(cost)}" }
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
pub fn Settings() -> Element {
    let mut g = use_context::<Game>();
    let club_name = to_str(get(&g.club.read(), "name"));
    let mut draft = use_signal(move || club_name);
    let mode = to_str(get(&g.club.read(), "gameMode"));
    let settings = g.settings.read().clone();
    let difficulty = get(&DIFFICULTIES, &to_str(get(&g.world.read(), "difficulty"))).clone();
    let mode_label = match mode.as_str() {
        "coach" => "Coach Mode",
        "founder" => "Founder Mode",
        "manager" => "Manager Mode",
        _ => "Dynasty Mode",
    };
    let name = get(&difficulty, "name");
    let name = if truthy(name) {
        to_str(name)
    } else {
        "Academy Director".into()
    };
    let description = get(&difficulty, "description");
    let description = if truthy(description) {
        to_str(description)
    } else {
        String::new()
    };
    let mut toggle = move |key: &'static str| {
        g.settings.with_mut(|s| {
            let v = !truthy(get(s, key));
            jsv::set(s, key, Value::Bool(v));
        })
    };
    rsx! {
        div {
            h2 { "Settings" }
            div { class: "card", style: "max-width: 720px; margin-bottom: 24px;",
                h3 { "Club Identity" }
                div { style: "display: flex; gap: 12px; flex-wrap: wrap;",
                    input { class: "text-input", value: "{draft}", oninput: move |e| draft.set(e.value()) }
                    button { class: "primary-action", onclick: move |_| g.update_club_name(&draft.read()), "Save Name" }
                }
            }
            div { class: "card", style: "max-width: 720px; margin-bottom: 24px;",
                h3 { "Save Mode" }
                div { class: "control-row",
                    span { "{mode_label}" }
                    if truthy(get(&settings, "hardcoreRules")) { strong { style: "color: var(--danger-color);", "Hardcore Rules" } }
                }
                div { class: "control-row", style: "margin-bottom: 0;", span { "Difficulty" } strong { "{name}" } }
                p { style: "color: var(--text-secondary); font-size: 0.8rem; margin: 12px 0 0;", "{description} Difficulty is fixed when a save is created." }
            }
            div { class: "card", style: "max-width: 720px;",
                h3 { "Game Options" }
                for (key, label) in [("autoAdvanceAfterMatch", "Auto advance after matchday simulation"), ("youthFocus", "Youth-first board policy"), ("compactTables", "Compact data tables")] {
                    label { class: "toggle-row",
                        span { "{label}" }
                        input { r#type: "checkbox", checked: truthy(get(&settings, key)), onchange: move |_| toggle(key) }
                    }
                }
            }
        }
    }
}
