//! The fixture calendar (Priority 1, Phase C): every senior match of the player's club in one
//! list, league, National Cup, League Cup, Super Cup and continental, on fixed match days with a
//! full rest day between two matches.
//!
//! - League rounds stay in `schedule` (each match's `matchDay` is Saturday or Sunday).
//! - Domestic cup rounds take their week from `CUPS[id].weeks`; the player's tie is on Wednesday,
//!   or on a fallback day kept in `world.cupDays["<cupId>-<round>"]` when Wednesday leaves no rest.
//! - Continental games are real fixtures on the campaign (`world.continental.fixtures`), on
//!   Tuesday, played like any other match.
//!
//! Days are 1 (Monday) to 7 (Sunday); `abs_day` counts days from the season's first Monday so
//! the rest rule works across weeks. The model is open to more competitions (youth fixtures,
//! international breaks): a competition only has to add its fixtures to `raw_fixtures` with the
//! days it may move to.

use crate::constants::CUPS;
use crate::constants::rules::{
    CONTINENTAL_CLUBS, CONTINENTAL_DAY, CONTINENTAL_GROUP_STRENGTH, CONTINENTAL_GROUP_WEEKS,
    CONTINENTAL_KNOCKOUT_ROUNDS, CONTINENTAL_KNOCKOUT_STRENGTH, CONTINENTAL_KNOCKOUT_WEEKS,
    CUP_DAY, CUP_FALLBACK_DAYS, LEAGUE_DAYS, MIN_REST_DAYS,
};
use crate::session::Session;
use jsv::{Value, get, items, json, num, number, path, same, spread, to_str, truthy};

/// Days since the season's first Monday (week 1, day 1 = 0).
pub fn abs_day(week: f64, day: f64) -> f64 {
    (week - 1.0) * 7.0 + (day - 1.0)
}

fn day_of(f: &Value) -> f64 {
    abs_day(num(get(f, "week")), num(get(f, "day")))
}

/// The days a fixture may move to, in order of preference (empty: it stays where it is).
fn candidate_days(f: &Value) -> Vec<f64> {
    if truthy(get(f, "played")) {
        return Vec::new();
    }
    match get(f, "competition").as_str() {
        Some("league") => LEAGUE_DAYS.to_vec(),
        Some("continental") => Vec::new(),
        _ => std::iter::once(CUP_DAY).chain(CUP_FALLBACK_DAYS).collect(),
    }
}

/// The player club's fixtures as stored, before the rest rule is applied.
fn raw_fixtures(s: &Session) -> Vec<Value> {
    let club = &s.club;
    let world = &s.world;
    let name = get(club, "name");
    let club_id = get(club, "id")
        .as_str()
        .unwrap_or("player-club")
        .to_string();
    let mut out = Vec::new();
    for week in items(&s.schedule) {
        let w = num(get(week, "week"));
        for m in items(get(week, "matches")) {
            let home =
                crate::save_compatibility::native::is_player_fixture_team(m, &json!("home"), club);
            let away =
                crate::save_compatibility::native::is_player_fixture_team(m, &json!("away"), club);
            if !home && !away {
                continue;
            }
            let played = truthy(get(m, "played"));
            out.push(json!({
                "key": format!("league-{}", jsv::number_to_string(w)), "competition": "league",
                "name": get(week, "leagueName"), "week": number(w), "day": get(m, "matchDay"),
                "opponent": get(m, if home { "away" } else { "home" }), "home": home, "played": played,
                "homeGoals": get(m, "homeGoals"), "awayGoals": get(m, "awayGoals")
            }));
        }
    }
    if let Some(cups) = get(world, "cups").as_object() {
        for (cup_id, cup) in cups.iter() {
            if !truthy(cup) || truthy(get(cup, "winner")) || !truthy(get(cup, "playerAlive")) {
                continue;
            }
            let round = num(get(cup, "roundIndex"));
            let weeks = items(path(&CUPS, &[cup_id, "weeks"]));
            let Some(week) = weeks.get(round as usize).map(num) else {
                continue;
            };
            let tie = crate::league::native::player_cup_tie(cup, name, &club_id);
            if !truthy(&tie) {
                continue;
            }
            let key = format!("{cup_id}-{}", jsv::number_to_string(round));
            let day = get(get(world, "cupDays"), &key);
            out.push(json!({
                "key": key, "competition": cup_id.to_string(), "cupId": cup_id.to_string(), "name": get(cup, "name"),
                "roundIndex": number(round), "roundName": get(&tie, "roundName"), "week": number(week),
                "day": if truthy(day) { day.clone() } else { number(CUP_DAY) },
                "opponent": get(&tie, "opponent"), "home": get(&tie, "home"), "played": false
            }));
        }
    }
    let campaign = get(world, "continental");
    for (i, f) in items(get(campaign, "fixtures")).iter().enumerate() {
        let mut m = spread(f);
        m.insert("key", Value::from(format!("continental-{i}")));
        m.insert("competition", json!("continental"));
        m.insert("name", get(campaign, "name").clone());
        m.insert("index", number(i as f64));
        m.insert("day", number(CONTINENTAL_DAY));
        out.push(Value::from(m));
    }
    out
}

/// Whether a fixture on `day` keeps a full rest day to every other fixture in `list`.
fn rests(list: &[Value], skip: usize, day: f64) -> bool {
    list.iter()
        .enumerate()
        .all(|(i, f)| i == skip || (day_of(f) - day).abs() > MIN_REST_DAYS)
}

/// Moves fixtures until every two matches of the club are at least a rest day apart:
/// the later fixture first (league Saturday <-> Sunday, a cup tie to its fallback days),
/// else the earlier one. Fixtures that cannot move are left as they are.
pub fn resolve_rest(list: &mut [Value]) {
    for _ in 0..3 {
        let mut changed = false;
        let mut order: Vec<usize> = (0..list.len()).collect();
        order.sort_by(|&a, &b| day_of(&list[a]).total_cmp(&day_of(&list[b])));
        for pair in order.windows(2) {
            let (a, b) = (pair[0], pair[1]);
            if day_of(&list[b]) - day_of(&list[a]) > MIN_REST_DAYS {
                continue;
            }
            for &moving in &[b, a] {
                let week = num(get(&list[moving], "week"));
                let free = candidate_days(&list[moving])
                    .into_iter()
                    .find(|&d| rests(list, moving, abs_day(week, d)));
                if let Some(d) = free {
                    jsv::set(&mut list[moving], "day", number(d));
                    changed = true;
                    break;
                }
            }
        }
        if !changed {
            break;
        }
    }
}

/// Pairs of the club's fixtures (by key) with no rest day between them.
pub fn clashes(list: &[Value]) -> Vec<(String, String)> {
    let mut order: Vec<&Value> = list.iter().collect();
    order.sort_by(|a, b| day_of(a).total_cmp(&day_of(b)));
    order
        .windows(2)
        .filter(|p| day_of(p[1]) - day_of(p[0]) <= MIN_REST_DAYS)
        .map(|p| (to_str(get(p[0], "key")), to_str(get(p[1], "key"))))
        .collect()
}

/// Draws a continental opponent not met yet in this campaign.
fn draw_opponent(campaign: &Value, strength: (f64, f64)) -> (Value, f64) {
    let met: Vec<String> = items(get(campaign, "fixtures"))
        .iter()
        .map(|f| to_str(get(f, "opponent")))
        .collect();
    let pool: Vec<&str> = CONTINENTAL_CLUBS
        .iter()
        .copied()
        .filter(|c| !met.iter().any(|m| m == c))
        .collect();
    let pool = if pool.is_empty() {
        CONTINENTAL_CLUBS.to_vec()
    } else {
        pool
    };
    let name = crate::rng::native::pick(&pool)
        .copied()
        .unwrap_or("Porto Azul");
    let s = crate::rng::native::rand_int(strength.0, strength.1);
    (Value::from(name), s)
}

/// Adds the continental fixtures the campaign needs next: the remaining group games, or the
/// next knockout round after a win. Old campaigns (no fixtures yet) get theirs here.
pub fn ensure_continental_fixtures(world: &mut Value) {
    let campaign = get(world, "continental").clone();
    if !truthy(&campaign)
        || truthy(get(&campaign, "eliminated"))
        || truthy(get(&campaign, "winner"))
    {
        return;
    }
    let mut c = campaign.clone();
    let mut fixtures = items(get(&c, "fixtures")).to_vec();
    let pending = fixtures.iter().any(|f| !truthy(get(f, "played")));
    if pending {
        return;
    }
    if get(&c, "stage") == "group" {
        let done = items(get(&c, "groupResults")).len();
        for (k, &week) in CONTINENTAL_GROUP_WEEKS.iter().enumerate().skip(done) {
            jsv::set(&mut c, "fixtures", Value::from(fixtures.clone()));
            let (opponent, strength) = draw_opponent(&c, CONTINENTAL_GROUP_STRENGTH);
            fixtures.push(json!({
                "stage": "group", "week": number(week), "opponent": opponent,
                "strength": number(strength), "home": k % 2 == 0, "played": false,
                "roundName": format!("Group game {}", k + 1)
            }));
        }
    } else if get(&c, "stage") == "knockout" {
        let k = items(get(&c, "knockoutResults")).len();
        if k < CONTINENTAL_KNOCKOUT_WEEKS.len() {
            let (opponent, strength) = draw_opponent(&c, CONTINENTAL_KNOCKOUT_STRENGTH);
            fixtures.push(json!({
                "stage": "knockout", "week": number(CONTINENTAL_KNOCKOUT_WEEKS[k]), "opponent": opponent,
                "strength": number(strength), "home": k % 2 == 1, "played": false,
                "roundName": CONTINENTAL_KNOCKOUT_ROUNDS[k]
            }));
        }
    }
    jsv::set(&mut c, "fixtures", Value::from(fixtures));
    jsv::set(world, "continental", c);
}

impl Session {
    /// The player club's fixtures this season, rest rule applied, in date order.
    pub fn player_fixtures(&self) -> Vec<Value> {
        let mut list = raw_fixtures(self);
        resolve_rest(&mut list);
        list.sort_by(|a, b| day_of(a).total_cmp(&day_of(b)));
        list
    }

    /// Writes the calendar back: new continental fixtures, and any day the rest rule moved
    /// (league match days into the schedule, cup days into `world.cupDays`).
    pub fn sync_calendar(&mut self) {
        ensure_continental_fixtures(&mut self.world);
        let raw = raw_fixtures(self);
        let mut resolved = raw.clone();
        resolve_rest(&mut resolved);
        for (before, after) in raw.iter().zip(resolved.iter()) {
            if same(get(before, "day"), get(after, "day")) {
                continue;
            }
            let day = get(after, "day").clone();
            match get(after, "competition").as_str() {
                Some("league") => {
                    let week = num(get(after, "week"));
                    let club = self.club.clone();
                    let schedule: Vec<Value> = items(&self.schedule)
                        .iter()
                        .map(|w| {
                            if num(get(w, "week")) != week {
                                return w.clone();
                            }
                            let matches: Vec<Value> = items(get(w, "matches"))
                                .iter()
                                .map(|m| {
                                    let ours = crate::save_compatibility::native::is_player_fixture_team(m, &json!("home"), &club)
                                        || crate::save_compatibility::native::is_player_fixture_team(m, &json!("away"), &club);
                                    if ours {
                                        let mut x = spread(m);
                                        x.insert("matchDay", day.clone());
                                        Value::from(x)
                                    } else {
                                        m.clone()
                                    }
                                })
                                .collect();
                            let mut x = spread(w);
                            x.insert("matches", Value::from(matches));
                            Value::from(x)
                        })
                        .collect();
                    self.schedule = Value::from(schedule);
                }
                Some("continental") => {}
                _ => {
                    let mut days = spread(get(&self.world, "cupDays"));
                    days.insert(to_str(get(after, "key")), day);
                    jsv::set(&mut self.world, "cupDays", Value::from(days));
                }
            }
        }
    }

    /// The first unplayed fixture whose day has come (today or earlier), else null.
    pub fn due_fixture(&self) -> Value {
        let now = abs_day(self.week, self.day);
        self.player_fixtures()
            .into_iter()
            .find(|f| !truthy(get(f, "played")) && day_of(f) <= now)
            .unwrap_or(Value::Null)
    }

    /// The next unplayed fixture, due or not, else null.
    pub fn next_fixture(&self) -> Value {
        self.player_fixtures()
            .into_iter()
            .find(|f| !truthy(get(f, "played")))
            .unwrap_or(Value::Null)
    }

    /// Fitness recovers a little every day (Phase C; the weekly tick no longer does it).
    pub fn daily_recovery(&mut self) {
        use crate::constants::rules::{
            DAILY_FITNESS_RECOVERY, DAILY_FITNESS_RECOVERY_INJURED, MEDICAL_RECOVERY_DAYS,
        };
        let club = self.club.clone();
        let recover = |list: &Value| -> Value {
            Value::from(
                items(list)
                    .iter()
                    .map(|p| {
                        let injury = get(p, "injury");
                        let injured = truthy(injury) && num(get(injury, "weeksOut")) > 0.0;
                        let medical =
                            crate::club_systems::native::weekly_fitness_recovery(&club, injured)
                                / MEDICAL_RECOVERY_DAYS;
                        let base = if injured {
                            DAILY_FITNESS_RECOVERY_INJURED
                        } else {
                            DAILY_FITNESS_RECOVERY
                        };
                        let fitness = jsv::nn(get(p, "fitness"), 100.0);
                        let next = (fitness + base + medical).clamp(20.0, 100.0);
                        let mut m = spread(p);
                        m.insert("fitness", number((next * 10.0).round() / 10.0));
                        Value::from(m)
                    })
                    .collect::<Vec<_>>(),
            )
        };
        let squad = recover(get(&self.club, "squad"));
        let academy = recover(get(&self.club, "academy"));
        jsv::set(&mut self.club, "squad", squad);
        jsv::set(&mut self.club, "academy", academy);
    }

    /// The continental opponent as a team for the match engine.
    pub fn continental_opponent(&self, fixture: &Value) -> Value {
        let config = crate::difficulty::native::config(&self.world);
        let base = num(get(fixture, "strength"));
        let strength = crate::difficulty::native::scale_ai_strength(&number(base), config);
        let squad: Vec<Value> = (0..16)
            .map(|i| {
                crate::player::native::random_player(
                    number(-(f64::from(i) + 101.0)),
                    20.0,
                    32.0,
                    false,
                    &json!({ "qualityBonus": number(strength - 60.0) }),
                )
            })
            .collect();
        let mut tactics = spread(&crate::constants::DEFAULT_TACTICS);
        let keys: Vec<Value> = crate::constants::FORMATIONS
            .as_object()
            .map(|o| o.keys().map(|k| Value::from(k.to_string())).collect())
            .unwrap_or_default();
        tactics.insert(
            "formation",
            crate::rng::native::pick(&keys)
                .cloned()
                .unwrap_or_else(|| json!("4-3-3")),
        );
        json!({ "name": get(fixture, "opponent"), "squad": squad, "tactics": Value::from(tactics), "strength": number(strength) })
    }

    /// A finished continental game: squad effects, the campaign's table, prize and trophy.
    pub fn complete_continental(&mut self, result: &Value, prep: &Value) -> Value {
        let fixture = get(prep, "fixture").clone();
        let index = num(get(&fixture, "index")) as usize;
        let home = truthy(get(prep, "isPlayerHome"));
        let squad = crate::match_flow::native::apply_result_to_squad(
            get(&self.club, "squad"),
            result,
            &Value::Bool(home),
        );
        jsv::set(&mut self.club, "squad", Value::from(squad));
        let (hg, ag) = (num(get(result, "homeGoals")), num(get(result, "awayGoals")));
        let (ours, theirs) = if home { (hg, ag) } else { (ag, hg) };
        let knockout = get(&fixture, "stage") == "knockout";
        let penalties = knockout && ours == theirs;
        let won = if penalties {
            crate::rng::native::chance(0.5)
        } else {
            ours > theirs
        };
        let score = format!(
            "{} - {}",
            jsv::number_to_string(hg),
            jsv::number_to_string(ag)
        );
        let mut c = get(&self.world, "continental").clone();
        let mut fixtures = items(get(&c, "fixtures")).to_vec();
        if let Some(f) = fixtures.get_mut(index) {
            let mut m = spread(f);
            m.insert("played", json!(true));
            m.insert("homeGoals", number(hg));
            m.insert("awayGoals", number(ag));
            m.insert("won", Value::Bool(won));
            m.insert("penalties", Value::Bool(penalties));
            *f = Value::from(m);
        }
        jsv::set(&mut c, "fixtures", Value::from(fixtures));
        let name = to_str(get(&c, "name"));
        let label;
        let mut final_won = false;
        if knockout {
            let mut results = items(get(&c, "knockoutResults")).to_vec();
            results.push(json!({ "won": won, "score": score.clone() }));
            let is_final = results.len() >= CONTINENTAL_KNOCKOUT_WEEKS.len();
            label = to_str(get(&fixture, "roundName"));
            final_won = won && is_final;
            jsv::set(&mut c, "knockoutResults", Value::from(results));
            jsv::set(&mut c, "eliminated", Value::Bool(!won));
            jsv::set(&mut c, "winner", Value::Bool(final_won));
        } else {
            let mut results = items(get(&c, "groupResults")).to_vec();
            results.push(json!({ "won": won, "score": score.clone() }));
            label = "Group stage".to_string();
            if results.len() >= CONTINENTAL_GROUP_WEEKS.len() {
                let wins = results.iter().filter(|r| truthy(get(r, "won"))).count();
                if wins >= 2 {
                    jsv::set(&mut c, "stage", json!("knockout"));
                } else {
                    jsv::set(&mut c, "eliminated", json!(true));
                }
            }
            jsv::set(&mut c, "groupResults", Value::from(results));
        }
        let prize = num(get(&c, "prize"));
        jsv::set(&mut self.world, "continental", c.clone());
        if won {
            let b = num(get(&self.club, "balance"))
                + (prize * crate::constants::rules::CONTINENTAL_WIN_PRIZE_SHARE).round();
            jsv::set(&mut self.club, "balance", number(b));
        }
        let pens = if penalties { " (pens)" } else { "" };
        let text = format!(
            "{name} {label}: {score}{pens} - {}{}",
            if won { "won" } else { "lost" },
            if final_won {
                " - CHAMPIONS OF EUROPE!"
            } else {
                ""
            }
        );
        let mut inbox = vec![inbox_item(self.week, self.season, "result", &name, &text)];
        if final_won {
            let mut legacy = spread(get(&self.world, "legacy"));
            let mut trophies = items(legacy.get("trophies").unwrap_or(&jsv::UNDEFINED)).to_vec();
            trophies.push(json!({ "name": name.clone(), "season": number(self.season) }));
            legacy.insert("trophies", Value::from(trophies));
            jsv::set(&mut self.world, "legacy", Value::from(legacy));
            let p = (jsv::or(get(&self.club, "prestige"), 0.0) + 8.0).clamp(0.0, 100.0);
            jsv::set(&mut self.club, "prestige", number(p));
            if !truthy(path(&self.world, &["founderObjective", "completed"])) {
                let lineup = get(result, if home { "homeLineup" } else { "awayLineup" });
                let xi: Vec<Value> = items(lineup)
                    .iter()
                    .filter_map(|id| {
                        crate::session::find_by_id(get(&self.club, "squad"), id)
                            .or_else(|| crate::session::find_by_id(get(&self.club, "academy"), id))
                            .cloned()
                    })
                    .collect();
                let args = json!({ "club": self.club.clone(), "competitionId": get(&c, "id"), "won": true, "season": number(self.season), "week": number(self.week), "xi": xi });
                let objective = crate::objectives::native::evaluate(&args);
                jsv::set(&mut self.world, "founderObjective", objective.clone());
                if truthy(get(&objective, "completed")) {
                    let pct = (num(get(&objective, "percentage")) * 100.0).round();
                    inbox.push(inbox_item(self.week, self.season, "award", "Founder objective complete", &format!("You won the Champions League with {}% homegrown players in the winning XI.", jsv::number_to_string(pct))));
                }
            }
        }
        let mut all = inbox;
        all.extend(items(get(&self.world, "inbox")).iter().cloned());
        all.truncate(120);
        jsv::set(&mut self.world, "inbox", Value::from(all));
        self.sync_calendar();
        let (left, right) = if home {
            (
                to_str(get(&self.club, "name")),
                to_str(get(&fixture, "opponent")),
            )
        } else {
            (
                to_str(get(&fixture, "opponent")),
                to_str(get(&self.club, "name")),
            )
        };
        let report = json!({
            "homeName": left.clone(), "awayName": right.clone(), "homeGoals": number(hg), "awayGoals": number(ag),
            "events": get(result, "events"), "stats": get(result, "stats"), "momentum": get(result, "momentum"),
            "bestPlayer": Session::best_player(get(&self.club, "squad"), get(result, "ratings")), "competition": name.clone()
        });
        json!({ "ok": true, "message": format!("{name}: {left} {score} {right}{pens}"), "report": report })
    }
}

fn inbox_item(week: f64, season: f64, kind: &str, title: &str, body: &str) -> Value {
    crate::events::native::inbox_item(
        number(week),
        number(season),
        Value::from(kind),
        Value::from(title),
        Value::from(body),
        &json!({}),
    )
}
