//! `CalendarModal.jsx`: the season month by month, with the weekly loop and fixtures.

use dioxus::prelude::*;
use engine::constants::WEEKLY_FOCUS;
use jsv::{Value, get, items, num, to_str, truthy};

use crate::js::{self, iff};
use crate::state::Game;

const MONTH_NAMES: [&str; 12] = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
];
const SEASON_MONTHS: [u32; 10] = [8, 9, 10, 11, 0, 1, 2, 3, 4, 5];
const DAY_NAMES: [&str; 7] = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
];

fn same_day(a: &js_sys::Date, b: &js_sys::Date) -> bool {
    a.get_full_year() == b.get_full_year()
        && a.get_month() == b.get_month()
        && a.get_date() == b.get_date()
}

/// `focusForDay(gameDayFromDate(date))`.
fn focus_for(date: &js_sys::Date) -> Value {
    let js_day = date.get_day();
    let day = if js_day == 0 { 7.0 } else { f64::from(js_day) };
    let list = items(&WEEKLY_FOCUS);
    list.iter()
        .find(|e| num(get(e, "day")) == day)
        .unwrap_or(&list[0])
        .clone()
}

/// One day cell: (day, today, (week, fixture), focus, weekday name).
type Cell = (u32, bool, Option<(Value, Value)>, Value, &'static str);

#[component]
pub fn CalendarModal() -> Element {
    let mut g = use_context::<Game>();
    let current = js::date_for(g.week.cloned(), g.day.cloned());
    let mut month = use_signal(|| current.get_month());
    if !g.show_calendar_modal.cloned() {
        return rsx! {};
    }
    let club_name = get(&g.club.read(), "name").clone();
    // Every senior match from the calendar: league, cups and continental (Phase C).
    let club = g.club.read().clone();
    let fixtures: Vec<Value> = g
        .session()
        .player_fixtures()
        .iter()
        .map(|f| engine::session::fixture_match(f, &club))
        .collect();
    let selected = month.cloned();
    let year = if selected >= 8 { 2026 } else { 2027 };
    let first = js_sys::Date::new_with_year_month_day(year, selected as i32, 1).get_day();
    let offset = if first == 0 { 6 } else { first - 1 };
    let days_in_month =
        js_sys::Date::new_with_year_month_day(year, selected as i32 + 1, 0).get_date();
    let index = SEASON_MONTHS.iter().position(|m| *m == selected);
    let at_start = index == Some(0);
    let at_end = index == Some(SEASON_MONTHS.len() - 1);
    let match_for = |date: &js_sys::Date| -> Option<(Value, Value)> {
        fixtures
            .iter()
            .find(|m| {
                same_day(
                    &js::date_for(num(get(m, "week")), num(get(m, "matchDay"))),
                    date,
                )
            })
            .map(|m| (get(m, "week").clone(), m.clone()))
    };
    let cells: Vec<Option<Cell>> = (0..offset)
        .map(|_| None)
        .chain((1..=days_in_month).map(|d| {
            let date = js_sys::Date::new_with_year_month_day(year, selected as i32, d as i32);
            Some((
                d,
                same_day(&current, &date),
                match_for(&date),
                focus_for(&date),
                DAY_NAMES[date.get_day() as usize],
            ))
        }))
        .collect();
    let close = move |_| g.show_calendar_modal.set(false);
    rsx! {
        div { class: "calendar-modal-backdrop", onclick: close,
            div { class: "calendar-modal-content", onclick: move |e| e.stop_propagation(),
                header { style: "display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;",
                    div { style: "display: flex; align-items: center; gap: 16px;",
                        button { class: "table-action", disabled: at_start,
                            onclick: move |_| if let Some(i) = index.filter(|i| *i > 0) { month.set(SEASON_MONTHS[i - 1]) }, "◀" }
                        h2 { style: "margin: 0; font-size: 1.75rem;", "{MONTH_NAMES[selected as usize]} {year}" }
                        button { class: "table-action", disabled: at_end,
                            onclick: move |_| if let Some(i) = index.filter(|i| *i < SEASON_MONTHS.len() - 1) { month.set(SEASON_MONTHS[i + 1]) }, "▶" }
                    }
                    button { class: "round-close-button", style: "width: 40px; height: 40px; font-size: 1.2rem;", onclick: close, "×" }
                }
                div { style: "display: grid; grid-template-columns: repeat(7, 1fr); gap: 8px; margin-bottom: 20px;",
                    for entry in items(&WEEKLY_FOCUS).iter().cloned() {
                        div { key: "{to_str(get(&entry, \"day\"))}", title: "{to_str(get(&entry, \"focus\"))}",
                            style: "display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 8px 4px; border-radius: 12px; background: rgba(255, 255, 255, 0.02); border: 1px solid rgba(255, 255, 255, 0.05);",
                            span { style: "font-size: 1.1rem;", "{to_str(get(&entry, \"icon\"))}" }
                            span { style: "font-size: 0.62rem; font-weight: 600; color: var(--text-secondary); text-align: center; line-height: 1.2;", "{to_str(get(&entry, \"focus\"))}" }
                        }
                    }
                }
                div { style: "display: grid; grid-template-columns: repeat(7, 1fr); text-align: center; font-weight: 600; font-size: 0.8rem; color: var(--text-secondary); margin-bottom: 12px;",
                    for d in ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] { span { "{d}" } }
                }
                div { style: "display: grid; grid-template-columns: repeat(7, 1fr); gap: 8px; min-height: 400px;",
                    for (i, cell) in cells.into_iter().enumerate() {
                        match cell {
                            None => rsx! { div { key: "empty-{i}", style: "background: rgba(255, 255, 255, 0.01); border-radius: 12px;" } },
                            Some((day, today, found, focus, day_name)) => {
                                let has_match = found.is_some();
                                let played = found.as_ref().is_some_and(|(_, m)| truthy(get(m, "played")));
                                let (bg, border) = if today {
                                    ("rgba(255, 255, 255, 0.05)", "2px solid var(--accent-color)")
                                } else if has_match {
                                    ("rgba(255, 255, 255, 0.03)", "1px solid rgba(255, 255, 255, 0.2)")
                                } else {
                                    ("rgba(255, 255, 255, 0.02)", "1px solid rgba(255, 255, 255, 0.05)")
                                };
                                let shadow = if today { "0 0 15px rgba(255, 255, 255, 0.2)" } else { "none" };
                                rsx! {
                                    div { key: "{i}", style: "background: {bg}; border: {border}; border-radius: 16px; padding: 12px; display: flex; flex-direction: column; justify-content: space-between; position: relative; box-shadow: {shadow};",
                                        div { style: "display: flex; justify-content: space-between; align-items: center;",
                                            span { style: "font-weight: 600; font-size: 1rem; color: {iff(today, \"var(--accent-color)\", \"var(--text-color)\")};", "{day}" }
                                            if today {
                                                span { style: "background: var(--accent-color); color: var(--plate-ink); font-size: 0.6rem; font-weight: 600; padding: 2px 6px; border-radius: 6px;", "Today" }
                                            }
                                        }
                                        div { title: "{to_str(get(&focus, \"focus\"))}", style: "display: flex; align-items: center; gap: 4px; font-size: 0.68rem; color: var(--text-secondary); font-weight: 600; margin-top: 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;",
                                            span { "{to_str(get(&focus, \"icon\"))}" }
                                            span { style: "overflow: hidden; text-overflow: ellipsis;", "{to_str(get(&focus, \"focus\"))}" }
                                        }
                                        if let Some((week, m)) = found {
                                            div { style: "margin-top: 10px;",
                                                div { style: "font-size: 0.75rem; color: var(--paper); font-weight: 600; margin-bottom: 2px;", if truthy(get(&m, "competition")) { "{to_str(get(&m, \"competition\"))}" } else { "W{to_str(&week)} Match" } }
                                                div { style: "font-size: 0.8rem; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;",
                                                    title: "{to_str(get(&m, \"home\"))} vs {to_str(get(&m, \"away\"))}",
                                                    if jsv::same(get(&m, "home"), &club_name) { "vs {to_str(get(&m, \"away\"))}" } else { "@ {to_str(get(&m, \"home\"))}" }
                                                }
                                                div { style: "font-size: 0.75rem; font-weight: 600; margin-top: 4px; color: {iff(played, \"var(--success-color)\", \"var(--text-secondary)\")};",
                                                    if played { "FT: {to_str(get(&m, \"homeGoals\"))}-{to_str(get(&m, \"awayGoals\"))}" } else { "{day_name}" }
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
                footer { style: "margin-top: 24px; display: flex; gap: 24px; font-size: 0.8rem; color: var(--text-secondary);",
                    div { style: "display: flex; align-items: center; gap: 8px;",
                        div { style: "width: 12px; height: 12px; border-radius: 4px; border: 2px solid var(--accent-color); background: rgba(255, 255, 255, 0.05);" }
                        span { "Current Date (Today)" }
                    }
                    div { style: "display: flex; align-items: center; gap: 8px;",
                        div { style: "width: 12px; height: 12px; border-radius: 4px; border: 1px solid rgba(255, 255, 255, 0.2); background: rgba(255, 255, 255, 0.03);" }
                        span { "Matchday" }
                    }
                }
            }
        }
    }
}
