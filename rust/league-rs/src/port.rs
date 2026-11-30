//! The Rust port of `src/logic/league.js`: the four-tier AI pyramid (GDD #3, #33), AI squads and
//! their seasons, league tables, promotion and relegation, cups and continental football.

#![forbid(unsafe_code)]

use engine::constants::{CONTINENTAL, CUPS, FORMATIONS, LEAGUE_TIERS, PLAYING_STYLES};
use engine::r#match::native::match_engine::quick_simulate;
use engine::player::native::random_player;
use engine::rng::native::{chance, pick, rand_int, shuffle};
use jsv::{Value, get, items, json, num, number, same, spread, to_str, truthy};
use std::cmp::Ordering;

const TIER_TEAM_NAMES: [[&str; 18]; 4] = [
    [
        "Capital City",
        "Riverport FC",
        "Kings Athletic",
        "Northbridge",
        "Steelworks United",
        "Lakeside FC",
        "Victoria Park",
        "Grand Union",
        "Highfield FC",
        "Portside Rovers",
        "Imperial FC",
        "Saint Amber",
        "Westgate City",
        "Royal Oak",
        "Silverton FC",
        "Danemoor",
        "Eastcliff United",
        "Falcon Town",
    ],
    [
        "United FC",
        "City United",
        "Town Rovers",
        "Athletic Park",
        "Empire FC",
        "Westside FC",
        "North End",
        "Southside Albion",
        "Eastgate United",
        "Forest Green",
        "Coastal FC",
        "Riverside Ath",
        "Valley Rovers",
        "Summit City",
        "Metro FC",
        "Crown Rovers",
        "Apex United",
        "Harborview",
    ],
    [
        "Milltown FC",
        "Greyfriars",
        "Longford Athletic",
        "Bridgewater",
        "Copperfield",
        "Newhaven Town",
        "Oakwell Rangers",
        "Saltmarsh FC",
        "Denton County",
        "Fairview United",
        "Hollowbrook",
        "Wrenfield",
        "Marsh End",
        "Tanner Vale",
        "Quarry Lane",
        "Birchgrove",
        "Loxley Town",
        "Sable Park",
    ],
    [
        "Harbor Town",
        "Ironbridge FC",
        "Old Mill Athletic",
        "Redbrick County",
        "Canal Rovers",
        "Stonefield United",
        "Market Town",
        "Ashford Vale",
        "Borough Rangers",
        "Northgate FC",
        "Southport Borough",
        "Eastmoor Athletic",
        "Westhaven FC",
        "Foundry United",
        "Meadow Park",
        "Riverside Borough",
        "Kingswell Town",
        "Pitfield Colliery",
    ],
];

/// `TIER_STRENGTH`: (min, max) per tier.
const TIER_STRENGTH: [(f64, f64); 4] = [(74.0, 88.0), (62.0, 76.0), (52.0, 66.0), (42.0, 56.0)];
const AI_SQUAD_SIZE: usize = 16;

/// `CONTINENTAL_WEEKS`.
pub const CONTINENTAL_GROUP_WEEKS: [f64; 3] = [8.0, 11.0, 14.0];
pub const CONTINENTAL_KNOCKOUT_WEEKS: [f64; 4] = [22.0, 26.0, 30.0, 33.0];

fn keys_of(v: &Value) -> Vec<Value> {
    v.as_object()
        .map(|o| o.keys().map(Value::str).collect())
        .unwrap_or_default()
}

/// The tiers of `LEAGUE_TIERS` as (tier, relegated).
fn tiers() -> Vec<(f64, f64)> {
    items(&LEAGUE_TIERS)
        .iter()
        .map(|t| (num(get(t, "tier")), num(get(t, "relegated"))))
        .collect()
}

/// JS `a.localeCompare(b)` for team names: ICU root collation as it orders ASCII text
/// (whitespace, then punctuation, then digits, then letters case-insensitively; lower case
/// before upper case only to break ties).
fn locale_compare(a: &str, b: &str) -> Ordering {
    let key = |c: char| match c {
        c if c.is_whitespace() => (0, 0),
        c if c.is_ascii_digit() => (2, c as u32),
        c if c.is_alphabetic() => (3, c.to_lowercase().next().unwrap_or(c) as u32),
        c => (1, c as u32),
    };
    let primary = a.chars().map(key).cmp(b.chars().map(key));
    primary.then_with(|| {
        let case = |c: char| if c.is_uppercase() { 1 } else { 0 };
        a.chars().map(case).cmp(b.chars().map(case))
    })
}

/// Typed versions for the other engine crates.
pub mod native {
    use super::*;

    /// `createAiPlayer`: only what simulation and seasons need, so saves stay small.
    fn ai_player(id: Value, min_age: f64, max_age: f64, quality_bonus: f64) -> Value {
        let full = random_player(
            id,
            min_age,
            max_age,
            false,
            &json!({ "qualityBonus": number(quality_bonus) }),
        );
        let f = |k: &str| get(&full, k).clone();
        let p = |a: &str, k: &str| get(get(&full, a), k).clone();
        json!({
            "id": f("id"), "name": f("name"), "age": f("age"), "position": f("position"),
            "skill": f("skill"), "potential": f("potential"), "form": 50, "fitness": 100,
            "personality": { "versatility": p("personality", "versatility"), "consistency": p("personality", "consistency"), "discipline": p("personality", "discipline") },
            "hidden": { "injurySusceptibility": p("hidden", "injurySusceptibility"), "bigMatchMentality": p("hidden", "bigMatchMentality") }
        })
    }

    /// `aiPlayerId`.
    fn ai_player_id(club_name: &Value) -> Value {
        let mut slug = String::new();
        let mut in_space = false;
        for c in to_str(club_name).chars() {
            if c.is_whitespace() {
                if !in_space {
                    slug.push('-');
                }
                in_space = true;
            } else {
                slug.extend(c.to_lowercase());
                in_space = false;
            }
        }
        Value::from(format!(
            "ai-{slug}-{}",
            jsv::number_to_string(rand_int(1.0, 999_999_999.0))
        ))
    }

    /// `createAiSquad`.
    pub fn create_ai_squad(club_name: &Value, strength: f64) -> Vec<Value> {
        (0..AI_SQUAD_SIZE)
            .map(|_| ai_player(ai_player_id(club_name), 18.0, 33.0, strength - 60.0))
            .collect()
    }

    /// An AI squad topped up to its size (22-28, Phase E; drawn once and kept as
    /// `squadTarget`) with young players from the club's academy.
    pub fn top_up_ai_squad(club: &Value) -> Value {
        let (lo, hi) = engine::constants::rules::AI_SQUAD_SIZE_RANGE;
        let target = if truthy(get(club, "squadTarget")) {
            num(get(club, "squadTarget"))
        } else {
            rand_int(lo, hi)
        };
        let mut squad = items(get(club, "squad")).to_vec();
        let bonus = jsv::round(num(get(club, "academyQuality")) / 3.0) - 20.0;
        let base = num(get(club, "strength")) - 60.0;
        while (squad.len() as f64) < target {
            let quality = if squad.is_empty() {
                base
            } else {
                bonus.max(base - 6.0)
            };
            squad.push(ai_player(
                ai_player_id(get(club, "name")),
                17.0,
                30.0,
                quality,
            ));
        }
        let mut c = spread(club);
        c.insert("squadTarget", number(target));
        c.insert("squad", Value::from(squad));
        Value::from(c)
    }

    /// `aiSquadStrength`: the average of the best eleven, 50 for none.
    pub fn ai_squad_strength(squad: &Value) -> f64 {
        let list = items(squad);
        if list.is_empty() {
            return 50.0;
        }
        let mut sorted: Vec<&Value> = list.iter().collect();
        crate::js::sort(&mut sorted, |a, b| {
            num(get(b, "skill")) - num(get(a, "skill"))
        });
        let top: Vec<&Value> = sorted.into_iter().take(11).collect();
        jsv::round(top.iter().fold(0.0, |sum, p| sum + num(get(p, "skill"))) / top.len() as f64)
    }

    fn create_ai_club(name: &str, tier: f64) -> Value {
        let (min, max) = TIER_STRENGTH[(tier - 1.0) as usize];
        let target = rand_int(min, max);
        let name_v = Value::str(name);
        let squad = Value::from(create_ai_squad(&name_v, target));
        let strength = ai_squad_strength(&squad);
        let formation = pick(&keys_of(&FORMATIONS)).cloned().unwrap_or_default();
        let prestige = rand_int(
            jsv::max(5.0, 90.0 - tier * 20.0),
            jsv::min(95.0, 110.0 - tier * 20.0),
        );
        let academy = rand_int(20.0, 90.0);
        let profile = pick(&keys_of(&PLAYING_STYLES)).cloned().unwrap_or_default();
        let balance = rand_int(2.0, 40.0) * 500_000.0 * (5.0 - tier);
        let aggression = rand_int(1.0, 10.0);
        json!({
            "name": name_v, "tier": number(tier), "strength": number(strength), "squad": squad,
            "formation": formation, "prestige": number(prestige), "academyQuality": number(academy),
            "tacticalProfile": profile, "balance": number(balance), "aggression": number(aggression)
        })
    }

    /// `ensureAiSquads`: old saves stored AI clubs as a bare strength.
    pub fn ensure_ai_squads(ai_clubs: &Value) -> Vec<Value> {
        items(ai_clubs)
            .iter()
            .map(|club| {
                let has_squad = !items(get(club, "squad")).is_empty();
                if has_squad && truthy(get(club, "formation")) {
                    return club.clone();
                }
                let mut c = spread(club);
                let formation = if truthy(get(club, "formation")) {
                    get(club, "formation").clone()
                } else {
                    pick(&keys_of(&FORMATIONS)).cloned().unwrap_or_default()
                };
                c.insert("formation", formation);
                let squad = if has_squad {
                    get(club, "squad").clone()
                } else {
                    Value::from(create_ai_squad(
                        get(club, "name"),
                        num(get(club, "strength")),
                    ))
                };
                c.insert("squad", squad);
                Value::from(c)
            })
            .collect()
    }

    /// `progressAiClubs`: a season of ageing, development, retirement, regens and a little
    /// transfer churn up the tiers.
    pub fn progress_ai_clubs(ai_clubs: &Value) -> Vec<Value> {
        let mut clubs: Vec<Value> = items(ai_clubs)
            .iter()
            .map(|club| {
                let current = if items(get(club, "squad")).is_empty() {
                    create_ai_squad(get(club, "name"), num(get(club, "strength")))
                } else {
                    items(get(club, "squad")).to_vec()
                };
                let aged: Vec<Value> = current
                    .iter()
                    .map(|p| {
                        let age = num(get(p, "age")) + 1.0;
                        let mut skill = num(get(p, "skill"));
                        if age <= 23.0 {
                            skill = jsv::min(num(get(p, "potential")), skill + rand_int(1.0, 4.0));
                        } else if age <= 29.0 {
                            skill += rand_int(-1.0, 1.0);
                        } else {
                            skill -= rand_int(1.0, 3.0);
                        }
                        let mut np = spread(p);
                        np.insert("age", number(age));
                        np.insert("skill", number(jsv::max(30.0, jsv::min(95.0, skill))));
                        Value::from(np)
                    })
                    .collect();
                let mut squad: Vec<Value> = aged
                    .into_iter()
                    .filter(|p| {
                        let age = num(get(p, "age"));
                        !(age >= 34.0 && chance((age - 33.0) * 0.35))
                    })
                    .collect();
                let target = if truthy(get(club, "squadTarget")) {
                    num(get(club, "squadTarget")) as usize
                } else {
                    AI_SQUAD_SIZE
                };
                while squad.len() < target {
                    let bonus = jsv::round(num(get(club, "academyQuality")) / 3.0) - 20.0;
                    squad.push(ai_player(
                        ai_player_id(get(club, "name")),
                        17.0,
                        21.0,
                        bonus,
                    ));
                }
                let mut c = spread(club);
                c.insert("squad", Value::from(squad));
                Value::from(c)
            })
            .collect();
        // Transfer churn: a lower-tier club's best player swaps with a club one tier up.
        for s in 0..clubs.len() {
            let seller_tier = num(get(&clubs[s], "tier"));
            if seller_tier == 1.0 || !chance(0.2) {
                continue;
            }
            let buyers: Vec<usize> = (0..clubs.len())
                .filter(|&i| num(get(&clubs[i], "tier")) == seller_tier - 1.0)
                .collect();
            let Some(&b) = pick(&buyers) else { continue };
            let skill = |c: &Value, i: usize| num(get(&items(get(c, "squad"))[i], "skill"));
            let seller_squad = items(get(&clubs[s], "squad")).len();
            let buyer_squad = items(get(&clubs[b], "squad")).len();
            let star = (0..seller_squad).fold(0, |best, i| {
                if skill(&clubs[s], i) > skill(&clubs[s], best) {
                    i
                } else {
                    best
                }
            });
            let weak = (0..buyer_squad).fold(0, |worst, i| {
                if skill(&clubs[b], i) < skill(&clubs[b], worst) {
                    i
                } else {
                    worst
                }
            });
            if skill(&clubs[s], star) <= skill(&clubs[b], weak) {
                continue;
            }
            let star_p = clubs[s]["squad"][star].clone();
            let weak_p = clubs[b]["squad"][weak].clone();
            clubs[s]["squad"][star] = weak_p;
            clubs[b]["squad"][weak] = star_p;
        }
        clubs
            .into_iter()
            .map(|club| {
                let strength = ai_squad_strength(get(&club, "squad"));
                let mut c = spread(&club);
                c.insert("strength", number(strength));
                Value::from(c)
            })
            .collect()
    }

    /// `createPyramid` (GDD #3, #33): 18 clubs per tier, one slot left for the player.
    pub fn create_pyramid(player_tier: f64) -> Vec<Value> {
        let mut ai_clubs = Vec::new();
        for (tier, _) in tiers() {
            let names = &TIER_TEAM_NAMES[(tier - 1.0) as usize];
            let count = if tier == player_tier { 17 } else { names.len() };
            for name in &names[..count] {
                ai_clubs.push(create_ai_club(name, tier));
            }
        }
        ai_clubs
    }

    /// `teamsForTier`.
    pub fn teams_for_tier(
        ai_clubs: &Value,
        tier: &Value,
        player_club_name: &Value,
        player_tier: &Value,
    ) -> Vec<Value> {
        let names = items(ai_clubs)
            .iter()
            .filter(|c| same(get(c, "tier"), tier))
            .map(|c| get(c, "name").clone());
        let mut out = Vec::new();
        if same(tier, player_tier) {
            out.push(player_club_name.clone());
        }
        out.extend(names);
        out
    }

    /// `clubStrength`.
    pub fn club_strength(ai_clubs: &Value, name: &Value, fallback: f64) -> Value {
        match items(ai_clubs).iter().find(|c| same(get(c, "name"), name)) {
            Some(c) => get(c, "strength").clone(),
            None => number(fallback),
        }
    }

    /// `pairingsForRound`: a deterministic round robin, home and away swapped in the second leg.
    pub fn pairings_for_round(teams: &Value, round: f64) -> Vec<Value> {
        let list = items(teams);
        let n = list.len();
        let mut rotating: Vec<Value> = list.to_vec();
        let fixed = if rotating.is_empty() {
            jsv::undefined()
        } else {
            rotating.remove(0)
        };
        let r = round % (n as f64 - 1.0);
        let mut i = 0.0;
        while i < r {
            if let Some(last) = rotating.pop() {
                rotating.insert(0, last);
            } else {
                rotating.insert(0, jsv::undefined());
            }
            i += 1.0;
        }
        let at = |v: &Vec<Value>, i: usize| v.get(i).cloned().unwrap_or_else(jsv::undefined);
        let mut matches = vec![(fixed, at(&rotating, 0))];
        let mut i = 1;
        while (i as f64) < n as f64 / 2.0 {
            matches.push((at(&rotating, i), at(&rotating, n - 1 - i)));
            i += 1;
        }
        let second_leg = round >= n as f64 - 1.0;
        matches
            .into_iter()
            .map(|(home, away)| {
                if second_leg {
                    json!({ "home": away, "away": home })
                } else {
                    json!({ "home": home, "away": away })
                }
            })
            .collect()
    }

    /// `emptyTable`.
    pub fn empty_table(teams: &Value) -> Vec<Value> {
        items(teams).iter().map(|name| json!({ "name": name, "played": 0, "won": 0, "drawn": 0, "lost": 0, "gf": 0, "ga": 0, "points": 0 })).collect()
    }

    fn bump(row: &mut Value, key: &'static str, by: f64) {
        let n = num(get(row, key)) + by;
        jsv::set(row, key, number(n));
    }

    /// `applyResult`: updates both rows in place.
    pub fn apply_result(
        table: &mut [Value],
        home: &Value,
        away: &Value,
        home_goals: f64,
        away_goals: f64,
    ) {
        let h = table.iter().position(|r| same(get(r, "name"), home));
        let a = table.iter().position(|r| same(get(r, "name"), away));
        let (Some(h), Some(a)) = (h, a) else { return };
        bump(&mut table[h], "played", 1.0);
        bump(&mut table[a], "played", 1.0);
        bump(&mut table[h], "gf", home_goals);
        bump(&mut table[h], "ga", away_goals);
        bump(&mut table[a], "gf", away_goals);
        bump(&mut table[a], "ga", home_goals);
        if home_goals > away_goals {
            bump(&mut table[h], "won", 1.0);
            bump(&mut table[a], "lost", 1.0);
            bump(&mut table[h], "points", 3.0);
        } else if home_goals < away_goals {
            bump(&mut table[a], "won", 1.0);
            bump(&mut table[h], "lost", 1.0);
            bump(&mut table[a], "points", 3.0);
        } else {
            bump(&mut table[h], "drawn", 1.0);
            bump(&mut table[a], "drawn", 1.0);
            bump(&mut table[h], "points", 1.0);
            bump(&mut table[a], "points", 1.0);
        }
    }

    /// `sortTable`: points, goal difference, goals scored, then name.
    pub fn sort_table(table: &Value) -> Vec<Value> {
        let mut rows: Vec<Value> = items(table).to_vec();
        crate::js::sort(&mut rows, |a, b| {
            let n = |r: &Value, k: &str| num(get(r, k));
            let diff = [
                n(b, "points") - n(a, "points"),
                (n(b, "gf") - n(b, "ga")) - (n(a, "gf") - n(a, "ga")),
                n(b, "gf") - n(a, "gf"),
            ];
            diff.into_iter()
                .find(|d| *d != 0.0 && !d.is_nan())
                .unwrap_or_else(|| {
                    match locale_compare(&to_str(get(a, "name")), &to_str(get(b, "name"))) {
                        Ordering::Less => -1.0,
                        Ordering::Equal => 0.0,
                        Ordering::Greater => 1.0,
                    }
                })
        });
        rows
    }

    /// `simulateOtherTiers`: one round in every tier but the player's.
    pub fn simulate_other_tiers(world: &Value, week: f64) -> Value {
        if week > 34.0 {
            return world.clone();
        }
        let mut tables = spread(get(world, "leagueTables"));
        let ai_clubs = get(world, "aiClubs");
        for (tier, _) in tiers() {
            if same(&number(tier), get(world, "playerTier")) {
                continue;
            }
            let teams = Value::from(teams_for_tier(
                ai_clubs,
                &number(tier),
                &Value::Null,
                &number(-1.0),
            ));
            let key = jsv::number_to_string(tier);
            let existing = tables.get(&key).filter(|t| truthy(t));
            let mut table: Vec<Value> = match existing {
                Some(t) => items(t).iter().map(|r| Value::from(spread(r))).collect(),
                None => empty_table(&teams),
            };
            for m in pairings_for_round(&teams, week - 1.0) {
                let (home, away) = (get(&m, "home"), get(&m, "away"));
                let (hg, ag) = quick_simulate(
                    num(&club_strength(ai_clubs, home, 60.0)),
                    num(&club_strength(ai_clubs, away, 60.0)),
                );
                apply_result(&mut table, home, away, hg, ag);
            }
            jsv::put(&mut tables, key, Value::from(table));
        }
        let mut w = spread(world);
        w.insert("leagueTables", Value::from(tables));
        Value::from(w)
    }

    /// `tableFromSchedule`.
    pub fn table_from_schedule(schedule: &Value, teams: &Value) -> Vec<Value> {
        let mut table = empty_table(teams);
        for week in items(schedule) {
            for m in items(get(week, "matches")) {
                if truthy(get(m, "played")) {
                    apply_result(
                        &mut table,
                        get(m, "home"),
                        get(m, "away"),
                        num(get(m, "homeGoals")),
                        num(get(m, "awayGoals")),
                    );
                }
            }
        }
        table
    }

    /// `leaguePrizeMoney`.
    pub fn league_prize_money(tier: f64, position: f64) -> f64 {
        let config = items(&LEAGUE_TIERS)
            .get((tier - 1.0) as usize)
            .unwrap_or(&Value::Null);
        jsv::max(
            0.0,
            num(get(config, "prizeBase")) - (position - 1.0) * num(get(config, "prizeStep")),
        )
    }

    /// `processPromotionRelegation` (GDD #3): moves clubs between tiers at season end.
    pub fn promotion_relegation(
        world: &Value,
        player_table: &Value,
        player_club_name: &Value,
    ) -> Value {
        let player_tier = get(world, "playerTier");
        let mut finals = spread(get(world, "leagueTables"));
        jsv::put(&mut finals, to_str(player_tier), player_table.clone());
        let sorted = |tier: f64| {
            sort_table(
                finals
                    .get(&jsv::number_to_string(tier))
                    .filter(|t| truthy(t))
                    .unwrap_or(&json!([])),
            )
        };
        let sorted_tables: Vec<(f64, Vec<Value>)> =
            tiers().iter().map(|(t, _)| (*t, sorted(*t))).collect();
        let table_of = |tier: f64| {
            sorted_tables
                .iter()
                .find(|(t, _)| *t == tier)
                .map(|(_, rows)| rows.as_slice())
                .unwrap_or_default()
        };
        let mut moves: Vec<(Value, f64, f64)> = Vec::new();
        for (tier, relegated) in tiers() {
            let rows = table_of(tier);
            if tier < 4.0 && relegated > 0.0 {
                let from = rows.len().saturating_sub(relegated as usize);
                for row in &rows[from..] {
                    moves.push((get(row, "name").clone(), tier, tier + 1.0));
                }
            }
            if tier > 1.0 {
                for row in rows.iter().take(3) {
                    moves.push((get(row, "name").clone(), tier, tier - 1.0));
                }
            }
        }
        let find_move = |name: &Value| moves.iter().find(|(n, _, _)| same(n, name));
        let mut ai_clubs: Vec<Value> = items(get(world, "aiClubs"))
            .iter()
            .map(|club| match find_move(get(club, "name")) {
                Some((_, _, to)) => {
                    let mut c = spread(club);
                    c.insert("tier", number(*to));
                    Value::from(c)
                }
                None => club.clone(),
            })
            .collect();
        let player_move = find_move(player_club_name);
        let pt = num(player_tier);
        let player_rows = table_of(pt);
        let position = player_rows
            .iter()
            .position(|r| same(get(r, "name"), player_club_name))
            .map_or(0.0, |i| i as f64 + 1.0);
        let new_tier = player_move.map_or(pt, |(_, _, to)| *to);
        // Keep every tier at 18: when the player moved, an AI club swaps the other way.
        if let Some((_, from, to)) = player_move {
            let mut candidates: Vec<usize> = (0..ai_clubs.len())
                .filter(|&i| num(get(&ai_clubs[i], "tier")) == new_tier)
                .collect();
            if candidates.len() >= 18 {
                crate::js::sort(&mut candidates, |a, b| {
                    num(get(&ai_clubs[*a], "strength")) - num(get(&ai_clubs[*b], "strength"))
                });
                let bumped = if to < from {
                    candidates[0]
                } else {
                    candidates[candidates.len() - 1]
                };
                jsv::set(&mut ai_clubs[bumped], "tier", player_tier.clone());
            }
        }
        let flag = |up: bool| match player_move {
            Some((_, from, to)) => Value::Bool(if up { to < from } else { to > from }),
            None => jsv::undefined(),
        };
        let champions = table_of(1.0)
            .first()
            .map_or_else(jsv::undefined, |r| get(r, "name").clone());
        json!({
            "aiClubs": ai_clubs, "newPlayerTier": number(new_tier), "playerPosition": number(position),
            "promoted": flag(true), "relegated": flag(false), "champions": champions,
            "playerChampion": position == 1.0
        })
    }

    /// `createCup`.
    pub fn create_cup(
        cup_id: &Value,
        world: &Value,
        player_club_name: &Value,
        player_club_id: &str,
    ) -> Value {
        let config = cup_id
            .as_str()
            .and_then(|c| CUPS.get(c))
            .unwrap_or(&Value::Null);
        let names: Vec<Value> = items(get(world, "aiClubs"))
            .iter()
            .map(|c| get(c, "name").clone())
            .collect();
        let entrants = shuffle(&names);
        let size = if cup_id == "nationalCup" { 32 } else { 16 };
        let mut field = vec![player_club_name.clone()];
        field.extend(entrants.into_iter().take(size - 1));
        let alive = shuffle(&field);
        json!({
            "id": cup_id, "name": get(config, "name"), "playerClubId": player_club_id,
            "playerClubName": player_club_name, "roundIndex": 0, "alive": alive,
            "playerAlive": true, "playerResults": [], "winner": null
        })
    }

    /// `createSuperCup`: league winner against cup winner, unless they are the same club.
    pub fn create_super_cup(
        league_winner: &Value,
        cup_winner: &Value,
        player_club_name: &Value,
        player_club_id: &str,
    ) -> Value {
        if !truthy(league_winner) || !truthy(cup_winner) || same(league_winner, cup_winner) {
            return Value::Null;
        }
        let field = shuffle(&[league_winner.clone(), cup_winner.clone()]);
        let player_alive = field.iter().any(|f| same(f, player_club_name));
        json!({
            "id": "superCup", "name": get(get(&CUPS, "superCup"), "name"), "playerClubId": player_club_id,
            "playerClubName": player_club_name, "roundIndex": 0, "alive": field,
            "playerAlive": player_alive, "playerResults": [], "winner": null
        })
    }

    fn identity_name(cup: &Value, name: &Value, id: &Value) -> Value {
        if same(get(cup, "playerClubId"), id) && truthy(get(cup, "playerClubName")) {
            get(cup, "playerClubName").clone()
        } else {
            name.clone()
        }
    }

    /// `playerCupTie`: the player's next tie, if still in the cup.
    pub fn player_cup_tie(cup: &Value, player_club_name: &Value, player_club_id: &str) -> Value {
        let identity = identity_name(cup, player_club_name, &Value::str(player_club_id));
        let alive = items(get(cup, "alive"));
        if !truthy(cup)
            || truthy(get(cup, "winner"))
            || !truthy(get(cup, "playerAlive"))
            || !alive.iter().any(|a| same(a, &identity))
        {
            return Value::Null;
        }
        let mut i = 0;
        while i < alive.len() {
            let home = &alive[i];
            let away = alive.get(i + 1).unwrap_or(&jsv::UNDEFINED);
            i += 2;
            if !truthy(away) {
                continue;
            }
            if same(home, &identity) || same(away, &identity) {
                let round_index = get(cup, "roundIndex");
                let rounds = get(cup, "id")
                    .as_str()
                    .and_then(|c| CUPS.get(c))
                    .map_or(&jsv::UNDEFINED, |c| get(c, "rounds"));
                let round = (num(round_index) >= 0.0)
                    .then(|| items(rounds).get(num(round_index) as usize))
                    .flatten();
                let round_name = round
                    .filter(|r| truthy(r))
                    .cloned()
                    .unwrap_or_else(|| json!("Cup Tie"));
                let is_home = same(home, &identity);
                return json!({
                    "cupId": get(cup, "id"), "cupName": get(cup, "name"), "roundIndex": round_index,
                    "roundName": round_name, "home": is_home, "opponent": if is_home { away } else { home },
                    "matchDay": 6
                });
            }
        }
        Value::Null
    }

    /// `cupRoundThisWeek`: the cups with a round this week.
    pub fn cup_round_this_week(week: &Value) -> Vec<Value> {
        let mut due = Vec::new();
        for (cup_id, config) in CUPS.as_object().into_iter().flat_map(|o| o.iter()) {
            if let Some(index) = items(get(config, "weeks"))
                .iter()
                .position(|w| same(w, week))
            {
                due.push(json!({ "cupId": cup_id, "roundIndex": index }));
            }
        }
        due
    }

    /// `simulateCupRound`: a full round; the player's tie comes from `simulate_player_tie`
    /// (opponent, at home) with the full match engine.
    pub fn simulate_cup_round(
        cup: &Value,
        world: &Value,
        player_club: &Value,
        mut simulate_player_tie: impl FnMut(&Value, bool) -> Result<Value, String>,
    ) -> Result<Value, String> {
        let config = get(&CUPS, get(cup, "id").as_str().unwrap_or_default());
        let rounds = items(get(config, "rounds"));
        let round_index = num(get(cup, "roundIndex"));
        if truthy(get(cup, "winner")) || round_index >= rounds.len() as f64 {
            return Ok(json!({ "cup": cup, "playerTie": null, "prize": 0 }));
        }
        let round_name = rounds
            .get(round_index as usize)
            .cloned()
            .unwrap_or_else(jsv::undefined);
        let prize = items(get(config, "prize"))
            .get(round_index as usize)
            .map_or(f64::NAN, num);
        let alive = items(get(cup, "alive"));
        let mut winners: Vec<Value> = Vec::new();
        let mut player_tie = Value::Null;
        let mut earned = 0.0;
        let identity = identity_name(cup, get(player_club, "name"), get(player_club, "id"));
        let player_name = get(player_club, "name");
        let ai_clubs = get(world, "aiClubs");
        let mut i = 0;
        while i < alive.len() {
            let home = &alive[i];
            let away = alive.get(i + 1).unwrap_or(&jsv::UNDEFINED);
            i += 2;
            if !truthy(away) {
                winners.push(home.clone());
                continue;
            }
            if same(home, &identity) || same(away, &identity) {
                let is_home = same(home, &identity);
                let opponent = if is_home { away } else { home };
                let result = simulate_player_tie(opponent, is_home)?;
                let (hg, ag) = (
                    num(get(&result, "homeGoals")),
                    num(get(&result, "awayGoals")),
                );
                let mut won = if is_home { hg > ag } else { ag > hg };
                if hg == ag {
                    won = chance(0.5); // penalties
                }
                winners.push(if won {
                    player_name.clone()
                } else {
                    opponent.clone()
                });
                if won {
                    earned += prize;
                }
                let score = format!(
                    "{} - {}",
                    to_str(get(&result, "homeGoals")),
                    to_str(get(&result, "awayGoals"))
                );
                player_tie = json!({ "round": round_name, "opponent": opponent, "home": is_home, "score": score, "won": won, "penalties": hg == ag });
            } else {
                let (hg, ag) = quick_simulate(
                    num(&club_strength(ai_clubs, home, 60.0)),
                    num(&club_strength(ai_clubs, away, 60.0)),
                );
                let mut winner = if hg >= ag { home } else { away };
                if hg == ag {
                    winner = if chance(0.5) { home } else { away };
                }
                winners.push(winner.clone());
            }
        }
        let mut next = spread(cup);
        let club_id = jsv::or_v(
            get(player_club, "id"),
            jsv::or_v(get(cup, "playerClubId"), &json!("player-club")),
        )
        .clone();
        next.insert("playerClubId", club_id);
        next.insert("playerClubName", player_name.clone());
        next.insert("roundIndex", number(round_index + 1.0));
        let player_alive = winners.iter().any(|w| same(w, player_name));
        let winner = if winners.len() == 1 {
            winners[0].clone()
        } else {
            Value::Null
        };
        next.insert("alive", Value::from(winners));
        next.insert("playerAlive", Value::Bool(player_alive));
        let results = if player_tie.is_null() {
            get(cup, "playerResults").clone()
        } else {
            let mut r = items(get(cup, "playerResults")).to_vec();
            r.push(player_tie.clone());
            Value::from(r)
        };
        next.insert("playerResults", results);
        next.insert("winner", winner);
        Ok(
            json!({ "cup": Value::from(next), "playerTie": player_tie, "prize": number(earned), "roundName": round_name }),
        )
    }

    /// `continentalQualification`.
    pub fn continental_qualification(position: &Value) -> Value {
        let p = num(position);
        if same(position, &number(1.0)) {
            json!("champions")
        } else if p <= 3.0 {
            json!("europa")
        } else if p <= 5.0 {
            json!("conference")
        } else {
            Value::Null
        }
    }

    /// `createContinentalCampaign`.
    pub fn create_continental_campaign(competition_id: &Value) -> Value {
        let config = competition_id
            .as_str()
            .and_then(|c| CONTINENTAL.get(c))
            .unwrap_or(&Value::Null);
        json!({
            "id": competition_id, "name": get(config, "name"), "prize": get(config, "prize"),
            "stage": "group", "groupResults": [], "knockoutResults": [], "eliminated": false, "winner": false
        })
    }

    /// `simulateContinentalWeek`: a group game or knockout tie when one is due this week.
    pub fn continental_week(
        campaign: &Value,
        week: &Value,
        player_strength: f64,
        ai_modifier: f64,
    ) -> Value {
        let idle = || json!({ "campaign": campaign, "event": null });
        if !truthy(campaign)
            || truthy(get(campaign, "eliminated"))
            || truthy(get(campaign, "winner"))
        {
            return idle();
        }
        let w = jsv::as_num(week);
        let in_weeks = |weeks: &[f64]| w.is_some_and(|w| weeks.contains(&w));
        let score_of = |h: f64, a: f64| {
            format!(
                "{} - {}",
                jsv::number_to_string(h),
                jsv::number_to_string(a)
            )
        };
        let stage = get(campaign, "stage");
        if stage == "group" && in_weeks(&CONTINENTAL_GROUP_WEEKS) {
            let opponent = jsv::max(1.0, jsv::min(99.0, rand_int(68.0, 90.0) + ai_modifier));
            let (hg, ag) = quick_simulate(player_strength, opponent);
            let won = hg > ag;
            let mut results = items(get(campaign, "groupResults")).to_vec();
            results.push(json!({ "won": won, "score": score_of(hg, ag) }));
            let mut stage = stage.clone();
            let mut eliminated = false;
            if results.len() >= 3 {
                let wins = results
                    .iter()
                    .filter(|r| get(r, "won") == &Value::Bool(true))
                    .count();
                if wins >= 2 {
                    stage = json!("knockout");
                } else {
                    eliminated = true;
                }
            }
            let advanced = stage == "knockout";
            let mut c = spread(campaign);
            c.insert("groupResults", Value::from(results));
            c.insert("stage", stage);
            c.insert("eliminated", Value::Bool(eliminated));
            let event = json!({ "type": "group", "score": score_of(hg, ag), "won": won, "advanced": advanced, "eliminated": eliminated });
            return json!({ "campaign": Value::from(c), "event": event });
        }
        if stage == "knockout" && in_weeks(&CONTINENTAL_KNOCKOUT_WEEKS) {
            let opponent = jsv::max(1.0, jsv::min(99.0, rand_int(72.0, 92.0) + ai_modifier));
            let (hg, ag) = quick_simulate(player_strength, opponent);
            let mut won = hg > ag;
            if hg == ag {
                won = chance(0.5);
            }
            let mut results = items(get(campaign, "knockoutResults")).to_vec();
            results.push(json!({ "won": won, "score": score_of(hg, ag) }));
            let is_final = results.len() >= 4;
            let round = ["Round of 16", "Quarter-Final", "Semi-Final", "Final"]
                .get(results.len() - 1)
                .map_or_else(jsv::undefined, |r| Value::str(r));
            let mut c = spread(campaign);
            c.insert("knockoutResults", Value::from(results));
            c.insert("eliminated", Value::Bool(!won));
            c.insert("winner", Value::Bool(won && is_final));
            let event = json!({ "type": "knockout", "round": round, "score": score_of(hg, ag), "won": won, "isFinal": is_final });
            return json!({ "campaign": Value::from(c), "event": event });
        }
        idle()
    }
}

/// Port of `createAiSquad` (`src/logic/league.js:55`).
pub fn create_ai_squad(
    club_name: serde_json::Value,
    strength: serde_json::Value,
) -> Result<serde_json::Value, String> {
    create_ai_squad_impl(club_name.into(), strength.into()).map(serde_json::Value::from)
}

fn create_ai_squad_impl(club_name: Value, strength: Value) -> Result<Value, String> {
    Ok(Value::from(native::create_ai_squad(
        &club_name,
        num(&strength),
    )))
}

/// Port of `aiSquadStrength` (`src/logic/league.js:61`).
pub fn ai_squad_strength(squad: serde_json::Value) -> Result<serde_json::Value, String> {
    ai_squad_strength_impl(squad.into()).map(serde_json::Value::from)
}

fn ai_squad_strength_impl(squad: Value) -> Result<Value, String> {
    Ok(number(native::ai_squad_strength(&squad)))
}

/// Port of `ensureAiSquads` (`src/logic/league.js:86`).
pub fn ensure_ai_squads(ai_clubs: serde_json::Value) -> Result<serde_json::Value, String> {
    ensure_ai_squads_impl(ai_clubs.into()).map(serde_json::Value::from)
}

fn ensure_ai_squads_impl(ai_clubs: Value) -> Result<Value, String> {
    Ok(Value::from(native::ensure_ai_squads(&ai_clubs)))
}

/// Port of `progressAiClubs` (`src/logic/league.js:100`).
pub fn progress_ai_clubs(ai_clubs: serde_json::Value) -> Result<serde_json::Value, String> {
    progress_ai_clubs_impl(ai_clubs.into()).map(serde_json::Value::from)
}

fn progress_ai_clubs_impl(ai_clubs: Value) -> Result<Value, String> {
    Ok(Value::from(native::progress_ai_clubs(&ai_clubs)))
}

/// Port of `createPyramid` (`src/logic/league.js:139`).
pub fn create_pyramid(
    player_club_name: serde_json::Value,
    player_tier: serde_json::Value,
) -> Result<serde_json::Value, String> {
    create_pyramid_impl(player_club_name.into(), player_tier.into()).map(serde_json::Value::from)
}

fn create_pyramid_impl(player_club_name: Value, player_tier: Value) -> Result<Value, String> {
    let _ = player_club_name;
    Ok(Value::from(native::create_pyramid(num(&player_tier))))
}

/// Port of `teamsForTier` (`src/logic/league.js:149`).
pub fn teams_for_tier(
    ai_clubs: serde_json::Value,
    tier: serde_json::Value,
    player_club_name: serde_json::Value,
    player_tier: serde_json::Value,
) -> Result<serde_json::Value, String> {
    teams_for_tier_impl(
        ai_clubs.into(),
        tier.into(),
        player_club_name.into(),
        player_tier.into(),
    )
    .map(serde_json::Value::from)
}

fn teams_for_tier_impl(
    ai_clubs: Value,
    tier: Value,
    player_club_name: Value,
    player_tier: Value,
) -> Result<Value, String> {
    Ok(Value::from(native::teams_for_tier(
        &ai_clubs,
        &tier,
        &player_club_name,
        &player_tier,
    )))
}

/// Port of `clubStrength` (`src/logic/league.js:155`).
pub fn club_strength(
    ai_clubs: serde_json::Value,
    name: serde_json::Value,
    fallback: Option<f64>,
) -> Result<serde_json::Value, String> {
    club_strength_impl(ai_clubs.into(), name.into(), fallback).map(serde_json::Value::from)
}

fn club_strength_impl(
    ai_clubs: Value,
    name: Value,
    fallback: Option<f64>,
) -> Result<Value, String> {
    Ok(native::club_strength(
        &ai_clubs,
        &name,
        fallback.unwrap_or(60.0),
    ))
}

/// Port of `pairingsForRound` (`src/logic/league.js:161`).
pub fn pairings_for_round(
    teams: serde_json::Value,
    round: serde_json::Value,
) -> Result<serde_json::Value, String> {
    pairings_for_round_impl(teams.into(), round.into()).map(serde_json::Value::from)
}

fn pairings_for_round_impl(teams: Value, round: Value) -> Result<Value, String> {
    Ok(Value::from(native::pairings_for_round(&teams, num(&round))))
}

/// Port of `emptyTable` (`src/logic/league.js:175`).
pub fn empty_table(teams: serde_json::Value) -> Result<serde_json::Value, String> {
    empty_table_impl(teams.into()).map(serde_json::Value::from)
}

fn empty_table_impl(teams: Value) -> Result<Value, String> {
    Ok(Value::from(native::empty_table(&teams)))
}

/// Port of `applyResult` (`src/logic/league.js:179`): changes `table` in place, returns nothing.
pub fn apply_result(
    table: serde_json::Value,
    home: serde_json::Value,
    away: serde_json::Value,
    home_goals: serde_json::Value,
    away_goals: serde_json::Value,
) -> Result<serde_json::Value, String> {
    apply_result_impl(
        table.into(),
        home.into(),
        away.into(),
        home_goals.into(),
        away_goals.into(),
    )
    .map(serde_json::Value::from)
}

fn apply_result_impl(
    table: Value,
    home: Value,
    away: Value,
    home_goals: Value,
    away_goals: Value,
) -> Result<Value, String> {
    let mut rows = items(&table).to_vec();
    native::apply_result(&mut rows, &home, &away, num(&home_goals), num(&away_goals));
    Ok(jsv::undefined())
}

/// Port of `sortTable` (`src/logic/league.js:191`).
pub fn sort_table(table: serde_json::Value) -> Result<serde_json::Value, String> {
    sort_table_impl(table.into()).map(serde_json::Value::from)
}

fn sort_table_impl(table: Value) -> Result<Value, String> {
    Ok(Value::from(native::sort_table(&table)))
}

/// Port of `simulateOtherTiers` (`src/logic/league.js:198`).
pub fn simulate_other_tiers(
    world: serde_json::Value,
    week: serde_json::Value,
) -> Result<serde_json::Value, String> {
    simulate_other_tiers_impl(world.into(), week.into()).map(serde_json::Value::from)
}

fn simulate_other_tiers_impl(world: Value, week: Value) -> Result<Value, String> {
    Ok(native::simulate_other_tiers(&world, num(&week)))
}

/// Port of `tableFromSchedule` (`src/logic/league.js:217`).
pub fn table_from_schedule(
    schedule: serde_json::Value,
    teams: serde_json::Value,
) -> Result<serde_json::Value, String> {
    table_from_schedule_impl(schedule.into(), teams.into()).map(serde_json::Value::from)
}

fn table_from_schedule_impl(schedule: Value, teams: Value) -> Result<Value, String> {
    Ok(Value::from(native::table_from_schedule(&schedule, &teams)))
}

/// Port of `leaguePrizeMoney` (`src/logic/league.js:227`).
pub fn league_prize_money(
    tier: serde_json::Value,
    position: serde_json::Value,
) -> Result<serde_json::Value, String> {
    league_prize_money_impl(tier.into(), position.into()).map(serde_json::Value::from)
}

fn league_prize_money_impl(tier: Value, position: Value) -> Result<Value, String> {
    Ok(number(native::league_prize_money(
        num(&tier),
        num(&position),
    )))
}

/// Port of `processPromotionRelegation` (`src/logic/league.js:233`).
pub fn process_promotion_relegation(
    world: serde_json::Value,
    player_table: serde_json::Value,
    player_club_name: serde_json::Value,
) -> Result<serde_json::Value, String> {
    process_promotion_relegation_impl(world.into(), player_table.into(), player_club_name.into())
        .map(serde_json::Value::from)
}

fn process_promotion_relegation_impl(
    world: Value,
    player_table: Value,
    player_club_name: Value,
) -> Result<Value, String> {
    Ok(native::promotion_relegation(
        &world,
        &player_table,
        &player_club_name,
    ))
}

/// Port of `createCup` (`src/logic/league.js:282`).
pub fn create_cup(
    cup_id: serde_json::Value,
    world: serde_json::Value,
    player_club_name: serde_json::Value,
    player_club_id: Option<String>,
) -> Result<serde_json::Value, String> {
    create_cup_impl(
        cup_id.into(),
        world.into(),
        player_club_name.into(),
        player_club_id,
    )
    .map(serde_json::Value::from)
}

fn create_cup_impl(
    cup_id: Value,
    world: Value,
    player_club_name: Value,
    player_club_id: Option<String>,
) -> Result<Value, String> {
    let id = player_club_id.unwrap_or_else(|| "player-club".into());
    Ok(native::create_cup(&cup_id, &world, &player_club_name, &id))
}

/// Port of `createSuperCup` (`src/logic/league.js:300`).
pub fn create_super_cup(
    league_winner: serde_json::Value,
    cup_winner: serde_json::Value,
    world: serde_json::Value,
    player_club_name: serde_json::Value,
    player_club_id: Option<String>,
) -> Result<serde_json::Value, String> {
    create_super_cup_impl(
        league_winner.into(),
        cup_winner.into(),
        world.into(),
        player_club_name.into(),
        player_club_id,
    )
    .map(serde_json::Value::from)
}

fn create_super_cup_impl(
    league_winner: Value,
    cup_winner: Value,
    world: Value,
    player_club_name: Value,
    player_club_id: Option<String>,
) -> Result<Value, String> {
    let _ = world;
    let id = player_club_id.unwrap_or_else(|| "player-club".into());
    Ok(native::create_super_cup(
        &league_winner,
        &cup_winner,
        &player_club_name,
        &id,
    ))
}

/// Port of `playerCupTie` (`src/logic/league.js:316`).
pub fn player_cup_tie(
    cup: serde_json::Value,
    player_club_name: serde_json::Value,
    player_club_id: Option<String>,
) -> Result<serde_json::Value, String> {
    player_cup_tie_impl(cup.into(), player_club_name.into(), player_club_id)
        .map(serde_json::Value::from)
}

fn player_cup_tie_impl(
    cup: Value,
    player_club_name: Value,
    player_club_id: Option<String>,
) -> Result<Value, String> {
    let id = player_club_id.unwrap_or_else(|| "player-club".into());
    Ok(native::player_cup_tie(&cup, &player_club_name, &id))
}

/// Port of `cupRoundThisWeek` (`src/logic/league.js:338`).
pub fn cup_round_this_week(week: serde_json::Value) -> Result<serde_json::Value, String> {
    cup_round_this_week_impl(week.into()).map(serde_json::Value::from)
}

fn cup_round_this_week_impl(week: Value) -> Result<Value, String> {
    Ok(Value::from(native::cup_round_this_week(&week)))
}

/// Port of `simulateCupRound` (`src/logic/league.js:348`). Its callbacks cannot cross the
/// bridge as functions: calling one fails as JS fails calling a non-function.
pub fn simulate_cup_round(
    cup: serde_json::Value,
    world: serde_json::Value,
    player_club: serde_json::Value,
    build_opponent: serde_json::Value,
    simulate_player_tie: serde_json::Value,
) -> Result<serde_json::Value, String> {
    simulate_cup_round_impl(
        cup.into(),
        world.into(),
        player_club.into(),
        build_opponent.into(),
        simulate_player_tie.into(),
    )
    .map(serde_json::Value::from)
}

fn simulate_cup_round_impl(
    cup: Value,
    world: Value,
    player_club: Value,
    build_opponent: Value,
    simulate_player_tie: Value,
) -> Result<Value, String> {
    let _ = (build_opponent, simulate_player_tie);
    native::simulate_cup_round(&cup, &world, &player_club, |_, _| {
        Err("TypeError: simulatePlayerTie is not a function".into())
    })
}

/// Port of `continentalQualification` (`src/logic/league.js:407`).
pub fn continental_qualification(position: serde_json::Value) -> Result<serde_json::Value, String> {
    continental_qualification_impl(position.into()).map(serde_json::Value::from)
}

fn continental_qualification_impl(position: Value) -> Result<Value, String> {
    Ok(native::continental_qualification(&position))
}

/// Port of `createContinentalCampaign` (`src/logic/league.js:414`).
pub fn create_continental_campaign(
    competition_id: serde_json::Value,
) -> Result<serde_json::Value, String> {
    create_continental_campaign_impl(competition_id.into()).map(serde_json::Value::from)
}

fn create_continental_campaign_impl(competition_id: Value) -> Result<Value, String> {
    Ok(native::create_continental_campaign(&competition_id))
}

/// Port of `simulateContinentalWeek` (`src/logic/league.js:430`).
pub fn simulate_continental_week(
    campaign: serde_json::Value,
    week: serde_json::Value,
    player_strength: serde_json::Value,
    ai_strength_modifier: Option<f64>,
) -> Result<serde_json::Value, String> {
    simulate_continental_week_impl(
        campaign.into(),
        week.into(),
        player_strength.into(),
        ai_strength_modifier,
    )
    .map(serde_json::Value::from)
}

fn simulate_continental_week_impl(
    campaign: Value,
    week: Value,
    player_strength: Value,
    ai_strength_modifier: Option<f64>,
) -> Result<Value, String> {
    Ok(native::continental_week(
        &campaign,
        &week,
        num(&player_strength),
        ai_strength_modifier.unwrap_or(0.0),
    ))
}

#[cfg(test)]
mod tests {
    use super::native::{league_prize_money, pairings_for_round, sort_table};
    use super::{Ordering, locale_compare};
    use jsv::json;

    #[test]
    fn round_robin_pairs_everyone_once_per_round() {
        let teams = json!(["A", "B", "C", "D"]);
        let r0 = pairings_for_round(&teams, 0.0);
        assert_eq!(
            r0,
            vec![
                json!({ "home": "A", "away": "B" }),
                json!({ "home": "C", "away": "D" })
            ]
        );
        let r3 = pairings_for_round(&teams, 3.0);
        assert_eq!(r3[0], json!({ "home": "B", "away": "A" }));
    }

    #[test]
    fn tables_sort_by_points_then_name() {
        let t = json!([{ "name": "b", "points": 3, "gf": 1, "ga": 0 }, { "name": "A", "points": 3, "gf": 1, "ga": 0 }, { "name": "C", "points": 6, "gf": 0, "ga": 0 }]);
        let names: Vec<_> = sort_table(&t).iter().map(|r| r["name"].clone()).collect();
        assert_eq!(names, vec![json!("C"), json!("A"), json!("b")]);
        assert_eq!(locale_compare("Apex United", "Apex",), Ordering::Greater);
    }

    #[test]
    fn prize_money_falls_with_position() {
        assert_eq!(league_prize_money(1.0, 1.0), 2_000_000.0);
        assert_eq!(league_prize_money(4.0, 18.0), 0.0);
    }
}
