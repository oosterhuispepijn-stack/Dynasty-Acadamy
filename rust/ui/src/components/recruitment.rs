//! `Recruitment.jsx`: recruitment battles for external talent and anti-poaching protection.

use dioxus::prelude::*;
use engine::recruitment::{PROTECTION_ACTIONS, RECRUIT_ACTIONS};
use jsv::{Value, get, items, json, nn, nn_v, num, path, to_str, truthy};

use super::common::{display_position, estimate, ns};
use super::{Face, Icon, age_of, seed_of};
use crate::js;
use crate::state::Game;

const REVEAL_LABELS: [&str; 4] = ["Unknown", "Glimpsed", "Assessed", "Fully Scouted"];

#[component]
pub fn Recruitment() -> Element {
    let mut g = use_context::<Game>();
    let club = g.club.read().clone();
    let message = g.recruit_message.read().clone();
    let has_mentor = g.has_staff("mentor");
    let unlocked = engine::recruitment::native::can_recruit_externally(&club);
    let elite = engine::recruitment::native::elite_status(&club);
    let discount = if elite { 0.5 } else { 1.0 };
    let balance = num(get(&club, "balance"));
    let targets: Vec<Value> = items(get(&g.world.read(), "recruitmentTargets"))
        .iter()
        .filter(|t| get(t, "status") == "monitoring" || get(t, "status") == "battle")
        .cloned()
        .collect();
    let mut protectables = items(get(&club, "academy")).to_vec();
    crate::js::sort_by(&mut protectables, |a, b| {
        (num(get(b, "potential")) - num(get(a, "potential")))
            .partial_cmp(&0.0)
            .unwrap_or(std::cmp::Ordering::Equal)
    });
    protectables.truncate(8);
    let slots_left = engine::recruitment::native::wonderkid_slots(&club)
        - engine::recruitment::native::wonderkid_count(get(&club, "academy")) as f64;
    let recruit_actions: Vec<(String, Value)> = RECRUIT_ACTIONS
        .as_object()
        .into_iter()
        .flat_map(|o| o.iter())
        .map(|(k, v)| (k.to_string(), v.clone()))
        .collect();
    let protection_actions: Vec<(String, Value)> = PROTECTION_ACTIONS
        .as_object()
        .into_iter()
        .flat_map(|o| o.iter())
        .map(|(k, v)| (k.to_string(), v.clone()))
        .collect();
    rsx! {
        div {
            div { style: "display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;",
                div {
                    h2 { style: "margin-bottom: 8px;", "Recruitment & Poaching" }
                    p { style: "color: var(--text-secondary); margin: 0;",
                        if elite { "Elite Academy Status: 50% cheaper actions, self-applications active." } else { "Win recruitment battles for external talent — and protect your own." }
                    }
                }
                button { class: "primary-action", disabled: !unlocked, onclick: move |_| g.find_recruit_targets(), if unlocked { "Scout External Talent" } else { "Requires Academy Level 3" } }
            }
            if !message.is_empty() { p { style: "color: var(--paper); font-weight: 600; margin-bottom: 16px;", "{message}" } }
            if !unlocked {
                div { class: "card", style: "margin-bottom: 32px;",
                    h3 { "External recruitment locked" }
                    p { style: "color: var(--text-secondary); line-height: 1.6;",
                        "Upgrade your academy to Level 3 (Elite Academy) in the Facilities screen to recruit players from other academies. Your own prospects can still be poached - protect them below."
                    }
                }
            }
            if unlocked {
                div { style: "margin-bottom: 40px;",
                    h3 { style: "margin-bottom: 16px;", "Recruitment Targets" }
                    if targets.is_empty() {
                        div { class: "card", p { style: "color: var(--text-secondary); margin: 0;", "No active targets. Scout external talent to begin." } }
                    }
                    for target in targets.iter().cloned() {
                        {
                            let player = get(&target, "player").clone();
                            let level = nn(get(&player, "scoutedLevel"), 0.0);
                            let rating = estimate(get(&player, "skill"), level).0;
                            let potential = estimate(nn_v(get(&player, "dynamicPotential"), get(&player, "potential")), level).0;
                            let reveal = REVEAL_LABELS.get(level as usize).copied().filter(|_| level >= 0.0 && level.fract() == 0.0).unwrap_or(REVEAL_LABELS[0]);
                            let watched = get(&target, "watched");
                            let watched = if truthy(watched) { to_str(watched) } else { "0".into() };
                            let mut open = jsv::spread(&player);
                            open.insert("watched", get(&target, "watched").clone());
                            open.insert("isExternalRecruit", json!(true));
                            let open = Value::from(open);
                            let rival = get(&target, "rivalBidder");
                            let rival = if truthy(rival) { Some(format!(" • {} interest: {}", to_str(rival), to_str(get(&target, "rivalInterest")))) } else { None };
                            let has_agent = truthy(get(&player, "agent"));
                            let player_id = get(&player, "id").clone();
                            rsx! {
                                div { key: "{to_str(&player_id)}", class: "card", style: "margin-bottom: 16px;",
                                    div { style: "display: flex; justify-content: space-between; flex-wrap: wrap; gap: 12px;",
                                        div {
                                            h3 { style: "margin: 0; display: flex; align-items: center; gap: 10px; flex-wrap: wrap;",
                                                Face { seed: seed_of(&player), age: age_of(&player), size: 36.0, title: to_str(get(&player, "name")) }
                                                span { style: "cursor: pointer;", onclick: move |_| g.selected_player.set(open.clone()), "{to_str(get(&player, \"name\"))}" }
                                                " "
                                                span { class: "{super::common::pos_badge(&player)}", "{display_position(&player)}" }
                                                " "
                                                span { class: "stat-badge", style: "background: rgba(255, 255, 255, 0.05); color: var(--text-secondary);", "{to_str(get(&player, \"age\"))} yrs" }
                                            }
                                            p { style: "color: var(--text-secondary); margin: 8px 0 0; font-size: 0.85rem;",
                                                "Current club: {to_str(get(&target, \"currentClub\"))} • {to_str(get(&target, \"distanceKm\"))}km away • Rating: {rating} • Potential: {potential} • Scouting: {reveal} (watched {watched}w)"
                                                if let Some(text) = rival { strong { style: "color: var(--down);", "{text}" } }
                                            }
                                        }
                                        div { style: "min-width: 180px;",
                                            div { class: "progress-label", span { "Interest" } span { style: "font-weight: 600;", "{to_str(get(&target, \"interest\"))}" } }
                                            div { class: "progress-bar", div { class: "progress-fill", style: "width: {to_str(get(&target, \"interest\"))}%;" } }
                                        }
                                    }
                                    div { style: "display: flex; gap: 10px; flex-wrap: wrap; margin-top: 16px;",
                                        for (action_id, action) in recruit_actions.iter().cloned() {
                                            {
                                                let cost = num(get(&action, "cost")) * discount;
                                                let disabled = (truthy(get(&action, "needsAgent")) && !has_agent) || balance < cost;
                                                let style = if action_id == "offerScholarship" { "background: transparent; border: 1px solid var(--accent-color); color: var(--accent-color);" } else { "" };
                                                let (pid, aid) = (player_id.clone(), Value::from(action_id.clone()));
                                                rsx! {
                                                    button { key: "{action_id}", class: "table-action", disabled, style: "{style}", onclick: move |_| g.recruit_action(&pid, &aid),
                                                        "{to_str(get(&action, \"name\"))} ({js::money(cost)})"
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
            h3 { style: "margin-bottom: 16px;", "Anti-Poaching Protection" }
            p { style: "color: var(--text-secondary); margin-bottom: 16px; font-size: 0.9rem;", "Rival clubs target your best prospects every week. Attachment above ~70 makes a player very hard to poach." }
            table {
                thead { tr { th { "Prospect" } th { "Age" } th { "Potential" } th { "Attachment" } th { "Protection" } th { "Actions" } } }
                tbody {
                    for p in protectables.iter().cloned() {
                        {
                            let attachment = { let a = get(&p, "homegrownAttachment"); if truthy(a) { num(a) } else { 50.0 } };
                            let color = if attachment >= 70.0 { "var(--success-color)" } else if attachment < 45.0 { "var(--danger-color)" } else { "var(--text-color)" };
                            let loyalty = truthy(path(&p, &["protection", "loyaltyProgramme"]));
                            let family = truthy(path(&p, &["protection", "familySupport"]));
                            let mentored = truthy(get(&p, "mentorId"));
                            let promised = !items(get(&p, "promises")).is_empty();
                            let wonderkid = truthy(path(&p, &["protection", "wonderkidStatus"]));
                            let open = p.clone();
                            let pid = get(&p, "id").clone();
                            rsx! {
                                tr { key: "{to_str(&pid)}", style: "cursor: pointer;", onclick: move |_| g.selected_player.set(open.clone()),
                                    td { div { style: "display: flex; align-items: center; gap: 10px;", Face { seed: seed_of(&p), age: age_of(&p), size: 28.0, title: to_str(get(&p, "name")) } strong { "{to_str(get(&p, \"name\"))}" } } }
                                    td { "{to_str(get(&p, \"age\"))}" }
                                    td { "{to_str(get(&p, \"potential\"))}" }
                                    td {
                                        div { style: "display: flex; align-items: center; gap: 10px;",
                                            span { style: "font-weight: 600; color: {color};", "{ns(attachment)}" }
                                            div { class: "progress-bar", style: "flex-grow: 1; height: 6px;", div { class: "progress-fill", style: "width: {ns(attachment)}%;" } }
                                        }
                                    }
                                    td {
                                        div { style: "display: flex; gap: 7px; align-items: center; color: var(--paper-dim);",
                                            if loyalty { Icon { name: "handshake", size: 14.0, title: "Loyalty programme" } }
                                            if family { Icon { name: "squad", size: 14.0, title: "Family support" } }
                                            if mentored { Icon { name: "star", size: 14.0, title: "Mentored" } }
                                            if promised { Icon { name: "contracts", size: 14.0, title: "Promise made" } }
                                            if !loyalty && !family && !mentored && !promised { span { style: "color: var(--paper-faint);", "—" } }
                                        }
                                    }
                                    td { onclick: move |e| e.stop_propagation(),
                                        div { style: "display: flex; gap: 6px; flex-wrap: wrap;",
                                            for (action_id, action) in protection_actions.iter().cloned() {
                                                {
                                                    let cost = num(get(&action, "cost"));
                                                    let is_wonderkid = truthy(get(&action, "wonderkid"));
                                                    let disabled = (truthy(get(&action, "needsMentor")) && !has_mentor) || balance < cost || (is_wonderkid && (wonderkid || slots_left <= 0.0));
                                                    let title = if is_wonderkid {
                                                        if wonderkid { "Already protected".to_string() } else { format!("{} · {} slot{} left", js::money(cost), ns(slots_left), js::sfx(slots_left)) }
                                                    } else if truthy(get(&action, "cost")) {
                                                        js::money(cost)
                                                    } else {
                                                        "Free".into()
                                                    };
                                                    let label = if is_wonderkid && wonderkid { "Protected".to_string() } else { to_str(get(&action, "name")) };
                                                    let (pid, aid) = (pid.clone(), Value::from(action_id.clone()));
                                                    rsx! {
                                                        button { key: "{action_id}", class: "table-action", style: "font-size: 0.68rem; padding: 4px 8px;", disabled, title: "{title}",
                                                            onclick: move |_| g.protection_action(&pid, &aid), "{label}" }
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
    }
}
