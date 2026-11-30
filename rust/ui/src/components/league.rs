//! `League.jsx`: standings computed from the schedule, and fixtures week by week.

use dioxus::prelude::*;
use jsv::{Value, get, items, num, same, to_str, truthy};

use super::PointsRace;
use super::common::ns;
use crate::js::iff;
use crate::state::Game;

const FALLBACK_TEAMS: [&str; 18] = [
    "Dynasty FC",
    "United FC",
    "City United",
    "Town Rovers",
    "Athletic Park",
    "Empire FC",
    "Westside FC",
    "North End",
    "Southside Albion",
    "Eastgate United",
    "Forest Green",
    "Coastal FC",
    "Riverside Ath",
    "Valley Rovers",
    "Summit City",
    "Metro FC",
    "Crown Rovers",
    "Apex United",
];

#[derive(Clone, Default)]
struct Standing {
    name: String,
    played: f64,
    won: f64,
    drawn: f64,
    lost: f64,
    goals_for: f64,
    goals_against: f64,
    points: f64,
}

fn standings(schedule: &Value) -> Vec<Standing> {
    let mut teams: Vec<String> = Vec::new();
    if items(schedule).is_empty() {
        teams = FALLBACK_TEAMS.iter().map(|t| t.to_string()).collect();
    } else {
        for w in items(schedule) {
            for m in items(get(w, "matches")) {
                for side in ["home", "away"] {
                    let t = to_str(get(m, side));
                    if !teams.contains(&t) {
                        teams.push(t);
                    }
                }
            }
        }
    }
    let mut table: Vec<Standing> = teams
        .into_iter()
        .map(|name| Standing {
            name,
            ..Standing::default()
        })
        .collect();
    for w in items(schedule) {
        for m in items(get(w, "matches")) {
            if !truthy(get(m, "played")) {
                continue;
            }
            let (Some(h), Some(a)) = (
                table.iter().position(|r| r.name == to_str(get(m, "home"))),
                table.iter().position(|r| r.name == to_str(get(m, "away"))),
            ) else {
                continue;
            };
            let (hg, ag) = (num(get(m, "homeGoals")), num(get(m, "awayGoals")));
            table[h].played += 1.0;
            table[a].played += 1.0;
            table[h].goals_for += hg;
            table[h].goals_against += ag;
            table[a].goals_for += ag;
            table[a].goals_against += hg;
            if hg > ag {
                table[h].won += 1.0;
                table[h].points += 3.0;
                table[a].lost += 1.0;
            } else if hg < ag {
                table[a].won += 1.0;
                table[a].points += 3.0;
                table[h].lost += 1.0;
            } else {
                table[h].drawn += 1.0;
                table[h].points += 1.0;
                table[a].drawn += 1.0;
                table[a].points += 1.0;
            }
        }
    }
    crate::js::sort_by(&mut table, |a, b| {
        let d = if b.points != a.points {
            b.points - a.points
        } else if (b.goals_for - b.goals_against) != (a.goals_for - a.goals_against) {
            (b.goals_for - b.goals_against) - (a.goals_for - a.goals_against)
        } else {
            b.goals_for - a.goals_for
        };
        d.partial_cmp(&0.0).unwrap_or(std::cmp::Ordering::Equal)
    });
    table
}

#[component]
pub fn League() -> Element {
    let g = use_context::<Game>();
    let current = g.week.cloned();
    let mut selected = use_signal(move || {
        if current == 0.0 || current.is_nan() {
            1.0
        } else {
            current
        }
    });
    let schedule = g.schedule.read().clone();
    let club_name = get(&g.club.read(), "name").clone();
    let tier = num(get(&g.world.read(), "playerTier"));
    let league_name = items(&engine::constants::LEAGUE_TIERS)
        .get((tier - 1.0) as usize)
        .map(|t| get(t, "name").clone())
        .unwrap_or(Value::Undefined);
    let first = items(&schedule)
        .first()
        .map(|w| get(w, "leagueName").clone())
        .unwrap_or(Value::Undefined);
    let active = if truthy(&league_name) {
        to_str(&league_name)
    } else if truthy(&first) {
        to_str(&first)
    } else {
        "League Championship".into()
    };
    let mut table = standings(&schedule);
    // A points deduction this season (Phase I).
    let deduction = get(&g.world.read(), "pointsDeduction").clone();
    if truthy(&deduction) && num(get(&deduction, "season")) == g.season.cloned() {
        let ours = to_str(&club_name);
        for r in table.iter_mut().filter(|r| r.name == ours) {
            r.points -= num(get(&deduction, "points"));
        }
        crate::js::sort_by(&mut table, |a, b| {
            b.points
                .partial_cmp(&a.points)
                .unwrap_or(std::cmp::Ordering::Equal)
                .then(
                    (b.goals_for - b.goals_against)
                        .partial_cmp(&(a.goals_for - a.goals_against))
                        .unwrap_or(std::cmp::Ordering::Equal),
                )
        });
    }
    let week = selected.cloned();
    let week_data = items(&schedule)
        .iter()
        .find(|w| num(get(w, "week")) == week)
        .cloned();
    let name = to_str(&club_name);
    rsx! {
        div { style: "display: flex; flex-direction: column; gap: 32px;",
            div { style: "display: flex; justify-content: space-between; align-items: center;",
                h2 { "{active}" }
                div { style: "display: flex; gap: 8px; align-items: center;",
                    button { class: "table-action", disabled: week == 1.0, onclick: move |_| { let w = selected.cloned(); selected.set(jsv::max(1.0, w - 1.0)); }, "◀" }
                    span { style: "font-weight: 600; min-width: 100px; text-align: center;", "Week {ns(week)} / 34" }
                    button { class: "table-action", disabled: week == 34.0, onclick: move |_| { let w = selected.cloned(); selected.set(jsv::min(34.0, w + 1.0)); }, "▶" }
                }
            }
            PointsRace { schedule: schedule.clone(), club_name: name.clone() }
            div { style: "display: grid; grid-template-columns: 1.6fr 1fr; gap: 32px;",
                div { class: "card", style: "padding: 0px; overflow: hidden;",
                    div { style: "padding: 24px 24px 16px;", h3 { style: "margin: 0; color: var(--text-color); font-size: 1rem; font-weight: 600;", "Standings" } }
                    table { style: "border: none; border-radius: 0;",
                        thead {
                            tr {
                                th { style: "width: 60px; text-align: center;", "Pos" }
                                th { "Team" }
                                for h in ["P", "W", "D", "L", "GD"] { th { style: "text-align: center;", "{h}" } }
                                th { style: "text-align: center; color: var(--paper);", "Pts" }
                            }
                        }
                        tbody {
                            for (i, row) in table.iter().cloned().enumerate() {
                                {
                                    let user = row.name == name;
                                    let gd = row.goals_for - row.goals_against;
                                    let gd_color = if gd > 0.0 { "var(--success-color)" } else if gd < 0.0 { "var(--danger-color)" } else { "var(--text-secondary)" };
                                    let gd_text = if gd > 0.0 { format!("+{}", ns(gd)) } else { ns(gd) };
                                    rsx! {
                                        tr { key: "{row.name}", style: "background: {iff(user, \"rgba(255, 255, 255, 0.08)\", \"transparent\")}; font-weight: {iff(user, \"700\", \"normal\")};",
                                            td { style: "text-align: center; color: {iff(user, \"var(--accent-color)\", \"var(--text-secondary)\")};", "{i + 1}" }
                                            td { style: "color: {iff(user, \"var(--accent-color)\", \"var(--text-color)\")};",
                                                "{row.name}"
                                                if user { span { class: "kicker", style: "margin-left: 8px; color: var(--spot-bright);", "You" } }
                                            }
                                            td { style: "text-align: center;", "{ns(row.played)}" }
                                            td { style: "text-align: center;", "{ns(row.won)}" }
                                            td { style: "text-align: center;", "{ns(row.drawn)}" }
                                            td { style: "text-align: center;", "{ns(row.lost)}" }
                                            td { style: "text-align: center; color: {gd_color};", "{gd_text}" }
                                            td { style: "text-align: center; color: var(--paper); font-weight: 600;", "{ns(row.points)}" }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
                div { style: "display: flex; flex-direction: column; gap: 20px;",
                    div { class: "card",
                        h3 { "Week {ns(week)} Fixtures" }
                        div { style: "display: flex; flex-direction: column; gap: 16px; margin-top: 16px;",
                            match week_data.as_ref().filter(|w| truthy(get(w, "matches"))) {
                                Some(w) => rsx! {
                                    for (i, m) in items(get(w, "matches")).iter().cloned().enumerate() {
                                        {
                                            let home_user = same(get(&m, "home"), &club_name);
                                            let away_user = same(get(&m, "away"), &club_name);
                                            let mine = home_user || away_user;
                                            let played = truthy(get(&m, "played"));
                                            let score = if played { format!("{}-{}", to_str(get(&m, "homeGoals")), to_str(get(&m, "awayGoals"))) } else { "vs".into() };
                                            rsx! {
                                                div { key: "{i}", style: "padding: 16px; background: {iff(mine, \"rgba(255, 255, 255, 0.05)\", \"rgba(255, 255, 255, 0.02)\")}; border: {iff(mine, \"1px solid rgba(255, 255, 255, 0.3)\", \"1px solid rgba(255, 255, 255, 0.05)\")}; border-radius: 16px; display: flex; flex-direction: column; gap: 8px;",
                                                    div { style: "display: flex; justify-content: space-between; align-items: center; font-size: 0.9rem;",
                                                        span { style: "color: {iff(home_user, \"var(--accent-color)\", \"var(--text-color)\")}; font-weight: {iff(home_user, \"700\", \"normal\")};", "{to_str(get(&m, \"home\"))}" }
                                                        strong { style: "font-size: 1.1rem; color: {iff(played, \"var(--text-color)\", \"var(--text-secondary)\")};", "{score}" }
                                                        span { style: "color: {iff(away_user, \"var(--accent-color)\", \"var(--text-color)\")}; font-weight: {iff(away_user, \"700\", \"normal\")}; text-align: right;", "{to_str(get(&m, \"away\"))}" }
                                                    }
                                                }
                                            }
                                        }
                                    }
                                },
                                None => rsx! { p { style: "color: var(--text-secondary);", "No matches scheduled." } },
                            }
                        }
                    }
                    div { class: "card", style: "background: rgba(255, 255, 255, 0.01);",
                        h3 { "League Info" }
                        p { style: "margin: 0 0 12px; font-size: 0.85rem; color: var(--text-secondary); line-height: 1.5;", "The {active} consists of 18 clubs playing in a 34-week tournament (double round-robin)." }
                        p { style: "margin: 0 0 12px; font-size: 0.85rem; color: var(--text-secondary); line-height: 1.5;", "The top club at the end of Week 34 is crowned champion. In lower divisions, the top 3 are promoted. In every division except League Two, the bottom 3 are relegated." }
                        p { style: "margin: 0; font-size: 0.85rem; color: var(--text-secondary); line-height: 1.5;", "Premier Division finishes decide Europe: 1st reaches the Champions League, 2nd-3rd reach the Europa League, and 4th-5th reach the Conference League." }
                    }
                }
            }
        }
    }
}
