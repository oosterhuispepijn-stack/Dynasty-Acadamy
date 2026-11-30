//! The game state and every handler of `src/App.jsx`, in its order. React's `useState`s are
//! Dioxus signals in one `Copy` struct shared through context; handlers read the current values
//! and write the next ones, as the React closures did.

use dioxus::prelude::*;
use engine::constants::{ACADEMY_LEVELS, DEFAULT_TACTICS};
use engine::r#match::native::match_engine::Live;
use jsv::{
    Value, get, is_nullish, items, json, nn, num, number, or, path, same, spread, to_str, truthy,
};

use crate::js::{self, j, s};
use engine::session::Session;

pub const LEGACY_SAVE_KEY: &str = "dynasty-academy-save";
pub const SAVE_LIST_KEY: &str = "dynasty-academy-saves";
pub const MAX_COMPARE: usize = 4;

pub use engine::session::default_settings;

/// `WEEKLY_GAMEPLAY_LOOP`.
pub static WEEKLY_GAMEPLAY_LOOP: std::sync::LazyLock<Value> = std::sync::LazyLock::new(|| {
    json!([
        { "day": 1, "name": "Monday", "focus": "Training Centre", "summary": "Plan training, individual sessions, mentoring, and recovery.", "activities": [
            { "id": "training-plan", "title": "Individual Development Plans", "description": "Set training focuses and assign mentors in the Training Centre.", "view": "training", "action": "Open Training" },
            { "id": "recovery-check", "title": "Injury & Recovery Check", "description": "Review who is injured and who needs rest.", "view": "training", "action": "Check Fitness" },
            { "id": "mentor-review", "title": "Academy Review", "description": "Identify young players who need senior guidance this week.", "view": "academy", "action": "Review Academy" }
        ] },
        { "day": 2, "name": "Tuesday", "focus": "Scouting Day", "summary": "Review scout reports, observe potential talent, and invite players to trial sessions.", "activities": [
            { "id": "scout-reports", "title": "Review Scout Reports", "description": "Send scouts out or shortlist the most interesting targets.", "view": "scouting", "action": "Open Scouting" },
            { "id": "recruit-battles", "title": "Observe & Invite to Trial", "description": "Observe external youth targets and invite the best ones to a trial before rivals move in.", "view": "recruitment", "action": "Open Recruitment" }
        ] },
        { "day": 3, "name": "Wednesday", "focus": "Academy Review", "summary": "Analyse U13-U15 metrics, check U17 loan updates, and evaluate U19 first-team readiness.", "activities": [
            { "id": "academy-progress", "title": "U13-U19 Progress Review", "description": "Check age-group ratings, grades, contracts, and promotion readiness.", "view": "academy", "action": "Open Academy" },
            { "id": "youth-comps", "title": "Youth Competitions", "description": "Check age-group tables, development ratings, and youth cups.", "view": "youth-competitions", "action": "Open Youth" },
            { "id": "loan-updates", "title": "U17 Loan Updates", "description": "Check how loaned-out prospects are developing and send more out.", "view": "transfers", "action": "Open Loans" }
        ] },
        { "day": 4, "name": "Thursday", "focus": "Tactics Day", "summary": "Opponent analysis, formation and role adjustments, and match preparation.", "activities": [
            { "id": "opponent-analysis", "title": "Opponent Analysis", "description": "Scout the upcoming opponent's strength and tactical profile.", "view": "tactics", "action": "Analyse Opponent" },
            { "id": "formation-setup", "title": "Formation & Style", "description": "Pick your formation, playing style, and tactical sliders.", "view": "tactics", "action": "Adjust Tactics" },
            { "id": "match-squad", "title": "Match Squad Check", "description": "Inspect availability, suspensions, and form before matchday.", "view": "squad", "action": "Manage Squad" }
        ] },
        { "day": 5, "name": "Friday", "focus": "Club Day", "summary": "Contracts, finances, sponsors, staff, and player conversations.", "activities": [
            { "id": "club-finance", "title": "Financial Review", "description": "Balance sheet, sponsors, debt, and stadium plans.", "view": "finances", "action": "Open Finances" },
            { "id": "contract-talks", "title": "Contract Negotiations", "description": "Renew expiring deals and hand out professional contracts.", "view": "contracts", "action": "Open Contracts" },
            { "id": "inbox-check", "title": "Press & Player Welfare", "description": "Answer the press and resolve player life events.", "view": "inbox", "action": "Open Inbox" }
        ] },
        { "day": 6, "name": "Saturday", "focus": "Matchday", "summary": "First-team fixture, youth team fixtures, and live match management.", "activities": [
            { "id": "play-match", "title": "First-Team Fixture", "description": "Play or review the scheduled senior league or cup match.", "view": "matchday", "action": "Go To Matchday" },
            { "id": "youth-fixtures", "title": "Youth Team Fixtures", "description": "Check how your age groups got on this week.", "view": "youth-competitions", "action": "Open Youth" },
            { "id": "league-table", "title": "League Context", "description": "Check fixtures, results, and the table around the match.", "view": "league", "action": "Open League" }
        ] },
        { "day": 7, "name": "Sunday", "focus": "Weekly Report", "summary": "Review development, finances, results, and next steps.", "activities": [
            { "id": "weekly-report", "title": "Weekly Report", "description": "Development, youth, finance, injuries, and alerts in one place.", "view": "analytics", "action": "Open Report" },
            { "id": "next-week", "title": "Plan Next Week", "description": "Save the game and advance to Monday when ready.", "view": "dashboard", "action": "Stay Dashboard" }
        ] }
    ])
});

/// `getDayPlan(day)`.
pub fn day_plan(day: f64) -> Value {
    let list = items(&WEEKLY_GAMEPLAY_LOOP);
    list.iter()
        .find(|p| num(get(p, "day")) == day)
        .unwrap_or(&list[0])
        .clone()
}

/// `getEffectiveTasksForDay(day, gameMode)`.
/// The first-team fixture follows the calendar (Phase C): a day with a match gets it, a day
/// without one loses it, so the plan for a Tuesday or Sunday game asks for the match too.
pub fn tasks_for_day(day: f64, game_mode: &Value, fixture_today: bool) -> Vec<Value> {
    let plan = day_plan(day);
    let fallback = json!({ "id": "coach-default", "title": "Match Preparation", "description": "Review the squad and tune attacking style before matchday.", "view": "tactics", "action": "Review Tactics" });
    let mut activities: Vec<Value> = items(get(&plan, "activities"))
        .iter()
        .filter(|a| fixture_today || get(a, "id") != "play-match")
        .cloned()
        .collect();
    if fixture_today && !activities.iter().any(|a| get(a, "id") == "play-match") {
        let play = items(get(&day_plan(6.0), "activities"))
            .iter()
            .find(|a| get(a, "id") == "play-match")
            .cloned();
        if let Some(play) = play {
            activities.insert(0, play);
        }
    }
    let filtered = j(engine::game_modes::filter_tasks_for_mode(
        s(&Value::from(activities)),
        s(game_mode),
        s(&fallback),
    ));
    items(&filtered).to_vec()
}

/// `initialCompletedTaskIds(day, gameMode, currentView)`.
pub fn initial_completed(tasks: &[Value], view: &str) -> Vec<String> {
    tasks
        .iter()
        .filter(|t| get(t, "view") == view)
        .map(|t| to_str(get(t, "id")))
        .collect()
}

/// `getSafeView(view, gameMode)`.
pub fn safe_view(view: &str, game_mode: &Value) -> String {
    to_str(&j(engine::game_modes::get_safe_view(
        s(&json!(view)),
        s(game_mode),
    )))
}

pub use engine::session::default_new_save_form;

/// `readSavedGames()`.
pub fn read_saved_games() -> Value {
    if let Some(stored) = js::get_item(SAVE_LIST_KEY) {
        return match js::parse(&stored) {
            Ok(saves) if saves.is_array() => saves,
            _ => json!([]),
        };
    }
    let Some(legacy) = js::get_item(LEGACY_SAVE_KEY).filter(|l| !l.is_empty()) else {
        return json!([]);
    };
    let Ok(data) = js::parse(&legacy) else {
        return json!([]);
    };
    let name = path(&data, &["club", "name"]);
    let slot = if truthy(name) {
        name.clone()
    } else {
        json!("Legacy Save")
    };
    let migrated =
        json!({ "id": "legacy-save", "slotName": slot, "savedAt": js::now_iso(), "data": data });
    let list = json!([migrated]);
    js::set_item(SAVE_LIST_KEY, &js::stringify(&list));
    js::remove_item(LEGACY_SAVE_KEY);
    list
}

fn default_club() -> Value {
    json!({
        "id": "player-club", "name": "Dynasty FC", "gameMode": "dynasty", "balance": 1000000, "reputation": 72,
        "level": 8, "prestige": 68, "academyLevel": 3, "debt": 0, "squad": [], "academy": [], "transferList": [],
        "sponsorDeal": null, "staffList": [], "stadium": { "name": "Dynasty Arena", "capacity": 2500 },
        "facilities": j(engine::constants::default_facilities()),
        "staff": { "headOfYouth": { "name": "Marcus Thorne", "skill": 75, "wage": 5000 }, "coach": { "name": "Elena Rodriguez", "skill": 82, "wage": 8000 } },
        "tactics": DEFAULT_TACTICS.clone(), "youthTactics": j(engine::constants::default_youth_tactics()),
        "dna": { "academyFocus": 80, "attackingStyle": 65, "type": "technique", "secondaryTypes": [] }
    })
}

/// A live match in progress: the engine state and the prepared fixture.
pub struct LiveMatch {
    pub engine: Live,
    pub prep: Value,
}

/// Every `useState` of `App`.
#[derive(Clone, Copy)]
pub struct Game {
    pub game_started: Signal<bool>,
    pub saved_games: Signal<Value>,
    pub active_save_id: Signal<Option<String>>,
    pub home_mode: Signal<String>,
    pub new_save_form: Signal<Value>,
    pub save_message: Signal<String>,
    pub week: Signal<f64>,
    pub season: Signal<f64>,
    pub day: Signal<f64>,
    pub view: Signal<String>,
    pub selected_player: Signal<Value>,
    pub compare_ids: Signal<Vec<Value>>,
    pub show_compare_modal: Signal<bool>,
    pub player_id_counter: Signal<f64>,
    pub show_calendar_modal: Signal<bool>,
    pub mobile_sidebar_open: Signal<bool>,
    pub scout_reports: Signal<Value>,
    pub transfer_targets: Signal<Value>,
    pub last_match_report: Signal<Value>,
    pub live_match: Signal<Option<LiveMatch>>,
    pub completed_task_ids: Signal<Vec<String>>,
    pub transfer_message: Signal<String>,
    pub contract_message: Signal<String>,
    pub recruit_message: Signal<String>,
    pub scout_mission_message: Signal<String>,
    pub settings: Signal<Value>,
    pub world: Signal<Value>,
    pub club: Signal<Value>,
    pub schedule: Signal<Value>,
}

/// The state from `useState`'s initial values plus the background default game.
pub fn use_game() -> Game {
    let game = Game {
        game_started: use_signal(|| false),
        saved_games: use_signal(read_saved_games),
        active_save_id: use_signal(|| None),
        home_mode: use_signal(|| "menu".to_string()),
        new_save_form: use_signal(default_new_save_form),
        save_message: use_signal(String::new),
        week: use_signal(|| 1.0),
        season: use_signal(|| 1.0),
        day: use_signal(|| 1.0),
        view: use_signal(|| "dashboard".to_string()),
        selected_player: use_signal(|| Value::Null),
        compare_ids: use_signal(Vec::new),
        show_compare_modal: use_signal(|| false),
        player_id_counter: use_signal(|| 1.0),
        show_calendar_modal: use_signal(|| false),
        mobile_sidebar_open: use_signal(|| false),
        scout_reports: use_signal(|| json!([])),
        transfer_targets: use_signal(|| json!([])),
        last_match_report: use_signal(|| Value::Null),
        live_match: use_signal(|| None),
        completed_task_ids: use_signal(Vec::new),
        transfer_message: use_signal(String::new),
        contract_message: use_signal(String::new),
        recruit_message: use_signal(String::new),
        scout_mission_message: use_signal(String::new),
        settings: use_signal(|| default_settings("dynasty")),
        world: use_signal(|| {
            engine::game::native::create_world(
                &json!("Dynasty FC"),
                2.0,
                json!("academy-director"),
                "dynasty",
            )
        }),
        club: use_signal(default_club),
        schedule: use_signal(|| json!([])),
    };
    // The background default game (`useEffect` on mount).
    use_hook(move || {
        let _ = engine::rng::set_seed(serde_json::Value::from(
            (js_sys::Date::now() % 4_294_967_296.0).floor(),
        ));
        let mut g = game;
        let (squad, academy, next_id) = engine::session::starting_squads("technique");
        let world = engine::game::native::create_world(
            &json!("Dynasty FC"),
            2.0,
            json!("academy-director"),
            "dynasty",
        );
        g.player_id_counter.set(next_id);
        g.world.set(world.clone());
        g.club.with_mut(|c| {
            jsv::set(c, "squad", squad);
            jsv::set(c, "academy", academy);
        });
        let mut s = g.session();
        s.generate_schedule(1.0);
        g.schedule.set(s.schedule);
    });
    game
}

use engine::session::{merged, with_id, without_id};

impl Game {
    /// `startNewSave()`.
    pub fn start_new_save(&mut self) {
        let mut form = self.new_save_form.read().clone();
        // Every save runs on the seeded RNG (ADR-031); the clock picks the seed.
        jsv::set(
            &mut form,
            "seed",
            number((js_sys::Date::now() % 4_294_967_296.0).floor()),
        );
        let s = Session::new_save(&form);
        self.view.set("dashboard".into());
        self.selected_player.set(Value::Null);
        self.compare_ids.set(Vec::new());
        self.show_compare_modal.set(false);
        self.show_calendar_modal.set(false);
        self.last_match_report.set(Value::Null);
        self.active_save_id.set(None);
        self.save_message.set(String::new());
        self.commit(s);
        let tasks = self.tasks_today();
        self.completed_task_ids
            .set(initial_completed(&tasks, "dashboard"));
        self.game_started.set(true);
    }

    /// `saveGame(prefix)`.
    pub fn save_game(&mut self, prefix: &str) {
        let active = self.active_save_id.read().clone();
        let save_id = active.clone().unwrap_or_else(js::random_id);
        let saved = self.saved_games.read().clone();
        let club = self.club.read().clone();
        let world = self.world.read().clone();
        let slot_name = match &active {
            Some(id) => {
                let found = items(&saved)
                    .iter()
                    .find(|x| get(x, "id") == id.as_str())
                    .map(|x| get(x, "slotName").clone());
                match found {
                    Some(n) if truthy(&n) => n,
                    _ => get(&club, "name").clone(),
                }
            }
            None => {
                let typed = engine::save_compatibility::native::js_trim(&to_str(get(
                    &self.new_save_form.read(),
                    "slotName",
                )))
                .to_string();
                if typed.is_empty() {
                    get(&club, "name").clone()
                } else {
                    Value::from(typed)
                }
            }
        };
        let (week, season, day) = (*self.week.read(), *self.season.read(), *self.day.read());
        let data = json!({
            "schemaVersion": 5, "week": number(week), "season": number(season), "day": number(day), "view": self.view.read().clone(),
            "playerIdCounter": number(*self.player_id_counter.read()), "scoutReports": self.scout_reports.read().clone(),
            "transferTargets": self.transfer_targets.read().clone(),
            "completedTaskIds": self.completed_task_ids.read().iter().map(|x| Value::from(x.clone())).collect::<Vec<_>>(),
            "settings": self.settings.read().clone(), "club": club.clone(), "world": world.clone(), "schedule": self.schedule.read().clone()
        });
        let manager = get(&club, "managerName");
        let record = json!({
            "schemaVersion": 5, "id": save_id.clone(), "slotName": slot_name.clone(), "clubName": get(&club, "name"),
            "managerName": if truthy(manager) { manager.clone() } else { json!("Academy Director") }, "savedAt": js::now_iso(),
            "summary": {
                "season": number(season), "week": number(week), "day": number(day), "mode": get(&club, "gameMode"),
                "difficulty": get(&world, "difficulty"), "tier": get(&world, "playerTier"), "balance": get(&club, "balance"),
                "academyLevel": get(&club, "academyLevel")
            },
            "data": data
        });
        let mut next = vec![record];
        next.extend(
            items(&saved)
                .iter()
                .filter(|x| get(x, "id") != save_id.as_str())
                .cloned(),
        );
        let next = Value::from(next);
        if !js::set_item(SAVE_LIST_KEY, &js::stringify(&next)) {
            self.save_message
                .set("Save failed: storage is full. Delete an old save and try again.".into());
            return;
        }
        self.saved_games.set(next);
        self.active_save_id.set(Some(save_id));
        self.save_message
            .set(format!("{prefix} {}", to_str(&slot_name)));
    }

    /// `loadSavedGame(saveId)`.
    pub fn load_saved_game(&mut self, save_id: &str) {
        let saved = self.saved_games.read().clone();
        let Some(record) = items(&saved)
            .iter()
            .find(|x| get(x, "id") == save_id)
            .cloned()
        else {
            return;
        };
        match engine::save_compatibility::native::migrate_save_data(get(&record, "data")) {
            Ok(data) => {
                let d = |k: &str, def: f64| nn(get(&data, k), def);
                self.week.set(d("week", 1.0));
                self.season.set(d("season", 1.0));
                self.day.set(d("day", 1.0));
                let mode = path(&data, &["club", "gameMode"]);
                let mode = if truthy(mode) {
                    mode.clone()
                } else {
                    json!("dynasty")
                };
                let view = get(&data, "view");
                let view = if is_nullish(view) {
                    "dashboard".to_string()
                } else {
                    to_str(view)
                };
                self.view.set(safe_view(&view, &mode));
                self.selected_player.set(Value::Null);
                self.compare_ids.set(Vec::new());
                self.show_compare_modal.set(false);
                self.player_id_counter
                    .set(num(get(&data, "playerIdCounter")));
                self.show_calendar_modal.set(false);
                self.scout_reports
                    .set(jsv::nn_v(get(&data, "scoutReports"), &json!([])).clone());
                self.transfer_targets
                    .set(jsv::nn_v(get(&data, "transferTargets"), &json!([])).clone());
                self.last_match_report.set(Value::Null);
                let mut ids: Vec<String> = Vec::new();
                for id in items(get(&data, "completedTaskIds")) {
                    let id = to_str(id);
                    if !ids.contains(&id) {
                        ids.push(id);
                    }
                }
                self.completed_task_ids.set(ids);
                self.settings.set(get(&data, "settings").clone());
                let mut club = spread(get(&data, "club"));
                club.insert("gameMode", mode);
                self.club.set(Value::from(club));
                self.world.set(get(&data, "world").clone());
                self.schedule.set(get(&data, "schedule").clone());
                self.game_started.set(true);
                self.active_save_id.set(Some(to_str(get(&record, "id"))));
                self.session().reseed();
                self.save_message.set(String::new());
            }
            Err(error) => {
                let message = error
                    .split_once(": ")
                    .map_or(error.as_str(), |(_, m)| m)
                    .to_string();
                let message = if message.is_empty() {
                    "invalid save data".to_string()
                } else {
                    message
                };
                js::alert(&format!(
                    "Could not load this save: {message}. The save was kept."
                ));
            }
        }
    }

    /// `deleteSavedGame(saveId)`.
    pub fn delete_saved_game(&mut self, save_id: &str) {
        let saved = self.saved_games.read().clone();
        let Some(record) = items(&saved)
            .iter()
            .find(|x| get(x, "id") == save_id)
            .cloned()
        else {
            return;
        };
        let name = [
            get(&record, "slotName"),
            get(&record, "clubName"),
            path(&record, &["data", "club", "name"]),
        ]
        .into_iter()
        .find(|v| truthy(v))
        .map_or_else(|| "this save".to_string(), to_str);
        if !js::confirm(&format!("Delete \"{name}\"? This cannot be undone.")) {
            return;
        }
        let next: Vec<Value> = items(&saved)
            .iter()
            .filter(|x| get(x, "id") != save_id)
            .cloned()
            .collect();
        let empty = next.is_empty();
        let next = Value::from(next);
        js::set_item(SAVE_LIST_KEY, &js::stringify(&next));
        self.saved_games.set(next);
        if self.active_save_id.read().as_deref() == Some(save_id) {
            self.active_save_id.set(None);
        }
        if empty {
            self.home_mode.set("menu".into());
        }
    }

    /// The latest save by `savedAt`.
    pub fn latest_save(&self) -> Option<Value> {
        let saved = self.saved_games.read();
        let mut list: Vec<&Value> = items(&saved).iter().collect();
        crate::js::sort_by(&mut list, |a, b| {
            let d = js::time_of(get(b, "savedAt")) - js::time_of(get(a, "savedAt"));
            d.partial_cmp(&0.0).unwrap_or(std::cmp::Ordering::Equal)
        });
        list.first().map(|v| (*v).clone())
    }

    /// `continueLatestSave()`.
    pub fn continue_latest_save(&mut self) {
        if let Some(latest) = self.latest_save() {
            self.load_saved_game(&to_str(get(&latest, "id")));
        }
    }

    /// `persistSavedGames(next)`.
    fn persist_saved_games(&mut self, next: Value) -> bool {
        if !js::set_item(SAVE_LIST_KEY, &js::stringify(&next)) {
            js::alert("Storage is full. Delete or export an old save and try again.");
            return false;
        }
        self.saved_games.set(next);
        true
    }

    /// `renameSavedGame(saveId)`.
    pub fn rename_saved_game(&mut self, save_id: &str) {
        let saved = self.saved_games.read().clone();
        let Some(record) = items(&saved)
            .iter()
            .find(|x| get(x, "id") == save_id)
            .cloned()
        else {
            return;
        };
        let current = get(&record, "slotName");
        let Some(name) = js::prompt(
            "New save name:",
            &if truthy(current) {
                to_str(current)
            } else {
                String::new()
            },
        ) else {
            return;
        };
        let name = engine::save_compatibility::native::js_trim(&name).to_string();
        if name.is_empty() {
            return;
        }
        let next = items(&saved)
            .iter()
            .map(|x| {
                if get(x, "id") == save_id {
                    merged(x, json!({ "slotName": name.clone() }))
                } else {
                    x.clone()
                }
            })
            .collect::<Vec<_>>();
        self.persist_saved_games(Value::from(next));
    }

    /// `duplicateSavedGame(saveId)`.
    pub fn duplicate_saved_game(&mut self, save_id: &str) {
        let saved = self.saved_games.read().clone();
        let Some(record) = items(&saved)
            .iter()
            .find(|x| get(x, "id") == save_id)
            .cloned()
        else {
            return;
        };
        let copy = merged(
            &record,
            json!({ "id": js::random_id(), "slotName": format!("{} (copy)", to_str(get(&record, "slotName"))), "savedAt": js::now_iso() }),
        );
        let mut next = vec![copy];
        next.extend(items(&saved).iter().cloned());
        self.persist_saved_games(Value::from(next));
    }

    /// `exportSavedGame(saveId)`: downloads the record as `<slot>.dynasty.json`.
    pub fn export_saved_game(&self, save_id: &str) {
        let saved = self.saved_games.read().clone();
        let Some(record) = items(&saved)
            .iter()
            .find(|x| get(x, "id") == save_id)
            .cloned()
        else {
            return;
        };
        let slot = get(&record, "slotName");
        let slot = if truthy(slot) {
            to_str(slot)
        } else {
            "save".into()
        };
        let mut file = String::new();
        let mut in_run = false;
        for c in slot.chars() {
            if c.is_ascii_alphanumeric() || c == '_' || c == '-' {
                file.push(c);
                in_run = false;
            } else if !in_run {
                file.push('_');
                in_run = true;
            }
        }
        download(&format!("{file}.dynasty.json"), &js::stringify(&record));
    }

    /// `importSavedGame(text)` after the file is read.
    pub fn import_saved_game(&mut self, text: &str) {
        let outcome = js::parse(text).and_then(|parsed| {
            engine::save_compatibility::native::validate_imported_save(&parsed)
                .map(|data| (parsed, data))
                .map_err(|e| e.split_once(": ").map_or(e.clone(), |(_, m)| m.to_string()))
        });
        match outcome {
            Ok((parsed, data)) => {
                let slot = get(&parsed, "slotName");
                let club_name = path(&data, &["club", "name"]);
                let slot = if truthy(slot) {
                    slot.clone()
                } else if truthy(club_name) {
                    club_name.clone()
                } else {
                    json!("Imported Save")
                };
                let manager = path(&data, &["club", "managerName"]);
                let record = json!({
                    "schemaVersion": 5, "id": js::random_id(), "slotName": slot, "clubName": club_name,
                    "managerName": if truthy(manager) { manager.clone() } else { json!("Academy Director") },
                    "summary": get(&parsed, "summary"), "savedAt": js::now_iso(), "data": data
                });
                let mut next = vec![record];
                next.extend(items(&self.saved_games.read()).iter().cloned());
                self.persist_saved_games(Value::from(next));
            }
            Err(message) => {
                let message = if message.is_empty() {
                    "invalid save data".to_string()
                } else {
                    message
                };
                js::alert(&format!(
                    "Could not import save: {message}. Existing saves were not changed."
                ));
            }
        }
    }

    /// The save's state as an engine session (ADR-031).
    pub fn session(&self) -> Session {
        Session {
            week: *self.week.read(),
            season: *self.season.read(),
            day: *self.day.read(),
            player_id_counter: *self.player_id_counter.read(),
            club: self.club.read().clone(),
            world: self.world.read().clone(),
            schedule: self.schedule.read().clone(),
            settings: self.settings.read().clone(),
            scout_reports: self.scout_reports.read().clone(),
            transfer_targets: self.transfer_targets.read().clone(),
        }
    }

    /// Writes a session back into the signals.
    pub fn commit(&mut self, s: Session) {
        self.week.set(s.week);
        self.season.set(s.season);
        self.day.set(s.day);
        self.player_id_counter.set(s.player_id_counter);
        self.club.set(s.club);
        self.world.set(s.world);
        self.schedule.set(s.schedule);
        self.settings.set(s.settings);
        self.scout_reports.set(s.scout_reports);
        self.transfer_targets.set(s.transfer_targets);
    }

    /// `calculateWageBill()`.
    pub fn wage_bill(&self) -> f64 {
        self.session().wage_bill()
    }

    /// `advanceDay()`: the next day, and the weekly tick after Sunday.
    pub fn advance_day(&mut self) {
        let mut s = self.session();
        s.advance_day();
        self.commit(s);
        let view = self.view.read().clone();
        let tasks = self.tasks_today();
        self.completed_task_ids
            .set(initial_completed(&tasks, &view));
    }

    /// Puts a player on or off a registration list (Phase E); the message to show.
    pub fn set_registered(&mut self, id: &Value, on: bool, continental: bool) -> String {
        let mut s = self.session();
        let out = s.set_registered(id, on, continental);
        self.commit(s);
        out.err().unwrap_or_default()
    }

    /// Registers the strongest legal lists.
    pub fn auto_register(&mut self) {
        let mut s = self.session();
        s.auto_register();
        self.commit(s);
    }

    /// Confirms this window's lists; the message to show.
    pub fn confirm_registration(&mut self) -> String {
        let mut s = self.session();
        let out = s.confirm_registration();
        self.commit(s);
        out.unwrap_or_else(|e| e)
    }

    /// Signs a free agent; the message.
    pub fn sign_free_agent(&mut self, id: &Value) -> String {
        let mut s = self.session();
        let m = s.sign_free_agent(id);
        self.commit(s);
        m
    }

    /// Uses a buy-back clause (Phase H); the message.
    pub fn activate_buy_back(&mut self, id: &Value) -> String {
        let mut s = self.session();
        let m = s.activate_buy_back(id);
        self.commit(s);
        m
    }

    /// Retain or release an academy player whose deal ends (Phase D); the outcome message.
    pub fn decide_youth(&mut self, id: &Value, retain: bool) -> String {
        let mut s = self.session();
        let message = s.decide_youth(id, retain);
        self.commit(s);
        message
    }

    /// `promotePlayer(id)`.
    pub fn promote_player(&mut self, id: &Value) {
        let mut s = self.session();
        s.promote_player(id);
        self.commit(s);
    }

    /// `toggleCompareSelection(id)`.
    pub fn toggle_compare(&mut self, id: &Value) {
        self.compare_ids.with_mut(|ids| {
            if let Some(i) = ids.iter().position(|x| same(x, id)) {
                ids.remove(i);
            } else if ids.len() < MAX_COMPARE {
                ids.push(id.clone());
            }
        });
    }

    /// `removeFromCompare(id)`.
    pub fn remove_from_compare(&mut self, id: &Value) {
        self.compare_ids
            .with_mut(|ids| ids.retain(|x| !same(x, id)));
        if self.compare_ids.read().len() < 2 {
            self.show_compare_modal.set(false);
        }
    }

    /// `clearCompareSelection()`.
    pub fn clear_compare(&mut self) {
        self.compare_ids.set(Vec::new());
        self.show_compare_modal.set(false);
    }

    /// `prepareMatch()`: this week's fixture checked and both teams assembled.
    fn prepare_match(&self) -> Value {
        self.session().prepare_match()
    }

    /// Today's tasks, with the first-team fixture when the calendar has a match today.
    pub fn tasks_today(&self) -> Vec<Value> {
        let s = self.session();
        let today = s
            .player_fixtures()
            .iter()
            .any(|f| num(get(f, "week")) == s.week && num(get(f, "day")) == s.day);
        tasks_for_day(s.day, get(&s.club, "gameMode"), today)
    }

    fn todays_tasks_visited(&self) -> bool {
        let tasks = self.tasks_today();
        let done = self.completed_task_ids.read();
        tasks.iter().all(|t| done.contains(&to_str(get(t, "id"))))
    }

    /// `completeCupMatch` / `completeLeagueMatch`: applies the result, then the optional
    /// auto-advance and autosave.
    fn complete_match(&mut self, result: &Value, prep: &Value) -> Value {
        let mut s = self.session();
        let applied = s.complete_match(result, prep);
        if !truthy(get(&applied, "ok")) {
            return json!({ "ok": false, "message": get(&applied, "message") });
        }
        self.commit(s);
        self.last_match_report.set(get(&applied, "report").clone());
        if truthy(get(&self.settings.read(), "autoAdvanceAfterMatch"))
            && self.todays_tasks_visited()
        {
            self.advance_day();
            self.save_game("Autosaved");
        }
        json!({ "ok": true, "message": get(&applied, "message") })
    }

    /// `startMatchday()`: kicks off a live match for this week's fixture.
    pub fn start_matchday(&mut self) -> Value {
        if self.live_match.read().is_some() {
            return json!({ "ok": false, "message": "A match is already in progress." });
        }
        let prep = self.prepare_match();
        if !truthy(get(&prep, "ok")) {
            return prep;
        }
        let mut options = spread(get(&prep, "options"));
        options.insert(
            "aiSides",
            json!([if truthy(get(&prep, "isPlayerHome")) {
                "away"
            } else {
                "home"
            }]),
        );
        let engine = Live::create(
            get(&prep, "homeTeam"),
            get(&prep, "awayTeam"),
            &Value::from(options),
        );
        self.live_match.set(Some(LiveMatch { engine, prep }));
        json!({ "ok": true, "message": "" })
    }

    /// `finishLiveMatch()`.
    pub fn finish_live_match(&mut self) -> Value {
        let Some(live) = self.live_match.write().take() else {
            return json!({ "ok": false, "message": "No live match in progress." });
        };
        let result = live.engine.finalize();
        self.complete_match(&result, &live.prep)
    }

    /// `generateScoutReports()`.
    pub fn generate_scout_reports(&mut self) {
        let mut s = self.session();
        s.generate_scout_reports();
        self.commit(s);
    }

    /// `startScoutMission({ country, budget, positions })`.
    pub fn start_scout_mission(&mut self, country: &Value, budget: &Value, positions: &Value) {
        let amount = jsv::round(or(&number(num(budget)), 0.0));
        let min = engine::scouting_missions::MIN_SCOUT_BUDGET;
        if amount < min {
            self.scout_mission_message
                .set(format!("Minimum scouting budget is {}.", js::money(min)));
            return;
        }
        if num(get(&self.club.read(), "balance")) < amount {
            self.scout_mission_message
                .set("Not enough funds for that scouting budget.".into());
            return;
        }
        let mission = engine::scouting_missions::native::create(
            &json!({ "country": country, "budget": number(amount), "positions": positions, "week": number(*self.week.read()), "season": number(*self.season.read()) }),
        );
        self.club.with_mut(|c| {
            let b = num(get(c, "balance")) - amount;
            jsv::set(c, "balance", number(b));
        });
        self.world.with_mut(|w| {
            let mut list = items(get(w, "scoutMissions")).to_vec();
            list.push(mission);
            jsv::set(w, "scoutMissions", Value::from(list));
        });
        let country_name = to_str(get(
            engine::scouting_missions::native::scout_country(country),
            "name",
        ));
        self.scout_mission_message.set(format!(
            "Scouts dispatched to {country_name} with a {} budget — report due in 4 weeks.",
            js::money(amount)
        ));
    }

    /// `dismissScoutedPlayer(id)`.
    pub fn dismiss_scouted_player(&mut self, id: &Value) {
        let reports = without_id(&self.scout_reports.read(), id);
        self.scout_reports.set(reports);
        let targets = without_id(&self.transfer_targets.read(), id);
        self.transfer_targets.set(targets);
    }

    /// The due, unplayed senior fixture (`getDueUnplayedFixture`).
    pub fn due_unplayed_fixture(&self) -> Value {
        self.session().due_unplayed_fixture()
    }

    /// (today's tasks, all visited, matchday blocked, due fixture).
    pub fn task_status(&self) -> (Vec<Value>, bool, bool, Value) {
        let tasks = self.tasks_today();
        let due = self.due_unplayed_fixture();
        let done = self.completed_task_ids.read();
        let visited = tasks.iter().all(|t| done.contains(&to_str(get(t, "id"))));
        let blocked = tasks.iter().any(|t| get(t, "id") == "play-match") && truthy(&due);
        (tasks, visited, blocked, due)
    }

    /// `handleAdvanceDay()`.
    pub fn handle_advance_day(&mut self) {
        let (_, visited, blocked, due) = self.task_status();
        if !(visited && !blocked) {
            return;
        }
        if self.live_match.read().is_some() {
            return;
        }
        if truthy(&due) {
            let label = if truthy(get(&due, "isCup")) {
                format!("{} tie", to_str(get(&due, "competition")))
            } else {
                "league fixture".into()
            };
            self.save_message.set(format!(
                "Play your {label} vs {} in Matchday before advancing.",
                to_str(get(&due, "opponent"))
            ));
            let mode = get(&self.club.read(), "gameMode").clone();
            // A mode without the Matchday screen plays the fixture on instant result as the
            // day advances (the session never skips a due fixture).
            if safe_view("matchday", &mode) == "matchday" {
                self.view.set("matchday".into());
                return;
            }
        }
        self.advance_day();
        self.save_message.set(String::new());
        self.transfer_message.set(String::new());
        self.contract_message.set(String::new());
        self.recruit_message.set(String::new());
        self.save_game("Autosaved");
    }

    /// `returnHome()`.
    pub fn return_home(&mut self) {
        self.game_started.set(false);
        self.home_mode.set("menu".into());
        self.save_message.set(String::new());
    }

    /// `navigateToView(view)`.
    pub fn navigate(&mut self, target: &str) {
        if target == "inbox" {
            self.world.with_mut(|w| {
                let inbox: Vec<Value> = items(get(w, "inbox"))
                    .iter()
                    .map(|i| merged(i, json!({ "read": true })))
                    .collect();
                jsv::set(w, "inbox", Value::from(inbox));
            });
        }
        let mode = get(&self.club.read(), "gameMode").clone();
        let view = safe_view(target, &mode);
        self.view.set(view.clone());
        let matching: Vec<String> = self
            .tasks_today()
            .iter()
            .filter(|t| get(t, "view") == view.as_str())
            .map(|t| to_str(get(t, "id")))
            .collect();
        if !matching.is_empty() {
            self.completed_task_ids.with_mut(|ids| {
                for id in matching {
                    if !ids.contains(&id) {
                        ids.push(id);
                    }
                }
            });
        }
    }

    /// `addScoutTarget(id)`.
    pub fn add_scout_target(&mut self, id: &Value) {
        let mut s = self.session();
        s.add_scout_target(id);
        self.commit(s);
    }

    /// `bidOnTarget(id, amount)`.
    pub fn bid_on_target(&mut self, id: &Value, amount: f64) {
        let mut s = self.session();
        let (_, message) = s.bid_on_target(id, amount);
        self.commit(s);
        if !message.is_empty() {
            self.transfer_message.set(message);
        }
    }

    /// `respondToOffer(offerId, accept)`.
    pub fn respond_to_offer(&mut self, offer_id: &Value, accept: bool) {
        let mut s = self.session();
        let message = s.respond_to_offer(offer_id, accept);
        self.commit(s);
        if !message.is_empty() {
            self.transfer_message.set(message);
        }
    }

    /// `toggleTransferList(id)`.
    pub fn toggle_transfer_list(&mut self, id: &Value) {
        self.club.with_mut(|c| {
            let mut list = items(get(c, "transferList")).to_vec();
            if list.iter().any(|x| same(x, id)) {
                list.retain(|x| !same(x, id));
            } else {
                list.push(id.clone());
            }
            jsv::set(c, "transferList", Value::from(list));
        });
    }

    /// `sellPlayer(id, sellOnPct)`.
    pub fn sell_player(&mut self, id: &Value, sell_on_pct: f64) {
        let mut s = self.session();
        let message = s.sell_player(id, sell_on_pct);
        self.commit(s);
        if !message.is_empty() {
            self.transfer_message.set(message);
        }
    }

    /// `respondToAgentOffer(accept)`.
    pub fn respond_to_agent_offer(&mut self, accept: bool) {
        let mut s = self.session();
        let message = s.respond_to_agent_offer(accept);
        self.commit(s);
        if !message.is_empty() {
            self.transfer_message.set(message);
        }
    }

    /// `loanOutPlayer(id)`.
    pub fn loan_out_player(&mut self, id: &Value) {
        let Some(player) = js::find_by_id(get(&self.club.read(), "academy"), id).cloned() else {
            return;
        };
        let check = engine::transfers::native::can_loan_out(&player);
        if !truthy(get(&check, "allowed")) {
            self.transfer_message.set(to_str(get(&check, "reason")));
            return;
        }
        let destination = engine::transfers::native::loan_destination(&self.world.read());
        self.club.with_mut(|c| {
            let academy = with_id(get(c, "academy"), id, |p| {
                merged(
                    p,
                    json!({ "loanedTo": destination.clone(), "hasBeenLoaned": true }),
                )
            });
            jsv::set(c, "academy", academy);
        });
        self.transfer_message.set(format!(
            "{} joins {} on loan until the end of the season (+40% development).",
            to_str(get(&player, "name")),
            to_str(&destination)
        ));
    }

    /// `offerContract(id, wage, years, isAcademy)`.
    pub fn offer_contract(&mut self, id: &Value, wage: f64, years: f64, is_academy: bool) {
        let mut s = self.session();
        let (_, message) = s.offer_contract(id, wage, years, is_academy);
        self.commit(s);
        if !message.is_empty() {
            self.contract_message.set(message);
        }
    }

    /// `hireStaff(id)`.
    pub fn hire_staff(&mut self, id: &Value) {
        let Some(candidate) = js::find_by_id(get(&self.world.read(), "staffMarket"), id).cloned()
        else {
            return;
        };
        self.club.with_mut(|c| {
            let mut list = items(get(c, "staffList")).to_vec();
            list.push(candidate);
            jsv::set(c, "staffList", Value::from(list));
        });
        self.world.with_mut(|w| {
            let market = without_id(get(w, "staffMarket"), id);
            jsv::set(w, "staffMarket", market);
        });
    }

    /// `fireStaff(id)`.
    pub fn fire_staff(&mut self, id: &Value) {
        self.club.with_mut(|c| {
            let list = without_id(get(c, "staffList"), id);
            jsv::set(c, "staffList", list);
        });
    }

    /// `findRecruitTargets()`.
    pub fn find_recruit_targets(&mut self) {
        let club = self.club.read().clone();
        if !engine::recruitment::native::can_recruit_externally(&club) {
            return;
        }
        let start = *self.player_id_counter.read();
        let targets: Vec<Value> = (0..3)
            .map(|i| {
                engine::recruitment::native::create_target(
                    number(start + f64::from(i)),
                    &club,
                    &json!({}),
                )
            })
            .collect();
        self.player_id_counter.set(start + 3.0);
        self.world.with_mut(|w| {
            let mut list: Vec<Value> = items(get(w, "recruitmentTargets"))
                .iter()
                .filter(|t| get(t, "status") == "monitoring" || get(t, "status") == "battle")
                .cloned()
                .collect();
            list.extend(targets);
            jsv::set(w, "recruitmentTargets", Value::from(list));
        });
        // Their potential follows the intake rates (normalize_prospects).
        let mut s = self.session();
        s.normalize_prospects();
        self.commit(s);
        self.recruit_message
            .set("3 new external prospects identified by your youth scouts.".into());
    }

    /// `handleRecruitAction(playerId, actionId)`.
    pub fn recruit_action(&mut self, player_id: &Value, action_id: &Value) {
        let world = self.world.read().clone();
        let Some(target) = items(get(&world, "recruitmentTargets"))
            .iter()
            .find(|t| same(path(t, &["player", "id"]), player_id))
            .cloned()
        else {
            return;
        };
        let club = self.club.read().clone();
        let outcome = engine::recruitment::native::apply_recruit_action(&target, action_id, &club);
        let cost = get(&outcome, "cost");
        if truthy(cost) && num(get(&club, "balance")) < num(cost) {
            self.recruit_message
                .set("Not enough funds for that action.".into());
            return;
        }
        if truthy(cost) {
            let c = num(cost);
            self.club.with_mut(|club| {
                let b = num(get(club, "balance")) - c;
                jsv::set(club, "balance", number(b));
            });
        }
        let next = get(&outcome, "target").clone();
        if get(&next, "status") == "signed" {
            let signed = merged(
                get(&next, "player"),
                json!({ "scoutedLevel": 3, "homegrown": true }),
            );
            self.club.with_mut(|c| {
                let mut academy = items(get(c, "academy")).to_vec();
                academy.push(signed);
                jsv::set(c, "academy", Value::from(academy));
            });
            self.world.with_mut(|w| {
                let list: Vec<Value> = items(get(w, "recruitmentTargets"))
                    .iter()
                    .filter(|t| !same(path(t, &["player", "id"]), player_id))
                    .cloned()
                    .collect();
                jsv::set(w, "recruitmentTargets", Value::from(list));
            });
        } else {
            self.world.with_mut(|w| {
                let list: Vec<Value> = items(get(w, "recruitmentTargets"))
                    .iter()
                    .map(|t| {
                        if same(path(t, &["player", "id"]), player_id) {
                            next.clone()
                        } else {
                            t.clone()
                        }
                    })
                    .collect();
                jsv::set(w, "recruitmentTargets", Value::from(list));
            });
        }
        self.recruit_message.set(to_str(get(&outcome, "message")));
    }

    /// `handleProtectionAction(playerId, actionId)`.
    pub fn protection_action(&mut self, player_id: &Value, action_id: &Value) {
        let club = self.club.read().clone();
        let Some(player) = js::find_by_id(get(&club, "academy"), player_id).cloned() else {
            return;
        };
        let has_mentor = truthy(&j(engine::staff::has_staff(s(&club), s(&json!("mentor")))));
        let slots = engine::recruitment::native::wonderkid_slots(&club)
            - engine::recruitment::native::wonderkid_count(get(&club, "academy")) as f64;
        let context = json!({
            "hasMentor": has_mentor, "week": number(*self.week.read()), "season": number(*self.season.read()), "mentorId": "club-mentor",
            "mentorMultiplier": number(engine::club_systems::native::mentor_action_multiplier(&club)), "wonderkidSlotsAvailable": number(slots)
        });
        let outcome = engine::recruitment::native::apply_protection(&player, action_id, &context);
        if !truthy(get(&outcome, "success")) {
            self.recruit_message.set(to_str(get(&outcome, "message")));
            return;
        }
        let cost = get(&outcome, "cost");
        if truthy(cost) && num(get(&club, "balance")) < num(cost) {
            self.recruit_message
                .set("Not enough funds for that action.".into());
            return;
        }
        let cost = or(cost, 0.0);
        let updated = get(&outcome, "player").clone();
        self.club.with_mut(|c| {
            let b = num(get(c, "balance")) - cost;
            jsv::set(c, "balance", number(b));
            let academy = with_id(get(c, "academy"), player_id, |_| updated.clone());
            jsv::set(c, "academy", academy);
        });
        self.recruit_message.set(format!(
            "{}: {}",
            to_str(get(&player, "name")),
            to_str(get(&outcome, "message"))
        ));
    }

    /// `handleInboxAction(item, actionId)`.
    pub fn inbox_action(&mut self, item: &Value, action_id: &Value) {
        let outcome = engine::game::native::inbox_action(
            &self.club.read(),
            &self.world.read(),
            item,
            action_id,
        );
        self.club.set(get(&outcome, "club").clone());
        self.world.set(get(&outcome, "world").clone());
    }

    /// `acceptSponsor(offerId)`.
    pub fn accept_sponsor(&mut self, offer_id: &Value) {
        let Some(offer) =
            js::find_by_id(get(&self.world.read(), "sponsorOffers"), offer_id).cloned()
        else {
            return;
        };
        let expires = *self.season.read() + num(get(&offer, "seasons"));
        self.club.with_mut(|c| jsv::set(c, "sponsorDeal", json!({ "name": get(&offer, "name"), "weekly": get(&offer, "weekly"), "expiresSeason": number(expires) })));
        self.world
            .with_mut(|w| jsv::set(w, "sponsorOffers", Value::Null));
    }

    /// `expandStadium()`.
    pub fn expand_stadium(&mut self) {
        // The board may freeze upgrades when its confidence is low (Phase G).
        if let Some(reason) = self.session().spending_block("upgrade", 0.0) {
            self.save_message.set(reason);
            return;
        }
        let capacity = num(path(&self.club.read(), &["stadium", "capacity"]));
        let cost = engine::economy::native::expansion_cost(capacity);
        let seats = engine::economy::native::expansion_seats(capacity);
        if num(get(&self.club.read(), "balance")) < cost
            || truthy(get(&self.world.read(), "stadiumUpgrade"))
        {
            return;
        }
        self.club.with_mut(|c| {
            let b = num(get(c, "balance")) - cost;
            jsv::set(c, "balance", number(b));
        });
        self.world.with_mut(|w| {
            jsv::set(
                w,
                "stadiumUpgrade",
                json!({ "seats": number(seats), "weeksLeft": 8 }),
            )
        });
    }

    /// `upgradeAcademy()`.
    pub fn upgrade_academy(&mut self) {
        // The board may freeze upgrades when its confidence is low (Phase G).
        if let Some(reason) = self.session().spending_block("upgrade", 0.0) {
            self.save_message.set(reason);
            return;
        }
        let level = num(get(&self.club.read(), "academyLevel"));
        let next = items(&ACADEMY_LEVELS).get(level as usize).cloned();
        let Some(next) = next.filter(|_| level >= 0.0 && level.fract() == 0.0) else {
            return;
        };
        let cost = num(get(&next, "cost"));
        if num(get(&self.club.read(), "balance")) < cost
            || truthy(get(&self.world.read(), "academyUpgrade"))
        {
            return;
        }
        self.club.with_mut(|c| {
            let b = num(get(c, "balance")) - cost;
            jsv::set(c, "balance", number(b));
        });
        self.world.with_mut(|w| jsv::set(w, "academyUpgrade", json!({ "targetLevel": get(&next, "level"), "weeksLeft": get(&next, "upgradeWeeks") })));
    }

    /// `updateTactics(field, value)`.
    pub fn update_tactics(&mut self, field: &str, value: Value) {
        self.club.with_mut(|c| {
            let tactics = get(c, "tactics").clone();
            let mut t = spread(&tactics);
            if field == "formation" {
                let prev = get(&tactics, "lineup");
                let manual = prev.is_array()
                    && items(prev).len()
                        == engine::lineup::native::lineup_size(get(&tactics, "formation"))
                    && items(prev).iter().any(|id| !id.is_null());
                let next = if manual {
                    Value::from(engine::lineup::native::remap_lineup_for_formation(
                        prev,
                        get(&tactics, "formation"),
                        &value,
                        get(c, "squad"),
                    ))
                } else {
                    json!([])
                };
                t.insert("formation", value);
                t.insert("lineup", next);
            } else {
                t.insert(field.to_string(), value);
            }
            jsv::set(c, "tactics", Value::from(t));
        });
    }

    /// `updateDna(field, value)`.
    pub fn update_dna(&mut self, field: &str, value: Value) {
        self.club.with_mut(|c| {
            let mut d = spread(get(c, "dna"));
            d.insert(field.to_string(), value);
            jsv::set(c, "dna", Value::from(d));
        });
    }

    /// `updateYouthTactics(groupId, field, value)`.
    pub fn update_youth_tactics(&mut self, group_id: &str, field: &str, value: Value) {
        self.club.with_mut(|c| {
            let group = get(get(c, "youthTactics"), group_id);
            let group = if truthy(group) {
                group.clone()
            } else {
                json!({ "formation": "4-3-3", "lineup": [] })
            };
            let mut g = spread(&group);
            if field == "formation" {
                let lineup = get(&group, "lineup");
                let manual = lineup.is_array()
                    && items(lineup).len()
                        == engine::lineup::native::lineup_size(get(&group, "formation"))
                    && items(lineup).iter().any(|id| !id.is_null());
                let split = engine::youth::native::split_by_age_group(get(c, "academy"));
                let squad = split
                    .get(group_id.to_uppercase().as_str())
                    .cloned()
                    .unwrap_or_else(|| json!([]));
                let next = if manual {
                    Value::from(engine::lineup::native::remap_lineup_for_formation(
                        lineup,
                        get(&group, "formation"),
                        &value,
                        &squad,
                    ))
                } else {
                    json!([])
                };
                g.insert("formation", value);
                g.insert("lineup", next);
            } else {
                g.insert(field.to_string(), value);
            }
            let mut all = spread(get(c, "youthTactics"));
            jsv::put(&mut all, group_id.to_string(), Value::from(g));
            jsv::set(c, "youthTactics", Value::from(all));
        });
    }

    /// `previewYouthMatch(groupId)`.
    pub fn preview_youth_match(&mut self, group_id: &Value) -> Value {
        let club = self.club.read().clone();
        let world = self.world.read().clone();
        let tactics = get(&club, "youthTactics");
        let tactics = if truthy(tactics) {
            tactics.clone()
        } else {
            json!({})
        };
        let ai = num(get(
            engine::difficulty::native::config(&world),
            "aiStrength",
        ));
        let result = engine::youth::native::preview_fixture(
            group_id,
            get(&club, "academy"),
            get(&world, "youth"),
            &number(*self.week.read()),
            &tactics,
            ai,
        );
        if !truthy(get(&result, "error")) {
            let youth = get(&result, "youth").clone();
            self.world.with_mut(|w| jsv::set(w, "youth", youth));
        }
        result
    }

    fn update_both(&mut self, id: &Value, fields: Value) {
        self.club.with_mut(|c| {
            let squad = with_id(get(c, "squad"), id, |p| merged(p, fields.clone()));
            let academy = with_id(get(c, "academy"), id, |p| merged(p, fields.clone()));
            jsv::set(c, "squad", squad);
            jsv::set(c, "academy", academy);
        });
    }

    /// `setTrainingFocus(id, focus)`.
    pub fn set_training_focus(&mut self, id: &Value, focus: Value) {
        self.update_both(id, json!({ "trainingFocus": focus }));
    }

    /// `setMentor(id, mentorId)`.
    pub fn set_mentor(&mut self, id: &Value, mentor: Value) {
        self.update_both(id, json!({ "mentorId": mentor }));
    }

    /// `upgradeFacility(key)`.
    pub fn upgrade_facility(&mut self, key: &str) {
        // The board may freeze upgrades when its confidence is low (Phase G).
        if let Some(reason) = self.session().spending_block("upgrade", 0.0) {
            self.save_message.set(reason);
            return;
        }
        let club = self.club.read().clone();
        let level = num(path(&club, &["facilities", key]));
        let multiplier = if truthy(path(&club, &["hardcoreRules", "expensiveFacilityUpgrades"])) {
            150_000.0
        } else {
            75_000.0
        };
        let cost = level * multiplier;
        if num(get(&club, "balance")) < cost
            || level >= 5.0
            || truthy(get(&self.world.read(), "facilityUpgrade"))
        {
            return;
        }
        let target = level + 1.0;
        let weeks =
            engine::club_systems::native::facility_upgrade_weeks(&json!(key), &number(target));
        self.club.with_mut(|c| {
            let b = num(get(c, "balance")) - cost;
            jsv::set(c, "balance", number(b));
        });
        self.world.with_mut(|w| jsv::set(w, "facilityUpgrade", json!({ "facilityKey": key, "targetLevel": number(target), "weeksLeft": number(weeks) })));
    }

    /// `updateClubName(name)`.
    pub fn update_club_name(&mut self, name: &str) {
        let renamed = engine::save_compatibility::native::rename_player_club(
            &self.club.read(),
            &self.world.read(),
            &self.schedule.read(),
            &json!(name),
        );
        if let Ok((club, world, schedule)) = renamed {
            self.club.set(club);
            self.world.set(world);
            self.schedule.set(schedule);
        }
    }

    /// `currentWeekMatch`.
    /// The next unplayed match this week from the calendar, else this week's last one.
    pub fn current_week_match(&self) -> Value {
        let s = self.session();
        let this_week: Vec<Value> = s
            .player_fixtures()
            .into_iter()
            .filter(|f| num(get(f, "week")) == s.week)
            .collect();
        let pick = this_week
            .iter()
            .find(|f| !truthy(get(f, "played")))
            .or_else(|| this_week.last());
        match pick {
            Some(f) => engine::session::fixture_match(f, &s.club),
            None => Value::Null,
        }
    }

    /// `playerSchedule`: one row per week from the player's point of view.
    pub fn player_schedule(&self) -> Value {
        let schedule = self.schedule.read();
        let club = self.club.read();
        let fixture = |m: &Value, side: &str| {
            engine::save_compatibility::native::is_player_fixture_team(m, &json!(side), &club)
        };
        Value::from(
            items(&schedule)
                .iter()
                .map(|w| {
                    if !truthy(get(w, "matches")) {
                        return json!({ "week": get(w, "week"), "opponent": null, "played": false, "result": null });
                    }
                    let m = items(get(w, "matches")).iter().find(|m| fixture(m, "home") || fixture(m, "away"));
                    let home = m.is_none_or(|m| fixture(m, "home"));
                    match m {
                        Some(m) => json!({
                            "week": get(w, "week"), "opponent": get(m, if home { "away" } else { "home" }), "played": get(m, "played"),
                            "result": if truthy(get(m, "played")) { Value::from(format!("{} - {}", to_str(get(m, "homeGoals")), to_str(get(m, "awayGoals")))) } else { Value::Null },
                            "isHome": home, "homeGoals": get(m, "homeGoals"), "awayGoals": get(m, "awayGoals")
                        }),
                        None => json!({ "week": get(w, "week"), "opponent": null, "played": false, "result": null, "isHome": true, "homeGoals": null, "awayGoals": null }),
                    }
                })
                .collect::<Vec<_>>(),
        )
    }

    /// `upcomingOpponentClub` for Thursday's opponent analysis.
    pub fn upcoming_opponent(&self) -> Value {
        let current = self.current_week_match();
        if !truthy(&current) || truthy(get(&current, "played")) {
            return Value::Null;
        }
        let world = self.world.read();
        let club = self.club.read();
        match items(get(&world, "aiClubs"))
            .iter()
            .find(|c| same(get(c, "name"), get(&current, "opponent")))
        {
            Some(opponent) => {
                let scaled = engine::difficulty::native::scale_ai_strength(
                    get(opponent, "strength"),
                    engine::difficulty::native::config(&world),
                );
                merged(
                    opponent,
                    json!({ "strength": number(engine::club_systems::native::opponent_strength_estimate(scaled, &club)) }),
                )
            }
            None => Value::Null,
        }
    }

    /// `recentForm`: the last five results, newest first.
    pub fn recent_form(&self) -> Vec<&'static str> {
        let schedule = self.player_schedule();
        let played: Vec<&Value> = items(&schedule)
            .iter()
            .filter(|m| truthy(get(m, "played")) && truthy(get(m, "result")))
            .collect();
        let start = played.len().saturating_sub(5);
        played[start..]
            .iter()
            .rev()
            .map(|m| {
                let home = truthy(get(m, "isHome"));
                let (ours, theirs) = if home {
                    (get(m, "homeGoals"), get(m, "awayGoals"))
                } else {
                    (get(m, "awayGoals"), get(m, "homeGoals"))
                };
                if gt(ours, theirs) {
                    "W"
                } else if gt(theirs, ours) {
                    "L"
                } else {
                    "D"
                }
            })
            .collect()
    }

    /// `comparePlayers`: the selected ids as players, in selection order.
    pub fn compare_players(&self) -> Vec<Value> {
        let all = engine::save_compatibility::native::comparable_players(&json!({
            "club": self.club.read().clone(), "scoutReports": self.scout_reports.read().clone(),
            "transferTargets": self.transfer_targets.read().clone(), "world": self.world.read().clone()
        }));
        self.compare_ids
            .read()
            .iter()
            .filter_map(|id| all.iter().find(|p| same(get(p, "id"), id)).cloned())
            .collect()
    }

    /// `scoutRevealLevel(club)`.
    pub fn reveal_level(&self) -> f64 {
        f64::from(engine::staff::native::reveal_level(&self.club.read()))
    }

    /// `hasStaff(club, role)`.
    pub fn has_staff(&self, role: &str) -> bool {
        truthy(&j(engine::staff::has_staff(
            s(&self.club.read()),
            s(&json!(role)),
        )))
    }
}

/// Starts a file download (`exportSavedGame`'s Blob link).
fn download(name: &str, contents: &str) {
    use wasm_bindgen::JsCast;
    let parts = js_sys::Array::of1(&wasm_bindgen::JsValue::from_str(contents));
    let options = web_sys::BlobPropertyBag::new();
    options.set_type("application/json");
    let Ok(blob) = web_sys::Blob::new_with_str_sequence_and_options(&parts, &options) else {
        return;
    };
    let Ok(url) = web_sys::Url::create_object_url_with_blob(&blob) else {
        return;
    };
    if let Some(link) = web_sys::window()
        .and_then(|w| w.document())
        .and_then(|d| d.create_element("a").ok())
        .and_then(|e| e.dyn_into::<web_sys::HtmlAnchorElement>().ok())
    {
        link.set_href(&url);
        link.set_download(name);
        link.click();
    }
    let _ = web_sys::Url::revoke_object_url(&url);
}

/// JS `a > b` on numbers or null.
fn gt(a: &Value, b: &Value) -> bool {
    num(a) > num(b)
}
