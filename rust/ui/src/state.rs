//! The game state and every handler of `src/App.jsx`, in its order. React's `useState`s are
//! Dioxus signals in one `Copy` struct shared through context; handlers read the current values
//! and write the next ones, as the React closures did.

use dioxus::prelude::*;
use engine::constants::{
    ACADEMY_LEVELS, DEFAULT_TACTICS, FORMATIONS, LEAGUE_TIERS, PLAYING_STYLES,
};
use engine::r#match::native::match_engine::Live;
use jsv::{
    Map, Value, get, is_nullish, items, json, nn, num, number, or, path, same, spread, to_str,
    truthy,
};

use crate::js::{self, j, s, usd};

pub const LEGACY_SAVE_KEY: &str = "dynasty-academy-save";
pub const SAVE_LIST_KEY: &str = "dynasty-academy-saves";
pub const MAX_COMPARE: usize = 4;
pub const MAX_TRACKED_SCOUT_REPORTS: usize = 16;

/// `createDefaultSettings(gameMode)`.
pub fn default_settings(game_mode: &str) -> Value {
    let founder = game_mode == "founder";
    json!({ "autoAdvanceAfterMatch": false, "youthFocus": !founder, "compactTables": false, "hardcoreRules": founder })
}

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
pub fn tasks_for_day(day: f64, game_mode: &Value) -> Vec<Value> {
    let plan = day_plan(day);
    let fallback = json!({ "id": "coach-default", "title": "Match Preparation", "description": "Review the squad and tune attacking style before matchday.", "view": "tactics", "action": "Review Tactics" });
    let filtered = j(engine::game_modes::filter_tasks_for_mode(
        s(get(&plan, "activities")),
        s(game_mode),
        s(&fallback),
    ));
    items(&filtered).to_vec()
}

/// `initialCompletedTaskIds(day, gameMode, currentView)`.
pub fn initial_completed(day: f64, game_mode: &Value, view: &str) -> Vec<String> {
    tasks_for_day(day, game_mode)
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

/// `defaultNewSaveForm`.
pub fn default_new_save_form() -> Value {
    json!({
        "slotName": "New Dynasty", "gameMode": "dynasty", "clubName": "Dynasty FC", "managerName": "Academy Director",
        "stadiumName": "Dynasty Arena", "startingBudget": 1000000, "academyFocus": 80, "attackingStyle": 65,
        "difficulty": "academy-director", "dnaType": "technique"
    })
}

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
        let mut g = game;
        let (squad, academy, next_id) = starting_squads("technique");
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
        g.generate_schedule(1.0, &json!("Dynasty FC"), &world);
    });
    game
}

/// `createStartingSquads(dnaType)`: (squad, academy, next id).
fn starting_squads(dna_type: &str) -> (Value, Value, f64) {
    let mut id = 1.0;
    let mut squad = Vec::new();
    for _ in 0..20 {
        squad.push(engine::player::native::random_player(
            number(id),
            18.0,
            32.0,
            false,
            &json!({}),
        ));
        id += 1.0;
    }
    let academy = j(engine::player::generate_starting_academy(
        s(&number(id)),
        s(&json!(8)),
        Some(dna_type.to_string()),
    ));
    id += items(&academy).len() as f64;
    (Value::from(squad), academy, id)
}

fn league_name(tier: &Value) -> Value {
    get(
        items(&LEAGUE_TIERS)
            .get((num(tier) - 1.0) as usize)
            .unwrap_or(&Value::Null),
        "name",
    )
    .clone()
}

/// `ourGoals > theirGoals` style comparison of possibly-null values.
fn with_id(list: &Value, id: &Value, f: impl Fn(&Value) -> Value) -> Value {
    Value::from(
        items(list)
            .iter()
            .map(|p| {
                if same(get(p, "id"), id) {
                    f(p)
                } else {
                    p.clone()
                }
            })
            .collect::<Vec<_>>(),
    )
}

fn without_id(list: &Value, id: &Value) -> Value {
    Value::from(
        items(list)
            .iter()
            .filter(|p| !same(get(p, "id"), id))
            .cloned()
            .collect::<Vec<_>>(),
    )
}

fn merged(base: &Value, fields: Value) -> Value {
    let mut m = spread(base);
    m.extend(spread(&fields));
    Value::from(m)
}

impl Game {
    /// `generateSchedule(season, playerClubName, worldState)`: a double round robin with
    /// shuffled kick-off days.
    pub fn generate_schedule(
        &mut self,
        season: f64,
        player_club_name: &Value,
        world: &Value,
    ) -> Value {
        let tier = or(get(world, "playerTier"), 2.0);
        let league = league_name(&number(tier));
        let teams: Vec<Value> = if truthy(world) {
            engine::league::native::teams_for_tier(
                get(world, "aiClubs"),
                &number(tier),
                player_club_name,
                &number(tier),
            )
        } else {
            vec![if truthy(player_club_name) {
                player_club_name.clone()
            } else {
                json!("Dynasty FC")
            }]
        };
        if teams.len() < 2 {
            return json!([]);
        }
        let n = teams.len();
        let mut round_teams = teams.clone();
        let mut rounds: Vec<Vec<(Value, Value)>> = Vec::new();
        for _ in 0..n - 1 {
            let mut matches = Vec::new();
            for i in 0..n.div_ceil(2) {
                if (i as f64) < n as f64 / 2.0 {
                    matches.push((
                        round_teams[i].clone(),
                        round_teams
                            .get(n - 1 - i)
                            .cloned()
                            .unwrap_or_else(jsv::undefined),
                    ));
                }
            }
            rounds.push(matches);
            let last = round_teams.pop().unwrap_or_else(jsv::undefined);
            round_teams.insert(1.min(round_teams.len()), last);
        }
        let mut all: Vec<Vec<(Value, Value)>> = Vec::new();
        for (r, matches) in rounds.iter().enumerate() {
            all.push(
                matches
                    .iter()
                    .enumerate()
                    .map(|(m, (h, a))| {
                        if (r + m) % 2 == 0 {
                            (a.clone(), h.clone())
                        } else {
                            (h.clone(), a.clone())
                        }
                    })
                    .collect(),
            );
        }
        for (r, matches) in rounds.iter().enumerate() {
            all.push(
                matches
                    .iter()
                    .enumerate()
                    .map(|(m, (h, a))| {
                        if (r + m) % 2 == 0 {
                            (h.clone(), a.clone())
                        } else {
                            (a.clone(), h.clone())
                        }
                    })
                    .collect(),
            );
        }
        let player_id = get(world, "playerClubId");
        let player_id = if truthy(player_id) {
            player_id.clone()
        } else {
            json!("player-club")
        };
        let mut schedule = Vec::new();
        for (index, matches) in all.into_iter().enumerate() {
            let mut days = [5.0, 6.0, 6.0, 6.0, 6.0, 6.0, 7.0, 7.0, 1.0];
            for k in (1..days.len()).rev() {
                let pick = (engine::rng::native::math_random() * (k as f64 + 1.0)).floor() as usize;
                days.swap(k, pick);
            }
            let list: Vec<Value> = matches
                .into_iter()
                .enumerate()
                .map(|(m, (home, away))| {
                    let mut x = Map::new();
                    x.insert("home", home.clone());
                    x.insert("away", away.clone());
                    if same(&home, player_club_name) {
                        x.insert("homeClubId", player_id.clone());
                    }
                    if same(&away, player_club_name) {
                        x.insert("awayClubId", player_id.clone());
                    }
                    x.insert("played", json!(false));
                    x.insert("homeGoals", Value::Null);
                    x.insert("awayGoals", Value::Null);
                    x.insert(
                        "matchDay",
                        days.get(m).map_or_else(jsv::undefined, |d| number(*d)),
                    );
                    Value::from(x)
                })
                .collect();
            schedule.push(json!({ "week": number(index as f64 + 1.0), "season": number(season), "leagueName": league, "matches": list }));
        }
        let schedule = Value::from(schedule);
        self.schedule.set(schedule.clone());
        schedule
    }

    /// `startNewSave()`.
    pub fn start_new_save(&mut self) {
        let form = self.new_save_form.read().clone();
        let field = |k: &str| to_str(get(&form, k));
        let defaults = default_new_save_form();
        let trimmed = |k: &str| engine::save_compatibility::native::js_trim(&field(k)).to_string();
        let club_name = Some(trimmed("clubName"))
            .filter(|n| !n.is_empty())
            .unwrap_or_else(|| field_of(&defaults, "clubName"));
        let manager_name = Some(trimmed("managerName"))
            .filter(|n| !n.is_empty())
            .unwrap_or_else(|| field_of(&defaults, "managerName"));
        let game_mode = Some(field("gameMode"))
            .filter(|m| !m.is_empty())
            .unwrap_or_else(|| "dynasty".into());
        let dna_type = Some(field("dnaType"))
            .filter(|m| !m.is_empty())
            .unwrap_or_else(|| "technique".into());
        let (squad, academy, next_id) = starting_squads(&dna_type);
        let founder = game_mode == "founder";
        let stadium = trimmed("stadiumName");
        let stadium_name = if !stadium.is_empty() {
            stadium
        } else if founder {
            format!("{club_name} Ground")
        } else {
            field_of(&defaults, "stadiumName")
        };
        let number_or = |k: &str, d: f64| {
            let n = num(get(&form, k));
            if n != 0.0 && !n.is_nan() { n } else { d }
        };
        let budget = if founder {
            0.0
        } else {
            number_or("startingBudget", 1_000_000.0)
        };
        let tier = if founder { 4.0 } else { 2.0 };
        let name_v = Value::from(club_name.clone());
        let world = engine::game::native::create_world(
            &name_v,
            tier,
            get(&form, "difficulty").clone(),
            &game_mode,
        );
        let staff = if founder {
            json!({ "headOfYouth": { "name": "Part-Time Youth Lead", "skill": 42, "wage": 1200 }, "coach": { "name": "Local First-Team Coach", "skill": 46, "wage": 1500 } })
        } else {
            json!({ "headOfYouth": { "name": "Marcus Thorne", "skill": 75, "wage": 5000 }, "coach": { "name": "Elena Rodriguez", "skill": 82, "wage": 8000 } })
        };
        self.week.set(1.0);
        self.season.set(1.0);
        self.day.set(1.0);
        self.view.set("dashboard".into());
        self.selected_player.set(Value::Null);
        self.compare_ids.set(Vec::new());
        self.show_compare_modal.set(false);
        self.player_id_counter.set(next_id);
        self.show_calendar_modal.set(false);
        self.scout_reports.set(json!([]));
        self.transfer_targets.set(json!([]));
        self.last_match_report.set(Value::Null);
        self.active_save_id.set(None);
        self.save_message.set(String::new());
        self.settings.set(default_settings(&game_mode));
        self.completed_task_ids
            .set(initial_completed(1.0, &json!(game_mode), "dashboard"));
        self.world.set(world.clone());
        let mut tactics = spread(&DEFAULT_TACTICS);
        tactics.insert("tempo", number(number_or("attackingStyle", 65.0)));
        let hardcore = if founder {
            json!({ "reducedSponsorIncome": true, "reducedTicketYield": true, "expensiveFacilityUpgrades": true, "noInheritedPrestige": true })
        } else {
            Value::Null
        };
        let club = json!({
            "id": "player-club", "name": club_name, "gameMode": game_mode, "managerName": manager_name, "balance": number(budget),
            "reputation": if founder { 12 } else { 72 }, "level": if founder { 1 } else { 8 }, "prestige": if founder { 0 } else { 68 },
            "academyLevel": if founder { 1 } else { 3 }, "debt": 0, "leagueName": league_name(&number(tier)), "foundedSeason": 1,
            "honors": [], "history": [], "transferList": [], "sponsorDeal": null, "staffList": [], "hardcoreRules": hardcore,
            "squad": squad, "academy": academy, "stadium": { "name": stadium_name, "capacity": 2500 },
            "facilities": j(engine::constants::default_facilities()), "staff": staff, "tactics": Value::from(tactics),
            "youthTactics": j(engine::constants::default_youth_tactics()),
            "dna": {
                "academyFocus": number(if founder { 45.0 } else { number_or("academyFocus", 80.0) }),
                "attackingStyle": number(number_or("attackingStyle", 65.0)), "type": dna_type, "secondaryTypes": []
            }
        });
        self.club.set(club);
        self.generate_schedule(1.0, &name_v, &world);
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

    /// `calculateWageBill()`.
    pub fn wage_bill(&self) -> f64 {
        let club = self.club.read();
        let squad: f64 = items(get(&club, "squad"))
            .iter()
            .map(|p| num(path(p, &["contract", "wage"])))
            .sum();
        let staff: f64 = jsv::values(get(&club, "staff"))
            .map(|s| or(get(s, "wage"), 0.0))
            .sum::<f64>()
            + items(get(&club, "staffList"))
                .iter()
                .map(|s| or(get(s, "wage"), 0.0))
                .sum::<f64>();
        squad + staff
    }

    /// `advanceWeek(base)`.
    fn advance_week(&mut self, base: Option<(Value, Value, Value)>) {
        let (club, world, schedule) = base.unwrap_or_else(|| {
            (
                self.club.read().clone(),
                self.world.read().clone(),
                self.schedule.read().clone(),
            )
        });
        let (week, season) = (*self.week.read(), *self.season.read());
        let tick = engine::game::native::weekly_tick(
            &club,
            &world,
            &number(week),
            &number(season),
            &number(*self.player_id_counter.read()),
        );
        let mut next_club = get(&tick, "club").clone();
        let mut next_world = get(&tick, "world").clone();
        let mut id_counter = get(&tick, "playerIdCounter").clone();
        if week >= 34.0 {
            let rollover = engine::game::native::season_end(
                &next_club,
                &next_world,
                &number(season),
                &schedule,
                &id_counter,
            );
            next_club = get(&rollover, "club").clone();
            next_world = get(&rollover, "world").clone();
            id_counter = get(&rollover, "playerIdCounter").clone();
            let next_season = season + 1.0;
            self.season.set(next_season);
            self.week.set(1.0);
            let name = get(&next_club, "name").clone();
            self.generate_schedule(next_season, &name, &next_world);
            let tier_name = league_name(get(&next_world, "playerTier"));
            jsv::set(&mut next_club, "leagueName", tier_name);
        } else {
            self.week.set(week + 1.0);
        }
        self.player_id_counter.set(num(&id_counter));
        self.club.set(next_club.clone());
        self.world.set(next_world);
        let progress = engine::club_systems::native::scouting_progress_per_week(&next_club);
        let mission_reports = get(&tick, "scoutMissionReports");
        let reports = j(engine::scouting::progress_scouting(
            s(&self.scout_reports.read()),
            Some(progress),
        ));
        let mut all = items(&reports).to_vec();
        all.extend(items(mission_reports).iter().cloned());
        let start = all.len().saturating_sub(MAX_TRACKED_SCOUT_REPORTS);
        self.scout_reports.set(Value::from(all[start..].to_vec()));
        let targets = j(engine::scouting::progress_scouting(
            s(&self.transfer_targets.read()),
            Some(progress),
        ));
        self.transfer_targets.set(targets);
    }

    /// `advanceDay(base)`.
    pub fn advance_day(&mut self, base: Option<(Value, Value, Value)>) {
        let day = *self.day.read();
        let next_day = if day >= 7.0 { 1.0 } else { day + 1.0 };
        if day >= 7.0 {
            self.day.set(1.0);
            self.advance_week(base);
        } else {
            self.day.set(day + 1.0);
        }
        let mode = get(&self.club.read(), "gameMode").clone();
        let view = self.view.read().clone();
        self.completed_task_ids
            .set(initial_completed(next_day, &mode, &view));
    }

    /// `promotePlayer(id)`.
    pub fn promote_player(&mut self, id: &Value) {
        self.club.with_mut(|c| {
            let academy = items(get(c, "academy")).to_vec();
            if let Some(index) = academy.iter().position(|p| same(get(p, "id"), id)) {
                let mut academy = academy;
                let player = academy.remove(index);
                let mut squad = items(get(c, "squad")).to_vec();
                squad.push(player);
                jsv::set(c, "squad", Value::from(squad));
                jsv::set(c, "academy", Value::from(academy));
            }
        });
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

    /// `getPlayerCupMatchForWeek(week)`.
    pub fn cup_match_for_week(&self, week: f64) -> Value {
        let world = self.world.read();
        let club = self.club.read();
        let id = get(&club, "id");
        let id = id.as_str().unwrap_or("player-club");
        for due in engine::league::native::cup_round_this_week(&number(week)) {
            let cup = get(get(&world, "cups"), &to_str(get(&due, "cupId")));
            if !truthy(cup) || !same(get(cup, "roundIndex"), get(&due, "roundIndex")) {
                continue;
            }
            let tie = engine::league::native::player_cup_tie(cup, get(&club, "name"), id);
            if !truthy(&tie) {
                continue;
            }
            let home = truthy(get(&tie, "home"));
            let name = get(&club, "name").clone();
            let opponent = get(&tie, "opponent").clone();
            let mut m = Map::new();
            m.insert("competition", get(&tie, "cupName").clone());
            m.insert("cupId", get(&tie, "cupId").clone());
            m.insert("roundName", get(&tie, "roundName").clone());
            m.insert("matchDay", get(&tie, "matchDay").clone());
            m.insert("opponent", opponent.clone());
            m.insert("home", if home { name.clone() } else { opponent.clone() });
            m.insert("away", if home { opponent } else { name });
            m.insert(
                if home { "homeClubId" } else { "awayClubId" },
                get(&club, "id").clone(),
            );
            m.insert("played", json!(false));
            m.insert("isCup", json!(true));
            return Value::from(m);
        }
        Value::Null
    }

    /// `buildOpponentTeam(name)`: the opponent's persistent squad, scaled for difficulty.
    fn build_opponent_team(&self, opponent: &Value) -> Value {
        let world = self.world.read();
        let opponent_club = items(get(&world, "aiClubs"))
            .iter()
            .find(|c| same(get(c, "name"), opponent))
            .cloned()
            .unwrap_or(Value::Undefined);
        let config = engine::difficulty::native::config(&world);
        let base_strength = nn(get(&opponent_club, "strength"), 60.0);
        let strength =
            engine::difficulty::native::scale_ai_strength(&number(base_strength), config);
        let squad = get(&opponent_club, "squad");
        let base_squad = if items(squad).len() >= 11 {
            squad.clone()
        } else {
            Value::from(
                (0..14)
                    .map(|i| {
                        engine::player::native::random_player(
                            number(-(f64::from(i) + 1.0)),
                            20.0,
                            32.0,
                            false,
                            &json!({ "qualityBonus": number(base_strength - 60.0) }),
                        )
                    })
                    .collect::<Vec<_>>(),
            )
        };
        let squad = engine::difficulty::native::scale_ai_squad(&base_squad, config);
        let formation = get(&opponent_club, "formation");
        let formation = if truthy(formation) && truthy(get(&FORMATIONS, &to_str(formation))) {
            formation.clone()
        } else {
            let keys: Vec<Value> = FORMATIONS
                .as_object()
                .map(|o| o.keys().map(|k| Value::from(k.to_string())).collect())
                .unwrap_or_default();
            engine::rng::native::pick(&keys)
                .cloned()
                .unwrap_or_else(jsv::undefined)
        };
        let profile = get(&opponent_club, "tacticalProfile");
        let style = if truthy(profile) && truthy(get(&PLAYING_STYLES, &to_str(profile))) {
            profile.clone()
        } else {
            json!("possession")
        };
        let mut tactics = spread(&DEFAULT_TACTICS);
        tactics.insert("formation", formation);
        tactics.insert("style", style);
        json!({ "name": opponent, "squad": squad, "tactics": Value::from(tactics), "strength": number(strength) })
    }

    /// `prepareMatch()`: this week's fixture checked and both teams assembled.
    fn prepare_match(&self) -> Value {
        let world = self.world.read().clone();
        let club = self.club.read().clone();
        let (week, day) = (*self.week.read(), *self.day.read());
        let config = engine::difficulty::native::config(&world);
        let base_injury = engine::difficulty::native::match_injury_multiplier(config, 1.0);
        let player_injury = engine::difficulty::native::match_injury_multiplier(
            config,
            engine::club_systems::native::medical_injury_multiplier(&club),
        );
        let with_medical = |home: bool| {
            let mut m = Map::new();
            m.insert("injuryMultiplier", number(base_injury));
            m.insert(
                if home {
                    "homeInjuryMultiplier"
                } else {
                    "awayInjuryMultiplier"
                },
                number(player_injury),
            );
            m
        };
        let player_team = json!({ "name": get(&club, "name"), "squad": get(&club, "squad"), "tactics": get(&club, "tactics"), "dna": get(&club, "dna"), "academyLevel": get(&club, "academyLevel") });
        let fixture_team = |m: &Value, side: &str| {
            engine::save_compatibility::native::is_player_fixture_team(m, &json!(side), &club)
        };
        let cup_match = self.cup_match_for_week(week);
        if truthy(&cup_match) {
            if day < num(get(&cup_match, "matchDay")) {
                let date = js::date_string(&js::date_for(week, num(get(&cup_match, "matchDay"))));
                return json!({ "ok": false, "message": format!("The {} tie is scheduled for {date}. Please advance the day first.", to_str(get(&cup_match, "competition"))) });
            }
            let cup = get(get(&world, "cups"), &to_str(get(&cup_match, "cupId")));
            if !truthy(cup) || truthy(get(cup, "winner")) {
                return json!({ "ok": false, "message": "This cup tie is no longer available." });
            }
            let home = fixture_team(&cup_match, "home");
            let rival = self.build_opponent_team(get(&cup_match, "opponent"));
            let mut options = with_medical(home);
            options.insert("bigMatch", json!(true));
            return json!({
                "ok": true, "type": "cup", "cupMatch": cup_match, "isPlayerHome": home,
                "homeTeam": if home { player_team.clone() } else { rival.clone() }, "awayTeam": if home { rival } else { player_team },
                "options": Value::from(options)
            });
        }
        let schedule = self.schedule.read().clone();
        let Some(current) = items(&schedule)
            .iter()
            .find(|w| num(get(w, "week")) == week)
            .cloned()
        else {
            return json!({ "ok": false, "message": "No match scheduled this week." });
        };
        let Some(player_match) = items(get(&current, "matches"))
            .iter()
            .find(|m| fixture_team(m, "home") || fixture_team(m, "away"))
            .cloned()
        else {
            return json!({ "ok": false, "message": "No fixture for your club this week." });
        };
        if truthy(get(&player_match, "played")) {
            return json!({ "ok": false, "message": "This match has already been played." });
        }
        if day < num(get(&player_match, "matchDay")) {
            let date = js::date_string(&js::date_for(week, num(get(&player_match, "matchDay"))));
            return json!({ "ok": false, "message": format!("The match is scheduled for {date}. Please advance the day first.") });
        }
        let home = fixture_team(&player_match, "home");
        let rival =
            self.build_opponent_team(get(&player_match, if home { "away" } else { "home" }));
        json!({
            "ok": true, "type": "league", "playerMatch": player_match, "currentWeekSchedule": current, "isPlayerHome": home,
            "homeTeam": if home { player_team.clone() } else { rival.clone() }, "awayTeam": if home { rival } else { player_team },
            "options": Value::from(with_medical(home))
        })
    }

    /// `bestPlayerFromResult(squad, ratings)`.
    fn best_player(squad: &Value, ratings: &Value) -> Value {
        let mut ours: Vec<(String, f64)> = ratings
            .as_object()
            .into_iter()
            .flat_map(|o| o.iter())
            .filter(|(id, _)| items(squad).iter().any(|p| to_str(get(p, "id")) == **id))
            .map(|(id, r)| (id.to_string(), num(r)))
            .collect();
        crate::js::sort_by(&mut ours, |a, b| {
            (b.1 - a.1)
                .partial_cmp(&0.0)
                .unwrap_or(std::cmp::Ordering::Equal)
        });
        match ours.first() {
            Some((id, rating)) => {
                let name = items(squad)
                    .iter()
                    .find(|p| to_str(get(p, "id")) == *id)
                    .map_or_else(jsv::undefined, |p| get(p, "name").clone());
                json!({ "name": name, "rating": number(*rating) })
            }
            None => Value::Null,
        }
    }

    fn todays_tasks_visited(&self) -> bool {
        let mode = get(&self.club.read(), "gameMode").clone();
        let done = self.completed_task_ids.read();
        tasks_for_day(*self.day.read(), &mode)
            .iter()
            .all(|t| done.contains(&to_str(get(t, "id"))))
    }

    /// `completeCupMatch(result, prep)`.
    fn complete_cup_match(&mut self, result: &Value, prep: &Value) -> Value {
        let args = json!({ "club": self.club.read().clone(), "world": self.world.read().clone(), "week": number(*self.week.read()), "season": number(*self.season.read()), "result": result, "prep": prep });
        let applied = engine::match_flow::native::apply_cup_result(&args)
            .unwrap_or_else(|e| json!({ "ok": false, "message": e }));
        if !truthy(get(&applied, "ok")) {
            return json!({ "ok": false, "message": get(&applied, "message") });
        }
        let next_club = get(&applied, "club").clone();
        let next_world = get(&applied, "world").clone();
        let outcome = get(&applied, "outcome");
        let cup_match = get(&applied, "cupMatch");
        self.club.set(next_club.clone());
        self.world.set(next_world.clone());
        let cup_name = path(outcome, &["cup", "name"]).clone();
        self.last_match_report.set(json!({
            "homeName": get(cup_match, "home"), "awayName": get(cup_match, "away"), "homeGoals": get(result, "homeGoals"),
            "awayGoals": get(result, "awayGoals"), "events": get(result, "events"), "stats": get(result, "stats"),
            "momentum": get(result, "momentum"), "bestPlayer": Self::best_player(get(&next_club, "squad"), get(result, "ratings")),
            "competition": cup_name.clone()
        }));
        if truthy(get(&self.settings.read(), "autoAdvanceAfterMatch"))
            && self.todays_tasks_visited()
        {
            let schedule = self.schedule.read().clone();
            self.advance_day(Some((next_club, next_world, schedule)));
            self.save_game("Autosaved");
        }
        let pens = if truthy(path(outcome, &["playerTie", "penalties"])) {
            " (pens)"
        } else {
            ""
        };
        json!({ "ok": true, "message": format!("{}: {} {} - {} {}{pens}", to_str(&cup_name), to_str(get(cup_match, "home")), to_str(get(result, "homeGoals")), to_str(get(result, "awayGoals")), to_str(get(cup_match, "away"))) })
    }

    /// `completeLeagueMatch(result, prep)`.
    fn complete_league_match(&mut self, result: &Value, prep: &Value) -> Value {
        let args = json!({ "club": self.club.read().clone(), "world": self.world.read().clone(), "schedule": self.schedule.read().clone(), "week": number(*self.week.read()), "result": result, "prep": prep });
        let applied = engine::match_flow::native::apply_league_result(&args);
        let next_club = get(&applied, "club").clone();
        let next_world = get(&applied, "world").clone();
        let next_schedule = get(&applied, "schedule").clone();
        let player_match = get(&applied, "playerMatch").clone();
        self.schedule.set(next_schedule.clone());
        self.club.set(next_club.clone());
        self.world.set(next_world.clone());
        self.last_match_report.set(json!({
            "homeName": get(&player_match, "home"), "awayName": get(&player_match, "away"), "homeGoals": get(result, "homeGoals"),
            "awayGoals": get(result, "awayGoals"), "events": get(result, "events"), "stats": get(result, "stats"),
            "momentum": get(result, "momentum"), "bestPlayer": Self::best_player(get(&next_club, "squad"), get(result, "ratings"))
        }));
        if truthy(get(&self.settings.read(), "autoAdvanceAfterMatch"))
            && self.todays_tasks_visited()
        {
            self.advance_day(Some((next_club, next_world, next_schedule)));
            self.save_game("Autosaved");
        }
        json!({ "ok": true, "message": format!("{} {} - {} {}", to_str(get(&player_match, "home")), to_str(get(result, "homeGoals")), to_str(get(result, "awayGoals")), to_str(get(&player_match, "away"))) })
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
        if get(&live.prep, "type") == "cup" {
            self.complete_cup_match(&result, &live.prep)
        } else {
            self.complete_league_match(&result, &live.prep)
        }
    }

    /// `generateScoutReports()`.
    pub fn generate_scout_reports(&mut self) {
        let have = items(&self.scout_reports.read()).len();
        let capacity = MAX_TRACKED_SCOUT_REPORTS.saturating_sub(have);
        if capacity == 0 {
            return;
        }
        let count = capacity.min(4);
        let academy_bias = if truthy(get(&self.settings.read(), "youthFocus")) {
            count.min(3)
        } else {
            count.min(1)
        };
        let club = self.club.read().clone();
        let reveal = f64::from(engine::staff::native::reveal_level(&club));
        let quality = engine::club_systems::native::scouting_prospect_quality_bonus(&club);
        let start = *self.player_id_counter.read();
        let reports: Vec<Value> = (0..count)
            .map(|i| {
                let player = engine::player::native::random_player(number(start + i as f64), 15.0, 22.0, i < academy_bias, &json!({ "scoutedLevel": number(reveal), "qualityBonus": number(quality) }));
                let asking = jsv::max(20000.0, jsv::round(engine::player::native::market_value(&player) * 0.9));
                let grade = jsv::min(99.0, (num(get(&player, "potential")) * 0.65 + num(get(&player, "skill")) * 0.35).floor());
                merged(&player, json!({ "askingPrice": number(asking), "scoutGrade": number(grade), "watched": 1 }))
            })
            .collect();
        self.player_id_counter.set(start + reports.len() as f64);
        self.scout_reports.with_mut(|list| {
            let mut all = items(list).to_vec();
            all.extend(reports);
            *list = Value::from(all);
        });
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
        engine::match_flow::native::due_unplayed_fixture(
            &self.schedule.read(),
            &self.world.read(),
            &self.club.read(),
            &number(*self.week.read()),
            &number(*self.day.read()),
        )
    }

    /// (today's tasks, all visited, matchday blocked, due fixture).
    pub fn task_status(&self) -> (Vec<Value>, bool, bool, Value) {
        let mode = get(&self.club.read(), "gameMode").clone();
        let tasks = tasks_for_day(*self.day.read(), &mode);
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
            self.view.set(safe_view("matchday", &mode));
            return;
        }
        self.advance_day(None);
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
        let matching: Vec<String> = tasks_for_day(*self.day.read(), &mode)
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
        let Some(target) = js::find_by_id(&self.scout_reports.read(), id).cloned() else {
            return;
        };
        if js::find_by_id(&self.transfer_targets.read(), id).is_some() {
            return;
        }
        self.transfer_targets.with_mut(|t| {
            let mut list = items(t).to_vec();
            list.push(target);
            *t = Value::from(list);
        });
    }

    /// `bidOnTarget(id, amount)`.
    pub fn bid_on_target(&mut self, id: &Value, amount: f64) {
        let Some(target) = js::find_by_id(&self.transfer_targets.read(), id).cloned() else {
            return;
        };
        let club = self.club.read().clone();
        if num(get(&club, "balance")) < amount {
            return;
        }
        if !engine::constants::native::transfer_window_open(*self.week.read()) {
            self.transfer_message
                .set("The transfer window is closed.".into());
            return;
        }
        let name = to_str(get(&target, "name"));
        let verdict = engine::transfers::native::evaluate_bid(&target, amount);
        let counter = get(&verdict, "counter").clone();
        let kind = to_str(get(&verdict, "verdict"));
        if kind == "reject" || kind == "counter" {
            self.transfer_message.set(if kind == "reject" {
                format!(
                    "{name}: bid rejected as far too low. They want around {}.",
                    usd(num(&counter))
                )
            } else {
                format!("{name}: counter-offer of {}.", usd(num(&counter)))
            });
            let targets = with_id(&self.transfer_targets.read(), id, |p| {
                merged(p, json!({ "askingPrice": counter.clone() }))
            });
            self.transfer_targets.set(targets);
            return;
        }
        let wage = engine::player::native::wage_demand(&target, nn(get(&club, "prestige"), 50.0));
        let (accepts, _) = engine::transfers::native::accepts_move(
            &target,
            &club,
            &json!({ "tier": get(&self.world.read(), "playerTier"), "wageOffer": number(wage), "playingTime": true }),
        );
        if !accepts {
            self.transfer_message.set(format!(
                "Fee agreed, but {name} rejected the move - it doesn't fit his career goal ({}).",
                to_str(get(&target, "careerGoal"))
            ));
            return;
        }
        let morale = engine::transfers::native::settling_in_morale(&target);
        let contract = merged(
            get(&target, "contract"),
            json!({ "wage": number(wage), "years": 3, "type": "professional" }),
        );
        let signed = merged(
            &target,
            json!({ "morale": number(morale), "contract": contract }),
        );
        self.club.with_mut(|c| {
            let b = num(get(c, "balance")) - amount;
            jsv::set(c, "balance", number(b));
            let mut squad = items(get(c, "squad")).to_vec();
            squad.push(signed);
            jsv::set(c, "squad", Value::from(squad));
        });
        let targets = without_id(&self.transfer_targets.read(), id);
        self.transfer_targets.set(targets);
        self.transfer_message.set(format!(
            "{name} signs for {} on {}/week",
            usd(amount),
            usd(wage)
        ));
    }

    /// `respondToOffer(offerId, accept)`.
    pub fn respond_to_offer(&mut self, offer_id: &Value, accept: bool) {
        let Some(offer) =
            js::find_by_id(get(&self.world.read(), "incomingOffers"), offer_id).cloned()
        else {
            return;
        };
        if accept {
            let player_id = get(&offer, "playerId").clone();
            if js::find_by_id(get(&self.club.read(), "squad"), &player_id).is_none() {
                return;
            }
            let amount = num(get(&offer, "amount"));
            self.club.with_mut(|c| {
                let b = num(get(c, "balance")) + amount;
                jsv::set(c, "balance", number(b));
                let squad = without_id(get(c, "squad"), &player_id);
                jsv::set(c, "squad", squad);
                let list: Vec<Value> = items(get(c, "transferList"))
                    .iter()
                    .filter(|x| !same(x, &player_id))
                    .cloned()
                    .collect();
                jsv::set(c, "transferList", Value::from(list));
            });
            let sell_on = get(&offer, "sellOn");
            let clause = if truthy(sell_on) {
                format!(" with a {}% sell-on clause", to_str(sell_on))
            } else {
                String::new()
            };
            self.transfer_message.set(format!(
                "{} sold to {} for {}{clause}.",
                to_str(get(&offer, "playerName")),
                to_str(get(&offer, "from")),
                usd(amount)
            ));
        } else {
            self.transfer_message.set(format!(
                "Offer from {} rejected.",
                to_str(get(&offer, "from"))
            ));
        }
        self.world.with_mut(|w| {
            let offers = without_id(get(w, "incomingOffers"), offer_id);
            jsv::set(w, "incomingOffers", offers);
        });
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
        if !engine::constants::native::transfer_window_open(*self.week.read()) {
            self.transfer_message
                .set("The transfer window is closed.".into());
            return;
        }
        let club = self.club.read().clone();
        let Some(player) = js::find_by_id(get(&club, "squad"), id).cloned() else {
            return;
        };
        if items(get(&club, "squad")).len() <= 11 {
            self.transfer_message
                .set("You cannot sell below a minimum squad of 11 players.".into());
            return;
        }
        let valuation =
            engine::transfers::native::sale_valuation(&player, sell_on_pct, &self.world.read());
        let fee = num(get(&valuation, "fee"));
        let pct = num(get(&valuation, "sellOnPct"));
        self.club.with_mut(|c| {
            let b = num(get(c, "balance")) + fee;
            jsv::set(c, "balance", number(b));
            let squad = without_id(get(c, "squad"), id);
            jsv::set(c, "squad", squad);
            let list: Vec<Value> = items(get(c, "transferList"))
                .iter()
                .filter(|x| !same(x, id))
                .cloned()
                .collect();
            jsv::set(c, "transferList", Value::from(list));
        });
        if pct > 0.0 {
            let clause = engine::transfers::native::sell_on_clause(
                &json!({ "player": player, "buyer": get(&valuation, "buyer"), "sellOnPct": number(pct), "fee": number(fee), "season": number(*self.season.read()) }),
            );
            self.world.with_mut(|w| {
                let mut list = items(get(w, "sellOnClauses")).to_vec();
                list.push(clause);
                jsv::set(w, "sellOnClauses", Value::from(list));
            });
        }
        let clause = if pct > 0.0 {
            format!(" with a {}% sell-on clause", jsv::number_to_string(pct))
        } else {
            String::new()
        };
        self.transfer_message.set(format!(
            "{} sold to {} for {}{clause}.",
            to_str(get(&player, "name")),
            to_str(get(&valuation, "buyer")),
            usd(fee)
        ));
    }

    /// `respondToAgentOffer(accept)`.
    pub fn respond_to_agent_offer(&mut self, accept: bool) {
        let offer = get(&self.world.read(), "agentOffer").clone();
        if !truthy(&offer) {
            return;
        }
        let price = num(get(&offer, "askingPrice"));
        if accept
            && num(get(&self.club.read(), "balance")) >= price
            && engine::constants::native::transfer_window_open(*self.week.read())
        {
            let player = get(&offer, "player").clone();
            let morale = engine::transfers::native::settling_in_morale(&player);
            self.club.with_mut(|c| {
                let b = num(get(c, "balance")) - price;
                jsv::set(c, "balance", number(b));
                let mut squad = items(get(c, "squad")).to_vec();
                squad.push(merged(&player, json!({ "morale": number(morale) })));
                jsv::set(c, "squad", Value::from(squad));
            });
            self.transfer_message.set(format!(
                "{} signed via his agent for {}.",
                to_str(get(&player, "name")),
                usd(price)
            ));
        }
        self.world
            .with_mut(|w| jsv::set(w, "agentOffer", Value::Null));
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
        let club = self.club.read().clone();
        let list = if is_academy { "academy" } else { "squad" };
        let Some(player) = js::find_by_id(get(&club, list), id).cloned() else {
            return;
        };
        let verdict = j(engine::transfers::evaluate_contract_offer(
            s(&player),
            s(&club),
            s(&number(wage)),
            s(&number(years)),
        ));
        let kind = to_str(get(&verdict, "verdict"));
        let name = to_str(get(&player, "name"));
        if kind == "agent-block" {
            self.contract_message.set(to_str(get(&verdict, "message")));
            return;
        }
        if kind == "reject" || kind == "counter" {
            self.contract_message.set(format!(
                "{name}: {} (demand ~{}/w)",
                to_str(get(&verdict, "message")),
                usd(num(get(&verdict, "demand")))
            ));
            return;
        }
        let fee = or(get(&verdict, "agentFee"), 0.0);
        if num(get(&club, "balance")) < fee {
            self.contract_message.set(format!(
                "Deal agreed but you cannot afford the {} agent fee.",
                usd(fee)
            ));
            return;
        }
        let update = |p: &Value| {
            let contract = merged(
                get(p, "contract"),
                json!({ "wage": number(wage), "years": number(years), "type": "professional" }),
            );
            merged(
                p,
                json!({ "contract": contract, "morale": number(jsv::min(100.0, nn(get(p, "morale"), 75.0) + 8.0)) }),
            )
        };
        self.club.with_mut(|c| {
            let b = num(get(c, "balance")) - fee;
            jsv::set(c, "balance", number(b));
            let updated = with_id(get(c, list), id, update);
            jsv::set(c, list, updated);
        });
        let kind_text = if path(&player, &["contract", "type"]) == "professional" {
            "renewal"
        } else {
            "professional contract"
        };
        let fee_text = if fee != 0.0 {
            format!(" (agent fee {})", usd(fee))
        } else {
            String::new()
        };
        self.contract_message.set(format!(
            "{name} signed a {}-year {kind_text} at {}/week{fee_text}.",
            jsv::number_to_string(years),
            usd(wage)
        ));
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

    /// `getPlayerMatchForWeek(week)`.
    pub fn player_match_for_week(&self, week: f64) -> Value {
        let schedule = self.schedule.read();
        let club = self.club.read();
        let Some(w) = items(&schedule)
            .iter()
            .find(|m| num(get(m, "week")) == week)
        else {
            return Value::Null;
        };
        let fixture = |m: &Value, side: &str| {
            engine::save_compatibility::native::is_player_fixture_team(m, &json!(side), &club)
        };
        let Some(m) = items(get(w, "matches"))
            .iter()
            .find(|m| fixture(m, "home") || fixture(m, "away"))
        else {
            return Value::Null;
        };
        let opponent = get(m, if fixture(m, "home") { "away" } else { "home" }).clone();
        let result = if truthy(get(m, "played")) {
            Value::from(format!(
                "{} - {}",
                to_str(get(m, "homeGoals")),
                to_str(get(m, "awayGoals"))
            ))
        } else {
            Value::Null
        };
        merged(m, json!({ "opponent": opponent, "result": result }))
    }

    /// `currentWeekMatch`.
    pub fn current_week_match(&self) -> Value {
        let week = *self.week.read();
        let cup = self.cup_match_for_week(week);
        if truthy(&cup) {
            cup
        } else {
            self.player_match_for_week(week)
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

fn field_of(v: &Value, k: &str) -> String {
    to_str(get(v, k))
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
