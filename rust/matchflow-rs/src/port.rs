//! The Rust port of `src/logic/matchFlow.js`: applying a finished league or cup match to the
//! club and world, and finding the fixture that blocks advancing the calendar.

#![forbid(unsafe_code)]

use engine::constants::native::format_money;
use engine::economy::native::board_confidence_delta;
use engine::events::native::inbox_item;
use engine::league::native as league;
use engine::r#match::native::card_suspension;
use engine::r#match::native::match_engine::quick_simulate;
use engine::player::native::{is_defender, is_goalkeeper};
use engine::save_compatibility::native::is_player_fixture_team;
use jsv::{
    Map, Value, get, is_nullish, items, json, nn, num, number, or, same, spread, to_str, truthy,
};

fn clamp(value: f64, min: f64, max: f64) -> f64 {
    jsv::max(min, jsv::min(max, value))
}

fn is_player_fixture(m: &Value, club: &Value) -> bool {
    is_player_fixture_team(m, &json!("home"), club)
        || is_player_fixture_team(m, &json!("away"), club)
}

/// Typed versions for the app.
pub mod native {
    use super::*;

    /// `applyResultToSquad`: appearances, goals, ratings, cards, injuries, fitness, form and
    /// morale from one finished match.
    pub fn apply_result_to_squad(
        squad: &Value,
        result: &Value,
        is_player_home: &Value,
    ) -> Vec<Value> {
        let outcome = get(result, "result");
        let home = truthy(is_player_home);
        let winner = (home && outcome == "H") || (!home && outcome == "A");
        let draw = outcome == "D";
        let clean_sheet = truthy(get(
            result,
            if home {
                "homeCleanSheet"
            } else {
                "awayCleanSheet"
            },
        ));
        let played = items(get(result, "playedPlayers"));
        items(squad)
            .iter()
            .map(|p| {
                let id = get(p, "id");
                if !played.iter().any(|x| same(x, id)) {
                    return p.clone();
                }
                let count =
                    |k: &str| items(get(result, k)).iter().filter(|x| same(x, id)).count() as f64;
                let (goals, assists) = (count("scorers"), count("assists"));
                let cards: Vec<&Value> = items(get(result, "cards"))
                    .iter()
                    .filter(|c| same(get(c, "playerId"), id))
                    .collect();
                let injury = items(get(result, "injuries"))
                    .iter()
                    .find(|i| same(get(i, "playerId"), id));
                let key = to_str(id);
                let rating = or(get(get(result, "ratings"), &key), 6.0);
                let stats = get(p, "stats");
                let apps = num(get(stats, "appearances"));
                let avg = jsv::round(
                    (or(get(stats, "avgRating"), 0.0) * apps + rating) / (apps + 1.0) * 10.0,
                ) / 10.0;
                let yellows = cards.iter().filter(|c| get(c, "card") == "yellow").count() as f64;
                let reds = cards.iter().filter(|c| get(c, "card") == "red").count() as f64;
                let end_fitness = get(get(result, "fitness"), &key);
                let fitness = if is_nullish(end_fitness) {
                    jsv::max(20.0, nn(get(p, "fitness"), 100.0) - 12.0)
                } else {
                    clamp(jsv::round(num(end_fitness)), 10.0, 100.0)
                };
                let prior_yellows = or(get(stats, "yellowCards"), 0.0);
                let ban = card_suspension(reds, yellows, prior_yellows);
                let mut u = spread(p);
                let (form, morale) = if winner {
                    (5.0, 3.0)
                } else if draw {
                    (1.0, 0.0)
                } else {
                    (-3.0, -3.0)
                };
                u.insert(
                    "form",
                    number(clamp(num(get(p, "form")) + form, 1.0, 100.0)),
                );
                u.insert(
                    "morale",
                    number(clamp(nn(get(p, "morale"), 75.0) + morale, 5.0, 100.0)),
                );
                u.insert("fitness", number(fitness));
                u.insert(
                    "suspension",
                    if ban > 0.0 {
                        number(ban)
                    } else {
                        get(p, "suspension").clone()
                    },
                );
                let injury = match injury {
                    Some(i) => json!({ "type": get(i, "type"), "weeksOut": get(i, "weeksOut") }),
                    None => get(p, "injury").clone(),
                };
                u.insert("injury", injury);
                let position = get(p, "position");
                let keeps_sheet = clean_sheet && (is_goalkeeper(position) || is_defender(position));
                let mut s = spread(stats);
                s.insert("appearances", number(apps + 1.0));
                s.insert("goals", number(num(get(stats, "goals")) + goals));
                s.insert("assists", number(or(get(stats, "assists"), 0.0) + assists));
                s.insert(
                    "cleanSheets",
                    number(
                        or(get(stats, "cleanSheets"), 0.0) + if keeps_sheet { 1.0 } else { 0.0 },
                    ),
                );
                s.insert("yellowCards", number(prior_yellows + yellows));
                s.insert(
                    "redCards",
                    number(or(get(stats, "redCards"), 0.0) + if reds > 0.0 { 1.0 } else { 0.0 }),
                );
                s.insert("avgRating", number(avg));
                u.insert("stats", Value::from(s));
                Value::from(u)
            })
            .collect()
    }

    fn winner_and_draw(result: &Value, is_player_home: &Value) -> (bool, bool) {
        let outcome = get(result, "result");
        let home = truthy(is_player_home);
        (
            (home && outcome == "H") || (!home && outcome == "A"),
            outcome == "D",
        )
    }

    /// `applyLeagueResult`: the player's result in, the rest of the round simulated, board
    /// confidence moved by the result and the new league position.
    pub fn apply_league_result(args: &Value) -> Value {
        let a = |k: &str| get(args, k);
        let (club, world, result, prep) = (a("club"), a("world"), a("result"), a("prep"));
        let is_player_home = get(prep, "isPlayerHome");
        let ai_clubs = get(world, "aiClubs");
        let simulated: Vec<Value> = items(get(get(prep, "currentWeekSchedule"), "matches"))
            .iter()
            .map(|m| {
                let mut u = spread(m);
                u.insert("played", json!(true));
                if is_player_fixture(m, club) {
                    u.insert("homeGoals", get(result, "homeGoals").clone());
                    u.insert("awayGoals", get(result, "awayGoals").clone());
                } else {
                    let strength =
                        |side: &str| num(&league::club_strength(ai_clubs, get(m, side), 60.0));
                    let (home, away) = quick_simulate(strength("home"), strength("away"));
                    u.insert("homeGoals", number(home));
                    u.insert("awayGoals", number(away));
                }
                Value::from(u)
            })
            .collect();
        let simulated = Value::from(simulated);
        let schedule: Vec<Value> = items(a("schedule"))
            .iter()
            .map(|w| {
                if same(get(w, "week"), a("week")) {
                    let mut u = spread(w);
                    u.insert("matches", simulated.clone());
                    Value::from(u)
                } else {
                    w.clone()
                }
            })
            .collect();
        let schedule = Value::from(schedule);
        let (winner, draw) = winner_and_draw(result, is_player_home);
        let mut c = spread(club);
        c.insert(
            "squad",
            Value::from(apply_result_to_squad(
                get(club, "squad"),
                result,
                is_player_home,
            )),
        );
        let rep = if winner {
            1.0
        } else if draw {
            0.0
        } else {
            -1.0
        };
        c.insert(
            "reputation",
            number(clamp(num(get(club, "reputation")) + rep, 1.0, 100.0)),
        );

        let tier = get(world, "playerTier");
        let teams = Value::from(league::teams_for_tier(
            ai_clubs,
            tier,
            get(club, "name"),
            tier,
        ));
        let table = engine::finance::apply_deduction(
            league::sort_table(&Value::from(league::table_from_schedule(&schedule, &teams))),
            world,
            get(club, "name"),
            nn(jsv::path(world, &["finance", "season"]), 1.0),
        );
        let index = table
            .iter()
            .position(|r| same(get(r, "name"), get(club, "name")))
            .map_or(-1.0, |i| i as f64);
        let position = jsv::max(1.0, index + 1.0);
        let letter = Value::from_static(if winner {
            "W"
        } else if draw {
            "D"
        } else {
            "L"
        });
        // Judged against expectation (the opponent's strength, the board's target position).
        let opponent = get(
            prep,
            if truthy(is_player_home) {
                "awayTeam"
            } else {
                "homeTeam"
            },
        );
        let delta = if truthy(jsv::path(world, &["board", "objectives"])) {
            engine::board::match_confidence_delta(
                world,
                club,
                opponent,
                letter.as_str().unwrap_or("L"),
                position,
            )
        } else {
            board_confidence_delta(&letter, position, tier)
        };
        let confidence = nn(get(world, "boardConfidence"), 60.0) + delta;
        let mut w = spread(world);
        w.insert("boardConfidence", number(clamp(confidence, 0.0, 100.0)));
        json!({
            "ok": true, "club": Value::from(c), "world": Value::from(w), "schedule": schedule,
            "playerMatch": get(prep, "playerMatch"), "isPlayerHome": is_player_home, "position": number(position)
        })
    }

    fn refused(message: &'static str) -> Value {
        json!({ "ok": false, "message": message })
    }

    /// `applyCupResult`: the cup moved on a round, prize money, prestige, a trophy, the inbox.
    pub fn apply_cup_result(args: &Value) -> Result<Value, String> {
        let a = |k: &str| get(args, k);
        let (club, world, week, season, result, prep) = (
            a("club"),
            a("world"),
            a("week"),
            a("season"),
            a("result"),
            a("prep"),
        );
        let cup_match = get(prep, "cupMatch");
        let is_player_home = get(prep, "isPlayerHome");
        let cup_id = to_str(get(cup_match, "cupId"));
        let cup = get(get(world, "cups"), &cup_id);
        if !truthy(cup) || truthy(get(cup, "winner")) {
            return Ok(refused("This cup tie is no longer available."));
        }
        let opponent = get(cup_match, "opponent");
        let outcome = league::simulate_cup_round(cup, world, club, |_, _| Ok(result.clone()))?;
        let tie = get(&outcome, "playerTie");
        if !truthy(tie) {
            return Ok(refused("Could not play this cup tie."));
        }
        let winner = truthy(get(tie, "won"));
        let new_cup = get(&outcome, "cup");
        let club_name = get(club, "name");
        let won_trophy = same(get(new_cup, "winner"), club_name);
        let prize = get(&outcome, "prize");

        let mut c = spread(club);
        c.insert(
            "squad",
            Value::from(apply_result_to_squad(
                get(club, "squad"),
                result,
                is_player_home,
            )),
        );
        c.insert("balance", number(num(get(club, "balance")) + num(prize)));
        let prestige = if won_trophy {
            number(jsv::min(100.0, or(get(club, "prestige"), 0.0) + 4.0))
        } else {
            get(club, "prestige").clone()
        };
        c.insert("prestige", prestige);
        c.insert(
            "reputation",
            number(clamp(
                num(get(club, "reputation")) + if winner { 1.0 } else { -1.0 },
                1.0,
                100.0,
            )),
        );

        let home = truthy(get(tie, "home"));
        let (left, right) = if home {
            (club_name, opponent)
        } else {
            (opponent, club_name)
        };
        let pens = if truthy(get(tie, "penalties")) {
            " (pens)"
        } else {
            ""
        };
        let money = if winner && truthy(prize) {
            format!(" (+{})", format_money(num(prize)))
        } else {
            String::new()
        };
        let text = format!(
            "{}: {} {} {}{pens} - {}{money}",
            to_str(get(&outcome, "roundName")),
            to_str(left),
            to_str(get(tie, "score")),
            to_str(right),
            if winner { "THROUGH!" } else { "eliminated" }
        );
        let cup_name = get(new_cup, "name");
        let mut w = spread(world);
        let mut cups = spread(get(world, "cups"));
        jsv::put(&mut cups, cup_id, new_cup.clone());
        w.insert("cups", Value::from(cups));
        let legacy = get(world, "legacy");
        let legacy = if won_trophy {
            let mut l = spread(legacy);
            let mut trophies = items(get(legacy, "trophies")).to_vec();
            trophies.push(json!({ "name": cup_name, "season": season }));
            l.insert("trophies", Value::from(trophies));
            Value::from(l)
        } else {
            legacy.clone()
        };
        w.insert("legacy", legacy);
        let mut inbox = vec![inbox_item(
            week.clone(),
            season.clone(),
            json!("result"),
            cup_name.clone(),
            Value::from(text),
            &json!({}),
        )];
        if won_trophy {
            let name = to_str(cup_name);
            inbox.push(inbox_item(
                week.clone(),
                season.clone(),
                json!("award"),
                Value::from(format!("🏆 {name} WINNERS!")),
                Value::from(format!("You lifted the {name}! Prestige +4.")),
                &json!({}),
            ));
        }
        inbox.extend(items(get(world, "inbox")).iter().cloned());
        inbox.truncate(120);
        w.insert("inbox", Value::from(inbox));
        let mut out = Map::new();
        out.insert("ok", json!(true));
        out.insert("club", Value::from(c));
        out.insert("world", Value::from(w));
        out.insert("outcome", outcome.clone());
        out.insert("isWinner", get(tie, "won").clone());
        out.insert("isPlayerHome", is_player_home.clone());
        out.insert("cupMatch", cup_match.clone());
        out.insert("opponentName", opponent.clone());
        Ok(Value::from(out))
    }

    /// `seniorFixtureForWeek`: this week's cup tie if the player is in one, else the league
    /// fixture.
    fn senior_fixture_for_week(
        schedule: &Value,
        world: &Value,
        club: &Value,
        week: &Value,
    ) -> Value {
        let id = get(club, "id");
        let id = id
            .as_str()
            .unwrap_or(if is_nullish(id) { "player-club" } else { "" });
        for due in league::cup_round_this_week(week) {
            let cup = get(get(world, "cups"), &to_str(get(&due, "cupId")));
            if !truthy(cup) || !same(get(cup, "roundIndex"), get(&due, "roundIndex")) {
                continue;
            }
            let tie = league::player_cup_tie(cup, get(club, "name"), id);
            if truthy(&tie) {
                return json!({ "competition": get(cup, "name"), "opponent": get(&tie, "opponent"), "matchDay": get(&tie, "matchDay"), "isCup": true, "played": false });
            }
        }
        let this_week = items(schedule).iter().find(|m| same(get(m, "week"), week));
        let Some(fixture) = this_week.and_then(|w| {
            items(get(w, "matches"))
                .iter()
                .find(|m| is_player_fixture(m, club))
        }) else {
            return Value::Null;
        };
        let home = is_player_fixture_team(fixture, &json!("home"), club);
        json!({
            "competition": null, "opponent": get(fixture, if home { "away" } else { "home" }),
            "matchDay": get(fixture, "matchDay"), "isCup": false, "played": truthy(get(fixture, "played"))
        })
    }

    /// `getDueUnplayedFixture`: the senior fixture whose match day has come and which is
    /// still unplayed.
    pub fn due_unplayed_fixture(
        schedule: &Value,
        world: &Value,
        club: &Value,
        week: &Value,
        day: &Value,
    ) -> Value {
        let fixture = senior_fixture_for_week(schedule, world, club, week);
        if !truthy(&fixture) || truthy(get(&fixture, "played")) {
            return Value::Null;
        }
        if num(get(&fixture, "matchDay")) <= num(day) {
            fixture
        } else {
            Value::Null
        }
    }
}

/// Port of `applyResultToSquad` (`src/logic/matchFlow.js:16`).
pub fn apply_result_to_squad(
    squad: serde_json::Value,
    result: serde_json::Value,
    is_player_home: serde_json::Value,
) -> Result<serde_json::Value, String> {
    apply_result_to_squad_impl(squad.into(), result.into(), is_player_home.into())
        .map(serde_json::Value::from)
}

fn apply_result_to_squad_impl(
    squad: Value,
    result: Value,
    is_player_home: Value,
) -> Result<Value, String> {
    Ok(Value::from(native::apply_result_to_squad(
        &squad,
        &result,
        &is_player_home,
    )))
}

/// Port of `applyLeagueResult` (`src/logic/matchFlow.js:71`).
pub fn apply_league_result(arg0: serde_json::Value) -> Result<serde_json::Value, String> {
    apply_league_result_impl(arg0.into()).map(serde_json::Value::from)
}

fn apply_league_result_impl(arg0: Value) -> Result<Value, String> {
    Ok(native::apply_league_result(&arg0))
}

/// Port of `applyCupResult` (`src/logic/matchFlow.js:113`).
pub fn apply_cup_result(arg0: serde_json::Value) -> Result<serde_json::Value, String> {
    apply_cup_result_impl(arg0.into()).map(serde_json::Value::from)
}

fn apply_cup_result_impl(arg0: Value) -> Result<Value, String> {
    native::apply_cup_result(&arg0)
}

/// Port of `getDueUnplayedFixture` (`src/logic/matchFlow.js:182`).
pub fn get_due_unplayed_fixture(arg0: serde_json::Value) -> Result<serde_json::Value, String> {
    get_due_unplayed_fixture_impl(arg0.into()).map(serde_json::Value::from)
}

fn get_due_unplayed_fixture_impl(arg0: Value) -> Result<Value, String> {
    let a = |k: &str| get(&arg0, k);
    Ok(native::due_unplayed_fixture(
        a("schedule"),
        a("world"),
        a("club"),
        a("week"),
        a("day"),
    ))
}

#[cfg(test)]
mod tests {
    use super::native::*;
    use jsv::{get, json};

    #[test]
    fn a_red_card_bans_and_a_clean_sheet_counts_for_defenders() {
        let squad = json!([{ "id": 1, "position": "CB", "form": 50, "stats": { "appearances": 1, "goals": 0, "avgRating": 7 } }]);
        let result = json!({ "result": "H", "playedPlayers": [1], "scorers": [1], "assists": [], "cards": [{ "playerId": 1, "card": "red" }], "injuries": [], "ratings": { "1": 8 }, "homeCleanSheet": true });
        let out = apply_result_to_squad(&squad, &result, &json!(true));
        assert_eq!(get(&out[0], "form"), &json!(55));
        assert_eq!(get(&out[0], "suspension"), &json!(1));
        assert_eq!(get(get(&out[0], "stats"), "cleanSheets"), &json!(1));
        assert_eq!(get(get(&out[0], "stats"), "avgRating"), &json!(7.5));
    }

    #[test]
    fn no_fixture_means_nothing_is_due() {
        let out = due_unplayed_fixture(
            &json!([]),
            &json!({}),
            &json!({ "name": "A" }),
            &json!(2),
            &json!(7),
        );
        assert_eq!(out, json!(null));
    }
}
