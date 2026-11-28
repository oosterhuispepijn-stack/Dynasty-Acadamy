//! The Rust port of `src/logic/youth.js`: the academy's age groups, regional youth leagues
//! (GDD #6), watched and auto-resolved youth fixtures, youth cups, development from matches
//! (GDD #4), end-of-season awards and promotion readiness.

#![forbid(unsafe_code)]

/// The original's data tables, generated from the JS (`rust/tools/js-data.mjs`).
#[path = "port/data.rs"]
pub mod data;

use data::{REGION_PREFIXES, YOUTH_CLUB_SUFFIXES};
use engine::constants::native::{age_group_id, grade};
use engine::constants::{AGE_GROUPS, FORMATIONS, YOUTH_COMPETITIONS, YOUTH_CUPS, YOUTH_REGIONS};
use engine::league::native::{apply_result, empty_table, pairings_for_round};
use engine::lineup::native::resolve_lineup_entries;
use engine::r#match::native::match_engine::{calculate_strength, quick_simulate, simulate};
use engine::player::native::random_player;
use engine::rng::native::{chance, pick, rand, rand_int, shuffle};
use jsv::{
    Map, Value, get, is_nullish, is_undefined, items, json, nn, num, number, or, path, same,
    spread, to_str, truthy,
};

/// `REGION_DIVISION_SIZE`: a practically sized regional division.
pub const REGION_DIVISION_SIZE: usize = 12;

/// `youthSeasonRounds`: one home-and-away pass.
pub fn season_rounds(team_count: f64) -> f64 {
    2.0 * jsv::max(1.0, team_count - 1.0)
}

const ATTACK_POSITIONS: [&str; 5] = ["ST", "CF", "RW", "LW", "CAM"];
const MIDFIELD_POSITIONS: [&str; 5] = ["CM", "CDM", "CAM", "RM", "LM"];
const DEFENCE_POSITIONS: [&str; 6] = ["CB", "RB", "LB", "RWB", "LWB", "GK"];
const SCORING_POSITIONS: [&str; 8] = ["ST", "CF", "RW", "LW", "CAM", "CM", "RM", "LM"];

fn in_positions(p: &Value, list: &[&str]) -> bool {
    get(p, "position")
        .as_str()
        .is_some_and(|pos| list.contains(&pos))
}

/// Typed versions for the other engine crates.
pub mod native {
    use super::*;

    /// `regionalRivalNames`: unique rival academies for a region.
    fn rival_names(region: &str, count: usize) -> Vec<Value> {
        let prefixes = REGION_PREFIXES
            .get(region)
            .unwrap_or(&REGION_PREFIXES["North"]);
        let combos: Vec<Value> = items(prefixes)
            .iter()
            .flat_map(|p| {
                items(&YOUTH_CLUB_SUFFIXES)
                    .iter()
                    .map(move |s| Value::from(format!("{} {}", to_str(p), to_str(s))))
            })
            .collect();
        let mut names: Vec<Value> = shuffle(&combos).into_iter().take(count).collect();
        let mut extra = 1;
        while names.len() < count {
            extra += 1;
            let prefix = pick(items(prefixes)).map(to_str).unwrap_or_default();
            names.push(Value::from(format!("{prefix} FC {extra}")));
        }
        names
    }

    /// `roundIndexForWeek`: `None` once the season's rounds are done.
    fn round_index(team_count: usize, week: f64) -> Option<f64> {
        let rounds = season_rounds(team_count as f64);
        if week < 1.0 || week > rounds {
            None
        } else {
            Some(week - 1.0)
        }
    }

    /// `splitAcademyByAgeGroup`: the academy by age band (`U13` ... `U21`).
    pub fn split_by_age_group(academy: &Value) -> Map {
        let mut groups: Vec<(&'static str, Vec<Value>)> =
            AGE_GROUPS.iter().map(|g| (g.id, Vec::new())).collect();
        for p in items(academy) {
            let group = age_group_id(num(get(p, "age")));
            if let Some((_, list)) = groups.iter_mut().find(|(id, _)| *id == group) {
                list.push(p.clone());
            }
        }
        groups
            .into_iter()
            .map(|(k, v)| (k, Value::from(v)))
            .collect()
    }

    /// `competitionForGroup`.
    pub fn competition_for_group(group_id: &Value) -> Value {
        let id = to_str(group_id).to_lowercase();
        items(&YOUTH_COMPETITIONS)
            .iter()
            .find(|c| get(c, "id") == id.as_str())
            .cloned()
            .unwrap_or_else(jsv::undefined)
    }

    /// `createYouthSeason`: a regional league per age group, plus the youth cups.
    pub fn create_season(club_name: &Value, region: &Value, player_club_id: &str) -> Value {
        let region = match region.as_str() {
            Some(r) if YOUTH_REGIONS.contains(&r) => Value::str(r),
            _ => pick(&YOUTH_REGIONS).map_or_else(jsv::undefined, |r| Value::from_static(r)),
        };
        let region_name = region.as_str().unwrap_or("North").to_string();
        let mut tables = Map::new();
        for comp in items(&YOUTH_COMPETITIONS) {
            let comp_id = to_str(get(comp, "id"));
            let rivals = rival_names(&region_name, REGION_DIVISION_SIZE - 1);
            let mut teams = vec![Value::from(format!(
                "{} {}",
                to_str(club_name),
                comp_id.to_uppercase()
            ))];
            teams.extend(rivals);
            let strengths: Vec<Value> = (0..teams.len())
                .map(|i| {
                    if i == 0 {
                        Value::Null
                    } else {
                        number(rand_int(30.0, 65.0))
                    }
                })
                .collect();
            let teams_v = Value::from(teams.clone());
            let table = empty_table(&teams_v);
            tables.insert(comp_id, json!({
                "name": get(comp, "name"), "region": region, "playerTeam": teams[0], "playerClubId": player_club_id,
                "teams": teams_v, "strengths": strengths, "table": table, "results": []
            }));
        }
        let cups: Vec<Value> = items(&YOUTH_CUPS)
            .iter()
            .map(|cup| {
                let mut c = spread(cup);
                c.insert("played", json!(false));
                c.insert("won", json!(false));
                c.insert("roundsWon", json!(0));
                Value::from(c)
            })
            .collect();
        json!({ "region": region, "playerClubId": player_club_id, "tables": Value::from(tables), "cups": cups, "pendingResults": {}, "awards": null })
    }

    /// `groupStrength`: the average of the best eleven.
    fn group_strength(players: &[Value]) -> f64 {
        if players.is_empty() {
            return 0.0;
        }
        let mut sorted: Vec<&Value> = players.iter().collect();
        crate::js::sort(&mut sorted, |a, b| {
            num(get(b, "skill")) - num(get(a, "skill"))
        });
        let top: Vec<&Value> = sorted.into_iter().take(11).collect();
        top.iter().fold(0.0, |sum, p| sum + num(get(p, "skill"))) / top.len() as f64
    }

    /// `selectedEleven`: the XI the manager fields for this age group.
    fn selected_eleven(players: &[Value], tactics: &Value) -> Vec<Value> {
        if players.is_empty() {
            return Vec::new();
        }
        let f = get(tactics, "formation");
        let known = truthy(f) && f.as_str().is_some_and(|f| FORMATIONS.get(f).is_some());
        let formation = if known { f.clone() } else { json!("4-3-3") };
        resolve_lineup_entries(
            &Value::from(players.to_vec()),
            &formation,
            get(tactics, "lineup"),
        )
        .into_iter()
        .filter(truthy)
        .map(|e| get(&e, "player").clone())
        .collect()
    }

    /// `teamStrengthFromEleven`.
    fn strength_from_eleven(eleven: &[Value]) -> f64 {
        if eleven.is_empty() {
            return 0.0;
        }
        let slots: Vec<Value> = eleven
            .iter()
            .map(|p| json!({ "player": p, "naturalFit": true }))
            .collect();
        calculate_strength(&slots)
    }

    /// `applyMatchDevelopment` (GDD #4): ratings, grades and maybe a skill point.
    fn match_development(player: &Value, rating: &Value, won: bool, drew: bool) -> Value {
        let tactical = rand_int(30.0, 95.0)
            + (nn(path(player, &["personality", "professionalism"]), 10.0) - 10.0);
        let mental =
            rand_int(30.0, 95.0) + (nn(path(player, &["personality", "composure"]), 10.0) - 10.0);
        let mut trend = items(path(player, &["development", "trend"])).to_vec();
        trend.push(rating.clone());
        let trend: Vec<Value> = trend.split_off(trend.len().saturating_sub(10));
        let mut development = spread(get(player, "development"));
        development.insert("lastMatchRating", rating.clone());
        development.insert("tacticalGrade", Value::from_static(grade(tactical)));
        development.insert("mentalGrade", Value::from_static(grade(mental)));
        development.insert("trend", Value::from(trend));
        let stat = |k: &str| or(path(player, &["youthStats", k]), 0.0);
        let matches = stat("matches") + 1.0;
        let rating_sum = stat("ratingSum") + num(rating);
        let avg = jsv::round((rating_sum / matches) * 10.0) / 10.0;
        let youth_stats = json!({
            "matches": number(matches), "goals": number(stat("goals")), "assists": number(stat("assists")),
            "avgRating": number(avg), "ratingSum": number(rating_sum)
        });
        let mut developed = spread(player);
        developed.insert("development", Value::from(development));
        developed.insert("youthStats", youth_stats);
        let growth = 0.5
            + if won {
                0.1
            } else if drew {
                0.0
            } else {
                -0.1
            };
        let skill = num(developed.get("skill").unwrap_or(&jsv::UNDEFINED));
        let dynamic = num(developed.get("dynamicPotential").unwrap_or(&jsv::UNDEFINED));
        if num(rating) >= 7.5 && chance(growth) && skill < dynamic {
            developed.insert("skill", number(jsv::min(dynamic, skill + 1.0)));
        }
        Value::from(developed)
    }

    /// `syntheticRating`: a rating for an auto-resolved fixture.
    fn synthetic_rating(won: bool, drew: bool) -> f64 {
        let base = 5.8
            + rand() * 2.0
            + if won {
                0.5
            } else if drew {
                0.1
            } else {
                -0.3
            };
        jsv::max(4.0, jsv::min(10.0, jsv::round(base * 10.0) / 10.0))
    }

    /// The `Map` of updated players by id, in first-update order.
    type Updated = Vec<(Value, Value)>;

    fn updated_get<'a>(map: &'a Updated, id: &Value) -> Option<&'a Value> {
        map.iter().find(|(k, _)| same(k, id)).map(|(_, v)| v)
    }

    fn updated_set(map: &mut Updated, id: Value, player: Value) {
        match map.iter_mut().find(|(k, _)| same(k, &id)) {
            Some(slot) => slot.1 = player,
            None => map.push((id, player)),
        }
    }

    /// `creditParticipant`: one youth appearance, with goals and assists.
    fn credit(
        map: &mut Updated,
        player: &Value,
        rating: &Value,
        won: bool,
        drew: bool,
        goals: f64,
        assists: f64,
    ) {
        let id = get(player, "id").clone();
        let base = updated_get(map, &id)
            .filter(|p| truthy(p))
            .cloned()
            .unwrap_or_else(|| player.clone());
        let mut updated = match_development(&base, rating, won, drew);
        if (goals != 0.0 && !goals.is_nan()) || (assists != 0.0 && !assists.is_nan()) {
            let stats = get(&updated, "youthStats");
            let mut s = spread(stats);
            s.insert("goals", number(or(get(stats, "goals"), 0.0) + goals));
            s.insert("assists", number(or(get(stats, "assists"), 0.0) + assists));
            jsv::set(&mut updated, "youthStats", Value::from(s));
        }
        updated_set(map, id, updated);
    }

    /// `playYouthRound`: one round of fixtures in every age group's league.
    pub fn play_round(
        academy: &Value,
        youth: &Value,
        week: &Value,
        youth_tactics: &Value,
        ai_modifier: f64,
    ) -> Value {
        if !truthy(youth) {
            return json!({ "academy": academy, "youth": youth, "reports": [] });
        }
        let groups = split_by_age_group(academy);
        let mut reports = Vec::new();
        let mut updated: Updated = Vec::new();
        let mut tables = spread(get(youth, "tables"));
        let mut pending = spread(get(youth, "pendingResults"));
        let w = num(week);
        for comp in items(&YOUTH_COMPETITIONS) {
            let comp_id = to_str(get(comp, "id"));
            let comp_name = to_str(get(comp, "name"));
            let players: Vec<Value> = groups
                .get(&comp_id.to_uppercase())
                .filter(|g| truthy(g))
                .map(|g| {
                    items(g)
                        .iter()
                        .filter(|p| !truthy(get(p, "loanedTo")))
                        .cloned()
                        .collect()
                })
                .unwrap_or_default();
            let Some(league) = tables.get(&comp_id).filter(|l| truthy(l)).cloned() else {
                continue;
            };
            let teams = get(&league, "teams");
            let Some(round) = round_index(items(teams).len(), w) else {
                continue;
            }; // season complete
            let mut table: Vec<Value> = items(get(&league, "table"))
                .iter()
                .map(|r| Value::from(spread(r)))
                .collect();
            let cached = pending
                .get(&comp_id)
                .filter(|c| same(get(c, "week"), week))
                .cloned();
            let player_team = get(&league, "playerTeam");
            for pairing in pairings_for_round(teams, round) {
                let (home, away) = (get(&pairing, "home"), get(&pairing, "away"));
                let involved = same(home, player_team) || same(away, player_team);
                let eleven = if involved {
                    selected_eleven(&players, get(youth_tactics, &comp_id))
                } else {
                    Vec::new()
                };
                let strength_of = |team: &Value| {
                    if same(team, player_team) {
                        return strength_from_eleven(&eleven);
                    }
                    let idx = items(teams).iter().position(|t| same(t, team));
                    let s = idx
                        .and_then(|i| items(get(&league, "strengths")).get(i))
                        .unwrap_or(&jsv::UNDEFINED);
                    jsv::max(1.0, jsv::min(99.0, or(s, 45.0) + ai_modifier))
                };
                if involved && players.len() < 5 {
                    continue; // not enough registered players: fixture skipped
                }
                let (hg, ag) = match (&cached, involved) {
                    (Some(c), true) => (
                        num(path(c, &["report", "homeGoals"])),
                        num(path(c, &["report", "awayGoals"])),
                    ),
                    _ => quick_simulate(strength_of(home), strength_of(away)),
                };
                apply_result(&mut table, home, away, hg, ag);
                if !involved {
                    continue;
                }
                let is_home = same(home, player_team);
                let (ours, theirs) = if is_home { (hg, ag) } else { (ag, hg) };
                let (won, drew) = (ours > theirs, ours == theirs);
                if let Some(c) = &cached {
                    // Watched: the real participants, with their real ratings, goals and assists.
                    let report = get(c, "report");
                    let lineup = get(report, if is_home { "homeLineup" } else { "awayLineup" });
                    let mut ids: Vec<Value> = Vec::new();
                    for id in items(lineup) {
                        if !ids.iter().any(|x| same(x, id)) {
                            ids.push(id.clone());
                        }
                    }
                    for id in items(get(report, "playedPlayers")) {
                        if players.iter().any(|p| same(get(p, "id"), id))
                            && !ids.iter().any(|x| same(x, id))
                        {
                            ids.push(id.clone());
                        }
                    }
                    let count = |list: &Value, id: &Value| {
                        items(list)
                            .iter()
                            .filter(|x| to_str(x) == to_str(id))
                            .count() as f64
                    };
                    for p in &players {
                        let id = get(p, "id");
                        if !ids.iter().any(|x| same(x, id)) {
                            continue;
                        }
                        let recorded = get(get(report, "ratings"), &to_str(id));
                        let rating = if is_nullish(recorded) {
                            number(synthetic_rating(won, drew))
                        } else {
                            recorded.clone()
                        };
                        credit(
                            &mut updated,
                            p,
                            &rating,
                            won,
                            drew,
                            count(get(report, "scorers"), id),
                            count(get(report, "assists"), id),
                        );
                    }
                    pending.remove(&comp_id);
                } else {
                    // Auto-resolved: only the fielded XI takes part.
                    let participants: Vec<Value> = if eleven.is_empty() {
                        players.iter().take(11).cloned().collect()
                    } else {
                        eleven.clone()
                    };
                    for p in &participants {
                        let rating = number(synthetic_rating(won, drew));
                        credit(&mut updated, p, &rating, won, drew, 0.0, 0.0);
                    }
                    let attackers: Vec<&Value> = participants
                        .iter()
                        .filter(|p| in_positions(p, &SCORING_POSITIONS))
                        .collect();
                    let pool: Vec<&Value> = if attackers.is_empty() {
                        participants.iter().collect()
                    } else {
                        attackers
                    };
                    let mut g = 0.0;
                    while g < ours && !pool.is_empty() {
                        if let Some(scorer) = pick(&pool) {
                            let id = get(scorer, "id").clone();
                            if let Some(current) = updated_get(&updated, &id).cloned()
                                && truthy(get(&current, "youthStats"))
                            {
                                let stats = get(&current, "youthStats");
                                let mut s = spread(stats);
                                s.insert("goals", number(num(get(stats, "goals")) + 1.0));
                                let mut c = spread(&current);
                                c.insert("youthStats", Value::from(s));
                                updated_set(&mut updated, id, Value::from(c));
                            }
                        }
                        g += 1.0;
                    }
                }
                let text = format!(
                    "{comp_name}: {} {} - {} {}",
                    to_str(home),
                    jsv::number_to_string(hg),
                    jsv::number_to_string(ag),
                    to_str(away)
                );
                reports.push(
                    json!({ "competition": comp_name, "text": text, "won": won, "drew": drew }),
                );
            }
            let mut l = spread(&league);
            l.insert("table", Value::from(table));
            tables.insert(comp_id, Value::from(l));
        }
        let academy_out: Vec<Value> = items(academy)
            .iter()
            .map(|p| {
                updated_get(&updated, get(p, "id"))
                    .filter(|u| truthy(u))
                    .cloned()
                    .unwrap_or_else(|| p.clone())
            })
            .collect();
        let mut y = spread(youth);
        y.insert("tables", Value::from(tables));
        y.insert("pendingResults", Value::from(pending));
        json!({ "academy": academy_out, "youth": Value::from(y), "reports": reports })
    }

    fn error(message: &str) -> Value {
        json!({ "error": message })
    }

    /// `previewYouthFixture`: play this week's fixture for one age group in full, cached so the
    /// weekly round reuses it.
    pub fn preview_fixture(
        group_id: &Value,
        academy: &Value,
        youth: &Value,
        week: &Value,
        youth_tactics: &Value,
        ai_modifier: f64,
    ) -> Value {
        let group = to_str(group_id);
        let league = path(youth, &["tables", &group]);
        if !truthy(league) {
            return error("No competition found for this age group.");
        }
        let teams = get(league, "teams");
        let Some(round) = round_index(items(teams).len(), num(week)) else {
            return error("The youth season for this age group has finished.");
        };
        let player_team = get(league, "playerTeam");
        let pairings = pairings_for_round(teams, round);
        let Some(fixture) = pairings
            .iter()
            .find(|p| same(get(p, "home"), player_team) || same(get(p, "away"), player_team))
        else {
            return error("No fixture for your team this week.");
        };
        let groups = split_by_age_group(academy);
        let players: Vec<Value> = groups
            .get(&group.to_uppercase())
            .map(items)
            .unwrap_or_default()
            .iter()
            .filter(|p| !truthy(get(p, "loanedTo")))
            .cloned()
            .collect();
        if players.len() < 5 {
            return error("Not enough registered players (need at least 5).");
        }
        let is_home = same(get(fixture, "home"), player_team);
        let opponent = if is_home {
            get(fixture, "away")
        } else {
            get(fixture, "home")
        }
        .clone();
        let idx = items(teams).iter().position(|t| same(t, &opponent));
        let s = idx
            .and_then(|i| items(get(league, "strengths")).get(i))
            .unwrap_or(&jsv::UNDEFINED);
        let opponent_strength = jsv::max(1.0, jsv::min(99.0, or(s, 45.0) + ai_modifier));
        let comp = competition_for_group(group_id);
        let min_age = nn(get(&comp, "minAge"), 13.0);
        let max_age = nn(get(&comp, "maxAge"), 19.0);
        let squad: Vec<Value> = (0..14)
            .map(|i| {
                random_player(
                    number(-(i as f64 + 1.0)),
                    min_age,
                    max_age,
                    true,
                    &json!({ "qualityBonus": number(opponent_strength - 45.0) }),
                )
            })
            .collect();
        let tactics = jsv::or_v(get(youth_tactics, &group), &json!({})).clone();
        let f = get(&tactics, "formation");
        let formation = if truthy(f) && f.as_str().is_some_and(|f| FORMATIONS.get(f).is_some()) {
            f.clone()
        } else {
            json!("4-3-3")
        };
        let mut player_tactics = Map::new();
        player_tactics.insert("formation", formation);
        player_tactics.insert("lineup", get(&tactics, "lineup").clone());
        let player_team_obj = json!({ "name": player_team, "squad": players, "tactics": Value::from(player_tactics) });
        let keys: Vec<Value> = FORMATIONS
            .as_object()
            .map(|o| o.keys().map(Value::str).collect())
            .unwrap_or_default();
        let opponent_formation = pick(&keys).cloned().unwrap_or_default();
        let opponent_obj = json!({ "name": opponent, "squad": squad, "tactics": { "formation": opponent_formation } });
        let (home, away) = if is_home {
            (&player_team_obj, &opponent_obj)
        } else {
            (&opponent_obj, &player_team_obj)
        };
        let report = simulate(home, away, &json!({}));
        let mut pending = spread(get(youth, "pendingResults"));
        pending.insert(
            group,
            json!({ "week": week, "opponent": opponent, "isHome": is_home, "report": report }),
        );
        let mut y = spread(youth);
        y.insert("pendingResults", Value::from(pending));
        json!({ "youth": Value::from(y), "report": report, "opponent": opponent, "isHome": is_home })
    }

    /// `playYouthCups`: a showcase tie per cup on its week.
    pub fn play_cups(
        academy: &Value,
        youth: &Value,
        week: &Value,
        club: &Value,
        ai_modifier: f64,
    ) -> Value {
        if !truthy(youth) {
            return json!({ "youth": youth, "reports": [], "prestigeGain": 0 });
        }
        let mut reports = Vec::new();
        let mut prestige_gain = 0.0;
        let played_flag = |cup: &Value| {
            let mut c = spread(cup);
            c.insert("played", json!(true));
            Value::from(c)
        };
        let cups: Vec<Value> = items(get(youth, "cups"))
            .iter()
            .map(|cup| {
                if truthy(get(cup, "played")) || !same(get(cup, "week"), week) {
                    return cup.clone();
                }
                let min_level = get(cup, "minAcademyLevel");
                if truthy(min_level) && or(get(club, "academyLevel"), 1.0) < num(min_level) {
                    return played_flag(cup);
                }
                let min_prestige = get(cup, "minPrestige");
                if truthy(min_prestige) && or(get(club, "prestige"), 0.0) < num(min_prestige) {
                    return played_flag(cup);
                }
                let max_age = num(get(cup, "maxAge"));
                let eligible: Vec<Value> = items(academy)
                    .iter()
                    .filter(|p| num(get(p, "age")) <= max_age && !truthy(get(p, "loanedTo")))
                    .cloned()
                    .collect();
                if eligible.len() < 5 {
                    return played_flag(cup);
                }
                let strength = group_strength(&eligible);
                let mut rounds_won = 0.0;
                for round in 0..3 {
                    let opponent = jsv::max(
                        1.0,
                        jsv::min(
                            99.0,
                            rand_int(38.0, 62.0) + f64::from(round) * 4.0 + ai_modifier,
                        ),
                    );
                    let (hg, ag) = quick_simulate(strength, opponent);
                    if hg > ag || (hg == ag && chance(0.5)) {
                        rounds_won += 1.0;
                    } else {
                        break;
                    }
                }
                let won = rounds_won == 3.0;
                let name = to_str(get(cup, "name"));
                let prestige = get(cup, "prestige");
                if won {
                    prestige_gain += num(prestige);
                }
                let text = if won {
                    format!(
                        "Your academy WON the {name}! (+{} prestige)",
                        to_str(prestige)
                    )
                } else {
                    let plural = if rounds_won == 1.0 { "" } else { "s" };
                    format!(
                        "Your academy exited the {name} after {} round{plural}.",
                        jsv::number_to_string(rounds_won)
                    )
                };
                reports.push(json!({ "competition": name, "text": text, "won": won }));
                let mut c = spread(cup);
                c.insert("played", json!(true));
                c.insert("won", json!(won));
                c.insert("roundsWon", number(rounds_won));
                Value::from(c)
            })
            .collect();
        let mut y = spread(youth);
        y.insert("cups", Value::from(cups));
        json!({ "youth": Value::from(y), "reports": reports, "prestigeGain": number(prestige_gain) })
    }

    /// `avgTail`: the average of the last five match ratings.
    fn avg_tail(player: &Value) -> f64 {
        let trend = items(path(player, &["development", "trend"]));
        if trend.is_empty() {
            return 0.0;
        }
        let tail = &trend[trend.len().saturating_sub(5)..];
        tail.iter().fold(0.0, |a, b| a + num(b)) / jsv::min(5.0, trend.len() as f64)
    }

    /// `computeYouthAwards`: each award from its own age band; `null` with no winners.
    pub fn awards(academy: &Value) -> Value {
        let groups = split_by_age_group(academy);
        let group = |id: &str| groups.get(id).map(items).unwrap_or_default().to_vec();
        let played = |list: Vec<Value>| -> Vec<Value> {
            list.into_iter()
                .filter(|p| or(path(p, &["youthStats", "matches"]), 0.0) > 0.0)
                .collect()
        };
        let top_by = |list: Vec<Value>, scorer: &dyn Fn(&Value) -> f64| -> Value {
            let mut ranked = played(list);
            crate::js::sort(&mut ranked, |a, b| scorer(b) - scorer(a));
            let name = ranked.first().map_or(&jsv::UNDEFINED, |p| get(p, "name"));
            if truthy(name) {
                name.clone()
            } else {
                Value::Null
            }
        };
        let avg_rating = |p: &Value| or(path(p, &["youthStats", "avgRating"]), 0.0);
        let positional = |list: Vec<Value>, positions: &[&str]| {
            let filtered: Vec<Value> = played(list)
                .into_iter()
                .filter(|p| in_positions(p, positions))
                .collect();
            top_by(filtered, &avg_rating)
        };
        let potential = |p: &Value| {
            or(
                jsv::or_v(get(p, "dynamicPotential"), get(p, "potential")),
                0.0,
            )
        };
        let mut awards = Map::new();
        awards.insert("Best Prospect", top_by(group("U13"), &potential));
        awards.insert("Most Improved", top_by(group("U13"), &avg_tail));
        awards.insert(
            "Best Defender",
            positional(group("U15"), &DEFENCE_POSITIONS),
        );
        awards.insert(
            "Best Midfielder",
            positional(group("U15"), &MIDFIELD_POSITIONS),
        );
        awards.insert("Best Forward", positional(group("U15"), &ATTACK_POSITIONS));
        awards.insert("Academy Star", top_by(group("U17"), &avg_rating));
        awards.insert(
            "Academy Player of the Year",
            top_by(group("U19"), &avg_rating),
        );
        awards.insert(
            "First Team Ready Award",
            top_by(group("U21"), &|p| or(get(p, "skill"), 0.0)),
        );
        if awards.values().any(truthy) {
            Value::from(awards)
        } else {
            Value::Null
        }
    }

    /// `promotionCheck` (GDD #6): first-team readiness.
    pub fn promotion_check(player: &Value) -> Value {
        if num(get(player, "age")) < 17.0 {
            return json!({ "allowed": false, "reason": "Too young - players must reach the U17 age group (17+) for first-team promotion." });
        }
        if path(player, &["contract", "type"]) != "professional" {
            return json!({ "allowed": false, "reason": "Needs a professional contract first (Contracts screen)." });
        }
        if num(get(player, "skill")) < 45.0 {
            return json!({ "allowed": false, "reason": "Not first-team ready yet - develop him to 45+ rating." });
        }
        json!({ "allowed": true })
    }
}

/// Port of `youthSeasonRounds` (`src/logic/youth.js:20`).
pub fn youth_season_rounds(team_count: serde_json::Value) -> Result<serde_json::Value, String> {
    youth_season_rounds_impl(team_count.into()).map(serde_json::Value::from)
}

fn youth_season_rounds_impl(team_count: Value) -> Result<Value, String> {
    Ok(number(season_rounds(num(&team_count))))
}

/// Port of `splitAcademyByAgeGroup` (`src/logic/youth.js:59`).
pub fn split_academy_by_age_group(academy: serde_json::Value) -> Result<serde_json::Value, String> {
    split_academy_by_age_group_impl(academy.into()).map(serde_json::Value::from)
}

fn split_academy_by_age_group_impl(academy: Value) -> Result<Value, String> {
    Ok(Value::from(native::split_by_age_group(&academy)))
}

/// Port of `competitionForGroup` (`src/logic/youth.js:69`).
pub fn competition_for_group(group_id: serde_json::Value) -> Result<serde_json::Value, String> {
    competition_for_group_impl(group_id.into()).map(serde_json::Value::from)
}

fn competition_for_group_impl(group_id: Value) -> Result<Value, String> {
    Ok(native::competition_for_group(&group_id))
}

/// Port of `createYouthSeason` (`src/logic/youth.js:73`).
pub fn create_youth_season(
    club_name: serde_json::Value,
    region: serde_json::Value,
    player_club_id: Option<String>,
) -> Result<serde_json::Value, String> {
    create_youth_season_impl(club_name.into(), region.into(), player_club_id)
        .map(serde_json::Value::from)
}

fn create_youth_season_impl(
    club_name: Value,
    region: Value,
    player_club_id: Option<String>,
) -> Result<Value, String> {
    Ok(native::create_season(
        &club_name,
        &region,
        &player_club_id.unwrap_or_else(|| "player-club".into()),
    ))
}

/// Port of `playYouthRound` (`src/logic/youth.js:180`).
pub fn play_youth_round(
    academy: serde_json::Value,
    youth: serde_json::Value,
    week: serde_json::Value,
    club_name: serde_json::Value,
    youth_tactics: Option<serde_json::Value>,
    ai_strength_modifier: Option<f64>,
) -> Result<serde_json::Value, String> {
    play_youth_round_impl(
        academy.into(),
        youth.into(),
        week.into(),
        club_name.into(),
        youth_tactics.map(Value::from),
        ai_strength_modifier,
    )
    .map(serde_json::Value::from)
}

fn play_youth_round_impl(
    academy: Value,
    youth: Value,
    week: Value,
    club_name: Value,
    youth_tactics: Option<Value>,
    ai_strength_modifier: Option<f64>,
) -> Result<Value, String> {
    let _ = club_name;
    let tactics = youth_tactics
        .filter(|t| !is_undefined(t))
        .unwrap_or_else(|| json!({}));
    Ok(native::play_round(
        &academy,
        &youth,
        &week,
        &tactics,
        ai_strength_modifier.unwrap_or(0.0),
    ))
}

/// Port of `previewYouthFixture` (`src/logic/youth.js:300`).
pub fn preview_youth_fixture(
    group_id: serde_json::Value,
    academy: serde_json::Value,
    youth: serde_json::Value,
    week: serde_json::Value,
    youth_tactics: Option<serde_json::Value>,
    ai_strength_modifier: Option<f64>,
) -> Result<serde_json::Value, String> {
    preview_youth_fixture_impl(
        group_id.into(),
        academy.into(),
        youth.into(),
        week.into(),
        youth_tactics.map(Value::from),
        ai_strength_modifier,
    )
    .map(serde_json::Value::from)
}

fn preview_youth_fixture_impl(
    group_id: Value,
    academy: Value,
    youth: Value,
    week: Value,
    youth_tactics: Option<Value>,
    ai_strength_modifier: Option<f64>,
) -> Result<Value, String> {
    let tactics = youth_tactics
        .filter(|t| !is_undefined(t))
        .unwrap_or_else(|| json!({}));
    Ok(native::preview_fixture(
        &group_id,
        &academy,
        &youth,
        &week,
        &tactics,
        ai_strength_modifier.unwrap_or(0.0),
    ))
}

/// Port of `playYouthCups` (`src/logic/youth.js:344`).
pub fn play_youth_cups(
    academy: serde_json::Value,
    youth: serde_json::Value,
    week: serde_json::Value,
    club: serde_json::Value,
    ai_strength_modifier: Option<f64>,
) -> Result<serde_json::Value, String> {
    play_youth_cups_impl(
        academy.into(),
        youth.into(),
        week.into(),
        club.into(),
        ai_strength_modifier,
    )
    .map(serde_json::Value::from)
}

fn play_youth_cups_impl(
    academy: Value,
    youth: Value,
    week: Value,
    club: Value,
    ai_strength_modifier: Option<f64>,
) -> Result<Value, String> {
    Ok(native::play_cups(
        &academy,
        &youth,
        &week,
        &club,
        ai_strength_modifier.unwrap_or(0.0),
    ))
}

/// Port of `computeYouthAwards` (`src/logic/youth.js:396`).
pub fn compute_youth_awards(academy: serde_json::Value) -> Result<serde_json::Value, String> {
    compute_youth_awards_impl(academy.into()).map(serde_json::Value::from)
}

fn compute_youth_awards_impl(academy: Value) -> Result<Value, String> {
    Ok(native::awards(&academy))
}

/// Port of `promotionCheck` (`src/logic/youth.js:429`).
pub fn promotion_check(player: serde_json::Value) -> Result<serde_json::Value, String> {
    promotion_check_impl(player.into()).map(serde_json::Value::from)
}

fn promotion_check_impl(player: Value) -> Result<Value, String> {
    Ok(native::promotion_check(&player))
}

#[cfg(test)]
mod tests {
    use super::native::*;
    use jsv::json;

    #[test]
    fn academy_splits_into_age_bands() {
        let groups = split_by_age_group(&json!([{ "age": 13 }, { "age": 16 }, { "age": 25 }]));
        assert_eq!(
            groups.keys().collect::<Vec<_>>(),
            ["U13", "U15", "U17", "U19", "U21"]
        );
        assert_eq!(groups.get("U15").map(jsv::items).map(<[_]>::len), Some(1));
    }

    #[test]
    fn promotion_needs_age_contract_and_skill() {
        assert_eq!(
            promotion_check(&json!({ "age": 16 }))["allowed"],
            json!(false)
        );
        assert_eq!(
            promotion_check(
                &json!({ "age": 18, "contract": { "type": "professional" }, "skill": 50 })
            )["allowed"],
            json!(true)
        );
    }

    #[test]
    fn no_played_matches_means_no_awards() {
        assert_eq!(awards(&json!([{ "age": 13, "name": "A" }])), json!(null));
    }
}
