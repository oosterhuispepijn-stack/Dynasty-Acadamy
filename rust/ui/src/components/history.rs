//! `Competitions.jsx` (pyramid, cups, Europe) and `Legacy.jsx` (trophies, records, history).

use dioxus::prelude::*;
use engine::constants::{CONTINENTAL, CUPS, LEAGUE_TIERS, PRESTIGE_MILESTONES};
use jsv::{Value, get, items, json, nn_v, num, path, same, to_str, truthy};

use super::common::ns;
use crate::js::{self, iff, j, s};
use crate::state::Game;

fn tier_name(tier: &Value) -> Value {
    let index = num(tier) - 1.0;
    if index < 0.0 || index.fract() != 0.0 {
        return Value::Undefined;
    }
    items(&LEAGUE_TIERS)
        .get(index as usize)
        .map_or(Value::Undefined, |t| get(t, "name").clone())
}

#[component]
fn CupCard(cup: Value, club_name: Value) -> Element {
    let config = get(&CUPS, &to_str(get(&cup, "id"))).clone();
    let winner = get(&cup, "winner");
    let won = same(winner, &club_name);
    let alive = truthy(get(&cup, "playerAlive"));
    let color = if won {
        "var(--success-color)"
    } else if alive {
        "var(--accent-color)"
    } else {
        "var(--danger-color)"
    };
    let status = if won {
        "Won".to_string()
    } else if truthy(winner) {
        format!("Winner: {}", to_str(winner))
    } else if alive {
        "Still in it".into()
    } else {
        "Eliminated".into()
    };
    let weeks = items(get(&config, "weeks"))
        .iter()
        .map(to_str)
        .collect::<Vec<_>>()
        .join(", ");
    let prize: f64 = items(get(&config, "prize")).iter().map(num).sum();
    let results = items(get(&cup, "playerResults")).to_vec();
    rsx! {
        div { class: "card",
            div { style: "display: flex; justify-content: space-between; align-items: baseline;",
                h3 { style: "margin: 0;", "{to_str(get(&cup, \"name\"))}" }
                span { style: "font-weight: 600; color: {color};", "{status}" }
            }
            p { style: "font-size: 0.8rem; color: var(--text-secondary); margin: 8px 0 16px;", "Rounds on weeks {weeks} • Winner's prize path: {js::money(prize)}" }
            if results.is_empty() {
                p { style: "color: var(--text-secondary); margin: 0; font-size: 0.85rem;", "Your first tie has not been played yet. Open Matchday on a cup week to play it, or let it auto-simulate at week end." }
            }
            for (i, tie) in results.iter().enumerate() {
                {
                    let won = truthy(get(tie, "won"));
                    let pens = if truthy(get(tie, "penalties")) { " (p)" } else { "" };
                    rsx! {
                        div { key: "{i}", class: "control-row",
                            span { "{to_str(get(tie, \"round\"))}: {iff(truthy(get(tie, \"home\")), \"vs\", \"at\")} {to_str(get(tie, \"opponent\"))}" }
                            strong { style: "color: {iff(won, \"var(--success-color)\", \"var(--danger-color)\")};", "{to_str(get(tie, \"score\"))}{pens} {iff(won, \"W\", \"L\")}" }
                        }
                    }
                }
            }
        }
    }
}

#[component]
pub fn Competitions() -> Element {
    let g = use_context::<Game>();
    let world = g.world.read().clone();
    let club_name = get(&g.club.read(), "name").clone();
    let tier = get(&world, "playerTier").clone();
    let tier_n = num(&tier);
    let continental = get(&world, "continental").clone();
    let your_tier = tier_name(&tier);
    let your_tier = if truthy(&your_tier) {
        to_str(&your_tier)
    } else {
        "Unknown".into()
    };
    let cups: Vec<Value> = jsv::values(get(&world, "cups")).cloned().collect();
    let europe = if tier_n == 1.0 {
        " A top-5 finish qualifies for Europe."
    } else {
        ""
    };
    rsx! {
        div {
            h2 { style: "margin-bottom: 8px;", "Competitions" }
            p { style: "color: var(--text-secondary); margin-bottom: 24px;",
                "You compete in the {to_str(&tier_name(&tier))} (Tier {to_str(&tier)}). Top 3 go up, bottom 3 go down.{europe}"
            }
            div { style: "display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 24px;",
                div { class: "card", style: "grid-column: 1 / -1;",
                    div { style: "display: flex; justify-content: space-between; gap: 16px; align-items: flex-start; flex-wrap: wrap;",
                        div {
                            h3 { style: "margin: 0;", "League Universe" }
                            p { style: "color: var(--text-secondary); margin: 8px 0 0; font-size: 0.85rem; line-height: 1.5;", "Four-tier pyramid with promotion, relegation, domestic cups, European qualification, prize money, and trophy history." }
                        }
                        span { class: "stat-badge", "Your tier: {your_tier}" }
                    }
                    div { style: "display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 12px; margin-top: 18px;",
                        for t in items(&LEAGUE_TIERS).iter().cloned() {
                            {
                                let mine = num(get(&t, "tier")) == tier_n;
                                let promoted = num(get(&t, "promoted"));
                                let relegated = num(get(&t, "relegated"));
                                let up = if promoted > 0.0 { format!("{} promoted", ns(promoted)) } else { "Top division".into() };
                                let down = if relegated > 0.0 { format!("{} relegated", ns(relegated)) } else { "No relegation below".into() };
                                rsx! {
                                    div { key: "{to_str(get(&t, \"tier\"))}",
                                        style: "border: {iff(mine, \"1px solid var(--accent-color)\", \"1px solid rgba(255, 255, 255, 0.08)\")}; border-radius: 12px; padding: 14px; background: {iff(mine, \"rgba(255, 255, 255, 0.08)\", \"rgba(255, 255, 255, 0.03)\")};",
                                        div { style: "display: flex; justify-content: space-between; gap: 12px; align-items: center;",
                                            strong { "{to_str(get(&t, \"name\"))}" }
                                            span { style: "color: var(--text-secondary); font-size: 0.78rem; font-weight: 600;", "Tier {to_str(get(&t, \"tier\"))}" }
                                        }
                                        p { style: "color: var(--text-secondary); margin: 10px 0 0; font-size: 0.8rem; line-height: 1.5;", "{up} / {down}" }
                                        p { style: "color: var(--text-secondary); margin: 6px 0 0; font-size: 0.8rem;", "1st prize: {js::money(num(get(&t, \"prizeBase\")))}" }
                                    }
                                }
                            }
                        }
                    }
                }
                div { class: "card", style: "grid-column: 1 / -1;",
                    h3 { style: "margin-top: 0;", "Implemented Competition Rules" }
                    div { style: "display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px;",
                        for (title, lines) in [
                            ("Domestic Cups", vec!["National Cup: 32-team knockout bracket.".to_string(), "League Cup: 16-team knockout bracket.".into(), "Prize money is paid per round.".into(), "Your ties can be played from Matchday on cup weeks.".into()]),
                            ("Europe", vec![format!("{}: win the Premier Division.", to_str(path(&CONTINENTAL, &["champions", "name"]))), format!("{}: finish 2nd-3rd.", to_str(path(&CONTINENTAL, &["europa", "name"]))), format!("{}: finish 4th-5th.", to_str(path(&CONTINENTAL, &["conference", "name"]))), "Campaigns have group and knockout stages.".into()]),
                            ("Legacy", vec!["League titles are stored in Legacy.".to_string(), "Domestic cup wins are stored in Legacy.".into(), "European titles are stored in Legacy.".into(), "Season history records position, tier, trophies, and reputation.".into()]),
                            ("Still Missing", vec!["Two-legged cup ties.".to_string(), "Neutral venue selection.".into(), "Expanded cup draws and replays.".into()]),
                        ] {
                            div {
                                strong { "{title}" }
                                ul { style: "color: var(--text-secondary); margin: 8px 0 0; padding-left: 18px; line-height: 1.6;",
                                    for line in lines { li { "{line}" } }
                                }
                            }
                        }
                    }
                }
                for cup in cups.iter().cloned() {
                    CupCard { key: "{to_str(get(&cup, \"id\"))}", cup, club_name: club_name.clone() }
                }
                if truthy(&continental) {
                    {
                        let won = truthy(get(&continental, "winner"));
                        let out = truthy(get(&continental, "eliminated"));
                        let color = if won { "var(--success-color)" } else if out { "var(--danger-color)" } else { "var(--accent-color)" };
                        let status = if won { "Champions" } else if out { "Eliminated" } else if get(&continental, "stage") == "group" { "Group stage" } else { "Knockouts" };
                        rsx! {
                            div { class: "card", style: "border-color: var(--rule-strong);",
                                div { style: "display: flex; justify-content: space-between; align-items: baseline;",
                                    h3 { style: "margin: 0;", "{to_str(get(&continental, \"name\"))}" }
                                    span { style: "font-weight: 600; color: {color};", "{status}" }
                                }
                                p { style: "font-size: 0.8rem; color: var(--text-secondary); margin: 8px 0 16px;", "Winner's prize: {js::money(num(get(&continental, \"prize\")))}" }
                                for (i, r) in items(get(&continental, "groupResults")).iter().enumerate() {
                                    div { key: "g{i}", class: "control-row", span { "Group match {i + 1}" } strong { style: "color: {iff(truthy(get(r, \"won\")), \"var(--success-color)\", \"var(--danger-color)\")};", "{to_str(get(r, \"score\"))}" } }
                                }
                                for (i, r) in items(get(&continental, "knockoutResults")).iter().enumerate() {
                                    div { key: "k{i}", class: "control-row",
                                        span { "{[\"Round of 16\", \"Quarter-Final\", \"Semi-Final\", \"Final\"].get(i).copied().unwrap_or(\"\")}" }
                                        strong { style: "color: {iff(truthy(get(r, \"won\")), \"var(--success-color)\", \"var(--danger-color)\")};", "{to_str(get(r, \"score\"))}" }
                                    }
                                }
                            }
                        }
                    }
                } else {
                    div { class: "card",
                        h3 { "Continental Football" }
                        p { style: "color: var(--text-secondary); line-height: 1.6; margin: 0;",
                            "Not qualified this season. Win the Premier Division for the Champions League, finish 2nd-3rd for the Europa League, or 4th-5th for the Conference League."
                        }
                    }
                }
            }
        }
    }
}

#[component]
pub fn Legacy() -> Element {
    let g = use_context::<Game>();
    let world = g.world.read().clone();
    let club = g.club.read().clone();
    let legacy = get(&world, "legacy").clone();
    let score = engine::legacy::native::score(&legacy, &club);
    let prestige = jsv::or(get(&club, "prestige"), 0.0);
    let milestone = items(&PRESTIGE_MILESTONES)
        .iter()
        .rev()
        .find(|m| prestige >= num(get(m, "at")))
        .cloned();
    let progress = j(engine::objectives::founder_objective_progress(s(&club)));
    let objective = get(&world, "founderObjective").clone();
    let records = get(&legacy, "records").clone();
    let trophies = items(get(&legacy, "trophies")).to_vec();
    let hall = items(get(&legacy, "hallOfFame")).to_vec();
    let ballon = items(get(&legacy, "ballonDorWinners")).to_vec();
    let intakes = items(get(&legacy, "bestIntakes")).to_vec();
    let history: Vec<Value> = items(get(&legacy, "seasonHistory"))
        .iter()
        .rev()
        .cloned()
        .collect();
    let founder_done = truthy(get(&objective, "completed"));
    let founder_text = if founder_done {
        "Complete".to_string()
    } else {
        format!(
            "{}%",
            ns(jsv::round(num(get(&progress, "percentage")) * 100.0))
        )
    };
    rsx! {
        div {
            h2 { style: "margin-bottom: 8px;", "Legacy & History" }
            p { style: "color: var(--text-secondary); margin-bottom: 24px;", "Permanent history across every era of your dynasty. The endgame: build a legacy over 100+ seasons." }
            div { class: "grid-container", style: "margin-bottom: 32px;",
                div { class: "card", h3 { "Legacy Score" } p { class: "stat-value", style: "color: var(--accent-color);", "{js::loc(score)}" } }
                div { class: "card", h3 { "Manager Reputation" } p { class: "stat-value", "{to_str(nn_v(get(&world, \"managerRep\"), &json!(40)))}" } p { style: "font-size: 0.75rem; color: var(--text-secondary);", "The long-term success measure" } }
                div { class: "card", h3 { "Trophies" } p { class: "stat-value", "{trophies.len()}" } }
                div { class: "card",
                    h3 { "Academy Standing" }
                    p { class: "stat-value", "{to_str(get(&club, \"prestige\"))}" }
                    p { style: "font-size: 0.75rem; color: var(--paper);", if let Some(m) = &milestone { "{to_str(get(m, \"label\"))}" } else { "Unknown academy" } }
                }
                if get(&club, "gameMode") == "founder" {
                    div { class: "card",
                        h3 { "Founder Objective" }
                        p { class: "stat-value", style: "color: {iff(founder_done, \"var(--success-color)\", \"var(--accent-color)\")};", "{founder_text}" }
                        p { style: "font-size: 0.75rem; color: var(--text-secondary);", "Win the Champions League with at least 80% homegrown players in the winning XI." }
                    }
                }
            }
            div { style: "display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 24px;",
                div { class: "card",
                    h3 { "Trophy Cabinet" }
                    if trophies.is_empty() { p { style: "color: var(--text-secondary); margin: 0;", "Empty. For now." } }
                    for (i, t) in trophies.iter().enumerate() {
                        div { key: "{i}", class: "control-row", span { "{to_str(get(t, \"name\"))}" } strong { "Season {to_str(get(t, \"season\"))}" } }
                    }
                }
                div { class: "card",
                    h3 { "Hall of Fame" }
                    if hall.is_empty() { p { style: "color: var(--text-secondary); margin: 0;", "Legends are made over decades, not weeks." } }
                    for (i, e) in hall.iter().enumerate() {
                        div { key: "{i}", class: "control-row",
                            span { "{to_str(get(e, \"name\"))} " span { class: "stat-badge", "{to_str(get(e, \"position\"))}" } }
                            span { style: "font-size: 0.75rem; color: var(--text-secondary);", "{to_str(get(e, \"reason\"))}" }
                        }
                    }
                }
                div { class: "card",
                    h3 { "Club Records" }
                    for (label, key) in [("All-time top scorer", "topScorer"), ("Most appearances", "mostAppearances"), ("Most assists", "mostAssists"), ("Most clean sheets", "mostCleanSheets")] {
                        {
                            let record = get(&records, key);
                            let text = if truthy(record) { format!("{} ({})", to_str(get(record, "name")), to_str(get(record, "value"))) } else { "—".into() };
                            rsx! { div { key: "{label}", class: "control-row", span { "{label}" } strong { "{text}" } } }
                        }
                    }
                }
                div { class: "card",
                    h3 { "Ballon d'Or Winners" }
                    if ballon.is_empty() { p { style: "color: var(--text-secondary); margin: 0;", "Produce a 92+ rated superstar and the world will notice." } }
                    for (i, b) in ballon.iter().enumerate() {
                        div { key: "{i}", class: "control-row", span { "{to_str(get(b, \"name\"))}" } strong { "Season {to_str(get(b, \"season\"))}" } }
                    }
                }
                div { class: "card",
                    h3 { "Legendary Intakes" }
                    if intakes.is_empty() { p { style: "color: var(--text-secondary); margin: 0;", "Golden generations appear roughly once a decade." } }
                    for (i, intake) in intakes.iter().enumerate() {
                        div { key: "{i}", style: "margin-bottom: 12px;",
                            strong { "Season {to_str(get(intake, \"season\"))} ({to_str(get(intake, \"classification\"))})" }
                            p { style: "margin: 4px 0 0; font-size: 0.8rem; color: var(--text-secondary);", "{items(get(intake, \"names\")).iter().map(to_str).collect::<Vec<_>>().join(\", \")}" }
                        }
                    }
                }
                div { class: "card",
                    h3 { "Season History" }
                    if history.is_empty() { p { style: "color: var(--text-secondary); margin: 0;", "Your first season is still being written." } }
                    for (i, h) in history.iter().enumerate() {
                        {
                            let position = num(get(h, "position"));
                            let suffix = ["st", "nd", "rd"].get((position - 1.0) as usize).filter(|_| position >= 1.0 && position.fract() == 0.0).copied().unwrap_or("th");
                            let count = items(get(h, "trophies")).len();
                            let trophies = if count > 0 { format!("×{count} trophies") } else { String::new() };
                            rsx! {
                                div { key: "{i}", class: "control-row",
                                    span { "S{to_str(get(h, \"season\"))}: {to_str(&tier_name(get(h, \"tier\")))}, {to_str(get(h, \"position\"))}{suffix}" }
                                    strong { "{trophies} Rep {to_str(get(h, \"managerRep\"))}" }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
