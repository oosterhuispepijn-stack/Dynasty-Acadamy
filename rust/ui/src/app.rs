//! `App`'s render: the home screen (menu, saves, new-save setup), the career-over screen, and
//! the game shell (sidebar, top bar, the active view, compare bar and modals).

use dioxus::prelude::*;
use engine::constants::{DIFFICULTIES, DNA_TYPES, LEAGUE_TIERS};
use jsv::{Value, get, items, json, num, path, to_str, truthy};

use crate::components::*;
use crate::js::{self, usd};
use crate::state::{Game, use_game};

#[component]
pub fn App() -> Element {
    let game = use_game();
    use_context_provider(|| game);
    if !game.game_started.cloned() {
        return rsx! { Home {} };
    }
    let game_over = get(&game.world.read(), "gameOver").clone();
    if truthy(&game_over) {
        let mut g = game;
        return rsx! {
            div { id: "home-screen",
                h1 { "Career Over" }
                div { class: "home-panel", style: "max-width: 560px;",
                    p { style: "line-height: 1.6; margin-bottom: 24px;", "{to_str(&game_over)}" }
                    button { class: "home-menu-button primary", onclick: move |_| g.return_home(), "Back to Main Menu" }
                }
            }
        };
    }
    rsx! { Shell {} }
}

fn tier_name(tier: &Value) -> String {
    let index = num(tier) - 1.0;
    if index < 0.0 || index.fract() != 0.0 {
        return "undefined".into();
    }
    items(&LEAGUE_TIERS)
        .get(index as usize)
        .map_or_else(|| "undefined".into(), |t| to_str(get(t, "name")))
}

#[component]
fn Home() -> Element {
    let mut g = use_context::<Game>();
    let mode = g.home_mode.read().clone();
    let latest = g.latest_save();
    rsx! {
        div { id: "home-screen",
            div { class: "home-title-container",
                span { class: "home-subtitle", "Football Academy Simulator" }
                h1 { "Dynasty Academy Manager" }
                div { class: "home-title-divider",
                    span { class: "divider-line" }
                    span { class: "divider-ball", "●" }
                    span { class: "divider-line" }
                }
            }
            if mode == "menu" {
                div { class: "home-menu",
                    button { class: "home-menu-button", onclick: move |_| g.home_mode.set("load".into()), "Load Save" }
                    button { class: "home-menu-button", disabled: latest.is_none(), onclick: move |_| g.continue_latest_save(), "Continue Save" }
                    button { class: "home-menu-button primary", onclick: move |_| g.home_mode.set("new".into()), "Start New Save" }
                }
            }
            if mode == "load" { LoadPanel {} }
            if mode == "new" { NewSavePanel {} }
        }
    }
}

#[component]
fn LoadPanel() -> Element {
    let mut g = use_context::<Game>();
    let saves = g.saved_games.read().clone();
    let on_import = move |_| {
        let mut g = g;
        spawn(async move {
            use wasm_bindgen::JsCast;
            let input = web_sys::window()
                .and_then(|w| w.document())
                .and_then(|d| d.get_element_by_id("import-save-input"))
                .and_then(|e| e.dyn_into::<web_sys::HtmlInputElement>().ok());
            let Some(input) = input else { return };
            let file = input.files().and_then(|f| f.get(0));
            input.set_value("");
            let Some(file) = file else { return };
            if let Ok(text) = wasm_bindgen_futures::JsFuture::from(file.text()).await {
                g.import_saved_game(&text.as_string().unwrap_or_default());
            }
        });
    };
    rsx! {
        div { class: "home-panel",
            div { class: "home-panel-header",
                h2 { "Choose Save" }
                div { style: "display: flex; gap: 12px; align-items: center;",
                    label { class: "text-button", style: "cursor: pointer;",
                        "Import Save"
                        input { id: "import-save-input", r#type: "file", accept: ".json,application/json", style: "display: none;", onchange: on_import }
                    }
                    button { class: "text-button", onclick: move |_| g.home_mode.set("menu".into()), "Back" }
                }
            }
            div { class: "save-list",
                if items(&saves).is_empty() {
                    p { style: "color: var(--text-secondary); padding: 12px;", "No saves yet. Start a new save or import one." }
                }
                for save in items(&saves).iter().cloned() {
                    SaveSlot { key: "{to_str(get(&save, \"id\"))}", save }
                }
            }
        }
    }
}

#[component]
fn SaveSlot(save: Value) -> Element {
    let mut g = use_context::<Game>();
    let summary = get(&save, "summary");
    let data = get(&save, "data");
    let summary = if truthy(summary) {
        summary.clone()
    } else {
        json!({
            "season": jsv::nn_v(get(data, "season"), &json!(1)), "week": jsv::nn_v(get(data, "week"), &json!(1)),
            "mode": path(data, &["club", "gameMode"]), "tier": path(data, &["world", "playerTier"]),
            "balance": path(data, &["club", "balance"]), "academyLevel": path(data, &["club", "academyLevel"])
        })
    };
    let tier = get(&summary, "tier");
    let league = if truthy(tier) {
        let index = num(tier) - 1.0;
        items(&LEAGUE_TIERS)
            .get(index as usize)
            .filter(|_| index >= 0.0 && index.fract() == 0.0)
            .map(|t| get(t, "name").clone())
            .unwrap_or(Value::Undefined)
    } else {
        Value::Null
    };
    let club_name = [get(&save, "clubName"), path(data, &["club", "name"])]
        .into_iter()
        .find(|v| truthy(v))
        .map_or_else(|| "Unknown Club".into(), to_str);
    let mode = get(&summary, "mode");
    let mode_text = if truthy(mode) {
        format!(
            " • {}",
            engine::game_modes::native::mode_label(mode.as_str().unwrap_or(""))
        )
    } else {
        String::new()
    };
    let league_text = if truthy(&league) {
        format!(" • {}", to_str(&league))
    } else {
        String::new()
    };
    let balance = get(&summary, "balance");
    let balance_text = if balance.is_number() {
        format!(" • {}", usd(num(balance)))
    } else {
        String::new()
    };
    let level = get(&summary, "academyLevel");
    let level_text = if truthy(level) {
        format!(" • Academy Lv {}", to_str(level))
    } else {
        String::new()
    };
    let id = to_str(get(&save, "id"));
    let (id1, id2, id3, id4, id5) = (id.clone(), id.clone(), id.clone(), id.clone(), id);
    rsx! {
        div { class: "save-slot",
            button { class: "save-slot-load", onclick: move |_| g.load_saved_game(&id1),
                strong { "{to_str(get(&save, \"slotName\"))}" }
                span { "{club_name}{mode_text}" }
                small { "Season {to_str(get(&summary, \"season\"))}, Week {to_str(get(&summary, \"week\"))}{league_text}{balance_text}{level_text}" }
                small { "{js::locale_date_time(get(&save, \"savedAt\"))}" }
            }
            div { style: "display: flex; flex-direction: column; gap: 4px;",
                button { class: "text-button", onclick: move |_| g.rename_saved_game(&id2), "Rename" }
                button { class: "text-button", onclick: move |_| g.duplicate_saved_game(&id3), "Copy" }
                button { class: "text-button", onclick: move |_| g.export_saved_game(&id4), "Export" }
                button { class: "save-delete-button", onclick: move |_| g.delete_saved_game(&id5), "Delete" }
            }
        }
    }
}

#[component]
fn NewSavePanel() -> Element {
    let mut g = use_context::<Game>();
    let form = g.new_save_form.read().clone();
    let f = |k: &str| to_str(get(&form, k));
    let mode = f("gameMode");
    let dynasty = engine::game_modes::native::has_dynasty_scope(&mode);
    let founder = mode == "founder";
    let club_label = f("clubName");
    let summary = format!(
        " · {} · {} · {}",
        engine::game_modes::native::mode_label(&mode),
        to_str(jsv::path(&DIFFICULTIES, &[&f("difficulty"), "name"])),
        usd(if founder {
            0.0
        } else {
            num(get(&form, "startingBudget"))
        })
    );
    let mut set =
        move |k: &'static str, v: Value| g.new_save_form.with_mut(|form| jsv::set(form, k, v));
    rsx! {
        div { class: "home-panel",
            div { class: "home-panel-header",
                h2 { "New Save Setup" }
            }
            div { class: "setup-grid",
                label { "Save Name"
                    input { class: "text-input", value: "{f(\"slotName\")}", oninput: move |e| set("slotName", Value::from(e.value())) }
                }
                label { "Game Mode"
                    select { class: "text-input", value: "{mode}",
                        onchange: move |e| {
                            let value = e.value();
                            g.new_save_form.with_mut(|form| {
                                let founder = value == "founder";
                                let budget = get(form, "startingBudget").clone();
                                let budget = if founder { json!(0) } else if truthy(&budget) { budget } else { json!(1000000) };
                                let focus = if founder { json!(45) } else { get(form, "academyFocus").clone() };
                                jsv::set(form, "gameMode", Value::from(value));
                                jsv::set(form, "startingBudget", budget);
                                jsv::set(form, "academyFocus", focus);
                            });
                        },
                        option { value: "dynasty", selected: mode == "dynasty", "Dynasty Mode - Everything, long-term legacy" }
                        option { value: "manager", selected: mode == "manager", "Manager Mode - First team, academy, recruitment, contracts" }
                        option { value: "coach", selected: mode == "coach", "Coach Mode - Coaching and match preparation only" }
                        option { value: "founder", selected: mode == "founder", "Founder Mode - League Two hardcore start" }
                    }
                }
                label { "Difficulty"
                    select { class: "text-input", value: "{f(\"difficulty\")}", onchange: move |e| set("difficulty", Value::from(e.value())),
                        for (id, d) in DIFFICULTIES.as_object().into_iter().flat_map(|o| o.iter()).map(|(k, v)| (k.to_string(), v.clone())) {
                            option { key: "{id}", value: "{id}", selected: f("difficulty") == id, "{to_str(get(&d, \"name\"))} - {to_str(get(&d, \"description\"))}" }
                        }
                    }
                }
                if dynasty {
                    label { "Academy DNA"
                        select { class: "text-input", value: "{f(\"dnaType\")}", onchange: move |e| set("dnaType", Value::from(e.value())),
                            for (id, d) in DNA_TYPES.as_object().into_iter().flat_map(|o| o.iter()).map(|(k, v)| (k.to_string(), v.clone())) {
                                option { key: "{id}", value: "{id}", selected: f("dnaType") == id, "{to_str(get(&d, \"name\"))} - {to_str(get(&d, \"description\"))}" }
                            }
                        }
                    }
                }
                label { "Club Name"
                    input { class: "text-input", value: "{f(\"clubName\")}", oninput: move |e| set("clubName", Value::from(e.value())) }
                }
                label { "Manager Name"
                    input { class: "text-input", value: "{f(\"managerName\")}", oninput: move |e| set("managerName", Value::from(e.value())) }
                }
                label { "Stadium Name"
                    input { class: "text-input", value: "{f(\"stadiumName\")}", oninput: move |e| set("stadiumName", Value::from(e.value())) }
                }
                label { "Starting Budget"
                    select { class: "text-input", value: "{f(\"startingBudget\")}", disabled: founder,
                        onchange: move |e| set("startingBudget", jsv::number(num(&Value::from(e.value())))),
                        for (v, label) in [(0, "Founder - $0"), (500000, "Lean - $500,000"), (1000000, "Standard - $1,000,000"), (2500000, "Ambitious - $2,500,000")] {
                            option { value: "{v}", selected: f("startingBudget") == v.to_string(), "{label}" }
                        }
                    }
                }
                if dynasty {
                    label { "Academy Focus"
                        input { r#type: "range", min: "40", max: "95", value: "{f(\"academyFocus\")}", disabled: founder,
                            oninput: move |e| set("academyFocus", jsv::number(num(&Value::from(e.value())))) }
                        span { "{f(\"academyFocus\")}" }
                    }
                }
                label { "Attacking Style"
                    input { r#type: "range", min: "30", max: "95", value: "{f(\"attackingStyle\")}",
                        oninput: move |e| set("attackingStyle", jsv::number(num(&Value::from(e.value())))) }
                    span { "{f(\"attackingStyle\")}" }
                }
            }
            div { class: "setup-footer",
                p { class: "setup-summary", strong { "{club_label}" } "{summary}" }
                div { class: "setup-actions",
                    button { class: "home-menu-button", onclick: move |_| g.home_mode.set("menu".into()), "Back" }
                    button { class: "home-menu-button primary create-save", onclick: move |_| g.start_new_save(), "Create Save" }
                }
            }
        }
    }
}

#[component]
fn Shell() -> Element {
    let mut g = use_context::<Game>();
    let club = g.club.read().clone();
    let world = g.world.read().clone();
    let settings = g.settings.read().clone();
    let view = g.view.read().clone();
    let (tasks, visited, blocked, due) = g.task_status();
    let all_done = visited && !blocked;
    let done = g.completed_task_ids.read().clone();
    let remaining = tasks
        .iter()
        .filter(|t| !done.contains(&to_str(get(t, "id"))))
        .count();
    let done_count = tasks.len() - remaining;
    let progress = if tasks.is_empty() {
        100.0
    } else {
        done_count as f64 / tasks.len() as f64 * 100.0
    };
    let today = format!(
        "{} · MW {}",
        js::locale_date(
            &js::date_for(g.week.cloned(), g.day.cloned()),
            "en-US",
            &[("weekday", "short"), ("day", "numeric"), ("month", "short")]
        ),
        jsv::number_to_string(g.week.cloned())
    );
    let title = if all_done {
        None
    } else if blocked {
        Some(format!(
            "Play your fixture vs {} first",
            to_str(get(&due, "opponent"))
        ))
    } else {
        Some(format!(
            "Complete today's tasks first ({remaining} remaining)"
        ))
    };
    let mode = get(&club, "gameMode").clone();
    let mode_str = to_str(&mode);
    let rep = jsv::nn_v(get(&world, "managerRep"), &json!(40)).clone();
    let manager = get(&club, "managerName");
    let manager = if truthy(manager) {
        to_str(manager)
    } else {
        "Academy Director".into()
    };
    let save_message = g.save_message.read().clone();
    let compare_ids = g.compare_ids.read().clone();
    let show_compare = g.show_compare_modal.cloned();
    let compare_players = if compare_ids.is_empty() {
        Vec::new()
    } else {
        g.compare_players()
    };
    let mobile_open = g.mobile_sidebar_open.cloned();
    let unread = items(get(&world, "inbox"))
        .iter()
        .filter(|i| !truthy(get(i, "read")))
        .count();
    rsx! {
        div { id: "app",
            Sidebar {
                active_view: view.clone(), game_mode: mode_str.clone(), unread_count: unread, mobile_open,
            }
            main { id: "main-content", class: if truthy(get(&settings, "compactTables")) { "compact-tables" } else { "" },
                div { class: "mobile-header-bar",
                    button { class: "text-button", style: "display: inline-flex; align-items: center; gap: 8px; padding: 7px 12px;",
                        onclick: move |_| { let open = g.mobile_sidebar_open.cloned(); g.mobile_sidebar_open.set(!open); },
                        Icon { name: "menu", size: 16.0 } " Menu"
                    }
                    span { style: "font-family: var(--font-display); font-weight: 600; font-size: 0.95rem; color: var(--paper);", "{to_str(get(&club, \"name\"))}" }
                }
                header { class: "topbar",
                    div { class: "topbar-left",
                        div { class: "manager-profile",
                            p { class: "strip-club", title: "{manager}", "{to_str(get(&club, \"name\"))}" }
                            p { class: "strip-meta",
                                "{engine::game_modes::native::mode_label(&mode_str)} · {tier_name(get(&world, \"playerTier\"))} · Rep {to_str(&rep)}"
                            }
                        }
                    }
                    div { class: "strip-day",
                        span { class: "strip-date", "{today}" }
                        span { class: "strip-progress", style: "--done: {progress}%;",
                            span { class: "strip-progress-fill" }
                        }
                        span { class: "strip-tasks", "{done_count}/{tasks.len()} tasks" }
                    }
                    div { class: "topbar-actions",
                        if !save_message.is_empty() { span { class: "save-message", "{save_message}" } }
                        div { class: "budget-badge",
                            span { "Budget" }
                            strong { "{usd(num(get(&club, \"balance\")))}" }
                        }
                        button { class: "topbar-button accent", disabled: !all_done, title, onclick: move |_| g.handle_advance_day(), "Advance Day" }
                    }
                }
                ActiveView { view: view.clone() }
            }
            if !compare_ids.is_empty() && !show_compare {
                div { class: "compare-bar",
                    for p in compare_players.iter().cloned() {
                        div { key: "{to_str(get(&p, \"id\"))}", class: "compare-bar-chip",
                            span { "{to_str(get(&p, \"name\"))}" }
                            button { title: "Remove", onclick: move |_| g.remove_from_compare(get(&p, "id")), "×" }
                        }
                    }
                    button { class: "compare-bar-btn primary", disabled: compare_ids.len() < 2, onclick: move |_| g.show_compare_modal.set(true), "Compare ({compare_ids.len()})" }
                    button { class: "compare-bar-btn secondary", onclick: move |_| g.clear_compare(), "Clear" }
                }
            }
            PlayerModal {}
            if show_compare { PlayerCompareModal { players: compare_players.clone() } }
            CalendarModal {}
        }
    }
}

/// The `view === ...` switch.
#[component]
fn ActiveView(view: String) -> Element {
    match view.as_str() {
        "dashboard" => rsx! { Dashboard {} },
        "inbox" => rsx! { Inbox {} },
        "squad" => rsx! { Squad {} },
        "registration" => rsx! { Registration {} },
        "academy" => rsx! { Academy {} },
        "youth-competitions" => rsx! { YouthCompetitions {} },
        "recruitment" => rsx! { Recruitment {} },
        "league" => rsx! { League {} },
        "competitions" => rsx! { Competitions {} },
        "scouting" => rsx! { Scouting {} },
        "shortlist" => rsx! { Shortlist {} },
        "tactics" => rsx! { Tactics {} },
        "training" => rsx! { Training {} },
        "matchday" => rsx! { MatchdayView {} },
        "transfers" => rsx! { Transfers {} },
        "contracts" => rsx! { Contracts {} },
        "staff" => rsx! { StaffScreen {} },
        "finances" => rsx! { Finances {} },
        "analytics" => rsx! { Analytics {} },
        "facilities" => rsx! { Facilities {} },
        "legacy" => rsx! { Legacy {} },
        "settings" => rsx! { Settings {} },
        _ => rsx! {},
    }
}
