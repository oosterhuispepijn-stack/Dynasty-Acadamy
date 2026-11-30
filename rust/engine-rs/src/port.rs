//! The Rust port of `src/logic/engine.js`: a new world, save migration, the weekly tick, the
//! season rollover and inbox actions. It orchestrates every other engine unit.

#![forbid(unsafe_code)]

use engine::club_systems::native as systems;
use engine::constants::native::{active_dna_types, format_money};
use engine::constants::{ACADEMY_LEVELS, LEAGUE_TIERS, YOUTH_COMPETITIONS, YOUTH_REGIONS};
use engine::difficulty::native as difficulty;
use engine::economy::native as economy;
use engine::events::native as events;
use engine::game_modes::native::can_access_view;
use engine::league::native as league;
use engine::legacy::native as legacy;
use engine::r#match::native::match_engine as matches;
use engine::player::native as player;
use engine::promises::native as promises;
use engine::recruitment::native as recruitment;
use engine::rng::native::{chance, pick, rand_int};
use engine::scouting_missions::native as missions;
use engine::staff::native as staff;
use engine::transfers::native as transfers;
use engine::youth::native as youth;
use jsv::{
    Map, Value, get, is_nullish, is_undefined, items, json, nn, nn_v, num, number, or, or_v, path,
    same, spread, to_str, truthy,
};

fn clamp(value: f64, min: f64, max: f64) -> f64 {
    jsv::max(min, jsv::min(max, value))
}

/// `Number.isInteger(v)`.
fn is_integer(v: &Value) -> bool {
    v.as_f64()
        .is_some_and(|n| n.is_finite() && n.fract() == 0.0)
}

/// `n.toLocaleString()` in the platform locale.
fn grouped(n: f64) -> String {
    format_money(n).trim_start_matches('$').to_string()
}

fn obj(v: &Value) -> bool {
    truthy(v) && (v.is_object() || v.is_array())
}

fn array_or_empty(v: &Value) -> Value {
    if v.is_array() { v.clone() } else { json!([]) }
}

fn inbox_item(
    week: &Value,
    season: &Value,
    kind: &'static str,
    title: impl Into<Value>,
    body: impl Into<Value>,
) -> Value {
    events::inbox_item(
        week.clone(),
        season.clone(),
        Value::from_static(kind),
        title.into(),
        body.into(),
        &json!({}),
    )
}

fn mode_of(club: &Value) -> String {
    let m = get(club, "gameMode");
    if truthy(m) {
        to_str(m)
    } else {
        "dynasty".into()
    }
}

fn access(club: &Value, view: &str) -> bool {
    let m = get(club, "gameMode");
    can_access_view(m.as_str().unwrap_or(""), view)
}

/// `{ ...a, ...b }`.
fn merged(a: &Value, b: &Value) -> Map {
    let mut m = spread(a);
    m.extend(spread(b));
    m
}

/// `ordinal`: `1st`, `2nd`, `3rd`, `11th`, ...
fn ordinal(n: f64) -> String {
    let suffixes = ["th", "st", "nd", "rd"];
    let v = n % 100.0;
    let first = (v - 20.0) % 10.0;
    let at = |i: f64| {
        (i >= 0.0 && i.fract() == 0.0)
            .then(|| suffixes.get(i as usize))
            .flatten()
    };
    let suffix = at(first).or_else(|| at(v)).unwrap_or(&suffixes[0]);
    format!("{}{suffix}", jsv::number_to_string(n))
}

/// Typed versions for the app.
pub mod native {
    use super::*;

    /// `createWorld`: the pyramid, cups, youth leagues, staff market and opening inbox.
    pub fn create_world(
        club_name: &Value,
        tier: f64,
        difficulty_id: Value,
        game_mode: &str,
    ) -> Value {
        let player_club_id = "player-club";
        let ai_clubs = Value::from(league::create_pyramid(tier));
        let region = pick(&YOUTH_REGIONS).map_or_else(jsv::undefined, |r| Value::from_static(r));
        let cup_world = json!({ "aiClubs": ai_clubs });
        let national =
            league::create_cup(&json!("nationalCup"), &cup_world, club_name, player_club_id);
        let league_cup =
            league::create_cup(&json!("leagueCup"), &cup_world, club_name, player_club_id);
        let youth = youth::create_season(club_name, &region, player_club_id);
        let market = staff_market();
        let welcome = inbox_item(
            &json!(1),
            &json!(1),
            "board",
            "Welcome to the club",
            "The board expects steady progress and a thriving academy. Good luck.",
        );
        let sponsors = economy::sponsor_offers(&json!({ "reputation": 50, "prestige": 50 }));
        let founder = if game_mode == "founder" {
            founder_objective()
        } else {
            Value::Null
        };
        json!({
            "playerTier": number(tier), "playerClubId": player_club_id, "difficulty": difficulty_id,
            "aiClubs": ai_clubs, "academyRegion": region, "leagueTables": {},
            "cups": { "nationalCup": national, "leagueCup": league_cup },
            "continental": null, "qualifiedFor": null, "youth": youth, "recruitmentTargets": [],
            "scoutMissions": [], "staffMarket": market, "inbox": [welcome], "incomingOffers": [],
            "agentOffer": null, "sponsorOffers": sponsors, "boardConfidence": 60, "managerRep": 40,
            "legacy": legacy::create(), "weeklyReport": null, "academyUpgrade": null,
            "facilityUpgrade": null, "stadiumUpgrade": null, "loans": [], "sellOnClauses": [],
            "gameOver": null, "founderObjective": founder
        })
    }

    /// `createFounderObjective`.
    fn founder_objective() -> Value {
        json!({ "target": 0.8, "completed": false, "completedSeason": null, "completedWeek": null, "homegrown": 0, "total": 0, "percentage": 0 })
    }

    /// `generateStaffMarket()`: eight hireable staff.
    fn staff_market() -> Value {
        let roles: Vec<Value> = engine::constants::STAFF_ROLES
            .as_object()
            .map(|o| o.keys().map(Value::str).collect())
            .unwrap_or_default();
        let list: Vec<Value> = (0..8)
            .map(|_| {
                staff::create(
                    &pick(&roles).cloned().unwrap_or_else(jsv::undefined),
                    30.0,
                    85.0,
                )
            })
            .collect();
        Value::from(list)
    }

    /// `createWorld` with its option object.
    pub fn create_world_with(club_name: &Value, opts: &Value) -> Value {
        let tier = get(opts, "tier");
        let tier = if is_undefined(tier) { 2.0 } else { num(tier) };
        let diff = get(opts, "difficulty");
        let diff = if is_undefined(diff) {
            json!("academy-director")
        } else {
            diff.clone()
        };
        let mode = get(opts, "gameMode");
        let mode = if is_undefined(mode) {
            "dynasty".to_string()
        } else {
            to_str(mode)
        };
        create_world(club_name, tier, diff, &mode)
    }

    /// `migrateGameState`: every persisted branch upgraded to the current shape.
    pub fn migrate_game_state(club: &Value, world: &Value, save_data: &Value) -> Value {
        let source = if truthy(club) {
            club.clone()
        } else {
            json!({})
        };
        let club_id = {
            let a = get(&source, "id");
            let b = get(world, "playerClubId");
            or_v(a, or_v(b, &json!("player-club"))).clone()
        };
        let mut c = Map::new();
        c.insert("id", club_id.clone());
        for (k, v) in [
            ("name", json!("Dynasty FC")),
            ("gameMode", json!("dynasty")),
            ("managerName", json!("Academy Director")),
            ("balance", json!(0)),
            ("reputation", json!(50)),
            ("level", json!(1)),
            ("prestige", json!(0)),
            ("debt", json!(0)),
            ("leagueName", json!("Championship")),
            ("foundedSeason", json!(1)),
            ("honors", json!([])),
            ("history", json!([])),
            ("transferList", json!([])),
            ("sponsorDeal", Value::Null),
            ("hardcoreRules", Value::Null),
        ] {
            c.insert(k, v);
        }
        c.insert(
            "academyLevel",
            or_v(get(&source, "academyLevel"), &json!(1)).clone(),
        );
        for k in [
            "staffList",
            "tactics",
            "youthTactics",
            "facilities",
            "staff",
            "stadium",
        ] {
            c.insert(
                k,
                if k == "staffList" {
                    json!([])
                } else {
                    Value::Null
                },
            );
        }
        c.extend(spread(&source));
        c.insert("id", club_id.clone());
        c.insert(
            "squad",
            Value::from(
                items(get(&source, "squad"))
                    .iter()
                    .map(player::migrate)
                    .collect::<Vec<_>>(),
            ),
        );
        let academy: Vec<Value> = items(get(&source, "academy"))
            .iter()
            .map(|p| {
                let migrated = player::migrate(p);
                if is_undefined(get(p, "homegrown")) {
                    let mut m = spread(&migrated);
                    m.insert("homegrown", json!(true));
                    Value::from(m)
                } else {
                    migrated
                }
            })
            .collect();
        c.insert("academy", Value::from(academy));
        c.insert("transferList", array_or_empty(get(&source, "transferList")));
        c.insert(
            "staffList",
            Value::from(
                items(get(&source, "staffList"))
                    .iter()
                    .map(staff::migrate)
                    .collect::<Vec<_>>(),
            ),
        );
        c.insert("honors", array_or_empty(get(&source, "honors")));
        c.insert("history", array_or_empty(get(&source, "history")));
        let field = |c: &Map, k: &str| c.get(k).cloned().unwrap_or_else(jsv::undefined);
        let facilities = merged(
            &json!({ "trainingGround": 1, "youthCampus": 1, "medicalCenter": 1, "dataHub": 1 }),
            &field(&c, "facilities"),
        );
        c.insert("facilities", Value::from(facilities));
        let staff_slot = field(&c, "staff");
        c.insert(
            "staff",
            if truthy(&staff_slot) {
                staff_slot
            } else {
                json!({})
            },
        );
        c.insert(
            "stadium",
            Value::from(merged(
                &json!({ "name": "Home Stadium", "capacity": 2500 }),
                &field(&c, "stadium"),
            )),
        );
        let season_value = get(save_data, "season");
        let current_season = if truthy(season_value) {
            season_value.clone()
        } else {
            json!(1)
        };
        let normalize = |p: &Value| {
            let list = items(get(p, "promises"));
            if list.is_empty() {
                return p.clone();
            }
            let mut m = spread(p);
            m.insert(
                "promises",
                Value::from(
                    list.iter()
                        .map(|pr| promises::normalize(pr, &current_season))
                        .collect::<Vec<_>>(),
                ),
            );
            Value::from(m)
        };
        let squad: Vec<Value> = items(&field(&c, "squad")).iter().map(normalize).collect();
        c.insert("squad", Value::from(squad));
        let academy: Vec<Value> = items(&field(&c, "academy")).iter().map(normalize).collect();
        c.insert("academy", Value::from(academy));
        let tempo = nn_v(path(&source, &["dna", "attackingStyle"]), &json!(50)).clone();
        let base_tactics = json!({ "formation": "4-3-3", "style": "possession", "pressingHeight": 50, "teamWidth": 50, "tempo": tempo, "passRisk": 50, "defensiveLine": 50, "teamTalk": "calm" });
        c.insert(
            "tactics",
            Value::from(merged(&base_tactics, &field(&c, "tactics"))),
        );
        let old_youth_tactics = field(&c, "youthTactics");
        let mut youth_tactics = Map::new();
        for comp in items(&YOUTH_COMPETITIONS) {
            let id = to_str(get(comp, "id"));
            let mut t = spread(&json!({ "formation": "4-3-3", "lineup": [] }));
            t.extend(spread(get(&old_youth_tactics, &id)));
            jsv::put(&mut youth_tactics, id, Value::from(t));
        }
        c.insert("youthTactics", Value::from(youth_tactics));
        let mut dna = merged(
            &json!({ "academyFocus": 50, "attackingStyle": 50, "type": "technique", "secondaryTypes": [] }),
            &field(&c, "dna"),
        );
        let dna_value = Value::from(dna.clone());
        let level = num(&field(&c, "academyLevel"));
        let dna_type = to_str(get(&dna_value, "type"));
        let secondary: Vec<Value> = active_dna_types(&dna_value, level)
            .into_iter()
            .filter(|id| *id != dna_type || !get(&dna_value, "type").is_string())
            .map(Value::from)
            .collect();
        dna.insert("secondaryTypes", Value::from(secondary));
        c.insert("dna", Value::from(dna));
        let club_v = Value::from(c);
        let name = get(&club_v, "name").clone();
        let game_mode = to_str(get(&club_v, "gameMode"));

        let fallback_tier = if get(&club_v, "leagueName") == "League Two" {
            4.0
        } else {
            2.0
        };
        let world_diff = get(world, "difficulty").clone();
        let defaults_with = |tier: f64| {
            let diff = if is_undefined(&world_diff) {
                json!("academy-director")
            } else {
                world_diff.clone()
            };
            create_world(&name, tier, diff, &game_mode)
        };
        let mut w: Map = if !truthy(world) || !get(world, "aiClubs").is_array() {
            let defaults = defaults_with(fallback_tier);
            let mut m = merged(&defaults, world);
            m.insert("aiClubs", get(&defaults, "aiClubs").clone());
            m
        } else {
            let tier = if is_integer(get(world, "playerTier")) {
                num(get(world, "playerTier"))
            } else {
                fallback_tier
            };
            merged(&defaults_with(tier), world)
        };
        let wf = |w: &Map, k: &str| w.get(k).cloned().unwrap_or_else(jsv::undefined);
        w.insert("playerClubId", club_id.clone());
        let founder = if game_mode == "founder" {
            Value::from(merged(&founder_objective(), &wf(&w, "founderObjective")))
        } else {
            Value::Null
        };
        w.insert("founderObjective", founder);
        let tables = wf(&w, "leagueTables");
        w.insert(
            "leagueTables",
            if obj(&tables) { tables } else { json!({}) },
        );
        let targets: Vec<Value> = items(&wf(&w, "recruitmentTargets"))
            .iter()
            .map(|t| {
                let mut m = spread(&json!({ "interest": 5, "factors": {}, "distanceKm": 0, "rivalBidder": null, "rivalInterest": 0, "actionsTaken": [], "watched": 0, "currentClub": "Unknown", "status": "monitoring" }));
                m.extend(spread(t));
                m.insert("player", player::migrate(get(t, "player")));
                Value::from(m)
            })
            .filter(|t| truthy(get(t, "player")))
            .collect();
        w.insert("recruitmentTargets", Value::from(targets));
        w.insert(
            "staffMarket",
            Value::from(
                items(&wf(&w, "staffMarket"))
                    .iter()
                    .map(staff::migrate)
                    .collect::<Vec<_>>(),
            ),
        );
        w.insert("scoutMissions", array_or_empty(&wf(&w, "scoutMissions")));
        let inbox = wf(&w, "inbox");
        let inbox = if inbox.is_array() {
            Value::from(
                items(&inbox)
                    .iter()
                    .map(|i| Value::from(merged(&json!({ "read": false, "resolved": false }), i)))
                    .collect::<Vec<_>>(),
            )
        } else {
            json!([])
        };
        w.insert("inbox", inbox);
        w.insert("incomingOffers", array_or_empty(&wf(&w, "incomingOffers")));
        w.insert("sellOnClauses", array_or_empty(&wf(&w, "sellOnClauses")));
        let agent = wf(&w, "agentOffer");
        let agent = if truthy(get(&agent, "player")) {
            let mut m = spread(&agent);
            m.insert("player", player::migrate(get(&agent, "player")));
            Value::from(m)
        } else {
            Value::Null
        };
        w.insert("agentOffer", agent);
        let cont = wf(&w, "continental");
        let cont = if obj(&cont) {
            let mut m = merged(
                &json!({ "id": null, "name": "Continental Competition", "prize": 0, "stage": "group", "groupResults": [], "knockoutResults": [], "eliminated": false, "winner": false }),
                &cont,
            );
            m.insert("groupResults", array_or_empty(get(&cont, "groupResults")));
            m.insert(
                "knockoutResults",
                array_or_empty(get(&cont, "knockoutResults")),
            );
            Value::from(m)
        } else {
            Value::Null
        };
        w.insert("continental", cont);
        w.insert("sponsorOffers", array_or_empty(&wf(&w, "sponsorOffers")));
        w.insert("loans", array_or_empty(&wf(&w, "loans")));
        let upgrade = |w: &Map, k: &str, defaults: Value| {
            let u = wf(w, k);
            if obj(&u) {
                Value::from(merged(&defaults, &u))
            } else {
                Value::Null
            }
        };
        let au = upgrade(
            &w,
            "academyUpgrade",
            json!({ "targetLevel": number(level + 1.0), "weeksLeft": 1 }),
        );
        w.insert("academyUpgrade", au);
        let fu = upgrade(
            &w,
            "facilityUpgrade",
            json!({ "facilityKey": null, "targetLevel": 1, "weeksLeft": 1 }),
        );
        w.insert("facilityUpgrade", fu);
        let su = upgrade(&w, "stadiumUpgrade", json!({ "seats": 0, "weeksLeft": 1 }));
        w.insert("stadiumUpgrade", su);
        let old_legacy = wf(&w, "legacy");
        let defaults = legacy::create();
        let mut l = merged(&defaults, &old_legacy);
        l.insert(
            "records",
            Value::from(merged(
                get(&defaults, "records"),
                get(&old_legacy, "records"),
            )),
        );
        for k in [
            "trophies",
            "hallOfFame",
            "clubLegends",
            "ballonDorWinners",
            "bestIntakes",
            "seasonHistory",
        ] {
            l.insert(k, Value::from(items(get(&old_legacy, k)).to_vec()));
        }
        w.insert("legacy", Value::from(l));

        let id_str = to_str(&club_id);
        let youth_defaults = youth::create_season(&name, &wf(&w, "academyRegion"), &id_str);
        let old_youth = wf(&w, "youth");
        let old_youth = if truthy(&old_youth) {
            old_youth
        } else {
            json!({})
        };
        let mut y = merged(&youth_defaults, &old_youth);
        y.insert("playerClubId", club_id.clone());
        let mut tables_out = Map::new();
        for (id, defaults) in get(&youth_defaults, "tables")
            .as_object()
            .into_iter()
            .flat_map(|o| o.iter())
        {
            let existing = path(&old_youth, &["tables", id]);
            let existing = if truthy(existing) {
                existing.clone()
            } else {
                json!({})
            };
            let mut t = merged(defaults, &existing);
            t.insert("playerClubId", club_id.clone());
            let pick_array = |k: &str| {
                if get(&existing, k).is_array() {
                    get(&existing, k).clone()
                } else {
                    get(defaults, k).clone()
                }
            };
            t.insert("teams", pick_array("teams"));
            t.insert("strengths", pick_array("strengths"));
            let player_team =
                or_v(get(&existing, "playerTeam"), get(defaults, "playerTeam")).clone();
            let rows: Vec<Value> = items(&pick_array("table"))
                .iter()
                .map(|row| {
                    let mut r = spread(row);
                    if same(get(row, "name"), &player_team) {
                        r.insert("clubId", club_id.clone());
                    }
                    Value::from(r)
                })
                .collect();
            t.insert("table", Value::from(rows));
            t.insert("results", array_or_empty(get(&existing, "results")));
            jsv::put(&mut tables_out, id.to_string(), Value::from(t));
        }
        y.insert("tables", Value::from(tables_out));
        y.insert(
            "cups",
            if get(&old_youth, "cups").is_array() {
                get(&old_youth, "cups").clone()
            } else {
                get(&youth_defaults, "cups").clone()
            },
        );
        let pending = get(&old_youth, "pendingResults");
        y.insert(
            "pendingResults",
            if obj(pending) {
                pending.clone()
            } else {
                json!({})
            },
        );
        w.insert("youth", Value::from(y));

        let known_ai: Vec<Value> = items(&wf(&w, "aiClubs"))
            .iter()
            .map(|a| get(a, "name").clone())
            .collect();
        let is_ai = |n: &Value| known_ai.iter().any(|k| same(k, n));
        let player_tier = wf(&w, "playerTier");
        let default_cups = get(
            &create_world(
                &name,
                if is_undefined(&player_tier) {
                    2.0
                } else {
                    num(&player_tier)
                },
                json!("academy-director"),
                "dynasty",
            ),
            "cups",
        )
        .clone();
        let all_cups = merged(&default_cups, &wf(&w, "cups"));
        let mut cups_out = Map::new();
        for (id, cup) in all_cups.iter() {
            let cup_defaults = match get(&default_cups, id) {
                d if truthy(d) => d.clone(),
                _ => {
                    json!({ "id": id, "name": id, "roundIndex": 0, "alive": [], "playerAlive": false, "playerResults": [], "winner": null })
                }
            };
            let mut m = merged(&cup_defaults, cup);
            m.insert("playerClubId", club_id.clone());
            let alive = items(get(cup, "alive"));
            let stored = get(cup, "playerClubName");
            let club_name = if truthy(stored) {
                stored.clone()
            } else if alive.iter().any(|a| same(a, &name)) {
                name.clone()
            } else {
                alive
                    .iter()
                    .find(|a| !is_ai(a))
                    .filter(|a| truthy(a))
                    .cloned()
                    .unwrap_or_else(|| name.clone())
            };
            m.insert("playerClubName", club_name);
            m.insert(
                "alive",
                if get(cup, "alive").is_array() {
                    get(cup, "alive").clone()
                } else {
                    get(&cup_defaults, "alive").clone()
                },
            );
            m.insert(
                "playerResults",
                if get(cup, "playerResults").is_array() {
                    get(cup, "playerResults").clone()
                } else {
                    get(&cup_defaults, "playerResults").clone()
                },
            );
            jsv::put(&mut cups_out, id.to_string(), Value::from(m));
        }
        w.insert("cups", Value::from(cups_out));
        if items(&wf(&w, "aiClubs"))
            .iter()
            .any(|a| !truthy(get(a, "squad")) || !truthy(get(a, "formation")))
        {
            let ensured = Value::from(league::ensure_ai_squads(&wf(&w, "aiClubs")));
            w.insert("aiClubs", ensured);
        }
        let mut league_tables = Map::new();
        for (tier, table) in wf(&w, "leagueTables")
            .as_object()
            .into_iter()
            .flat_map(|o| o.iter())
        {
            let rows = if table.is_array() {
                Value::from(
                    items(table)
                        .iter()
                        .map(|row| {
                            let mut r = spread(row);
                            if !is_ai(get(row, "name")) {
                                r.insert("clubId", club_id.clone());
                            }
                            Value::from(r)
                        })
                        .collect::<Vec<_>>(),
                )
            } else {
                json!([])
            };
            jsv::put(&mut league_tables, tier.to_string(), rows);
        }
        w.insert("leagueTables", Value::from(league_tables));

        let founder_mode = game_mode == "founder";
        let settings = merged(
            &json!({ "autoAdvanceAfterMatch": false, "youthFocus": !founder_mode, "compactTables": false, "hardcoreRules": founder_mode }),
            get(save_data, "settings"),
        );
        let world_v = Value::from(w);
        let mut aliases: Vec<Value> = vec![name.clone()];
        aliases
            .extend(jsv::values(get(&world_v, "cups")).map(|c| get(c, "playerClubName").clone()));
        aliases.extend(jsv::values(path(&world_v, &["youth", "tables"])).map(|t| {
            match get(t, "playerTeam").as_str() {
                Some(team) => Value::from(strip_age_suffix(team)),
                None => jsv::undefined(),
            }
        }));
        let aliases: Vec<Value> = aliases.into_iter().filter(truthy).collect();
        let ai_names: Vec<Value> = items(get(&world_v, "aiClubs"))
            .iter()
            .map(|a| get(a, "name").clone())
            .collect();
        let is_alias = |n: &Value| aliases.iter().any(|a| same(a, n));
        let ai = |n: &Value| ai_names.iter().any(|a| same(a, n));
        let schedule: Vec<Value> = items(&array_or_empty(get(save_data, "schedule")))
            .iter()
            .map(|round| {
                let mut r = spread(round);
                let matches: Vec<Value> = items(&array_or_empty(get(round, "matches")))
                    .iter()
                    .map(|m| {
                        let (home, away) = (get(m, "home"), get(m, "away"));
                        let mut mm = spread(m);
                        if same(get(m, "homeClubId"), &club_id)
                            || is_alias(home)
                            || (!ai(home) && ai(away))
                        {
                            mm.insert("homeClubId", club_id.clone());
                        }
                        if same(get(m, "awayClubId"), &club_id)
                            || is_alias(away)
                            || (!ai(away) && ai(home))
                        {
                            mm.insert("awayClubId", club_id.clone());
                        }
                        Value::from(mm)
                    })
                    .collect();
                r.insert("matches", Value::from(matches));
                Value::from(r)
            })
            .collect();
        let int_in = |k: &str, lo: f64, hi: f64, d: f64| {
            let v = get(save_data, k);
            if is_integer(v) && num(v) >= lo && num(v) <= hi {
                v.clone()
            } else {
                number(d)
            }
        };
        let view = get(save_data, "view");
        let mut task_ids: Vec<Value> = Vec::new();
        if get(save_data, "completedTaskIds").is_array() {
            for id in items(get(save_data, "completedTaskIds"))
                .iter()
                .filter(|i| i.is_string())
            {
                if !task_ids.iter().any(|x| x == id) {
                    task_ids.push(id.clone());
                }
            }
        }
        json!({
            "week": int_in("week", 1.0, f64::INFINITY, 1.0), "season": int_in("season", 1.0, f64::INFINITY, 1.0),
            "day": int_in("day", 1.0, 7.0, 1.0), "view": if view.is_string() { view.clone() } else { json!("dashboard") },
            "scoutReports": Value::from(items(get(save_data, "scoutReports")).iter().map(player::migrate).collect::<Vec<_>>()),
            "transferTargets": Value::from(items(get(save_data, "transferTargets")).iter().map(player::migrate).collect::<Vec<_>>()),
            "completedTaskIds": task_ids, "settings": Value::from(settings), "schedule": schedule,
            "club": club_v, "world": world_v
        })
    }

    /// `/ U(?:13|15|17|19|21)$/i` removed.
    fn strip_age_suffix(team: &str) -> String {
        for suffix in ["13", "15", "17", "19", "21"] {
            if team.len() >= 4 {
                let tail = &team[team.len() - 4..];
                if tail.eq_ignore_ascii_case(&format!(" U{suffix}")) {
                    return team[..team.len() - 4].to_string();
                }
            }
        }
        team.to_string()
    }

    /// `tickPlayerCondition`: injuries heal, suspensions run down, fitness and morale drift.
    fn tick_condition(p: &Value, morale_bonus: f64, recovery: f64) -> Value {
        let mut u = spread(p);
        let injury = get(p, "injury");
        let fitness = nn(get(p, "fitness"), 100.0);
        if truthy(injury) && num(get(injury, "weeksOut")) > 0.0 {
            let weeks = num(get(injury, "weeksOut")) - 1.0;
            let healed = if weeks <= 0.0 {
                Value::Null
            } else {
                let mut i = spread(injury);
                i.insert("weeksOut", number(weeks));
                Value::from(i)
            };
            u.insert("injury", healed);
        }
        // Fitness recovers day by day in the session (Phase C), not here.
        let _ = (fitness, recovery);
        // Suspensions are served per match the club plays (Phase C), in the session.
        if num(get(p, "injuryRiskWeeks")) > 0.0 {
            u.insert(
                "injuryRiskWeeks",
                number(num(get(p, "injuryRiskWeeks")) - 1.0),
            );
        }
        let morale_now = nn(u.get("morale").unwrap_or(&jsv::UNDEFINED), 75.0);
        let drift = if morale_now < 50.0 {
            rand_int(0.0, 2.0)
        } else {
            rand_int(-1.0, 1.0)
        };
        let morale = clamp(morale_now + drift + morale_bonus, 5.0, 100.0);
        u.insert("morale", number(morale));
        u.insert("happiness", number(morale));
        Value::from(u)
    }

    /// `resolveRestrictedModeDecisions`: hidden departments decide for themselves.
    pub fn resolve_restricted(club: &Value, world: &Value, season: f64) -> (Value, Value) {
        let mode = mode_of(club);
        let mut c = spread(club);
        let mut w = spread(world);
        if !can_access_view(&mode, "transfers") {
            w.insert("incomingOffers", json!([]));
            w.insert("agentOffer", Value::Null);
        }
        if !can_access_view(&mode, "recruitment") {
            w.insert("recruitmentTargets", json!([]));
        }
        if !can_access_view(&mode, "finances") {
            let deal = c.get("sponsorDeal").cloned().unwrap_or_else(jsv::undefined);
            let active = num(get(&deal, "expiresSeason")) > season;
            if !active {
                let stored = w
                    .get("sponsorOffers")
                    .cloned()
                    .unwrap_or_else(jsv::undefined);
                let offers = if items(&stored).is_empty() {
                    economy::sponsor_offers(&Value::from(c.clone()))
                } else {
                    stored
                };
                let mut sorted: Vec<&Value> = items(&offers).iter().collect();
                crate::js::sort(&mut sorted, |a, b| {
                    num(get(b, "weekly")) - num(get(a, "weekly"))
                });
                if let Some(best) = sorted.first() {
                    let expires = number(season + num(get(best, "seasons")));
                    c.insert("sponsorDeal", json!({ "name": get(best, "name"), "weekly": get(best, "weekly"), "expiresSeason": expires }));
                }
            }
            w.insert("sponsorOffers", Value::Null);
        }
        (Value::from(c), Value::from(w))
    }

    /// `processWeeklyTick`: the full end-of-week tick.
    pub fn weekly_tick(
        club: &Value,
        world: &Value,
        week: &Value,
        season: &Value,
        player_id_counter: &Value,
    ) -> Value {
        let config = difficulty::config(world).clone();
        let ai_strength = num(get(&config, "aiStrength"));
        let w_n = num(week);
        let s_n = num(season);
        let mut inbox: Vec<Value> = Vec::new();
        let mut id_counter = num(player_id_counter);
        let mut extra_income = 0.0;
        let mut r_results: Vec<Value> = Vec::new();
        let mut r_development: Vec<Value> = Vec::new();
        let mut r_transfers: Vec<Value> = Vec::new();
        let mut r_injuries: Vec<Value> = Vec::new();
        let mut r_youth: Vec<Value> = Vec::new();
        let mut r_alerts: Vec<Value> = Vec::new();
        let (club_v, world_v) = resolve_restricted(club, world, s_n);
        let mut c = spread(&club_v);
        let mut w = spread(&world_v);
        macro_rules! cv {
            () => {
                Value::from(c.clone())
            };
        }
        macro_rules! wv {
            () => {
                Value::from(w.clone())
            };
        }
        let cf = |c: &Map, k: &str| c.get(k).cloned().unwrap_or_else(jsv::undefined);

        // 1. Condition.
        let now = cv!();
        let medical_bonus = staff::skill(&now, &json!("sportsScientist")) > 0.0;
        let recovery_chance = systems::medical_recovery_chance(&now);
        let morale_bonus = jsv::round(
            staff::trait_bonus(
                &now,
                &json!(["psychologist", "mentor", "coach"]),
                &json!("morale"),
            ) * 0.3,
        );
        let squad: Vec<Value> = items(&cf(&c, "squad"))
            .iter()
            .map(|p| {
                let recovery = systems::weekly_fitness_recovery(&now, truthy(get(p, "injury")));
                let mut ticked = tick_condition(p, morale_bonus, recovery);
                let injury = get(&ticked, "injury").clone();
                if medical_bonus
                    && truthy(&injury)
                    && num(get(&injury, "weeksOut")) > 1.0
                    && chance(recovery_chance)
                {
                    let mut i = spread(&injury);
                    i.insert("weeksOut", number(num(get(&injury, "weeksOut")) - 1.0));
                    jsv::set(&mut ticked, "injury", Value::from(i));
                }
                ticked
            })
            .collect();
        c.insert("squad", Value::from(squad));
        let academy: Vec<Value> = items(&cf(&c, "academy"))
            .iter()
            .map(|p| {
                tick_condition(
                    p,
                    morale_bonus,
                    systems::weekly_fitness_recovery(&now, truthy(get(p, "injury"))),
                )
            })
            .collect();
        c.insert("academy", Value::from(academy));
        for p in items(&cf(&c, "squad"))
            .iter()
            .filter(|p| truthy(get(p, "injury")))
        {
            let i = get(p, "injury");
            r_injuries.push(Value::from(format!(
                "{}: {} ({}w left)",
                to_str(get(p, "name")),
                to_str(get(i, "type")),
                to_str(get(i, "weeksOut"))
            )));
        }

        // 2. Training development + dynamic potential.
        let now = cv!();
        let tg = or(path(&now, &["facilities", "trainingGround"]), 1.0);
        let facility_quality = (tg + or(get(&now, "academyLevel"), 1.0)) / 10.0;
        let senior_trait =
            staff::trait_bonus(&now, &json!("coach"), &json!("seniorGrowth")) * 0.004;
        let youth_trait = staff::trait_bonus(
            &now,
            &json!(["headOfYouth", "mentor", "coach"]),
            &json!("youthGrowth"),
        ) * 0.004;
        let growth = difficulty::factor(&config, "growth");
        let senior_growth =
            (0.035 + tg * 0.008 + systems::coach_training_bonus(&now) + senior_trait) * growth;
        let academy_growth = (0.08
            + or(path(&now, &["dna", "academyFocus"]), 50.0) / 1000.0
            + or(path(&now, &["facilities", "youthCampus"]), 1.0) * 0.01
            + systems::head_of_youth_development_bonus(&now)
            + youth_trait)
            * growth;
        let mut before: Vec<(Value, Value)> = Vec::new();
        for p in items(&cf(&c, "squad"))
            .iter()
            .chain(items(&cf(&c, "academy")))
        {
            let id = get(p, "id");
            match before.iter_mut().find(|(k, _)| same(k, id)) {
                Some(slot) => slot.1 = get(p, "skill").clone(),
                None => before.push((id.clone(), get(p, "skill").clone())),
            }
        }
        let context = json!({ "facilityQuality": number(facility_quality) });
        let squad: Vec<Value> = items(&cf(&c, "squad"))
            .iter()
            .map(|p| {
                player::evolve(
                    &player::develop(p, senior_growth, &json!({})).unwrap_or_else(|_| p.clone()),
                    &context,
                )
            })
            .collect();
        c.insert("squad", Value::from(squad));
        let dna_types: Vec<Value> =
            active_dna_types(&cf(&c, "dna"), or_level(&cf(&c, "academyLevel")))
                .into_iter()
                .map(Value::from)
                .collect();
        let injury_mult = systems::medical_injury_multiplier(&now);
        let academy: Vec<Value> = items(&cf(&c, "academy"))
            .iter()
            .map(|p| {
                if num(get(p, "skipTrainingWeeks")) > 0.0 {
                    let mut m = spread(p);
                    m.insert("skipTrainingWeeks", number(num(get(p, "skipTrainingWeeks")) - 1.0));
                    return Value::from(m);
                }
                if !truthy(get(p, "injury")) && num(get(p, "injuryRiskWeeks")) > 0.0 && chance(0.18 * injury_mult) {
                    let mut m = spread(p);
                    m.insert("injury", json!({ "type": "Training strain", "weeksOut": 2 }));
                    m.insert("fitness", number(clamp(nn(get(p, "fitness"), 100.0) - 12.0, 20.0, 100.0)));
                    return Value::from(m);
                }
                let loan = if truthy(get(p, "loanedTo")) { 1.4 } else { 1.0 };
                let mentor = systems::mentor_development_multiplier(&now, p);
                let mentor_bonus = if truthy(get(p, "mentorId")) && mentor > 1.0 { 0.01 } else { 0.0 };
                let options = json!({ "multiplier": number(loan * mentor), "dnaTypes": dna_types, "mentorBonus": number(mentor_bonus) });
                player::evolve(&player::develop(p, academy_growth, &options).unwrap_or_else(|_| p.clone()), &context)
            })
            .collect();
        c.insert("academy", Value::from(academy));
        for p in items(&cf(&c, "squad"))
            .iter()
            .chain(items(&cf(&c, "academy")))
        {
            let was = before
                .iter()
                .find(|(k, _)| same(k, get(p, "id")))
                .map(|(_, v)| v);
            if let Some(was) = was
                && !is_undefined(was)
                && num(get(p, "skill")) > num(was)
            {
                r_development.push(Value::from(format!(
                    "{} improved to {} OVR",
                    to_str(get(p, "name")),
                    to_str(get(p, "skill"))
                )));
            }
        }

        // 3. Youth fixtures and youth cups.
        let tactics = cf(&c, "youthTactics");
        let tactics = if is_undefined(&tactics) {
            json!({})
        } else {
            tactics
        };
        let round = youth::play_round(
            &cf(&c, "academy"),
            &cf(&w, "youth"),
            week,
            &tactics,
            ai_strength,
        );
        c.insert("academy", get(&round, "academy").clone());
        w.insert("youth", get(&round, "youth").clone());
        r_youth.extend(
            items(get(&round, "reports"))
                .iter()
                .map(|r| get(r, "text").clone()),
        );
        let cups = youth::play_cups(
            &cf(&c, "academy"),
            &cf(&w, "youth"),
            week,
            &cv!(),
            ai_strength,
        );
        w.insert("youth", get(&cups, "youth").clone());
        for r in items(get(&cups, "reports")) {
            r_youth.push(get(r, "text").clone());
            inbox.push(inbox_item(
                week,
                season,
                "result",
                get(r, "competition").clone(),
                get(r, "text").clone(),
            ));
        }
        let gain = get(&cups, "prestigeGain");
        if truthy(gain) {
            let p = clamp(or(&cf(&c, "prestige"), 0.0) + num(gain), 0.0, 100.0);
            c.insert("prestige", number(p));
        }

        // 3b. Attachment drift, then promises.
        let accrued = Value::from(recruitment::accrue_attachment(&cf(&c, "academy")));
        c.insert("academy", accrued);
        let (club_after, outcome) = promises::resolve(&cv!(), season, week, false);
        c = spread(&club_after);
        inbox.extend(outcome.inbox);
        r_alerts.extend(outcome.alerts);

        // 4. Poaching.
        let poaching = recruitment::poaching_threats(
            &cf(&c, "academy"),
            &cv!(),
            difficulty::factor(&config, "poaching"),
        );
        c.insert("academy", get(&poaching, "academy").clone());
        extra_income += num(get(&poaching, "compensationIncome"));
        // The sell-on a raid announces is kept (the original only announced it).
        let raids = items(get(&poaching, "raids"));
        if !raids.is_empty() {
            let mut clauses = items(&cf(&w, "sellOnClauses")).to_vec();
            for raid in raids {
                let mut args = spread(raid);
                args.insert("season", season.clone());
                clauses.push(transfers::sell_on_clause(&Value::from(args)));
            }
            w.insert("sellOnClauses", Value::from(clauses));
        }
        // Departures and illegal approaches for the session to turn into clauses and log entries
        // (Phase H).
        if !raids.is_empty() {
            let mut pending = items(&cf(&w, "pendingDepartures")).to_vec();
            pending.extend(raids.iter().cloned());
            w.insert("pendingDepartures", Value::from(pending));
        }
        let illegal = items(get(&poaching, "illegal"));
        if !illegal.is_empty() {
            let mut pending = items(&cf(&w, "pendingIllegal")).to_vec();
            pending.extend(illegal.iter().cloned());
            w.insert("pendingIllegal", Value::from(pending));
        }
        for alert in items(get(&poaching, "alerts")) {
            r_alerts.push(get(alert, "text").clone());
            let title = if get(alert, "level") == "critical" {
                "🚨 Poaching alert"
            } else {
                "Scouting alert"
            };
            inbox.push(inbox_item(
                week,
                season,
                "poaching",
                title,
                get(alert, "text").clone(),
            ));
        }

        // 5. Recruitment battles.
        let (targets, alerts) = if access(&cv!(), "recruitment") {
            let t = cf(&w, "recruitmentTargets");
            recruitment::progress_battles(if truthy(&t) { &t } else { &Value::Null }, &cv!())
        } else {
            (Vec::new(), Vec::new())
        };
        w.insert("recruitmentTargets", Value::from(targets));
        for alert in alerts {
            r_alerts.push(get(&alert, "text").clone());
            inbox.push(inbox_item(
                week,
                season,
                "poaching",
                "Recruitment update",
                get(&alert, "text").clone(),
            ));
        }

        // 5b. Scouting missions.
        let mut mission_reports: Vec<Value> = Vec::new();
        let scout_missions = cf(&w, "scoutMissions");
        if !items(&scout_missions).is_empty() {
            let (active, due) = missions::tick(items(&scout_missions));
            for mission in due {
                let resolved = missions::resolve(&mission, &number(id_counter), &cv!());
                id_counter = num(get(&resolved, "nextId"));
                mission_reports.extend(items(get(&resolved, "reports")).iter().cloned());
                let country = to_str(get(&resolved, "countryName"));
                r_alerts.push(Value::from(format!("Scouting report in from {country}.")));
                inbox.push(inbox_item(
                    week,
                    season,
                    "scouting",
                    format!("Scouting report: {country}"),
                    get(&resolved, "summary").clone(),
                ));
            }
            w.insert("scoutMissions", Value::from(active));
        }

        // 6. Life events, stories, press.
        let life = events::private_life_event(&cf(&c, "academy"), week.clone(), season.clone());
        if truthy(&life) {
            inbox.push(life);
        }
        let story = events::story_event(&cf(&c, "academy"), week.clone(), season.clone());
        if truthy(&story) {
            let item = get(&story, "item").clone();
            inbox.push(item.clone());
            let target = get(&story, "playerId");
            let body = to_str(get(&item, "body"));
            let academy: Vec<Value> = items(&cf(&c, "academy"))
                .iter()
                .map(|p| {
                    if same(get(p, "id"), target) {
                        events::apply_story(p, get(&story, "effect"), &body)
                    } else {
                        p.clone()
                    }
                })
                .collect();
            c.insert("academy", Value::from(academy));
        }
        inbox.push(events::press_conference(week.clone(), season.clone()));

        // 7. Transfers.
        let offers = if access(&cv!(), "transfers") {
            transfers::incoming_offers(&cv!(), &wv!(), week)
        } else {
            Vec::new()
        };
        let mut all_offers: Vec<Value> = items(&cf(&w, "incomingOffers"))
            .iter()
            .filter(|o| num(get(o, "expiresWeek")) > w_n)
            .cloned()
            .collect();
        all_offers.extend(offers.iter().cloned());
        w.insert("incomingOffers", Value::from(all_offers));
        for o in &offers {
            let (from, player_name, amount) = (
                to_str(get(o, "from")),
                to_str(get(o, "playerName")),
                num(get(o, "amount")),
            );
            r_transfers.push(Value::from(format!(
                "{from} bid {} for {player_name}",
                format_money(amount)
            )));
            let sell_on = get(o, "sellOn");
            let clause = if truthy(sell_on) {
                format!(" plus a {}% sell-on clause", to_str(sell_on))
            } else {
                String::new()
            };
            let body = format!(
                "{from} have offered {}{clause}. Respond in the Transfers screen.",
                format_money(amount)
            );
            inbox.push(inbox_item(
                week,
                season,
                "transfer",
                format!("Bid for {player_name}"),
                body,
            ));
        }
        let agent = if access(&cv!(), "transfers") {
            transfers::agent_offer(&number(id_counter), w_n)
        } else {
            Value::Null
        };
        if truthy(&agent) {
            id_counter += 1.0;
            let message = format!(
                "{} See the Transfers screen.",
                to_str(get(&agent, "message"))
            );
            w.insert("agentOffer", agent);
            inbox.push(inbox_item(
                week,
                season,
                "transfer",
                "Agent proposal",
                message,
            ));
        }

        // 8. Self-applications.
        let applicant = recruitment::self_application(&cv!(), &number(id_counter));
        if truthy(&applicant) {
            id_counter += 1.0;
            let mut a = spread(&applicant);
            a.insert("homegrown", json!(true));
            let mut academy = items(&cf(&c, "academy")).to_vec();
            academy.push(Value::from(a));
            c.insert("academy", Value::from(academy));
            let body = format!(
                "{} ({}) asked to join your world-famous academy - and he looks good. He has been added to the intake.",
                to_str(get(&applicant, "name")),
                to_str(get(&applicant, "age"))
            );
            inbox.push(inbox_item(week, season, "media", "Self-application", body));
        }

        // 9. Senior cup rounds.
        for due in league::cup_round_this_week(week) {
            let cup_id = to_str(get(&due, "cupId"));
            let cup = path(&wv!(), &["cups", &cup_id]).clone();
            if truthy(&cup) && !same(get(&cup, "roundIndex"), get(&due, "roundIndex")) {
                continue;
            }
            let set_cup = |w: &mut Map, value: Value| {
                let mut cups = spread(w.get("cups").unwrap_or(&jsv::UNDEFINED));
                cups.insert(cup_id.clone(), value);
                w.insert("cups", Value::from(cups));
            };
            if !truthy(&cup) || truthy(get(&cup, "winner")) || !truthy(get(&cup, "playerAlive")) {
                if truthy(&cup) && !truthy(get(&cup, "winner")) {
                    let (hg, ag) = (0.0, 0.0);
                    let _ = (hg, ag);
                    let simulated = league::simulate_cup_round(&cup, &wv!(), &cv!(), |_, _| {
                        let (h, a) = matches::quick_simulate(50.0, 50.0);
                        Ok(json!({ "homeGoals": number(h), "awayGoals": number(a) }))
                    })
                    .unwrap_or_default();
                    set_cup(&mut w, get(&simulated, "cup").clone());
                }
                continue;
            }
            let world_now = wv!();
            let club_now = cv!();
            let outcome = league::simulate_cup_round(
                &cup,
                &world_now,
                &club_now,
                |opponent, player_is_home| {
                    let ai_clubs = get(&world_now, "aiClubs");
                    let opponent_club = items(ai_clubs)
                        .iter()
                        .find(|c| same(get(c, "name"), opponent));
                    let base_strength = num(&league::club_strength(ai_clubs, opponent, 60.0));
                    let own_squad = opponent_club.map_or(&jsv::UNDEFINED, |c| get(c, "squad"));
                    let base_squad = if items(own_squad).len() >= 11 {
                        own_squad.clone()
                    } else {
                        Value::from(
                            (0..14)
                                .map(|i| {
                                    player::random_player(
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
                    let opponent_squad = difficulty::scale_ai_squad(&base_squad, &config);
                    let formation = opponent_club.map_or(&jsv::UNDEFINED, |c| get(c, "formation"));
                    let mut team = Map::new();
                    team.insert("name", opponent.clone());
                    team.insert("squad", opponent_squad);
                    team.insert(
                        "tactics",
                        if truthy(formation) {
                            json!({ "formation": formation })
                        } else {
                            jsv::undefined()
                        },
                    );
                    let team = Value::from(team);
                    let (home, away) = if player_is_home {
                        (club_now.clone(), team)
                    } else {
                        (team, club_now.clone())
                    };
                    let base = difficulty::match_injury_multiplier(&config, 1.0);
                    let medical = difficulty::match_injury_multiplier(
                        &config,
                        systems::medical_injury_multiplier(&club_now),
                    );
                    let mut options = Map::new();
                    options.insert("bigMatch", json!(true));
                    options.insert("injuryMultiplier", number(base));
                    options.insert(
                        if player_is_home {
                            "homeInjuryMultiplier"
                        } else {
                            "awayInjuryMultiplier"
                        },
                        number(medical),
                    );
                    Ok(matches::simulate(&home, &away, &Value::from(options)))
                },
            )
            .unwrap_or_default();
            let new_cup = get(&outcome, "cup").clone();
            set_cup(&mut w, new_cup.clone());
            let prize = num(get(&outcome, "prize"));
            extra_income += prize;
            let tie = get(&outcome, "playerTie");
            if truthy(tie) {
                let club_name = to_str(&cf(&c, "name"));
                let is_home = truthy(get(tie, "home"));
                let opponent = to_str(get(tie, "opponent"));
                let (left, right) = if is_home {
                    (club_name.clone(), opponent.clone())
                } else {
                    (opponent.clone(), club_name.clone())
                };
                let pens = if truthy(get(tie, "penalties")) {
                    " (pens)"
                } else {
                    ""
                };
                let won = truthy(get(tie, "won"));
                let prize_text = if won && prize != 0.0 && !prize.is_nan() {
                    format!(" (+{})", format_money(prize))
                } else {
                    String::new()
                };
                let text = format!(
                    "{}: {left} {} {right}{pens} - {}{prize_text}",
                    to_str(get(&outcome, "roundName")),
                    to_str(get(tie, "score")),
                    if won { "THROUGH!" } else { "eliminated" }
                );
                let cup_name = to_str(get(&new_cup, "name"));
                r_results.push(Value::from(format!("{cup_name}: {text}")));
                inbox.push(inbox_item(week, season, "result", cup_name.clone(), text));
                if same(get(&new_cup, "winner"), &cf(&c, "name")) {
                    add_trophy(&mut w, &cup_name, season);
                    let p = clamp(or(&cf(&c, "prestige"), 0.0) + 4.0, 0.0, 100.0);
                    c.insert("prestige", number(p));
                    inbox.push(inbox_item(
                        week,
                        season,
                        "award",
                        format!("🏆 {cup_name} WINNERS!"),
                        format!("You lifted the {cup_name}! Prestige +4."),
                    ));
                }
            }
        }

        // 10. Continental campaign.
        // Campaigns with fixtures are played as matches through the calendar (Phase C); this
        // weekly roll only remains for a campaign that has none.
        let continental = cf(&w, "continental");
        if truthy(&continental) && !get(&continental, "fixtures").is_array() {
            let squad = cf(&c, "squad");
            let tactics = cf(&c, "tactics");
            let strength = matches::calculate_strength(&matches::get_best_eleven(
                &squad,
                get(&tactics, "formation"),
                get(&tactics, "lineup"),
            ));
            let step = league::continental_week(&continental, week, strength, ai_strength);
            let campaign = get(&step, "campaign").clone();
            let event = get(&step, "event").clone();
            w.insert("continental", campaign.clone());
            if truthy(&event) {
                let label = if get(&event, "type") == "group" {
                    "Group stage".to_string()
                } else {
                    to_str(get(&event, "round"))
                };
                let won = truthy(get(&event, "won"));
                let final_won = truthy(get(&event, "isFinal")) && won;
                let name = to_str(get(&campaign, "name"));
                let text = format!(
                    "{name} {label}: {} - {}{}",
                    to_str(get(&event, "score")),
                    if won { "won" } else { "lost" },
                    if final_won {
                        " - CHAMPIONS OF EUROPE!"
                    } else {
                        ""
                    }
                );
                r_results.push(Value::from(text.clone()));
                inbox.push(inbox_item(week, season, "result", name.clone(), text));
                if won {
                    extra_income += jsv::round(num(get(&campaign, "prize")) / 8.0);
                }
                if final_won {
                    add_trophy(&mut w, &name, season);
                    let p = clamp(or(&cf(&c, "prestige"), 0.0) + 8.0, 0.0, 100.0);
                    c.insert("prestige", number(p));
                    if !truthy(path(&wv!(), &["founderObjective", "completed"])) {
                        let args = json!({ "club": cv!(), "competitionId": get(&campaign, "id"), "won": true, "season": season, "week": week });
                        let objective = engine::objectives::native::evaluate(&args);
                        w.insert("founderObjective", objective.clone());
                        if truthy(get(&objective, "completed")) {
                            let pct = jsv::round(num(get(&objective, "percentage")) * 100.0);
                            let body = format!(
                                "You won the Champions League with {}% homegrown players in the winning XI.",
                                jsv::number_to_string(pct)
                            );
                            inbox.push(inbox_item(
                                week,
                                season,
                                "award",
                                "Founder objective complete",
                                body,
                            ));
                        }
                    }
                }
            }
        }

        // 11. The rest of the pyramid.
        w = spread(&league::simulate_other_tiers(&wv!(), w_n));

        // 12. Construction projects.
        let au = cf(&w, "academyUpgrade");
        if truthy(&au) {
            let weeks = num(get(&au, "weeksLeft")) - 1.0;
            if weeks <= 0.0 {
                let level = get(&au, "targetLevel").clone();
                c.insert("academyLevel", level.clone());
                let info = items(&ACADEMY_LEVELS)
                    .get((num(&level) - 1.0) as usize)
                    .unwrap_or(&Value::Null);
                let slots = max_dna_strands(num(&level));
                let unlock = if slots > 1.0 {
                    format!(
                        " Academy DNA capacity is now {} active strands.",
                        jsv::number_to_string(slots)
                    )
                } else {
                    String::new()
                };
                let body = format!(
                    "Your academy is now a {}. Unlocked: {}.{unlock}",
                    to_str(get(info, "name")),
                    to_str(get(info, "unlocks"))
                );
                inbox.push(inbox_item(
                    week,
                    season,
                    "board",
                    "Academy upgrade complete",
                    body,
                ));
                let p = clamp(or(&cf(&c, "prestige"), 0.0) + 3.0, 0.0, 100.0);
                c.insert("prestige", number(p));
                w.insert("academyUpgrade", Value::Null);
            } else {
                let mut m = spread(&au);
                m.insert("weeksLeft", number(weeks));
                w.insert("academyUpgrade", Value::from(m));
            }
        }
        let fu = cf(&w, "facilityUpgrade");
        if truthy(&fu) {
            let weeks = num(get(&fu, "weeksLeft")) - 1.0;
            if weeks <= 0.0 {
                let key = get(&fu, "facilityKey");
                let target = get(&fu, "targetLevel");
                if matches!(
                    key.as_str(),
                    Some("trainingGround" | "youthCampus" | "medicalCenter" | "dataHub")
                ) {
                    let mut f = spread(&cf(&c, "facilities"));
                    f.insert(to_str(key), number(clamp(num(target), 1.0, 5.0)));
                    c.insert("facilities", Value::from(f));
                    let p = clamp(or(&cf(&c, "prestige"), 0.0) + 2.0, 0.0, 100.0);
                    c.insert("prestige", number(p));
                    inbox.push(inbox_item(
                        week,
                        season,
                        "board",
                        "Facility upgrade complete",
                        format!("{} is now level {}.", to_str(key), to_str(target)),
                    ));
                }
                w.insert("facilityUpgrade", Value::Null);
            } else {
                let mut m = spread(&fu);
                m.insert("weeksLeft", number(weeks));
                w.insert("facilityUpgrade", Value::from(m));
            }
        }
        let su = cf(&w, "stadiumUpgrade");
        if truthy(&su) {
            let weeks = num(get(&su, "weeksLeft")) - 1.0;
            if weeks <= 0.0 {
                let seats = num(get(&su, "seats"));
                let mut s = spread(&cf(&c, "stadium"));
                let capacity = num(s.get("capacity").unwrap_or(&jsv::UNDEFINED)) + seats;
                s.insert("capacity", number(capacity));
                let stadium_name = to_str(s.get("name").unwrap_or(&jsv::UNDEFINED));
                c.insert("stadium", Value::from(s));
                inbox.push(inbox_item(
                    week,
                    season,
                    "board",
                    "Stadium expansion complete",
                    format!("{} new seats are open at {stadium_name}.", grouped(seats)),
                ));
                w.insert("stadiumUpgrade", Value::Null);
            } else {
                let mut m = spread(&su);
                m.insert("weeksLeft", number(weeks));
                w.insert("stadiumUpgrade", Value::from(m));
            }
        }

        // 13. Staff.
        let developed = Value::from(staff::develop(&cf(&c, "staffList")));
        c.insert("staffList", developed);
        if w_n % 6.0 == 0.0 {
            w.insert("staffMarket", staff_market());
        }

        // 14. Economy.
        let finances = economy::weekly_finances(
            &cv!(),
            &wv!(),
            &json!({ "incomeMultiplier": number(difficulty::factor(&config, "income")) }),
        );
        let (balance, debt) =
            economy::settle_balance(&cv!(), num(get(&finances, "net")) + extra_income);
        c.insert("balance", number(balance));
        c.insert("debt", number(debt));
        let mut finance = spread(&finances);
        finance.insert("extraIncome", number(extra_income));
        finance.insert("debt", number(debt));
        if debt > 250_000.0 {
            inbox.push(inbox_item(
                week,
                season,
                "board",
                "⚠ Financial difficulty",
                format!(
                    "Club debt has reached {}. The board is alarmed.",
                    format_money(debt)
                ),
            ));
            let bc = clamp(num(&cf(&w, "boardConfidence")) - 3.0, 0.0, 100.0);
            w.insert("boardConfidence", number(bc));
        }
        let deal = cf(&c, "sponsorDeal");
        if truthy(&deal)
            && num(get(&deal, "expiresSeason")) <= s_n
            && w_n >= 30.0
            && !truthy(&cf(&w, "sponsorOffers"))
        {
            w.insert("sponsorOffers", economy::sponsor_offers(&cv!()));
            inbox.push(inbox_item(week, season, "board", "Sponsor meeting", "Your sponsorship deal is expiring. New offers are on the table in the Finances screen."));
        }

        // 15. Dismissal is decided at the board's reviews (Phase G, engine::board): only in
        // Legend Mode and only after a final warning.

        let players: Vec<Value> = items(&cf(&c, "squad"))
            .iter()
            .chain(items(&cf(&c, "academy")))
            .cloned()
            .collect();
        let records = legacy::update_records(&cf(&w, "legacy"), &Value::from(players));
        w.insert("legacy", records);
        let mut all_inbox = inbox;
        all_inbox.extend(items(&cf(&w, "inbox")).iter().cloned());
        all_inbox.truncate(120);
        w.insert("inbox", Value::from(all_inbox));
        let report = json!({
            "week": week, "season": season, "results": r_results, "development": r_development,
            "finance": Value::from(finance), "transfers": r_transfers, "injuries": r_injuries,
            "youth": r_youth, "alerts": r_alerts
        });
        w.insert("weeklyReport", report);
        json!({ "club": cv!(), "world": wv!(), "playerIdCounter": number(id_counter), "scoutMissionReports": mission_reports })
    }

    fn or_level(v: &Value) -> f64 {
        if is_undefined(v) { 1.0 } else { num(v) }
    }

    /// `maxDnaStrands`.
    fn max_dna_strands(level: f64) -> f64 {
        if level >= 5.0 {
            3.0
        } else if level >= 4.0 {
            2.0
        } else {
            1.0
        }
    }

    fn add_trophy(w: &mut Map, name: &str, season: &Value) {
        let mut l = spread(w.get("legacy").unwrap_or(&jsv::UNDEFINED));
        let mut trophies = items(l.get("trophies").unwrap_or(&jsv::UNDEFINED)).to_vec();
        trophies.push(json!({ "name": name, "season": season }));
        l.insert("trophies", Value::from(trophies));
        w.insert("legacy", Value::from(l));
    }

    fn push_legacy(w: &mut Map, key: &'static str, more: Vec<Value>) {
        let mut l = spread(w.get("legacy").unwrap_or(&jsv::UNDEFINED));
        let mut list = items(l.get(key).unwrap_or(&jsv::UNDEFINED)).to_vec();
        list.extend(more);
        l.insert(key, Value::from(list));
        w.insert("legacy", Value::from(l));
    }

    /// `processSeasonEnd`: the season rollover.
    pub fn season_end(
        club: &Value,
        world: &Value,
        season: &Value,
        schedule: &Value,
        player_id_counter: &Value,
    ) -> Value {
        let s_n = num(season);
        let next_season = number(s_n + 1.0);
        let mut inbox: Vec<Value> = Vec::new();
        let mut c = spread(club);
        let mut w = spread(world);
        let mut id_counter = num(player_id_counter);
        let mut events_out: Vec<Value> = Vec::new();
        let mut summary = Map::new();
        summary.insert("season", season.clone());
        macro_rules! cv {
            () => {
                Value::from(c.clone())
            };
        }
        macro_rules! wv {
            () => {
                Value::from(w.clone())
            };
        }
        let cf = |c: &Map, k: &str| c.get(k).cloned().unwrap_or_else(jsv::undefined);
        let club_name = cf(&c, "name");
        let club_id = cf(&c, "id");
        let player_tier = cf(&w, "playerTier");

        let teams = Value::from(league::teams_for_tier(
            &cf(&w, "aiClubs"),
            &player_tier,
            &club_name,
            &player_tier,
        ));
        let identity: Vec<Value> = items(schedule)
            .iter()
            .map(|round| {
                let mut r = spread(round);
                let matches: Vec<Value> = items(get(round, "matches"))
                    .iter()
                    .map(|m| {
                        let mut mm = spread(m);
                        let hid = get(m, "homeClubId");
                        if truthy(hid) && same(hid, &club_id) {
                            mm.insert("home", club_name.clone());
                        }
                        let aid = get(m, "awayClubId");
                        if truthy(aid) && same(aid, &club_id) {
                            mm.insert("away", club_name.clone());
                        }
                        Value::from(mm)
                    })
                    .collect();
                r.insert("matches", Value::from(matches));
                Value::from(r)
            })
            .collect();
        // A points deduction this season counts in the final table (Phase I).
        let player_table = Value::from(engine::finance::apply_deduction(
            league::sort_table(&Value::from(league::table_from_schedule(
                &Value::from(identity),
                &teams,
            ))),
            &wv!(),
            &club_name,
            num(season),
        ));
        let outcome = league::promotion_relegation(&wv!(), &player_table, &club_name);
        let position = num(get(&outcome, "playerPosition"));
        let prize = league::league_prize_money(num(&player_tier), position);
        c.insert("balance", number(num(&cf(&c, "balance")) + prize));
        summary.insert("position", get(&outcome, "playerPosition").clone());
        summary.insert("tier", player_tier.clone());
        let tier_info = items(&LEAGUE_TIERS)
            .get((num(&player_tier) - 1.0) as usize)
            .unwrap_or(&Value::Null);
        let tier_name = to_str(get(tier_info, "name"));
        events_out.push(Value::from(format!(
            "Finished {} in the {tier_name} (+{} prize money).",
            ordinal(position),
            format_money(prize)
        )));

        let (clauses, payouts) =
            transfers::process_sell_on_clauses(&cf(&w, "sellOnClauses"), s_n, 0.35, 4.0);
        w.insert("sellOnClauses", Value::from(clauses));
        for p in &payouts {
            c.insert(
                "balance",
                number(num(&cf(&c, "balance")) + num(get(p, "amount"))),
            );
            let (buyer, name, pct) = (
                to_str(get(p, "buyer")),
                to_str(get(p, "playerName")),
                to_str(get(p, "sellOnPct")),
            );
            let (fee, amount) = (
                format_money(num(get(p, "resaleFee"))),
                format_money(num(get(p, "amount"))),
            );
            events_out.push(Value::from(format!(
                "💰 Sell-on: {buyer} resold {name} for {fee} — your {pct}% clause earned {amount}."
            )));
            let body = format!(
                "{buyer} resold {name} for {fee}. Your {pct}% sell-on clause earned {amount}."
            );
            inbox.push(inbox_item(
                &json!(1),
                &next_season,
                "transfer",
                "Sell-on clause paid",
                body,
            ));
        }

        let mut trophies_won: Vec<Value> = Vec::new();
        if position == 1.0 {
            trophies_won.push(Value::from(tier_name.clone()));
            add_trophy(&mut w, &tier_name, season);
            let p = clamp(or(&cf(&c, "prestige"), 0.0) + 5.0, 0.0, 100.0);
            c.insert("prestige", number(p));
            events_out.push(Value::from(format!("🏆 CHAMPIONS of the {tier_name}!")));
        }
        let promoted = get(&outcome, "promoted").clone();
        let relegated = get(&outcome, "relegated").clone();
        if truthy(&promoted) {
            events_out.push(json!("🎉 PROMOTED!"));
        }
        if truthy(&relegated) {
            events_out.push(json!("📉 Relegated."));
        }

        w.insert("continental", Value::Null);
        if same(&player_tier, &json!(1)) {
            let qualification = league::continental_qualification(get(&outcome, "playerPosition"));
            if truthy(&qualification) {
                let campaign = league::create_continental_campaign(&qualification);
                events_out.push(Value::from(format!(
                    "Qualified for the {}!",
                    to_str(get(&campaign, "name"))
                )));
                w.insert("continental", campaign);
            }
        }
        w.insert("playerTier", get(&outcome, "newPlayerTier").clone());
        w.insert(
            "aiClubs",
            Value::from(league::progress_ai_clubs(get(&outcome, "aiClubs"))),
        );
        w.insert("leagueTables", json!({}));

        let awards = youth::awards(&cf(&c, "academy"));
        if truthy(&awards) {
            let mut y = spread(&cf(&w, "youth"));
            y.insert("awards", awards.clone());
            w.insert("youth", Value::from(y));
            let won: Vec<(String, Value)> = awards
                .as_object()
                .into_iter()
                .flat_map(|o| o.iter())
                .map(|(k, v)| (k.to_string(), v.clone()))
                .collect();
            for (award, name) in &won {
                if truthy(name) {
                    events_out.push(Value::from(format!("{award}: {}", to_str(name))));
                }
            }
            let body = won
                .iter()
                .filter(|(_, n)| truthy(n))
                .map(|(a, n)| format!("{a}: {}", to_str(n)))
                .collect::<Vec<_>>()
                .join(" • ");
            inbox.push(inbox_item(
                &json!(34),
                season,
                "award",
                "Youth awards night",
                body,
            ));
        }

        let (club_after, rollover) = promises::resolve(&cv!(), season, &json!(34), true);
        c = spread(&club_after);
        inbox.extend(rollover.inbox);
        for r in &rollover.resolved {
            let name = to_str(get(r, "name"));
            events_out.push(Value::from(if truthy(get(r, "kept")) {
                format!("✅ Kept your promise to {name}.")
            } else {
                format!("💔 Broke your promise to {name}.")
            }));
        }

        let age_and_contract = |p: &Value, expiries: &mut Vec<Value>| {
            let years = jsv::max(0.0, nn(path(p, &["contract", "years"]), 1.0) - 1.0);
            if years == 0.0 {
                expiries.push(get(p, "name").clone());
            }
            let mut m = spread(p);
            m.insert("age", number(num(get(p, "age")) + 1.0));
            let mut contract = spread(get(p, "contract"));
            contract.insert("years", number(years));
            m.insert("contract", Value::from(contract));
            m.insert("stats", json!({ "appearances": 0, "goals": 0, "assists": 0, "cleanSheets": 0, "yellowCards": 0, "redCards": 0, "avgRating": 0 }));
            let sum = |k: &str| {
                number(or(path(p, &["careerStats", k]), 0.0) + or(path(p, &["stats", k]), 0.0))
            };
            m.insert("careerStats", json!({ "appearances": sum("appearances"), "goals": sum("goals"), "assists": sum("assists"), "cleanSheets": sum("cleanSheets") }));
            m.insert("youthStats", Value::Null);
            m.insert("loanedTo", Value::Null);
            Value::from(m)
        };
        let mut expiries: Vec<Value> = Vec::new();
        let squad: Vec<Value> = items(&cf(&c, "squad"))
            .iter()
            .map(|p| age_and_contract(p, &mut expiries))
            .collect();
        let academy: Vec<Value> = items(&cf(&c, "academy"))
            .iter()
            .map(|p| age_and_contract(p, &mut expiries))
            .collect();
        let mut squad = squad;
        if !access(&cv!(), "contracts") {
            squad = squad
                .into_iter()
                .map(|p| {
                    if same(path(&p, &["contract", "years"]), &json!(0)) {
                        let mut m = spread(&p);
                        let mut contract = spread(get(&p, "contract"));
                        contract.insert("years", json!(2));
                        m.insert("contract", Value::from(contract));
                        Value::from(m)
                    } else {
                        p
                    }
                })
                .collect();
        }
        let mut kept = Vec::new();
        for p in squad {
            if nn(path(&p, &["contract", "years"]), 1.0) > 0.0 {
                kept.push(p);
                continue;
            }
            let stays = nn(path(&p, &["personality", "loyalty"]), 10.0) >= 14.0 && chance(0.5);
            if stays {
                let mut m = spread(&p);
                let mut contract = spread(get(&p, "contract"));
                contract.insert("years", json!(2));
                m.insert("contract", Value::from(contract));
                kept.push(Value::from(m));
            } else {
                events_out.push(Value::from(format!(
                    "{} left on a free transfer (contract expired).",
                    to_str(get(&p, "name"))
                )));
            }
        }
        c.insert("squad", Value::from(kept));
        let mut academy_kept = Vec::new();
        for p in academy {
            // A youth contract that has run out: retained for a year at potential 70+,
            // otherwise released (the original kept such players forever).
            let mut p = p;
            // (The youth ladder of Phase D decides first: a pending deal or a registration is
            // handled by the session, so this is only the fallback for anyone it missed.)
            let decided = truthy(get(&p, "pendingContract"))
                || path(&p, &["contract", "type"]) == "registration";
            if !decided
                && nn(path(&p, &["contract", "years"]), 1.0) <= 0.0
                && num(get(&p, "age")) <= 21.0
            {
                let name = to_str(get(&p, "name"));
                let potential = num(get(&p, "potential"));
                if potential >= engine::constants::rules::ACADEMY_RETAIN_POTENTIAL {
                    let mut contract = spread(get(&p, "contract"));
                    contract.insert(
                        "years",
                        number(engine::constants::rules::ACADEMY_RETAIN_YEARS),
                    );
                    jsv::set(&mut p, "contract", Value::from(contract));
                    events_out.push(Value::from(format!(
                        "{name} retained on a 1-year academy deal (potential {}).",
                        jsv::number_to_string(potential)
                    )));
                } else {
                    events_out.push(Value::from(format!(
                        "{name} released by the academy (contract expired, potential {}).",
                        jsv::number_to_string(potential)
                    )));
                    continue;
                }
            }
            if num(get(&p, "age")) <= 21.0 {
                academy_kept.push(p);
            } else {
                events_out.push(Value::from(format!(
                    "{} (22) left the academy - too old for youth football.",
                    to_str(get(&p, "name"))
                )));
            }
        }
        c.insert("academy", Value::from(academy_kept));

        let retirement = legacy::retirements(&cf(&c, "squad"), season);
        c.insert("squad", get(&retirement, "remaining").clone());
        for p in items(get(&retirement, "retirees")) {
            events_out.push(Value::from(format!(
                "{} retired at {}.",
                to_str(get(p, "name")),
                to_str(get(p, "age"))
            )));
        }
        let hall = items(get(&retirement, "hallOfFameEntries")).to_vec();
        if !hall.is_empty() {
            push_legacy(&mut w, "hallOfFame", hall.clone());
            push_legacy(
                &mut w,
                "clubLegends",
                hall.iter().map(|e| get(e, "name").clone()).collect(),
            );
            for e in &hall {
                events_out.push(Value::from(format!(
                    "🏛 {} enters the Hall of Fame.",
                    to_str(get(e, "name"))
                )));
            }
        }

        let ballon = legacy::ballon_dor(&cf(&c, "squad"), season);
        if truthy(&ballon) {
            push_legacy(&mut w, "ballonDorWinners", vec![ballon.clone()]);
            let p = clamp(or(&cf(&c, "prestige"), 0.0) + 10.0, 0.0, 100.0);
            c.insert("prestige", number(p));
            events_out.push(Value::from(format!(
                "🌍 {} won the BALLON D'OR! (+10 prestige)",
                to_str(get(&ballon, "name"))
            )));
        }

        let level = or(&cf(&c, "academyLevel"), 1.0);
        let intake_size = 4.0 + (level / 2.0).floor();
        let dna = cf(&c, "dna");
        let dna_types: Vec<Value> = active_dna_types(&dna, or_level(&cf(&c, "academyLevel")))
            .into_iter()
            .map(Value::from)
            .collect();
        let options = json!({ "dnaTypes": dna_types, "dnaType": get(&dna, "type"), "qualityBonus": number(systems::intake_quality_bonus(&cv!())) });
        // Potential from the difficulty's target rates and the intake's class (Phase F); the
        // class no longer adds a flat potential boost on top.
        let (intake, class) =
            engine::intake::generate(id_counter, intake_size, &options, &wv!(), &cv!());
        id_counter += intake_size;
        let classification = Value::from(class);
        let prestige_gain = match class {
            "golden" => Some(6.0),
            "strong" => Some(2.0),
            _ => None,
        };
        if let Some(prestige) = prestige_gain {
            let pr = clamp(or(&cf(&c, "prestige"), 0.0) + prestige, 0.0, 100.0);
            c.insert("prestige", number(pr));
        }
        let names: Vec<Value> = intake.iter().map(|p| get(p, "name").clone()).collect();
        if classification == "golden" {
            push_legacy(
                &mut w,
                "bestIntakes",
                vec![
                    json!({ "season": next_season, "classification": classification, "names": names }),
                ],
            );
        }
        inbox.push(events::golden_news(
            &classification,
            next_season.clone(),
            json!(1),
            &Value::from(names.clone()),
            &Value::from(dna_types),
        ));
        let mut academy = items(&cf(&c, "academy")).to_vec();
        academy.extend(intake);
        c.insert("academy", Value::from(academy));
        summary.insert(
            "intake",
            json!({ "classification": classification, "names": names }),
        );

        let debuts = items(&cf(&c, "squad"))
            .iter()
            .filter(|p| {
                num(get(p, "homegrownAttachment")) >= 60.0
                    && or(path(p, &["careerStats", "appearances"]), 0.0) > 0.0
                    && num(get(p, "age")) <= 21.0
            })
            .count();
        let mut args = Map::new();
        args.insert("position", get(&outcome, "playerPosition").clone());
        args.insert("tier", player_tier.clone());
        args.insert("promoted", promoted.clone());
        args.insert("relegated", relegated.clone());
        args.insert("trophies", number(trophies_won.len() as f64));
        args.insert("homegrownDebuts", number(debuts as f64));
        args.insert("debt", number(or(&cf(&c, "debt"), 0.0)));
        let delta = legacy::manager_rep_delta(&Value::from(args));
        let rep = clamp(or(&cf(&w, "managerRep"), 40.0) + delta, 0.0, 100.0);
        w.insert("managerRep", number(rep));
        let history = json!({ "season": season, "tier": player_tier, "position": get(&outcome, "playerPosition"), "trophies": trophies_won, "managerRep": number(rep), "intake": classification });
        push_legacy(&mut w, "seasonHistory", vec![history]);
        summary.insert("managerRep", number(rep));
        summary.insert(
            "legacyScore",
            number(legacy::score(&cf(&w, "legacy"), &cv!())),
        );

        let champions = get(&outcome, "champions").clone();
        let world_now = wv!();
        let national_winner = path(&world_now, &["cups", "nationalCup", "winner"]);
        let domestic = if !same(national_winner, &champions) {
            national_winner.clone()
        } else {
            path(&world_now, &["cups", "leagueCup", "winner"]).clone()
        };
        let id_text = if is_nullish(&club_id) {
            "player-club".to_string()
        } else {
            to_str(&club_id)
        };
        let super_cup = league::create_super_cup(&champions, &domestic, &club_name, &id_text);
        let mut cups = Map::new();
        if truthy(&super_cup) {
            cups.insert("superCup", super_cup);
        }
        cups.insert(
            "nationalCup",
            league::create_cup(&json!("nationalCup"), &world_now, &club_name, &id_text),
        );
        cups.insert(
            "leagueCup",
            league::create_cup(&json!("leagueCup"), &world_now, &club_name, &id_text),
        );
        w.insert("cups", Value::from(cups));
        let mut new_youth = spread(&youth::create_season(
            &club_name,
            &cf(&w, "academyRegion"),
            &id_text,
        ));
        let old_awards = path(&world_now, &["youth", "awards"]);
        new_youth.insert(
            "awards",
            if truthy(old_awards) {
                old_awards.clone()
            } else {
                Value::Null
            },
        );
        w.insert("youth", Value::from(new_youth));
        w.insert("incomingOffers", json!([]));
        let change = if truthy(&promoted) {
            15.0
        } else if truthy(&relegated) {
            -10.0
        } else {
            5.0
        };
        w.insert(
            "boardConfidence",
            number(clamp(num(&cf(&w, "boardConfidence")) + change, 0.0, 100.0)),
        );
        let deal = cf(&c, "sponsorDeal");
        if truthy(&deal) {
            c.insert(
                "sponsorDeal",
                if num(get(&deal, "expiresSeason")) <= s_n {
                    Value::Null
                } else {
                    deal
                },
            );
        }
        if !truthy(&cf(&c, "sponsorDeal")) {
            w.insert("sponsorOffers", economy::sponsor_offers(&cv!()));
        }
        let (club_v, world_v) = resolve_restricted(&cv!(), &wv!(), s_n + 1.0);
        c = spread(&club_v);
        w = spread(&world_v);

        summary.insert("events", Value::from(events_out.clone()));
        let review_body = events_out
            .iter()
            .map(to_str)
            .collect::<Vec<_>>()
            .join(" • ");
        let review = inbox_item(
            &json!(1),
            &next_season,
            "board",
            format!("Season {} review", to_str(season)),
            review_body,
        );
        let mut all = vec![review];
        all.extend(inbox);
        all.extend(items(&cf(&w, "inbox")).iter().cloned());
        all.truncate(120);
        w.insert("inbox", Value::from(all));
        let mut ordered = Map::new();
        for k in [
            "season",
            "events",
            "position",
            "tier",
            "intake",
            "managerRep",
            "legacyScore",
        ] {
            if let Some(v) = summary.get(k) {
                ordered.insert(k, v.clone());
            }
        }
        let summary = Value::from(ordered);
        w.insert("lastSeasonSummary", summary.clone());
        json!({ "club": cv!(), "world": wv!(), "playerIdCounter": number(id_counter), "summary": summary })
    }

    /// `applyInboxAction`: a private-life or press-conference answer.
    pub fn inbox_action(club: &Value, world: &Value, item: &Value, action_id: &Value) -> Value {
        let mut c = spread(club);
        let mut message = "";
        let cv = |c: &Map| Value::from(c.clone());
        match get(item, "type").as_str() {
            Some("private-life") => {
                let effect = events::private_life_effect(item, action_id);
                let e = |k: &str| get(&effect, k).clone();
                if truthy(&e("needsPsychologist"))
                    && staff::skill(club, &json!("psychologist")) <= 0.0
                {
                    return json!({ "club": club, "world": world, "message": "You need a Club Psychologist on staff for that option." });
                }
                let cost = e("cost");
                if truthy(&cost) && num(&c.get("balance").cloned().unwrap_or_default()) < num(&cost)
                {
                    return json!({ "club": club, "world": world, "message": "Not enough money for that option." });
                }
                if truthy(&cost) {
                    let b = num(c.get("balance").unwrap_or(&jsv::UNDEFINED)) - num(&cost);
                    c.insert("balance", number(b));
                }
                if truthy(&e("reputation")) {
                    let r = clamp(
                        or(c.get("reputation").unwrap_or(&jsv::UNDEFINED), 50.0)
                            + num(&e("reputation")),
                        1.0,
                        100.0,
                    );
                    c.insert("reputation", number(r));
                }
                let multiplier = if truthy(&e("needsPsychologist")) {
                    systems::psychologist_outcome_multiplier(&cv(&c))
                } else {
                    1.0
                };
                let scaled = |v: f64| jsv::round(v * multiplier);
                let academy: Vec<Value> = items(c.get("academy").unwrap_or(&jsv::UNDEFINED))
                    .iter()
                    .map(|p| {
                        if !same(get(p, "id"), get(item, "playerId")) {
                            return p.clone();
                        }
                        let mut u = spread(p);
                        let field = |u: &Map, k: &str| u.get(k).cloned().unwrap_or_else(jsv::undefined);
                        if truthy(&e("morale")) {
                            u.insert("morale", number(clamp(nn(&field(&u, "morale"), 75.0) + scaled(num(&e("morale"))), 5.0, 100.0)));
                        }
                        if truthy(&e("attachment")) {
                            u.insert("homegrownAttachment", number(clamp(nn(&field(&u, "homegrownAttachment"), 50.0) + scaled(num(&e("attachment"))), 0.0, 100.0)));
                        }
                        if truthy(&e("academics")) {
                            u.insert("academics", number(clamp(nn(&field(&u, "academics"), 50.0) + scaled(num(&e("academics"))), 0.0, 100.0)));
                        }
                        if truthy(&e("fitness")) {
                            u.insert("fitness", number(clamp(nn(&field(&u, "fitness"), 100.0) + scaled(num(&e("fitness"))), 20.0, 100.0)));
                        }
                        if truthy(&e("potential")) {
                            let base = num(nn_v(&field(&u, "dynamicPotential"), &field(&u, "potential")));
                            u.insert("dynamicPotential", number(clamp(base + num(&e("potential")), num(&field(&u, "skill")), 99.0)));
                        }
                        if truthy(&e("professionalism")) {
                            let personality = field(&u, "personality");
                            let mut pm = spread(&personality);
                            pm.insert("professionalism", number(clamp(nn(get(&personality, "professionalism"), 10.0) + num(&e("professionalism")), 1.0, 20.0)));
                            u.insert("personality", Value::from(pm));
                        }
                        if truthy(&e("promise")) {
                            let mut list = items(&field(&u, "promises")).to_vec();
                            let opts = json!({ "season": get(item, "season"), "week": get(item, "week"), "player": Value::from(u.clone()) });
                            list.push(promises::create(&json!("more-opportunities"), &opts));
                            u.insert("promises", Value::from(list));
                        }
                        if truthy(&e("skipTraining")) {
                            u.insert("skipTrainingWeeks", number(jsv::max(or(&field(&u, "skipTrainingWeeks"), 0.0), 1.0)));
                        }
                        if truthy(&e("injuryRisk")) {
                            u.insert("injuryRiskWeeks", number(jsv::max(or(&field(&u, "injuryRiskWeeks"), 0.0), 2.0)));
                        }
                        Value::from(u)
                    })
                    .collect();
                c.insert("academy", Value::from(academy));
                message = "Handled.";
            }
            Some("press") => {
                let effect = events::press_effect(item, action_id);
                let e = |k: &str| get(&effect, k).clone();
                if truthy(&e("prestige")) {
                    c.insert(
                        "prestige",
                        number(clamp(
                            or(c.get("prestige").unwrap_or(&jsv::UNDEFINED), 0.0)
                                + num(&e("prestige")),
                            0.0,
                            100.0,
                        )),
                    );
                }
                if truthy(&e("reputation")) {
                    c.insert(
                        "reputation",
                        number(clamp(
                            or(c.get("reputation").unwrap_or(&jsv::UNDEFINED), 50.0)
                                + num(&e("reputation")),
                            1.0,
                            100.0,
                        )),
                    );
                }
                let remap = |c: &mut Map,
                             list: &'static str,
                             key: &'static str,
                             default: f64,
                             lo: f64,
                             delta: f64| {
                    let updated: Vec<Value> = items(c.get(list).unwrap_or(&jsv::UNDEFINED))
                        .iter()
                        .map(|p| {
                            let mut m = spread(p);
                            m.insert(
                                key,
                                number(clamp(nn(get(p, key), default) + delta, lo, 100.0)),
                            );
                            Value::from(m)
                        })
                        .collect();
                    c.insert(list, Value::from(updated));
                };
                if truthy(&e("squadMorale")) {
                    remap(&mut c, "squad", "morale", 75.0, 5.0, num(&e("squadMorale")));
                }
                if truthy(&e("form")) {
                    remap(&mut c, "squad", "form", 50.0, 1.0, num(&e("form")));
                }
                if truthy(&e("attachmentAll")) {
                    remap(
                        &mut c,
                        "academy",
                        "homegrownAttachment",
                        50.0,
                        0.0,
                        num(&e("attachmentAll")),
                    );
                }
                message = "The press has their quotes.";
            }
            _ => {}
        }
        let mut w = spread(world);
        let inbox: Vec<Value> = items(w.get("inbox").unwrap_or(&jsv::UNDEFINED))
            .iter()
            .map(|msg| {
                if same(get(msg, "id"), get(item, "id")) {
                    let mut m = spread(msg);
                    m.insert("resolved", json!(true));
                    m.insert("read", json!(true));
                    m.insert("chosen", action_id.clone());
                    Value::from(m)
                } else {
                    msg.clone()
                }
            })
            .collect();
        w.insert("inbox", Value::from(inbox));
        json!({ "club": cv(&c), "world": Value::from(w), "message": message })
    }
}

/// Port of `difficultyConfig` (`src/logic/engine.js:35`).
pub fn difficulty_config(world: serde_json::Value) -> Result<serde_json::Value, String> {
    difficulty_config_impl(world.into()).map(serde_json::Value::from)
}

fn difficulty_config_impl(world: Value) -> Result<Value, String> {
    Ok(difficulty::config(&world).clone())
}

/// Port of `createWorld` (`src/logic/engine.js:39`).
pub fn create_world(
    club_name: serde_json::Value,
    arg1: Option<serde_json::Value>,
) -> Result<serde_json::Value, String> {
    create_world_impl(club_name.into(), arg1.map(Value::from)).map(serde_json::Value::from)
}

fn create_world_impl(club_name: Value, arg1: Option<Value>) -> Result<Value, String> {
    Ok(native::create_world_with(
        &club_name,
        &arg1.unwrap_or_else(|| json!({})),
    ))
}

/// Port of `migrateGameState` (`src/logic/engine.js:80`).
pub fn migrate_game_state(
    club: serde_json::Value,
    world: serde_json::Value,
    save_data: Option<serde_json::Value>,
) -> Result<serde_json::Value, String> {
    migrate_game_state_impl(club.into(), world.into(), save_data.map(Value::from))
        .map(serde_json::Value::from)
}

fn migrate_game_state_impl(
    club: Value,
    world: Value,
    save_data: Option<Value>,
) -> Result<Value, String> {
    Ok(native::migrate_game_state(
        &club,
        &world,
        &save_data.unwrap_or_else(|| json!({})),
    ))
}

/// Port of `resolveRestrictedModeDecisions` (`src/logic/engine.js:323`).
pub fn resolve_restricted_mode_decisions(
    club: serde_json::Value,
    world: serde_json::Value,
    season: serde_json::Value,
) -> Result<serde_json::Value, String> {
    resolve_restricted_mode_decisions_impl(club.into(), world.into(), season.into())
        .map(serde_json::Value::from)
}

fn resolve_restricted_mode_decisions_impl(
    club: Value,
    world: Value,
    season: Value,
) -> Result<Value, String> {
    let (club, world) = native::resolve_restricted(&club, &world, num(&season));
    Ok(json!({ "club": club, "world": world }))
}

/// Port of `processWeeklyTick` (`src/logic/engine.js:355`).
pub fn process_weekly_tick(arg0: serde_json::Value) -> Result<serde_json::Value, String> {
    process_weekly_tick_impl(arg0.into()).map(serde_json::Value::from)
}

fn process_weekly_tick_impl(arg0: Value) -> Result<Value, String> {
    let a = |k: &str| get(&arg0, k);
    Ok(native::weekly_tick(
        a("club"),
        a("world"),
        a("week"),
        a("season"),
        a("playerIdCounter"),
    ))
}

/// Port of `processSeasonEnd` (`src/logic/engine.js:660`).
pub fn process_season_end(arg0: serde_json::Value) -> Result<serde_json::Value, String> {
    process_season_end_impl(arg0.into()).map(serde_json::Value::from)
}

fn process_season_end_impl(arg0: Value) -> Result<Value, String> {
    let a = |k: &str| get(&arg0, k);
    Ok(native::season_end(
        a("club"),
        a("world"),
        a("season"),
        a("schedule"),
        a("playerIdCounter"),
    ))
}

/// Port of `applyInboxAction` (`src/logic/engine.js:875`).
pub fn apply_inbox_action(
    club: serde_json::Value,
    world: serde_json::Value,
    item: serde_json::Value,
    action_id: serde_json::Value,
) -> Result<serde_json::Value, String> {
    apply_inbox_action_impl(club.into(), world.into(), item.into(), action_id.into())
        .map(serde_json::Value::from)
}

fn apply_inbox_action_impl(
    club: Value,
    world: Value,
    item: Value,
    action_id: Value,
) -> Result<Value, String> {
    Ok(native::inbox_action(&club, &world, &item, &action_id))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ordinals_follow_english() {
        assert_eq!(ordinal(1.0), "1st");
        assert_eq!(ordinal(2.0), "2nd");
        assert_eq!(ordinal(11.0), "11th");
        assert_eq!(ordinal(23.0), "23rd");
    }

    #[test]
    fn a_new_world_has_four_tiers_of_clubs() {
        engine::rng::set_seed(serde_json::json!(7)).ok();
        let w = native::create_world(&json!("Me FC"), 2.0, json!("academy-director"), "dynasty");
        assert_eq!(items(get(&w, "aiClubs")).len(), 71);
        assert_eq!(get(&w, "founderObjective"), &Value::Null);
    }
}
