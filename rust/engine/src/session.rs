//! The game loop without a UI (ADR-031): one save's state as plain values, and every rule the
//! UI's handlers apply to it. The Dioxus UI reads its signals into a [`Session`], calls a method
//! and writes the result back; the headless simulation and the native tests drive the same code.

use crate::constants::{DEFAULT_TACTICS, FORMATIONS, LEAGUE_TIERS, PLAYING_STYLES};
use jsv::{Map, Value, get, items, json, nn, num, number, or, path, same, spread, to_str, truthy};

/// One save's live state: what `saveGame` writes, minus the UI-only fields.
#[derive(Clone, Debug)]
pub struct Session {
    pub week: f64,
    pub season: f64,
    pub day: f64,
    pub player_id_counter: f64,
    pub club: Value,
    pub world: Value,
    pub schedule: Value,
    pub settings: Value,
    pub scout_reports: Value,
    pub transfer_targets: Value,
}

/// How many scout reports the club keeps at once.
pub const MAX_TRACKED_SCOUT_REPORTS: usize = 16;

/// `createDefaultSettings(gameMode)`.
pub fn default_settings(game_mode: &str) -> Value {
    let founder = game_mode == "founder";
    json!({ "autoAdvanceAfterMatch": false, "youthFocus": !founder, "compactTables": false, "hardcoreRules": founder })
}

/// `defaultNewSaveForm`.
pub fn default_new_save_form() -> Value {
    json!({
        "slotName": "New Dynasty", "gameMode": "dynasty", "clubName": "Dynasty FC", "managerName": "Academy Director",
        "stadiumName": "Dynasty Arena", "startingBudget": 1000000, "academyFocus": 80, "attackingStyle": 65,
        "difficulty": "academy-director", "dnaType": "technique"
    })
}

/// The league name of a tier (1-based).
pub fn league_name(tier: &Value) -> Value {
    get(
        items(&LEAGUE_TIERS)
            .get((num(tier) - 1.0) as usize)
            .unwrap_or(&Value::Null),
        "name",
    )
    .clone()
}

/// `list.map(p => p.id === id ? f(p) : p)`.
pub fn with_id(list: &Value, id: &Value, f: impl Fn(&Value) -> Value) -> Value {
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

/// `list.filter(p => p.id !== id)`.
pub fn without_id(list: &Value, id: &Value) -> Value {
    Value::from(
        items(list)
            .iter()
            .filter(|p| !same(get(p, "id"), id))
            .cloned()
            .collect::<Vec<_>>(),
    )
}

/// `{ ...base, ...fields }`.
pub fn merged(base: &Value, fields: Value) -> Value {
    let mut m = spread(base);
    m.extend(spread(&fields));
    Value::from(m)
}

/// `list.find(p => p.id === id)`.
pub fn find_by_id<'a>(list: &'a Value, id: &Value) -> Option<&'a Value> {
    items(list).iter().find(|p| same(get(p, "id"), id))
}

/// `createStartingSquads(dnaType)`: (squad, academy, next id).
pub fn starting_squads(dna_type: &str) -> (Value, Value, f64) {
    let mut id = 1.0;
    let mut squad = Vec::new();
    for _ in 0..20 {
        squad.push(crate::player::native::random_player(
            number(id),
            18.0,
            32.0,
            false,
            &json!({}),
        ));
        id += 1.0;
    }
    let academy = crate::player::generate_starting_academy(
        serde_json::Value::from(id),
        serde_json::Value::from(8),
        Some(dna_type.to_string()),
    )
    .map(Value::from)
    .unwrap_or_else(|_| json!([]));
    id += items(&academy).len() as f64;
    // Contracts are staggered so they do not all expire together (the original gave everyone
    // 3 years): 1-4 years, at most 3 for an under-18.
    let stagger = |list: Vec<Value>| -> Vec<Value> {
        list.into_iter()
            .map(|p| {
                let (min, max) = crate::constants::rules::STARTING_CONTRACT_YEARS;
                let cap = if num(get(&p, "age")) < 18.0 {
                    crate::constants::rules::MAX_CONTRACT_YEARS_UNDER_18
                } else {
                    max
                };
                let years = crate::rng::native::rand_int(min, cap.min(max));
                let contract = merged(get(&p, "contract"), json!({ "years": number(years) }));
                merged(&p, json!({ "contract": contract }))
            })
            .collect()
    };
    let squad = stagger(squad);
    let academy = stagger(items(&academy).to_vec());
    (Value::from(squad), Value::from(academy), id)
}

/// A short calendar date for messages: "Sat 5 Sep".
pub fn date_label(week: f64, day: f64) -> String {
    const DAYS: [&str; 7] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const MONTHS: [&str; 12] = [
        "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ];
    let name = DAYS[((day.max(1.0) as usize) - 1) % 7];
    match crate::date_utils::native::date_for_week_and_day(week, day) {
        Some((_, m, d)) => format!("{name} {d} {}", MONTHS[((m - 1) as usize) % 12]),
        None => format!("{name} of week {week}"),
    }
}

impl Session {
    /// The state a new save starts from (`startNewSave` with the new-save form). The form's
    /// `seed` (any number; 1 when missing) seeds the RNG, and the world keeps it as `rngSeed`.
    pub fn new_save(form: &Value) -> Session {
        let seed = num(get(form, "seed"));
        let seed = if seed.is_finite() && seed != 0.0 {
            seed
        } else {
            1.0
        };
        let _ = crate::rng::set_seed(serde_json::Value::from(seed));
        let field = |k: &str| to_str(get(form, k));
        let defaults = default_new_save_form();
        let trimmed = |k: &str| crate::save_compatibility::native::js_trim(&field(k)).to_string();
        let club_name = Some(trimmed("clubName"))
            .filter(|n| !n.is_empty())
            .unwrap_or_else(|| to_str(get(&defaults, "clubName")));
        let manager_name = Some(trimmed("managerName"))
            .filter(|n| !n.is_empty())
            .unwrap_or_else(|| to_str(get(&defaults, "managerName")));
        let game_mode = Some(field("gameMode"))
            .filter(|m| !m.is_empty() && m != "undefined")
            .unwrap_or_else(|| "dynasty".into());
        let dna_type = Some(field("dnaType"))
            .filter(|m| !m.is_empty() && m != "undefined")
            .unwrap_or_else(|| "technique".into());
        let (squad, academy, next_id) = starting_squads(&dna_type);
        // Founder Mode starts with a young, weak squad (Phase I); the academy is the same.
        let (squad, next_id) = if game_mode == "founder" {
            let (young, next) = crate::finance::founder_squad(next_id);
            (Value::from(young), next)
        } else {
            (squad, next_id)
        };
        let founder = game_mode == "founder";
        let stadium = trimmed("stadiumName");
        let stadium_name = if !stadium.is_empty() && stadium != "undefined" {
            stadium
        } else if founder {
            format!("{club_name} Ground")
        } else {
            to_str(get(&defaults, "stadiumName"))
        };
        let number_or = |k: &str, d: f64| {
            let n = num(get(form, k));
            if n != 0.0 && !n.is_nan() { n } else { d }
        };
        let budget = if founder {
            0.0
        } else {
            number_or("startingBudget", 1_000_000.0)
        };
        let tier = if founder { 4.0 } else { 2.0 };
        let name_v = Value::from(club_name.clone());
        let world = crate::game::native::create_world(
            &name_v,
            tier,
            get(form, "difficulty").clone(),
            &game_mode,
        );
        let staff = if founder {
            json!({ "headOfYouth": { "name": "Part-Time Youth Lead", "skill": 42, "wage": 1200 }, "coach": { "name": "Local First-Team Coach", "skill": 46, "wage": 1500 } })
        } else {
            json!({ "headOfYouth": { "name": "Marcus Thorne", "skill": 75, "wage": 5000 }, "coach": { "name": "Elena Rodriguez", "skill": 82, "wage": 8000 } })
        };
        let mut tactics = spread(&DEFAULT_TACTICS);
        tactics.insert("tempo", number(number_or("attackingStyle", 65.0)));
        let hardcore = if founder {
            json!({ "reducedSponsorIncome": true, "reducedTicketYield": true, "expensiveFacilityUpgrades": true, "noInheritedPrestige": true })
        } else {
            Value::Null
        };
        let club = json!({
            "id": "player-club", "name": club_name, "gameMode": game_mode.clone(), "managerName": manager_name, "balance": number(budget),
            "reputation": if founder { 12 } else { 72 }, "level": if founder { 1 } else { 8 }, "prestige": if founder { 0 } else { 68 },
            "academyLevel": if founder { 1 } else { 3 }, "debt": 0, "leagueName": league_name(&number(tier)), "foundedSeason": 1,
            "honors": [], "history": [], "transferList": [], "sponsorDeal": null, "staffList": [], "hardcoreRules": hardcore,
            "squad": squad, "academy": academy, "stadium": { "name": stadium_name, "capacity": 2500 },
            "facilities": crate::constants::default_facilities().map(Value::from).unwrap_or(Value::Null), "staff": staff, "tactics": Value::from(tactics),
            "youthTactics": crate::constants::default_youth_tactics().map(Value::from).unwrap_or(Value::Null),
            "dna": {
                "academyFocus": number(if founder { 45.0 } else { number_or("academyFocus", 80.0) }),
                "attackingStyle": number(number_or("attackingStyle", 65.0)), "type": dna_type, "secondaryTypes": []
            }
        });
        let mut world = world;
        jsv::set(&mut world, "rngSeed", number(seed));
        let mut club = club;
        crate::youth_contracts::migrate_club(&mut club, 1.0);
        // Starting wages fit the club's income, so every new save starts compliant (Phase I).
        let share = if game_mode == "founder" {
            crate::constants::rules::FOUNDER_WAGE_SHARE
        } else {
            crate::constants::rules::DYNASTY_WAGE_SHARE
        };
        crate::finance::fit_starting_wages(&mut club, &world, share);
        let mut session = Session {
            week: 1.0,
            season: 1.0,
            day: 1.0,
            player_id_counter: next_id,
            club,
            world,
            schedule: json!([]),
            settings: default_settings(&game_mode),
            scout_reports: json!([]),
            transfer_targets: json!([]),
        };
        session.sync_registration();
        session.generate_schedule(1.0);
        session.ensure_board();
        session.ensure_finance(false);
        session.refresh_free_agents();
        // A new save is not an existing one: its starting academy follows the intake rates.
        jsv::set(&mut session.world, "prospectsMigrated", json!(true));
        session.normalize_prospects();
        session
    }

    /// A saved game's `data` migrated and loaded (`loadSavedGame` without the UI).
    pub fn from_save(data: &Value) -> Result<Session, String> {
        let data = crate::save_compatibility::native::migrate_save_data(data)?;
        let d = |k: &str, def: f64| nn(get(&data, k), def);
        let mut club = spread(get(&data, "club"));
        let mode = path(&data, &["club", "gameMode"]);
        club.insert(
            "gameMode",
            if truthy(mode) {
                mode.clone()
            } else {
                json!("dynasty")
            },
        );
        let or_list = |k: &str| {
            let v = get(&data, k);
            if jsv::is_nullish(v) {
                json!([])
            } else {
                v.clone()
            }
        };
        Ok(Session {
            week: d("week", 1.0),
            season: d("season", 1.0),
            day: d("day", 1.0),
            player_id_counter: num(get(&data, "playerIdCounter")),
            club: Value::from(club),
            world: get(&data, "world").clone(),
            schedule: get(&data, "schedule").clone(),
            settings: get(&data, "settings").clone(),
            scout_reports: or_list("scoutReports"),
            transfer_targets: or_list("transferTargets"),
        })
        .map(|mut s| {
            crate::youth_contracts::migrate_club(&mut s.club, s.season);
            s.sync_registration();
            s.sync_calendar();
            s.ensure_board();
            // An existing save gets one grace season under the financial rules.
            s.ensure_finance(true);
            s.normalize_prospects();
            s
        })
    }

    /// The save's `data` as `saveGame` writes it (without the UI's view and task fields).
    pub fn to_save(&self) -> Value {
        json!({
            "schemaVersion": number(crate::save_compatibility::SAVE_SCHEMA_VERSION), "week": number(self.week),
            "season": number(self.season), "day": number(self.day), "view": "dashboard",
            "playerIdCounter": number(self.player_id_counter), "scoutReports": self.scout_reports.clone(),
            "transferTargets": self.transfer_targets.clone(), "completedTaskIds": [],
            "settings": self.settings.clone(), "club": self.club.clone(), "world": self.world.clone(),
            "schedule": self.schedule.clone()
        })
    }

    /// Seeds the RNG from the save's seed and its place in the calendar, so a loaded save
    /// continues on the seeded generator (a save without a seed uses 1).
    pub fn reseed(&self) {
        let base = nn(get(&self.world, "rngSeed"), 1.0) as u64;
        let position = (self.season * 1000.0 + self.week * 10.0 + self.day) as u64;
        let mixed = (base ^ position.wrapping_mul(0x9E37_79B9)) % 4_294_967_296;
        let _ = crate::rng::set_seed(serde_json::Value::from(mixed.max(1) as f64));
    }

    /// `generateSchedule(season, playerClubName, worldState)`: a double round robin with
    /// shuffled kick-off days.
    pub fn generate_schedule(&mut self, season: f64) -> Value {
        let player_club_name = get(&self.club, "name").clone();
        let world = &self.world;
        let tier = or(get(world, "playerTier"), 2.0);
        let league = league_name(&number(tier));
        let teams: Vec<Value> = if truthy(world) {
            crate::league::native::teams_for_tier(
                get(world, "aiClubs"),
                &number(tier),
                &player_club_name,
                &number(tier),
            )
        } else {
            vec![if truthy(&player_club_name) {
                player_club_name.clone()
            } else {
                json!("Dynasty FC")
            }]
        };
        if teams.len() < 2 {
            self.schedule = json!([]);
            return self.schedule.clone();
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
        for flip in [true, false] {
            for (r, matches) in rounds.iter().enumerate() {
                all.push(
                    matches
                        .iter()
                        .enumerate()
                        .map(|(m, (h, a))| {
                            if ((r + m) % 2 == 0) == flip {
                                (a.clone(), h.clone())
                            } else {
                                (h.clone(), a.clone())
                            }
                        })
                        .collect(),
                );
            }
        }
        let player_id = get(world, "playerClubId");
        let player_id = if truthy(player_id) {
            player_id.clone()
        } else {
            json!("player-club")
        };
        let mut schedule = Vec::new();
        for (index, matches) in all.into_iter().enumerate() {
            // League rounds are on Saturday or Sunday (Phase C); the calendar may still move the
            // player's match between the two to keep a rest day.
            let days: Vec<f64> = (0..matches.len())
                .map(|_| {
                    let pick = crate::rng::native::rand_int(0.0, 1.0) as usize;
                    crate::constants::rules::LEAGUE_DAYS[pick]
                })
                .collect();
            let list: Vec<Value> = matches
                .into_iter()
                .enumerate()
                .map(|(m, (home, away))| {
                    let mut x = Map::new();
                    x.insert("home", home.clone());
                    x.insert("away", away.clone());
                    if same(&home, &player_club_name) {
                        x.insert("homeClubId", player_id.clone());
                    }
                    if same(&away, &player_club_name) {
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
        self.schedule = Value::from(schedule);
        self.sync_calendar();
        self.schedule.clone()
    }

    /// `calculateWageBill()`: senior wages plus staff wages, per week.
    pub fn wage_bill(&self) -> f64 {
        let squad: f64 = items(get(&self.club, "squad"))
            .iter()
            .map(|p| num(path(p, &["contract", "wage"])))
            .sum();
        let staff: f64 = jsv::values(get(&self.club, "staff"))
            .map(|s| or(get(s, "wage"), 0.0))
            .sum::<f64>()
            + items(get(&self.club, "staffList"))
                .iter()
                .map(|s| or(get(s, "wage"), 0.0))
                .sum::<f64>();
        squad + staff
    }

    /// `advanceWeek()`: the weekly tick, the season rollover after week 34, and scouting.
    /// Returns the tick's report (`processWeeklyTick`'s value).
    pub fn advance_week(&mut self) -> Value {
        let (week, season) = (self.week, self.season);
        let tick = crate::game::native::weekly_tick(
            &self.club,
            &self.world,
            &number(week),
            &number(season),
            &number(self.player_id_counter),
        );
        self.club = get(&tick, "club").clone();
        self.world = get(&tick, "world").clone();
        // The youth ladder's week: approaches, reminders, the deadline (Phase D).
        self.settle_pending_departures();
        self.youth_contract_week(week);
        self.registration_week(week);
        self.board_week(week);
        self.finance_week();
        self.refresh_free_agents();
        let mut ladder_events = Vec::new();
        if week >= 34.0 {
            ladder_events = self.youth_contracts_season_end();
            ladder_events.extend(self.finance_season_end());
            let academy = crate::intake::season_uncertainty(get(&self.club, "academy"));
            jsv::set(&mut self.club, "academy", academy);
        }
        let mut next_club = self.club.clone();
        let mut next_world = self.world.clone();
        let mut id_counter = get(&tick, "playerIdCounter").clone();
        let mut rollover = Value::Null;
        let tier_before = nn(get(&self.world, "playerTier"), 2.0);
        if week >= 34.0 {
            rollover = crate::game::native::season_end(
                &next_club,
                &next_world,
                &number(season),
                &self.schedule,
                &id_counter,
            );
            next_club = get(&rollover, "club").clone();
            next_world = get(&rollover, "world").clone();
            id_counter = get(&rollover, "playerIdCounter").clone();
            let next_season = season + 1.0;
            self.season = next_season;
            self.week = 1.0;
            self.club = next_club.clone();
            self.world = next_world.clone();
            self.youth_contracts_new_season();
            self.sync_registration();
            self.board_new_season();
            if nn(get(&self.world, "playerTier"), 2.0) > tier_before {
                ladder_events.push(self.apply_relegation_clause());
            }
            ladder_events.extend(self.process_transfer_clauses());
            // Everything the new-season steps changed (they work on self) carries forward.
            next_club = self.club.clone();
            next_world = self.world.clone();
            if !ladder_events.is_empty() {
                let mut events: Vec<Value> = ladder_events.into_iter().map(Value::from).collect();
                events.extend(
                    items(path(&rollover, &["summary", "events"]))
                        .iter()
                        .cloned(),
                );
                let mut summary = spread(get(&rollover, "summary"));
                summary.insert("events", Value::from(events));
                let summary = Value::from(summary);
                jsv::set(&mut self.world, "lastSeasonSummary", summary.clone());
                next_world = self.world.clone();
                jsv::set(&mut rollover, "summary", summary);
            }
            self.generate_schedule(next_season);
            let tier_name = league_name(get(&next_world, "playerTier"));
            jsv::set(&mut next_club, "leagueName", tier_name);
        } else {
            self.week = week + 1.0;
        }
        self.player_id_counter = num(&id_counter);
        self.club = next_club.clone();
        self.world = next_world;
        let progress = crate::club_systems::native::scouting_progress_per_week(&next_club);
        let mission_reports = get(&tick, "scoutMissionReports");
        let reports = crate::scouting::progress_scouting(
            serde_json::Value::from(self.scout_reports.clone()),
            Some(progress),
        )
        .map(Value::from)
        .unwrap_or_else(|_| json!([]));
        let mut all = items(&reports).to_vec();
        all.extend(items(mission_reports).iter().cloned());
        let start = all.len().saturating_sub(MAX_TRACKED_SCOUT_REPORTS);
        self.scout_reports = Value::from(all[start..].to_vec());
        self.transfer_targets = crate::scouting::progress_scouting(
            serde_json::Value::from(self.transfer_targets.clone()),
            Some(progress),
        )
        .map(Value::from)
        .unwrap_or_else(|_| json!([]));
        self.sync_calendar();
        self.normalize_prospects();
        json!({ "tick": tick, "rollover": rollover })
    }

    /// `advanceDay()`: the next day, and the week's tick after Sunday. Returns the week's report
    /// when a week ended, else null.
    ///
    /// A fixture that is due is never skipped: it is played on instant result first (the UI asks
    /// the player to play it; a mode without the Matchday screen, or the simulation, gets here).
    /// Fitness then recovers for the day.
    pub fn advance_day(&mut self) -> Value {
        for _ in 0..4 {
            if !truthy(&self.due_fixture()) {
                break;
            }
            let r = self.play_instant();
            if !truthy(get(&r, "ok")) {
                break;
            }
        }
        self.daily_recovery();
        if self.day >= 7.0 {
            self.day = 1.0;
            self.advance_week()
        } else {
            self.day += 1.0;
            Value::Null
        }
    }

    /// `getPlayerCupMatchForWeek(week)`: the player's unplayed domestic cup tie that week.
    pub fn cup_match_for_week(&self, week: f64) -> Value {
        self.player_fixtures()
            .iter()
            .find(|f| {
                num(get(f, "week")) == week
                    && !truthy(get(f, "played"))
                    && !matches!(
                        get(f, "competition").as_str(),
                        Some("league" | "continental")
                    )
            })
            .map_or(Value::Null, |f| fixture_match(f, &self.club))
    }

    /// `buildOpponentTeam(name)`: the opponent's persistent squad, scaled for difficulty.
    pub fn build_opponent_team(&self, opponent: &Value) -> Value {
        let opponent_club = items(get(&self.world, "aiClubs"))
            .iter()
            .find(|c| same(get(c, "name"), opponent))
            .cloned()
            .unwrap_or(Value::Undefined);
        let config = crate::difficulty::native::config(&self.world);
        let base_strength = nn(get(&opponent_club, "strength"), 60.0);
        let strength = crate::difficulty::native::scale_ai_strength(&number(base_strength), config);
        let squad = get(&opponent_club, "squad");
        let base_squad = if items(squad).len() >= 11 {
            squad.clone()
        } else {
            Value::from(
                (0..14)
                    .map(|i| {
                        crate::player::native::random_player(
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
        // AI clubs register automatically under the same rules (Phase E).
        let base_squad = crate::registration::ai_eligible(&base_squad);
        let squad = crate::difficulty::native::scale_ai_squad(&base_squad, config);
        let formation = get(&opponent_club, "formation");
        let formation = if truthy(formation) && truthy(get(&FORMATIONS, &to_str(formation))) {
            formation.clone()
        } else {
            let keys: Vec<Value> = FORMATIONS
                .as_object()
                .map(|o| o.keys().map(|k| Value::from(k.to_string())).collect())
                .unwrap_or_default();
            crate::rng::native::pick(&keys)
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

    /// `prepareMatch()`: the due fixture from the calendar checked and both teams assembled.
    pub fn prepare_match(&self) -> Value {
        let world = &self.world;
        let club = &self.club;
        let config = crate::difficulty::native::config(world);
        let base_injury = crate::difficulty::native::match_injury_multiplier(config, 1.0);
        let player_injury = crate::difficulty::native::match_injury_multiplier(
            config,
            crate::club_systems::native::medical_injury_multiplier(club),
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
        let fixture = self.due_fixture();
        if !truthy(&fixture) {
            let next = self.next_fixture();
            if truthy(&next) && num(get(&next, "week")) == self.week {
                let date = date_label(self.week, num(get(&next, "day")));
                let what = if get(&next, "competition") == "league" {
                    "The match".to_string()
                } else {
                    format!("The {} tie", to_str(get(&next, "name")))
                };
                return json!({ "ok": false, "message": format!("{what} is scheduled for {date}. Please advance the day first.") });
            }
            return json!({ "ok": false, "message": "No match scheduled this week." });
        }
        // Only registered (or exempt, or emergency) players are in the team (Phase E), so the
        // line-up, the best XI and live substitutions all respect the lists.
        let continental = get(&fixture, "competition") == "continental";
        let eligible = crate::registration::eligible_squad(club, continental);
        let player_team = json!({ "name": get(club, "name"), "squad": eligible, "tactics": get(club, "tactics"), "dna": get(club, "dna"), "academyLevel": get(club, "academyLevel") });
        let home = truthy(get(&fixture, "home"));
        let opponent = get(&fixture, "opponent").clone();
        let teams = |rival: Value| {
            if home {
                (player_team.clone(), rival)
            } else {
                (rival, player_team.clone())
            }
        };
        match get(&fixture, "competition").as_str() {
            Some("league") => {
                let week = num(get(&fixture, "week"));
                let Some(current) = items(&self.schedule)
                    .iter()
                    .find(|w| num(get(w, "week")) == week)
                    .cloned()
                else {
                    return json!({ "ok": false, "message": "No match scheduled this week." });
                };
                let fixture_team = |m: &Value, side: &str| {
                    crate::save_compatibility::native::is_player_fixture_team(m, &json!(side), club)
                };
                let Some(player_match) = items(get(&current, "matches"))
                    .iter()
                    .find(|m| fixture_team(m, "home") || fixture_team(m, "away"))
                    .cloned()
                else {
                    return json!({ "ok": false, "message": "No fixture for your club this week." });
                };
                let (h, a) = teams(self.build_opponent_team(&opponent));
                json!({
                    "ok": true, "type": "league", "playerMatch": player_match, "currentWeekSchedule": current, "isPlayerHome": home,
                    "homeTeam": h, "awayTeam": a, "options": Value::from(with_medical(home)), "fixture": fixture
                })
            }
            Some("continental") => {
                let (h, a) = teams(self.continental_opponent(&fixture));
                let mut options = with_medical(home);
                options.insert("bigMatch", json!(true));
                json!({
                    "ok": true, "type": "continental", "fixture": fixture, "isPlayerHome": home,
                    "homeTeam": h, "awayTeam": a, "options": Value::from(options)
                })
            }
            _ => {
                let cup = get(get(world, "cups"), &to_str(get(&fixture, "cupId")));
                if !truthy(cup) || truthy(get(cup, "winner")) {
                    return json!({ "ok": false, "message": "This cup tie is no longer available." });
                }
                let cup_match = fixture_match(&fixture, club);
                let (h, a) = teams(self.build_opponent_team(&opponent));
                let mut options = with_medical(home);
                options.insert("bigMatch", json!(true));
                json!({
                    "ok": true, "type": "cup", "cupMatch": cup_match, "isPlayerHome": home,
                    "homeTeam": h, "awayTeam": a, "options": Value::from(options), "fixture": fixture
                })
            }
        }
    }

    /// `bestPlayerFromResult(squad, ratings)`.
    pub fn best_player(squad: &Value, ratings: &Value) -> Value {
        let mut ours: Vec<(String, f64)> = ratings
            .as_object()
            .into_iter()
            .flat_map(|o| o.iter())
            .filter(|(id, _)| items(squad).iter().any(|p| to_str(get(p, "id")) == **id))
            .map(|(id, r)| (id.to_string(), num(r)))
            .collect();
        // Stable, and NaN-safe: a missing rating sorts last.
        ours.sort_by(|a, b| {
            let (x, y) = (
                if a.1.is_nan() { f64::MIN } else { a.1 },
                if b.1.is_nan() { f64::MIN } else { b.1 },
            );
            y.total_cmp(&x)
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

    /// `completeCupMatch` / `completeLeagueMatch` without the UI's autosave: applies a finished
    /// match. Returns `{ ok, message, report }`.
    pub fn complete_match(&mut self, result: &Value, prep: &Value) -> Value {
        let applied = self.complete_match_inner(result, prep);
        if truthy(get(&applied, "ok")) {
            self.serve_suspensions(result);
        }
        self.sync_calendar();
        applied
    }

    /// A suspended player who sat out this match has one match fewer to serve.
    fn serve_suspensions(&mut self, result: &Value) {
        let played = items(get(result, "playedPlayers"));
        let squad: Vec<Value> = items(get(&self.club, "squad"))
            .iter()
            .map(|p| {
                let ban = num(get(p, "suspension"));
                if ban > 0.0 && !played.iter().any(|x| same(x, get(p, "id"))) {
                    merged(p, json!({ "suspension": number(ban - 1.0) }))
                } else {
                    p.clone()
                }
            })
            .collect();
        jsv::set(&mut self.club, "squad", Value::from(squad));
    }

    fn complete_match_inner(&mut self, result: &Value, prep: &Value) -> Value {
        if get(prep, "type") == "continental" {
            return self.complete_continental(result, prep);
        }
        if get(prep, "type") == "cup" {
            let args = json!({ "club": self.club.clone(), "world": self.world.clone(), "week": number(self.week), "season": number(self.season), "result": result, "prep": prep });
            let applied = crate::match_flow::native::apply_cup_result(&args)
                .unwrap_or_else(|e| json!({ "ok": false, "message": e }));
            if !truthy(get(&applied, "ok")) {
                return json!({ "ok": false, "message": get(&applied, "message") });
            }
            self.club = get(&applied, "club").clone();
            self.world = get(&applied, "world").clone();
            self.board_cup_result(truthy(get(&applied, "isWinner")));
            let outcome = get(&applied, "outcome");
            let cup_match = get(&applied, "cupMatch");
            let cup_name = path(outcome, &["cup", "name"]).clone();
            let report = json!({
                "homeName": get(cup_match, "home"), "awayName": get(cup_match, "away"), "homeGoals": get(result, "homeGoals"),
                "awayGoals": get(result, "awayGoals"), "events": get(result, "events"), "stats": get(result, "stats"),
                "momentum": get(result, "momentum"), "bestPlayer": Self::best_player(get(&self.club, "squad"), get(result, "ratings")),
                "competition": cup_name.clone()
            });
            let pens = if truthy(path(outcome, &["playerTie", "penalties"])) {
                " (pens)"
            } else {
                ""
            };
            let message = format!(
                "{}: {} {} - {} {}{pens}",
                to_str(&cup_name),
                to_str(get(cup_match, "home")),
                to_str(get(result, "homeGoals")),
                to_str(get(result, "awayGoals")),
                to_str(get(cup_match, "away"))
            );
            return json!({ "ok": true, "message": message, "report": report });
        }
        let week = jsv::nn(path(prep, &["fixture", "week"]), self.week);
        let args = json!({ "club": self.club.clone(), "world": self.world.clone(), "schedule": self.schedule.clone(), "week": number(week), "result": result, "prep": prep });
        let applied = crate::match_flow::native::apply_league_result(&args);
        self.club = get(&applied, "club").clone();
        self.world = get(&applied, "world").clone();
        self.schedule = get(&applied, "schedule").clone();
        let player_match = get(&applied, "playerMatch").clone();
        let report = json!({
            "homeName": get(&player_match, "home"), "awayName": get(&player_match, "away"), "homeGoals": get(result, "homeGoals"),
            "awayGoals": get(result, "awayGoals"), "events": get(result, "events"), "stats": get(result, "stats"),
            "momentum": get(result, "momentum"), "bestPlayer": Self::best_player(get(&self.club, "squad"), get(result, "ratings"))
        });
        let message = format!(
            "{} {} - {} {}",
            to_str(get(&player_match, "home")),
            to_str(get(result, "homeGoals")),
            to_str(get(result, "awayGoals")),
            to_str(get(&player_match, "away"))
        );
        json!({ "ok": true, "message": message, "report": report })
    }

    /// Plays today's due fixture in one go (the Instant Result path). Returns
    /// `complete_match`'s value, or `prepare_match`'s refusal.
    pub fn play_instant(&mut self) -> Value {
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
        let result = crate::r#match::native::match_engine::simulate(
            get(&prep, "homeTeam"),
            get(&prep, "awayTeam"),
            &Value::from(options),
        );
        self.complete_match(&result, &prep)
    }

    /// The due, unplayed senior fixture (`getDueUnplayedFixture`).
    pub fn due_unplayed_fixture(&self) -> Value {
        let due = self.due_fixture();
        if truthy(&due) {
            fixture_match(&due, &self.club)
        } else {
            Value::Null
        }
    }

    /// `promotePlayer(id)`: an academy player joins the senior squad.
    pub fn promote_player(&mut self, id: &Value) {
        let academy = items(get(&self.club, "academy")).to_vec();
        if let Some(index) = academy.iter().position(|p| same(get(p, "id"), id)) {
            let mut academy = academy;
            let player = academy.remove(index);
            let mut squad = items(get(&self.club, "squad")).to_vec();
            squad.push(player);
            jsv::set(&mut self.club, "squad", Value::from(squad));
            jsv::set(&mut self.club, "academy", Value::from(academy));
        }
    }

    fn drop_from_squad(&mut self, id: &Value) {
        let squad = without_id(get(&self.club, "squad"), id);
        jsv::set(&mut self.club, "squad", squad);
        let list: Vec<Value> = items(get(&self.club, "transferList"))
            .iter()
            .filter(|x| !same(x, id))
            .cloned()
            .collect();
        jsv::set(&mut self.club, "transferList", Value::from(list));
    }

    fn add_balance(&mut self, amount: f64) {
        let b = num(get(&self.club, "balance")) + amount;
        jsv::set(&mut self.club, "balance", number(b));
    }

    /// `respondToOffer(offerId, accept)`: the message for the UI (empty when nothing happened).
    pub fn respond_to_offer(&mut self, offer_id: &Value, accept: bool) -> String {
        let Some(offer) = find_by_id(get(&self.world, "incomingOffers"), offer_id).cloned() else {
            return String::new();
        };
        let message = if accept {
            let player_id = get(&offer, "playerId").clone();
            if find_by_id(get(&self.club, "squad"), &player_id).is_none() {
                return String::new();
            }
            let amount = num(get(&offer, "amount"));
            let player = find_by_id(get(&self.club, "squad"), &player_id).cloned();
            self.add_balance(amount);
            self.drop_from_squad(&player_id);
            if let Some(p) = &player {
                self.record_departure(p, get(&offer, "from"), amount, "sale");
            }
            let sell_on = get(&offer, "sellOn");
            // The clause the offer promised (the original never stored it). The offer is removed
            // below, so it is stored exactly once.
            if num(sell_on) > 0.0 {
                let clause = crate::transfers::native::sell_on_clause(&json!({
                    "player": player.unwrap_or(Value::Null), "buyer": get(&offer, "from"),
                    "sellOnPct": number(num(sell_on)), "fee": number(amount), "season": number(self.season)
                }));
                let mut list = items(get(&self.world, "sellOnClauses")).to_vec();
                list.push(clause);
                jsv::set(&mut self.world, "sellOnClauses", Value::from(list));
            }
            let clause = if truthy(sell_on) {
                format!(" with a {}% sell-on clause", to_str(sell_on))
            } else {
                String::new()
            };
            format!(
                "{} sold to {} for {}{clause}.",
                to_str(get(&offer, "playerName")),
                to_str(get(&offer, "from")),
                crate::constants::native::format_money(amount)
            )
        } else {
            format!("Offer from {} rejected.", to_str(get(&offer, "from")))
        };
        let offers = without_id(get(&self.world, "incomingOffers"), offer_id);
        jsv::set(&mut self.world, "incomingOffers", offers);
        message
    }

    /// `sellPlayer(id, sellOnPct)`: the message for the UI.
    pub fn sell_player(&mut self, id: &Value, sell_on_pct: f64) -> String {
        if !crate::constants::native::transfer_window_open(self.week) {
            return "The transfer window is closed.".into();
        }
        let Some(player) = find_by_id(get(&self.club, "squad"), id).cloned() else {
            return String::new();
        };
        if items(get(&self.club, "squad")).len() <= 11 {
            return "You cannot sell below a minimum squad of 11 players.".into();
        }
        let valuation = crate::transfers::native::sale_valuation(&player, sell_on_pct, &self.world);
        let fee = num(get(&valuation, "fee"));
        let pct = num(get(&valuation, "sellOnPct"));
        self.add_balance(fee);
        self.drop_from_squad(id);
        self.record_departure(&player, get(&valuation, "buyer"), fee, "sale");
        if pct > 0.0 {
            let clause = crate::transfers::native::sell_on_clause(
                &json!({ "player": player, "buyer": get(&valuation, "buyer"), "sellOnPct": number(pct), "fee": number(fee), "season": number(self.season) }),
            );
            let mut list = items(get(&self.world, "sellOnClauses")).to_vec();
            list.push(clause);
            jsv::set(&mut self.world, "sellOnClauses", Value::from(list));
        }
        let clause = if pct > 0.0 {
            format!(" with a {}% sell-on clause", jsv::number_to_string(pct))
        } else {
            String::new()
        };
        format!(
            "{} sold to {} for {}{clause}.",
            to_str(get(&player, "name")),
            to_str(get(&valuation, "buyer")),
            crate::constants::native::format_money(fee)
        )
    }

    /// `generateScoutReports()`: up to four new reports, academy-age ones first when the
    /// settings favour youth.
    pub fn generate_scout_reports(&mut self) {
        let have = items(&self.scout_reports).len();
        let capacity = MAX_TRACKED_SCOUT_REPORTS.saturating_sub(have);
        if capacity == 0 {
            return;
        }
        let count = capacity.min(4);
        let academy_bias = if truthy(get(&self.settings, "youthFocus")) {
            count.min(3)
        } else {
            count.min(1)
        };
        let reveal = f64::from(crate::staff::native::reveal_level(&self.club));
        let quality = crate::club_systems::native::scouting_prospect_quality_bonus(&self.club);
        let start = self.player_id_counter;
        let reports: Vec<Value> = (0..count)
            .map(|i| {
                let player = crate::player::native::random_player(number(start + i as f64), 15.0, 22.0, i < academy_bias, &json!({ "scoutedLevel": number(reveal), "qualityBonus": number(quality) }));
                let asking = jsv::max(20000.0, jsv::round(crate::player::native::market_value(&player) * 0.9));
                let grade = jsv::min(99.0, (num(get(&player, "potential")) * 0.65 + num(get(&player, "skill")) * 0.35).floor());
                merged(&player, json!({ "askingPrice": number(asking), "scoutGrade": number(grade), "watched": 1 }))
            })
            .collect();
        self.player_id_counter = start + reports.len() as f64;
        let mut all = items(&self.scout_reports).to_vec();
        all.extend(reports);
        self.scout_reports = Value::from(all);
        self.normalize_prospects();
    }

    /// `addScoutTarget(id)`: a scout report onto the transfer shortlist.
    pub fn add_scout_target(&mut self, id: &Value) {
        let Some(target) = find_by_id(&self.scout_reports, id).cloned() else {
            return;
        };
        if find_by_id(&self.transfer_targets, id).is_some() {
            return;
        }
        let mut list = items(&self.transfer_targets).to_vec();
        list.push(target);
        self.transfer_targets = Value::from(list);
    }

    /// `bidOnTarget(id, amount)`: (signed, message).
    pub fn bid_on_target(&mut self, id: &Value, amount: f64) -> (bool, String) {
        let Some(target) = find_by_id(&self.transfer_targets, id).cloned() else {
            return (false, String::new());
        };
        // A young signing also pays training compensation to his former club.
        let comp = crate::compensation::signing_compensation(&target);
        if num(get(&self.club, "balance")) < amount + comp {
            return (false, String::new());
        }
        if !crate::constants::native::transfer_window_open(self.week) {
            return (false, "The transfer window is closed.".into());
        }
        if let Some(reason) = self.spending_block("transfer", amount) {
            return (false, reason);
        }
        let money = crate::constants::native::format_money;
        let name = to_str(get(&target, "name"));
        let verdict = crate::transfers::native::evaluate_bid(&target, amount);
        let counter = get(&verdict, "counter").clone();
        let kind = to_str(get(&verdict, "verdict"));
        if kind == "reject" || kind == "counter" {
            let message = if kind == "reject" {
                format!(
                    "{name}: bid rejected as far too low. They want around {}.",
                    money(num(&counter))
                )
            } else {
                format!("{name}: counter-offer of {}.", money(num(&counter)))
            };
            self.transfer_targets = with_id(&self.transfer_targets, id, |p| {
                merged(p, json!({ "askingPrice": counter.clone() }))
            });
            return (false, message);
        }
        let wage = crate::finance::market_wage(&target, &self.club, &self.world);
        let (accepts, _) = crate::transfers::native::accepts_move(
            &target,
            &self.club,
            &json!({ "tier": get(&self.world, "playerTier"), "wageOffer": number(wage), "playingTime": true }),
        );
        if !accepts {
            return (
                false,
                format!(
                    "Fee agreed, but {name} rejected the move - it doesn't fit his career goal ({}).",
                    to_str(get(&target, "careerGoal"))
                ),
            );
        }
        let morale = crate::transfers::native::settling_in_morale(&target);
        let contract = merged(
            get(&target, "contract"),
            json!({ "wage": number(wage), "years": 3, "type": "professional" }),
        );
        let signed = merged(
            &target,
            json!({ "morale": number(morale), "contract": contract }),
        );
        self.add_balance(-amount - comp);
        self.record_transfer_fee(id, amount + comp, 3.0);
        let mut squad = items(get(&self.club, "squad")).to_vec();
        squad.push(signed);
        jsv::set(&mut self.club, "squad", Value::from(squad));
        self.sync_registration();
        self.register_if_free(id);
        self.transfer_targets = without_id(&self.transfer_targets, id);
        (
            true,
            if comp > 0.0 {
                format!(
                    "{name} signs for {} on {}/week (training compensation {}).",
                    money(amount),
                    money(wage),
                    money(comp)
                )
            } else {
                format!("{name} signs for {} on {}/week", money(amount), money(wage))
            },
        )
    }

    /// `respondToAgentOffer(accept)`: the message (empty when nothing was signed).
    pub fn respond_to_agent_offer(&mut self, accept: bool) -> String {
        let offer = get(&self.world, "agentOffer").clone();
        if !truthy(&offer) {
            return String::new();
        }
        let price = num(get(&offer, "askingPrice"));
        if accept && let Some(reason) = self.spending_block("transfer", price) {
            return reason;
        }
        let mut message = String::new();
        if accept
            && num(get(&self.club, "balance")) >= price
            && crate::constants::native::transfer_window_open(self.week)
        {
            let player = get(&offer, "player").clone();
            let morale = crate::transfers::native::settling_in_morale(&player);
            self.add_balance(-price);
            let years = jsv::nn(path(&player, &["contract", "years"]), 3.0);
            self.record_transfer_fee(get(&player, "id"), price, years);
            let mut squad = items(get(&self.club, "squad")).to_vec();
            squad.push(merged(&player, json!({ "morale": number(morale) })));
            jsv::set(&mut self.club, "squad", Value::from(squad));
            self.sync_registration();
            self.register_if_free(get(&player, "id"));
            message = format!(
                "{} signed via his agent for {}.",
                to_str(get(&player, "name")),
                crate::constants::native::format_money(price)
            );
        }
        jsv::set(&mut self.world, "agentOffer", Value::Null);
        message
    }

    /// `offerContract(id, wage, years, isAcademy)`: (signed, message).
    pub fn offer_contract(
        &mut self,
        id: &Value,
        wage: f64,
        years: f64,
        is_academy: bool,
    ) -> (bool, String) {
        let list = if is_academy { "academy" } else { "squad" };
        let Some(player) = find_by_id(get(&self.club, list), id).cloned() else {
            return (false, String::new());
        };
        // The youth ladder's limits (Phase D): no professional deal under 17, at most 3 years
        // under 18 and 5 from 18.
        if let Some(refusal) =
            crate::youth_contracts::offer_refusal(num(get(&player, "age")), "professional", years)
        {
            return (false, refusal);
        }
        if let Some(reason) =
            self.wage_pressure_block(num(path(&player, &["contract", "wage"])), wage)
        {
            return (false, reason);
        }
        // Demands follow the league's wage level (Phase I): the offer is judged against the
        // player's demand times the league factor.
        let hardcore = if truthy(path(&self.club, &["hardcoreRules", "reducedSponsorIncome"])) {
            crate::constants::rules::HARDCORE_WAGE_FACTOR
        } else {
            1.0
        };
        let factor = (crate::finance::wage_factor(&self.world) * hardcore).max(0.01);
        let mut verdict =
            crate::transfers::native::contract_offer(&player, &self.club, wage / factor);
        let scaled = (num(get(&verdict, "demand")) * factor).round();
        jsv::set(&mut verdict, "demand", number(scaled));
        let kind = to_str(get(&verdict, "verdict"));
        let name = to_str(get(&player, "name"));
        let money = crate::constants::native::format_money;
        if kind == "agent-block" {
            return (false, to_str(get(&verdict, "message")));
        }
        if kind == "reject" || kind == "counter" {
            return (
                false,
                format!(
                    "{name}: {} (demand ~{}/w)",
                    to_str(get(&verdict, "message")),
                    money(num(get(&verdict, "demand")))
                ),
            );
        }
        let fee = or(get(&verdict, "agentFee"), 0.0);
        if num(get(&self.club, "balance")) < fee {
            return (
                false,
                format!(
                    "Deal agreed but you cannot afford the {} agent fee.",
                    money(fee)
                ),
            );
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
        self.add_balance(-fee);
        self.record_agent_fee(fee);
        let updated = with_id(get(&self.club, list), id, update);
        jsv::set(&mut self.club, list, updated);
        let kind_text = if path(&player, &["contract", "type"]) == "professional" {
            "renewal"
        } else {
            "professional contract"
        };
        let fee_text = if fee != 0.0 {
            format!(" (agent fee {})", money(fee))
        } else {
            String::new()
        };
        (
            true,
            format!(
                "{name} signed a {}-year {kind_text} at {}/week{fee_text}.",
                jsv::number_to_string(years),
                money(wage)
            ),
        )
    }
}

/// A calendar fixture in the shape the match screens use: `home`/`away` names, `matchDay`,
/// `opponent`, `competition` (null for the league), `isCup` for every non-league match.
pub fn fixture_match(f: &Value, club: &Value) -> Value {
    let home = truthy(get(f, "home"));
    let name = get(club, "name").clone();
    let opponent = get(f, "opponent").clone();
    let league = get(f, "competition") == "league";
    let mut m = Map::new();
    m.insert(
        "competition",
        if league {
            Value::Null
        } else {
            get(f, "name").clone()
        },
    );
    m.insert("competitionId", get(f, "competition").clone());
    m.insert("cupId", get(f, "cupId").clone());
    m.insert("roundName", get(f, "roundName").clone());
    m.insert("week", get(f, "week").clone());
    m.insert("matchDay", get(f, "day").clone());
    m.insert("opponent", opponent.clone());
    m.insert("home", if home { name.clone() } else { opponent.clone() });
    m.insert("away", if home { opponent } else { name });
    m.insert(
        if home { "homeClubId" } else { "awayClubId" },
        get(club, "id").clone(),
    );
    m.insert("played", Value::Bool(truthy(get(f, "played"))));
    m.insert("homeGoals", get(f, "homeGoals").clone());
    m.insert("awayGoals", get(f, "awayGoals").clone());
    m.insert("isCup", Value::Bool(!league));
    m.insert(
        "isContinental",
        Value::Bool(get(f, "competition") == "continental"),
    );
    Value::from(m)
}
