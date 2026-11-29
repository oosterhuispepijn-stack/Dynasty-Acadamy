//! `Matchday.jsx` and `LiveMatch.jsx`: the fixture screen with the last report, and the
//! watchable live match (pause, speed, substitutions, presets, half-time talk).

use dioxus::prelude::*;
use engine::constants::{FORMATIONS, MATCH_PRESETS, PLAYING_STYLES, TEAM_TALKS};
use jsv::{Value, get, items, nn, num, path, same, to_str, truthy};

use super::common::{display_position, ns};
use super::{Face, Icon, MatchEvent, age_of, seed_of};
use crate::js::{self, iff};
use crate::state::Game;

#[component]
fn StatBar(label: String, home: f64, away: f64, #[props(default)] suffix: String) -> Element {
    let total = if home + away == 0.0 || (home + away).is_nan() {
        1.0
    } else {
        home + away
    };
    rsx! {
        div { style: "margin-bottom: 16px;",
            div { style: "display: flex; justify-content: space-between; font-size: 0.8rem; margin-bottom: 6px;",
                strong { "{ns(home)}{suffix}" }
                span { style: "color: var(--text-secondary);", "{label}" }
                strong { "{ns(away)}{suffix}" }
            }
            div { style: "display: flex; height: 6px; border-radius: 3px; overflow: hidden; background: rgba(255, 255, 255, 0.05);",
                div { style: "width: {ns(home / total * 100.0)}%; background: var(--accent-color);" }
                div { style: "width: {ns(away / total * 100.0)}%; background: var(--text-secondary);" }
            }
        }
    }
}

/// The matchday view: the live match while one runs, else the fixture screen.
#[component]
pub fn MatchdayView() -> Element {
    let g = use_context::<Game>();
    if g.live_match.read().is_some() {
        rsx! { LiveMatch {} }
    } else {
        rsx! { Matchday {} }
    }
}

const DAY_NAMES: [&str; 7] = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
];

#[component]
fn Matchday() -> Element {
    let mut g = use_context::<Game>();
    let mut message = use_signal(String::new);
    let club = g.club.read().clone();
    let next = g.current_week_match();
    let (week, day) = (g.week.cloned(), g.day.cloned());
    let schedule = g.player_schedule();
    let played: Vec<Value> = {
        let all: Vec<&Value> = items(&schedule)
            .iter()
            .filter(|m| truthy(get(m, "played")))
            .collect();
        all[all.len().saturating_sub(5)..]
            .iter()
            .rev()
            .map(|m| (*m).clone())
            .collect()
    };
    let already = truthy(get(&next, "played"));
    let match_day = if truthy(&next) {
        num(get(&next, "matchDay"))
    } else {
        6.0
    };
    let ready = truthy(&next) && day >= match_day;
    let days_to = match_day - day;
    let day_name = DAY_NAMES
        .get((match_day - 1.0) as usize)
        .copied()
        .unwrap_or("undefined");
    let date = js::locale_date(
        &js::date_for(week, match_day),
        "en-US",
        &[("weekday", "long"), ("month", "long"), ("day", "numeric")],
    );
    let auto = truthy(get(&g.settings.read(), "autoAdvanceAfterMatch"));
    let report = g.last_match_report.read().clone();
    let title = if truthy(&next) {
        let home = get(&next, "home");
        let away = get(&next, "away");
        format!(
            "{} vs {}",
            if truthy(home) {
                to_str(home)
            } else {
                to_str(get(&club, "name"))
            },
            if truthy(away) {
                to_str(away)
            } else {
                to_str(get(&next, "opponent"))
            }
        )
    } else {
        format!("{} vs Season Complete", to_str(get(&club, "name")))
    };
    let formation = path(&club, &["tactics", "formation"]);
    let formation = if truthy(formation) {
        to_str(formation)
    } else {
        "4-3-3".into()
    };
    let status = if already {
        "This fixture has been played.".to_string()
    } else if !ready {
        format!(
            "The match is on {day_name}. Advance {} more day{} to play it.",
            ns(days_to),
            js::sfx(days_to)
        )
    } else {
        format!(
            "Formation {formation} • {}",
            if auto {
                "Auto advance is on."
            } else {
                "Set your tactics, then play."
            }
        )
    };
    let blocked = !ready || already;
    let label = if already {
        "Match Already Played".to_string()
    } else if !ready {
        format!("Waiting for {day_name}")
    } else {
        "Play Match".into()
    };
    rsx! {
        div {
            h2 { "Matchday" }
            div { class: "hero-card",
                h3 { "Matchweek {ns(week)} — {date}" }
                h2 { class: "hero-match-teams", "{title}" }
                if truthy(get(&next, "roundName")) {
                    p { style: "font-weight: 600; color: var(--paper); margin-top: -8px;", "{to_str(get(&next, \"roundName\"))}" }
                }
                p { style: "font-weight: 600;", "{status}" }
                button { disabled: blocked,
                    style: "padding: 12px 24px; border-radius: 14px; border: none; background: var(--spot); color: var(--plate-ink); font-weight: 600; cursor: {iff(blocked, \"not-allowed\", \"pointer\")}; opacity: {iff(blocked, \"0.55\", \"1\")};",
                    onclick: move |_| {
                        if !ready {
                            return;
                        }
                        let result = g.start_matchday();
                        message.set(to_str(get(&result, "message")));
                    },
                    "{label}"
                }
                if !message.read().is_empty() {
                    p { style: "margin-top: 24px; font-weight: 600; font-size: 1.4rem;", "{message}" }
                }
            }
            if truthy(&report) {
                Report { report: report.clone() }
            }
            div { class: "card",
                h3 { "Recent Results" }
                if played.is_empty() {
                    p { style: "color: var(--text-secondary);", "No fixtures played yet." }
                }
                for m in played.iter().cloned() {
                    div { key: "{to_str(get(&m, \"week\"))}", class: "control-row",
                        span { "Week {to_str(get(&m, \"week\"))} vs {to_str(get(&m, \"opponent\"))}" }
                        strong { "{to_str(get(&m, \"result\"))}" }
                    }
                }
            }
        }
    }
}

/// One momentum segment's bar: up for the home side, down for the away side.
fn momentum_bar(seg: f64) -> String {
    let (color, margin) = if seg >= 0.0 {
        ("var(--accent-color)", "margin-top: auto;")
    } else {
        ("rgba(255, 255, 255, 0.35)", "margin-bottom: auto;")
    };
    format!(
        "height: {}%; background: {color}; border-radius: 3px; align-self: stretch; {margin}",
        ns(seg.abs() * 45.0 + 5.0)
    )
}

#[component]
fn Report(report: Value) -> Element {
    let events = items(get(&report, "events")).to_vec();
    let stats = get(&report, "stats").clone();
    let pair = |k: &str| {
        (
            num(&items(get(&stats, k)).first().cloned().unwrap_or_default()),
            num(&items(get(&stats, k)).get(1).cloned().unwrap_or_default()),
        )
    };
    let (ph, pa) = pair("possession");
    let (sh, sa) = pair("shots");
    let (oh, oa) = pair("onTarget");
    let (xh, xa) = pair("xG");
    let momentum: Vec<f64> = items(get(&report, "momentum")).iter().map(num).collect();
    let best = get(&report, "bestPlayer").clone();
    rsx! {
        div { style: "display: grid; grid-template-columns: 1.3fr 1fr; gap: 24px; margin-bottom: 24px;",
            div { class: "card",
                h3 { style: "margin-bottom: 4px;", "{to_str(get(&report, \"homeName\"))} {to_str(get(&report, \"homeGoals\"))} - {to_str(get(&report, \"awayGoals\"))} {to_str(get(&report, \"awayName\"))}" }
                p { style: "color: var(--text-secondary); font-size: 0.8rem; margin-bottom: 16px;", "Match events" }
                div { style: "max-height: 340px; overflow-y: auto;",
                    if events.is_empty() { p { style: "color: var(--text-secondary);", "A quiet match - no major events." } }
                    for (i, event) in events.iter().cloned().enumerate() {
                        div { key: "{i}", style: "display: flex; gap: 12px; margin-bottom: 10px; font-size: 0.85rem;",
                            span { style: "min-width: 38px; font-weight: 600; color: var(--text-secondary);", "{to_str(get(&event, \"minute\"))}'" }
                            span { MatchEvent { kind: to_str(get(&event, "type")) } }
                            span { style: "color: {iff(get(&event, \"team\") == \"home\", \"var(--accent-color)\", \"var(--text-color)\")};", "{to_str(get(&event, \"text\"))}" }
                        }
                    }
                }
            }
            div { class: "card",
                h3 { style: "margin-bottom: 16px;", "Match Statistics" }
                StatBar { label: "Possession", home: ph, away: pa, suffix: "%" }
                StatBar { label: "Shots", home: sh, away: sa }
                StatBar { label: "On target", home: oh, away: oa }
                StatBar { label: "Expected goals (xG)", home: xh, away: xa }
                h3 { style: "margin: 24px 0 12px;", "Momentum" }
                div { style: "display: flex; gap: 4px; align-items: center; height: 60px;",
                    for (i, seg) in momentum.iter().copied().enumerate() {
                        div { key: "{i}", title: format!("{}-{} min", i * 15, (i + 1) * 15), style: "flex: 1; display: flex; flex-direction: column; justify-content: center; height: 100%;",
                            div { style: momentum_bar(seg) }
                        }
                    }
                }
                div { style: "display: flex; justify-content: space-between; font-size: 0.7rem; color: var(--text-secondary);",
                    span { "KO" } span { "HT" } span { "FT" }
                }
                if truthy(&best) {
                    p { style: "margin-top: 20px; font-weight: 600; display: flex; align-items: center; gap: 8px; justify-content: center;",
                        Icon { name: "star", size: 15.0, style: "color: var(--tier-good);" }
                        " Man of the match: "
                        Face { seed: seed_of(&best), age: age_of(&best), size: 24.0, title: to_str(get(&best, "name")) }
                        " {to_str(get(&best, \"name\"))} ({to_str(get(&best, \"rating\"))})"
                    }
                }
            }
        }
    }
}

fn fitness_color(pct: f64) -> &'static str {
    if pct >= 75.0 {
        "var(--up)"
    } else if pct >= 55.0 {
        "var(--warn)"
    } else {
        "var(--down)"
    }
}

#[component]
fn FitnessPill(value: Value) -> Element {
    let pct = jsv::round(nn(&value, 100.0));
    let color = fitness_color(pct);
    rsx! {
        span { style: "display: inline-flex; align-items: center; gap: 4px; min-width: 58px; justify-content: flex-end;",
            span { style: "position: relative; width: 30px; height: 5px; border-radius: 3px; background: rgba(255, 255, 255, 0.15);",
                span { style: "position: absolute; left: 0; top: 0; bottom: 0; width: {ns(pct)}%; border-radius: 3px; background: {color};" }
            }
            span { style: "font-size: 0.66rem; font-weight: 600; color: {color}; min-width: 22px; text-align: right;", "{ns(pct)}%" }
        }
    }
}

/// `toPitchXY`: layout coordinates turned sideways, home attacking right.
fn pitch_xy(slot: &Value, side: &str) -> (f64, f64) {
    let pitch = get(slot, "pitch");
    if !truthy(pitch) {
        return (50.0, 50.0);
    }
    let (depth, lateral) = (num(get(pitch, "y")), num(get(pitch, "x")));
    if side == "home" {
        ((100.0 - depth) / 2.0, lateral)
    } else {
        ((100.0 + depth) / 2.0, 100.0 - lateral)
    }
}

const LIVE_SLIDERS: [(&str, &str); 5] = [
    ("tempo", "Tempo"),
    ("pressingHeight", "Pressing"),
    ("defensiveLine", "Def. Line"),
    ("teamWidth", "Width"),
    ("passRisk", "Pass Risk"),
];

#[component]
fn LiveMatch() -> Element {
    let mut g = use_context::<Game>();
    let mut speed = use_signal(|| 0.0_f64);
    let mut sub_out = use_signal(|| Value::Null);
    let mut notice = use_signal(String::new);
    let mut half_time_seen = use_signal(|| false);

    // `stepCapped`: never step past 45' until the manager has paused there once.
    let mut step_capped = move |mins: f64| -> bool {
        let mut stopped = false;
        let seen = half_time_seen.cloned();
        g.live_match.with_mut(|live| {
            let Some(live) = live.as_mut() else { return };
            let minute = num(get(&live.engine.to_value(), "minute"));
            if !seen && minute < 45.0 {
                live.engine.step(jsv::min(mins, 45.0 - minute));
                if num(get(&live.engine.to_value(), "minute")) >= 45.0 {
                    stopped = true;
                }
            } else {
                live.engine.step(mins);
            }
        });
        if stopped {
            half_time_seen.set(true);
        }
        stopped
    };

    use_future(move || async move {
        loop {
            js::sleep(400).await;
            let current = speed.cloned();
            let finished = g
                .live_match
                .read()
                .as_ref()
                .is_none_or(|l| truthy(get(&l.engine.to_value(), "finished")));
            if current <= 0.0 || finished {
                continue;
            }
            let stopped = step_capped(current);
            let finished = g
                .live_match
                .read()
                .as_ref()
                .is_none_or(|l| truthy(get(&l.engine.to_value(), "finished")));
            if stopped || finished {
                speed.set(0.0);
            }
        }
    });

    let Some((state, prep)) = g
        .live_match
        .read()
        .as_ref()
        .map(|l| (l.engine.to_value(), l.prep.clone()))
    else {
        return rsx! {};
    };
    let side_key = if truthy(get(&prep, "isPlayerHome")) {
        "home"
    } else {
        "away"
    };
    let side = get(&state, side_key).clone();
    let minute = num(get(&state, "minute"));
    let finished = truthy(get(&state, "finished"));
    let kicked_off = minute > 0.0;
    let at_half_time = (44.0..=46.0).contains(&minute) && !finished;
    let events: Vec<Value> = {
        let all = items(get(&state, "events"));
        all[all.len().saturating_sub(14)..]
            .iter()
            .rev()
            .cloned()
            .collect()
    };
    let strength = |k: &str| {
        let s = path(&state, &[k, "strength"]);
        if truthy(s) { num(s) } else { 1.0 }
    };
    let home_share = strength("home") / (strength("home") + strength("away"));
    let edge = nn(path(&state, &["home", "mods", "control"]), 0.0)
        - nn(path(&state, &["away", "mods", "control"]), 0.0);
    let poss_home = if kicked_off {
        jsv::max(
            25.0,
            jsv::min(
                75.0,
                jsv::round(50.0 + edge * 30.0 + (home_share - 0.5) * 40.0),
            ),
        )
    } else {
        50.0
    };
    let momentum_list = items(get(&state, "momentum"));
    let last = momentum_list.last().map_or(0.0, num);
    let momentum = jsv::max(
        -1.0,
        jsv::min(
            1.0,
            jsv::or(get(&state, "segmentSwing"), 0.0) * 0.5 + last * 0.5,
        ),
    );
    let momentum_pct = jsv::round((momentum + 1.0) * 50.0);
    let current_speed = speed.cloned();
    let selected = sub_out.read().clone();
    let talk_given = truthy(get(&side, "halfTimeTalk"));
    let coming_off = items(get(&side, "eleven"))
        .iter()
        .find(|s| same(path(s, &["player", "id"]), &selected))
        .map(|s| to_str(path(s, &["player", "name"])));
    let stat = |k: &str, key: &str| to_str(path(&state, &[k, key]));
    let xg = |k: &str| ns(jsv::round(num(path(&state, &[k, "xg"])) * 100.0) / 100.0);

    let mut pick_out = move |id: Value| {
        let next = if same(&sub_out.read(), &id) {
            Value::Null
        } else {
            id
        };
        sub_out.set(next);
        notice.set(String::new());
    };
    rsx! {
        div {
            div { class: "card", style: "display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 12px;",
                h3 { style: "margin: 0; flex: 1;", "{to_str(path(&state, &[\"home\", \"name\"]))}" }
                div { style: "text-align: center;",
                    div { style: "font-size: 2rem; font-weight: 600;", "{stat(\"home\", \"goals\")} - {stat(\"away\", \"goals\")}" }
                    div { style: "font-weight: 600; color: {iff(finished, \"var(--accent-color)\", \"var(--text-secondary)\")};",
                        if finished { "Full time" } else if kicked_off { "{ns(minute)}'" } else { "Kick-off" }
                    }
                }
                h3 { style: "margin: 0; flex: 1; text-align: right;", "{to_str(path(&state, &[\"away\", \"name\"]))}" }
            }
            div { style: "display: flex; gap: 8px; margin-bottom: 16px; flex-wrap: wrap;",
                if finished {
                    button { class: "home-menu-button primary", style: "flex: 1;", onclick: move |_| { g.finish_live_match(); }, "Continue — Full-Time Report" }
                } else {
                    for (label, value) in [("Pause", 0.0), ("Play", 1.0), ("Fast", 3.0)] {
                        button { class: "topbar-button", disabled: current_speed == value, style: "opacity: {iff(current_speed == value, \"0.5\", \"1\")};",
                            onclick: move |_| speed.set(value), "{label}" }
                    }
                    button { class: "topbar-button accent", onclick: move |_| { step_capped(90.0 - minute); speed.set(0.0); }, "Instant Result" }
                }
            }
            div { style: "display: grid; grid-template-columns: 1.6fr 1fr; gap: 20px; align-items: start;",
                div {
                    div { style: "position: relative; width: 100%; padding-top: 58%; border-radius: 16px; overflow: hidden; background: #2f8a4c; border: 1px solid var(--rule-strong);",
                        div { style: "position: absolute; inset: 0;",
                            div { style: "position: absolute; inset: 0; background: repeating-linear-gradient(90deg, rgba(255,255,255,0.045) 0, rgba(255,255,255,0.045) 10%, transparent 10%, transparent 20%);" }
                            div { style: "position: absolute; left: 2%; right: 2%; top: 4%; bottom: 4%; border: 2px solid rgba(255,255,255,0.55);" }
                            div { style: "position: absolute; left: 50%; top: 4%; bottom: 4%; width: 2px; background: rgba(255,255,255,0.55);" }
                            div { style: "position: absolute; left: 50%; top: 50%; width: 13%; padding-top: 13%; transform: translate(-50%, -50%); border: 2px solid rgba(255,255,255,0.55); border-radius: 50%;" }
                            div { style: "position: absolute; left: 2%; top: 28%; bottom: 28%; width: 11%; border: 2px solid rgba(255,255,255,0.55); border-left: none;" }
                            div { style: "position: absolute; right: 2%; top: 28%; bottom: 28%; width: 11%; border: 2px solid rgba(255,255,255,0.55); border-right: none;" }
                            for key in ["home", "away"] {
                                for slot in items(path(&state, &[key, "eleven"])).iter().cloned() {
                                    {
                                        let id = path(&slot, &["player", "id"]).clone();
                                        let (x, y) = pitch_xy(&slot, key);
                                        let mine = side_key == key;
                                        let chosen = same(&selected, &id);
                                        let name = to_str(path(&slot, &["player", "name"]));
                                        let short = name.split(' ').next_back().unwrap_or("").to_string();
                                        let hint = if mine { " — click to substitute" } else { "" };
                                        let number = super::common::shirt_number(get(&slot, "player"));
                                        let kit = if mine { "var(--spot)" } else { "#0f0f0f" };
                                        let kit_ink = if mine { "var(--plate-ink)" } else { "#ffffff" };
                                        let ring = if chosen { "0 0 0 2px #fff" } else { "0 2px 5px rgba(0,0,0,0.5)" };
                                        rsx! {
                                            div { key: "{to_str(&id)}", title: "{name} ({to_str(path(&slot, &[\"player\", \"skill\"]))} OVR){hint}",
                                                onclick: move |_| if mine { pick_out(id.clone()) },
                                                style: "position: absolute; left: {x}%; top: {y}%; transform: translate(-50%, -50%); text-align: center; cursor: {iff(mine, \"pointer\", \"default\")}; z-index: 2; transition: left 0.4s, top 0.4s;",
                                                div { style: "width: 22px; height: 22px; border-radius: 50%; margin: 0 auto; background: {kit}; color: {kit_ink}; display: flex; align-items: center; justify-content: center; font-family: var(--font-figure); font-weight: 600; font-size: 0.8rem; box-shadow: {ring};", "{number}" }
                                                span { style: "font-size: 0.55rem; font-weight: 600; color: white; text-shadow: 0 1px 3px rgba(0,0,0,0.9); white-space: nowrap;", "{short}" }
                                            }
                                        }
                                    }
                                }
                            }
                            div { style: "position: absolute; left: {to_str(path(&state, &[\"ball\", \"x\"]))}%; top: {to_str(path(&state, &[\"ball\", \"y\"]))}%; width: 10px; height: 10px; border-radius: 50%; background: #fff; border: 1px solid rgba(0,0,0,0.5); transform: translate(-50%, -50%); box-shadow: 0 1px 4px rgba(0,0,0,0.6); transition: left 0.4s ease, top 0.4s ease; z-index: 3;" }
                        }
                    }
                    div { class: "card", style: "margin-top: 16px;",
                        for (label, home, away) in [
                            ("Possession", format!("{}%", ns(poss_home)), format!("{}%", ns(100.0 - poss_home))),
                            ("Shots", stat("home", "shots"), stat("away", "shots")),
                            ("On target", stat("home", "onTarget"), stat("away", "onTarget")),
                            ("xG", xg("home"), xg("away")),
                            ("Subs used", stat("home", "subsUsed"), stat("away", "subsUsed")),
                        ] {
                            div { style: "display: flex; justify-content: space-between; font-size: 0.8rem; padding: 3px 0;",
                                strong { style: "min-width: 36px;", "{home}" }
                                span { style: "color: var(--text-secondary);", "{label}" }
                                strong { style: "min-width: 36px; text-align: right;", "{away}" }
                            }
                        }
                        div { style: "margin-top: 8px;",
                            div { style: "font-size: 0.72rem; color: var(--text-secondary); text-align: center; margin-bottom: 4px;", "Momentum" }
                            div { style: "position: relative; height: 8px; border-radius: 4px; background: rgba(255, 255, 255, 0.3); overflow: hidden;",
                                div { style: "position: absolute; left: 0; top: 0; bottom: 0; width: {ns(momentum_pct)}%; background: var(--accent-color); transition: width 0.4s ease;" }
                                div { style: "position: absolute; left: 50%; top: 0; bottom: 0; width: 2px; background: rgba(255,255,255,0.5);" }
                            }
                        }
                    }
                }
                div {
                    if at_half_time {
                        div { class: "card", style: "margin-bottom: 16px; border: 2px solid var(--accent-color);",
                            h3 { style: "margin-bottom: 4px;", "Half-Time Team Talk" }
                            p { style: "font-size: 0.72rem; color: var(--text-secondary); margin: 0 0 10px;",
                                if talk_given { "Talk delivered — the players are heading back out." } else { "Steady heads respond to a push; hot-heads can down tools if leaned on too hard." }
                            }
                            div { style: "display: flex; gap: 8px; flex-wrap: wrap;",
                                for (id, talk) in TEAM_TALKS.as_object().into_iter().flat_map(|o| o.iter()).map(|(k, v)| (k.to_string(), v.clone())) {
                                    button { key: "{id}", class: "topbar-button", disabled: talk_given, style: "opacity: {iff(talk_given, \"0.5\", \"1\")};",
                                        onclick: move |_| {
                                            let mut outcome = Value::Null;
                                            g.live_match.with_mut(|l| if let Some(l) = l.as_mut() { outcome = l.engine.half_time_talk(side_key, &Value::from(id.clone())); });
                                            notice.set(if truthy(get(&outcome, "ok")) { String::new() } else { to_str(get(&outcome, "message")) });
                                        },
                                        "{to_str(get(&talk, \"name\"))}"
                                    }
                                }
                            }
                        }
                    }
                    div { class: "card", style: "margin-bottom: 16px;",
                        h3 { style: "margin-bottom: 12px;", "Touchline Instructions" }
                        div { style: "display: grid; grid-template-columns: 1fr 1fr; gap: 8px;",
                            for (id, preset) in MATCH_PRESETS.as_object().into_iter().flat_map(|o| o.iter()).map(|(k, v)| (k.to_string(), v.clone())) {
                                {
                                    let active = get(&side, "preset") == id.as_str();
                                    let style = if active { "border: 2px solid var(--accent-color); font-weight: 600;" } else { "" };
                                    rsx! {
                                        button { key: "{id}", class: "topbar-button", style: "{style}",
                                            onclick: move |_| g.live_match.with_mut(|l| if let Some(l) = l.as_mut() { l.engine.apply_preset(side_key, &Value::from(id.clone())); }),
                                            "{to_str(get(&preset, \"name\"))}"
                                        }
                                    }
                                }
                            }
                        }
                        div { style: "display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 14px;",
                            label { style: "font-size: 0.72rem; color: var(--text-secondary);",
                                "Formation"
                                select { class: "text-input", style: "display: block; width: 100%; margin-top: 4px;", value: "{to_str(path(&side, &[\"tactics\", \"formation\"]))}",
                                    onchange: move |e| g.live_match.with_mut(|l| if let Some(l) = l.as_mut() { l.engine.set_formation(side_key, &Value::from(e.value())); }),
                                    for id in FORMATIONS.as_object().into_iter().flat_map(|o| o.keys()).map(|k| k.to_string()) {
                                        option { key: "{id}", value: "{id}", selected: path(&side, &["tactics", "formation"]) == id.as_str(), "{id}" }
                                    }
                                }
                            }
                            label { style: "font-size: 0.72rem; color: var(--text-secondary);",
                                "Playing Style"
                                select { class: "text-input", style: "display: block; width: 100%; margin-top: 4px;", value: "{to_str(path(&side, &[\"tactics\", \"style\"]))}",
                                    onchange: move |e| g.live_match.with_mut(|l| if let Some(l) = l.as_mut() { l.engine.set_tactic(side_key, &Value::from("style"), &Value::from(e.value())); }),
                                    for (id, s) in PLAYING_STYLES.as_object().into_iter().flat_map(|o| o.iter()).map(|(k, v)| (k.to_string(), v.clone())) {
                                        option { key: "{id}", value: "{id}", selected: path(&side, &["tactics", "style"]) == id.as_str(), "{to_str(get(&s, \"name\"))}" }
                                    }
                                }
                            }
                        }
                        div { style: "margin-top: 12px;",
                            for (field, label) in LIVE_SLIDERS {
                                div { key: "{field}", style: "display: flex; align-items: center; gap: 8px; margin-bottom: 6px;",
                                    span { style: "font-size: 0.7rem; color: var(--text-secondary); min-width: 64px;", "{label}" }
                                    input { r#type: "range", min: "0", max: "100", step: "5", style: "flex: 1;", value: "{to_str(path(&side, &[\"tactics\", field]))}",
                                        oninput: move |e| g.live_match.with_mut(|l| if let Some(l) = l.as_mut() { l.engine.set_tactic(side_key, &Value::from(field), &jsv::number(num(&Value::from(e.value())))); }) }
                                    span { style: "font-size: 0.7rem; font-weight: 600; min-width: 26px; text-align: right;", "{to_str(path(&side, &[\"tactics\", field]))}" }
                                }
                            }
                        }
                    }
                    div { class: "card", style: "margin-bottom: 16px;",
                        h3 { style: "margin-bottom: 4px;", "Substitutions ({to_str(get(&side, \"subsUsed\"))}/5)" }
                        p { style: "font-size: 0.72rem; color: var(--text-secondary); margin: 0 0 10px;",
                            if truthy(&selected) { "Coming off: {coming_off.clone().unwrap_or_else(|| \"—\".into())}. Now pick from the bench." } else { "Click a player on the pitch (or below), then a bench player." }
                        }
                        if !notice.read().is_empty() { p { style: "font-size: 0.75rem; color: #fdba74; font-weight: 600;", "{notice}" } }
                        div { style: "max-height: 150px; overflow-y: auto; margin-bottom: 10px;",
                            for slot in items(get(&side, "eleven")).iter().cloned() {
                                {
                                    let player = get(&slot, "player").clone();
                                    let id = get(&player, "id").clone();
                                    let entered = num(get(&slot, "enteredMinute"));
                                    let on = if entered > 0.0 { format!(" (on {}')", ns(entered)) } else { String::new() };
                                    let fitness = jsv::nn_v(get(&slot, "matchFitness"), get(&player, "fitness")).clone();
                                    let bg = iff(same(&selected, &id), "rgba(200, 245, 96, 0.18)", "transparent");
                                    rsx! {
                                        div { key: "{to_str(&id)}", onclick: move |_| pick_out(id.clone()),
                                            style: "display: flex; justify-content: space-between; padding: 3px 6px; font-size: 0.76rem; cursor: pointer; border-radius: 6px; background: {bg};",
                                            span { "{to_str(get(&player, \"name\"))}{on}" }
                                            span { style: "display: flex; align-items: center; gap: 8px;",
                                                span { style: "color: var(--text-secondary);", "{display_position(&player)} · {to_str(get(&player, \"skill\"))}" }
                                                FitnessPill { value: fitness }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                        h3 { style: "font-size: 0.8rem; margin-bottom: 6px;", "Bench" }
                        div { style: "max-height: 130px; overflow-y: auto;",
                            if items(get(&side, "bench")).is_empty() { p { style: "font-size: 0.75rem; color: var(--text-secondary);", "Bench is empty." } }
                            for p in items(get(&side, "bench")).iter().cloned() {
                                {
                                    let id = get(&p, "id").clone();
                                    rsx! {
                                        div { key: "{to_str(&id)}", style: "display: flex; justify-content: space-between; padding: 3px 6px; font-size: 0.76rem; cursor: pointer; border-radius: 6px;",
                                            onclick: move |_| {
                                                let out = sub_out.read().clone();
                                                if !truthy(&out) {
                                                    notice.set("Pick the player coming off first (click a dot or XI row).".into());
                                                    return;
                                                }
                                                let mut outcome = Value::Null;
                                                g.live_match.with_mut(|l| if let Some(l) = l.as_mut() { outcome = l.engine.substitute(side_key, &out, &id, false); });
                                                let ok = truthy(get(&outcome, "ok"));
                                                notice.set(if ok { String::new() } else { to_str(get(&outcome, "message")) });
                                                if ok { sub_out.set(Value::Null); }
                                            },
                                            span { style: "display: flex; align-items: center; gap: 7px;",
                                                Icon { name: "swap", size: 14.0, style: "color: var(--paper-dim);" }
                                                Face { seed: seed_of(&p), age: age_of(&p), size: 22.0, title: to_str(get(&p, "name")) }
                                                "{to_str(get(&p, \"name\"))}"
                                            }
                                            span { style: "display: flex; align-items: center; gap: 8px;",
                                                span { style: "color: var(--text-secondary);", "{display_position(&p)} · {to_str(get(&p, \"skill\"))}" }
                                                FitnessPill { value: get(&p, "fitness").clone() }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                    div { class: "card",
                        h3 { style: "margin-bottom: 10px;", "Commentary" }
                        div { style: "max-height: 220px; overflow-y: auto;",
                            if events.is_empty() { p { style: "font-size: 0.78rem; color: var(--text-secondary);", if kicked_off { "A quiet spell…" } else { "The teams are in the tunnel." } } }
                            for (i, event) in events.iter().cloned().enumerate() {
                                div { key: "{to_str(get(&event, \"minute\"))}-{i}", style: "display: flex; gap: 8px; margin-bottom: 8px; font-size: 0.78rem;",
                                    span { style: "min-width: 30px; font-weight: 600; color: var(--text-secondary);", "{to_str(get(&event, \"minute\"))}'" }
                                    span { MatchEvent { kind: to_str(get(&event, "type")) } }
                                    span { style: "color: {iff(get(&event, \"team\") == side_key, \"var(--accent-color)\", \"var(--text-color)\")};", "{to_str(get(&event, \"text\"))}" }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
