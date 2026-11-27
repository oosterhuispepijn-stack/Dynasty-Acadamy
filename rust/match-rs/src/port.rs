//! The Rust port of `src/logic/match.js`: suspensions, injuries, DNA tactical fit, and the
//! live match engine (`MatchEngine`).
//!
//! A live match is one mutable state object advanced minute by minute, as in the original. The
//! engine functions take it as `&mut Value` and change it in place in the original's order;
//! where the original passes a slot object and finds it by identity, these take its index.

#![forbid(unsafe_code)]

use engine::constants::{DEFAULT_TACTICS, FORMATIONS, MATCH_PRESETS, PLAYING_STYLES, TEAM_TALKS};
use engine::rng::native::{chance, pick, rand, rand_int};
use jsv::{get, is_nullish, items, nn, nn_v, num, number, or, path, same, spread, to_str, truthy};
use serde_json::{Map, Value, json};

const MAX_SUBS: f64 = 5.0;
const BASE_FITNESS_DRAIN: f64 = 0.16;
const HOBBLED_STRENGTH_FACTOR: f64 = 0.4;
const LIVE_SLIDER_FIELDS: [&str; 5] = [
    "tempo",
    "passRisk",
    "defensiveLine",
    "pressingHeight",
    "teamWidth",
];

/// `SEASON_YELLOW_BAN_STEP`: yellows in a season before an automatic one-match ban.
pub const SEASON_YELLOW_BAN_STEP: f64 = 5.0;

const INJURY_TYPES: [(&str, f64, f64); 6] = [
    ("Bruised ankle", 1.0, 2.0),
    ("Hamstring strain", 2.0, 4.0),
    ("Sprained knee", 3.0, 6.0),
    ("Groin strain", 2.0, 5.0),
    ("Broken metatarsal", 6.0, 10.0),
    ("Torn ACL", 16.0, 30.0),
];

fn clamp_slider(value: f64) -> f64 {
    jsv::max(0.0, jsv::min(100.0, value))
}

/// Typed versions for the other engine crates and the UI.
pub mod native {
    use super::*;

    /// `cardSuspension`: a red is one match; every fifth yellow of the season adds one.
    pub fn card_suspension(red_cards: f64, yellow_cards: f64, prior_season_yellows: f64) -> f64 {
        let mut ban = if red_cards > 0.0 { 1.0 } else { 0.0 };
        let total = prior_season_yellows + yellow_cards;
        if (total / SEASON_YELLOW_BAN_STEP).floor()
            > (prior_season_yellows / SEASON_YELLOW_BAN_STEP).floor()
        {
            ban += 1.0;
        }
        ban
    }

    /// `rollInjury`: `None` when the player stays fit.
    pub fn roll_injury(susceptibility: f64, multiplier: f64) -> Option<Value> {
        if !chance((0.008 + susceptibility / 4000.0) * multiplier) {
            return None;
        }
        let &(kind, min, max) = pick(&INJURY_TYPES)?;
        Some(json!({ "type": kind, "weeksOut": number(rand_int(min, max)) }))
    }

    /// `dnaTacticalBonus`: (formation fit, style fit, attack bonus, control bonus).
    pub fn dna_tactical_bonus(
        tactics: &Value,
        dna: &Value,
        academy_level: f64,
    ) -> (bool, bool, f64, f64) {
        if !truthy(dna) {
            return (false, false, 0.0, 0.0);
        }
        let strands = engine::constants::active_dna_types(Some(dna.clone()), Some(academy_level))
            .unwrap_or_default();
        let strands = items(&strands);
        let formation_id = jsv::or_v(get(tactics, "formation"), &DEFAULT_TACTICS["formation"]);
        let style_id = jsv::or_v(get(tactics, "style"), &DEFAULT_TACTICS["style"]);
        let formation = formation_id.as_str().and_then(|f| FORMATIONS.get(f));
        let style = style_id.as_str().and_then(|s| PLAYING_STYLES.get(s));
        let formation_fit =
            formation.is_some_and(|f| items(get(f, "dnaFit")).iter().any(|t| strands.contains(t)));
        let requires = style.map_or(&*jsv::UNDEFINED, |s| get(s, "requires"));
        let style_fit = truthy(requires) && strands.contains(requires);
        let attack = if style_fit { 0.025 } else { 0.0 };
        let control =
            (if formation_fit { 0.025 } else { 0.0 }) + if style_fit { 0.015 } else { 0.0 };
        (formation_fit, style_fit, attack, control)
    }

    /// `MatchEngine`.
    pub mod match_engine {
        use super::*;

        fn layout(formation_id: &Value) -> Value {
            engine::formation_layouts::get_formation_slots(formation_id.clone())
                .unwrap_or(Value::Null)
        }

        fn unavailable(p: &Value) -> bool {
            let injury = get(p, "injury");
            (truthy(injury) && num(get(injury, "weeksOut")) > 0.0)
                || num(get(p, "suspension")) > 0.0
                || truthy(get(p, "loanedTo"))
        }

        fn fit(a: &Value, b: &Value) -> f64 {
            engine::player::native::fit_score(a, b)
        }

        /// The first entry a stable sort by `better` would put on top.
        fn best_by<'a, T>(
            list: impl IntoIterator<Item = T>,
            better: impl Fn(&T, &T) -> bool,
        ) -> Option<T>
        where
            T: 'a,
        {
            let mut best: Option<T> = None;
            for item in list {
                match &best {
                    Some(b) if !better(&item, b) => {}
                    _ => best = Some(item),
                }
            }
            best
        }

        /// Players by skill, highest first (stable).
        fn by_skill_desc(mut list: Vec<Value>) -> Vec<Value> {
            crate::js::sort(&mut list, |a, b| {
                num(get(b, "skill")) - num(get(a, "skill"))
            });
            list
        }

        /// `getBestEleven`: a starting eleven in the formation's shape, honouring a manual lineup
        /// where those players are available.
        pub fn get_best_eleven(
            squad: &Value,
            formation_id: &Value,
            lineup_ids: &Value,
        ) -> Vec<Value> {
            let squad = items(squad);
            if squad.is_empty() {
                return Vec::new();
            }
            let available: Vec<&Value> = squad.iter().filter(|p| !unavailable(p)).collect();
            let suspended = |p: &Value| num(get(p, "suspension")) > 0.0;
            let eligible = |p: &&Value| !suspended(p) && !truthy(get(p, "loanedTo"));
            let not_suspended: Vec<&Value> = squad.iter().filter(eligible).collect();
            let pool: Vec<&Value> = if available.len() >= 11 {
                available
            } else if not_suspended.len() >= 11 {
                not_suspended
            } else {
                squad
                    .iter()
                    .filter(|p| !truthy(get(p, "loanedTo")))
                    .collect()
            };
            let formation_id = if jsv::is_undefined(formation_id) {
                json!("4-3-3")
            } else {
                formation_id.clone()
            };
            let slots = layout(&formation_id);
            let slots = items(&slots);
            let lineup = lineup_ids
                .as_array()
                .filter(|l| l.len() == slots.len() && l.iter().any(|id| !id.is_null()));
            let mut used: Vec<Value> = Vec::new();
            let is_used = |used: &[Value], id: &Value| used.iter().any(|u| same(u, id));
            let mut eleven: Vec<Option<Value>> = Vec::with_capacity(slots.len());
            for (index, slot) in slots.iter().enumerate() {
                let wanted = lineup.map(|l| &l[index]);
                // `poolById.get(id)`: the last pool player with that id.
                let assigned =
                    wanted.and_then(|id| pool.iter().rev().find(|p| same(get(p, "id"), id)));
                match assigned {
                    Some(p) if !is_used(&used, get(p, "id")) => {
                        used.push(get(p, "id").clone());
                        let natural = same(get(p, "position"), get(slot, "role"));
                        eleven.push(Some(json!({ "player": p, "naturalFit": natural })));
                    }
                    _ => eleven.push(None),
                }
            }
            for (index, slot) in slots.iter().enumerate() {
                if eleven[index].is_some() {
                    continue;
                }
                let role = get(slot, "role");
                let candidates = pool
                    .iter()
                    .filter(|p| !is_used(&used, get(p, "id")))
                    .map(|p| (*p, fit(get(p, "position"), role)));
                let best = best_by(candidates, |(a, sa), (b, sb)| {
                    sa > sb || (sa == sb && num(get(a, "skill")) > num(get(b, "skill")))
                });
                if let Some((p, _)) = best {
                    used.push(get(p, "id").clone());
                    let natural = same(get(p, "position"), role);
                    eleven[index] = Some(json!({ "player": p, "naturalFit": natural }));
                }
            }
            let mut filled: Vec<Value> = eleven.into_iter().flatten().collect();
            let remaining = by_skill_desc(
                pool.iter()
                    .filter(|p| !is_used(&used, get(p, "id")))
                    .map(|p| (*p).clone())
                    .collect(),
            );
            let mut remaining = remaining.into_iter();
            while filled.len() < 11 {
                let Some(p) = remaining.next() else { break };
                filled.push(json!({ "player": p, "naturalFit": false }));
            }
            filled
        }

        /// `calculateStrength`: averaged over at least 11 slots, so a man down weakens the side.
        pub fn calculate_strength(slots: &[Value]) -> f64 {
            if slots.is_empty() {
                return 10.0;
            }
            let total = slots.iter().fold(0.0, |sum, slot| {
                let p = get(slot, "player");
                let versatility = nn(path(p, &["personality", "versatility"]), 10.0);
                let fit_penalty = if truthy(get(slot, "naturalFit")) {
                    1.0
                } else {
                    jsv::min(0.97, 0.88 + jsv::max(0.0, versatility - 10.0) * 0.008)
                };
                let form_factor = 0.92 + (nn(get(p, "form"), 50.0) / 100.0) * 0.16;
                let fitness = num(nn_v(
                    get(slot, "matchFitness"),
                    nn_v(get(p, "fitness"), &json!(100)),
                ));
                let fitness_factor = 0.85 + (fitness / 100.0) * 0.15;
                let hobble = if truthy(get(slot, "hobbled")) {
                    HOBBLED_STRENGTH_FACTOR
                } else {
                    1.0
                };
                sum + num(get(p, "skill")) * fit_penalty * form_factor * fitness_factor * hobble
            });
            total / jsv::max(11.0, slots.len() as f64)
        }

        /// `tacticalModifiers`: attack, defense and control from style, sliders, formation
        /// counters, DNA fit and the team talk (which may draw a backfire roll).
        pub fn tactical_modifiers(
            tactics: &Value,
            opponent: &Value,
            dna: &Value,
            academy_level: &Value,
        ) -> Value {
            let mut t = spread(&DEFAULT_TACTICS);
            t.extend(spread(tactics));
            let t = Value::Object(t);
            let style = get(&t, "style")
                .as_str()
                .and_then(|s| PLAYING_STYLES.get(s))
                .unwrap_or(&PLAYING_STYLES["possession"]);
            let s = |k: &str| num(get(style, k));
            let (mut attack, mut defense, mut control) = (s("attack"), s("defense"), s("control"));
            let v = |k: &str| num(get(&t, k));
            attack += ((v("tempo") - 50.0) / 100.0) * 0.1 + ((v("passRisk") - 50.0) / 100.0) * 0.12;
            defense += ((50.0 - v("defensiveLine")) / 100.0) * 0.1
                - ((v("passRisk") - 50.0) / 100.0) * 0.06;
            control += ((v("teamWidth") - 50.0) / 100.0) * 0.05
                + ((v("pressingHeight") - 50.0) / 100.0) * 0.08;
            defense -= ((v("pressingHeight") - 50.0) / 100.0) * 0.06;
            let formation = get(&t, "formation")
                .as_str()
                .and_then(|f| FORMATIONS.get(f))
                .unwrap_or(&FORMATIONS["4-3-3"]);
            let opp = get(opponent, "formation");
            let opp_formation = if truthy(opponent) && truthy(opp) {
                opp.clone()
            } else {
                json!("4-3-3")
            };
            if items(get(formation, "counters")).contains(&opp_formation) {
                attack += 0.08;
                control += 0.06;
            }
            let dna = if jsv::is_undefined(dna) {
                &Value::Null
            } else {
                dna
            };
            let level = if jsv::is_undefined(academy_level) {
                1.0
            } else {
                num(academy_level)
            };
            let (_, _, dna_attack, dna_control) = dna_tactical_bonus(&t, dna, level);
            attack += dna_attack;
            control += dna_control;
            let talk = get(&t, "teamTalk")
                .as_str()
                .and_then(|k| TEAM_TALKS.get(k))
                .unwrap_or(&TEAM_TALKS["calm"]);
            let boost = get(talk, "boost");
            if truthy(boost) {
                let backfire = get(talk, "backfire");
                if truthy(backfire) && chance(num(backfire)) {
                    attack -= num(boost);
                } else {
                    attack += num(boost);
                }
            }
            json!({ "attack": number(attack), "defense": number(defense), "control": number(control), "tactics": t })
        }

        /// A weighted pick of a player by position and ability (`pickScorer`, `pickAssister`).
        fn weighted_pick<'a>(
            slots: impl Iterator<Item = &'a Value>,
            weight_of: impl Fn(&Value) -> Option<f64>,
        ) -> Option<&'a Value> {
            let mut players: Vec<(&Value, f64)> = Vec::new();
            for slot in slots {
                let p = get(slot, "player");
                if let Some(w) = weight_of(p) {
                    players.push((p, w));
                }
            }
            let total: f64 = players.iter().map(|(_, w)| w).sum();
            if total <= 0.0 {
                return None;
            }
            // `pick(weighted)` over a list holding each player `weight` times.
            let mut index = (rand() * total).floor();
            for (p, w) in players {
                if index < w {
                    return Some(p);
                }
                index -= w;
            }
            None
        }

        fn ability(p: &Value, attribute: &str) -> f64 {
            num(nn_v(
                path(p, &["attributes", attribute]),
                nn_v(get(p, "skill"), &json!(50)),
            ))
        }

        /// `pickScorer`.
        pub fn pick_scorer(slots: &[Value]) -> Option<&Value> {
            weighted_pick(slots.iter(), |p| {
                let base = match get(p, "position").as_str() {
                    Some("ST") => 11.0,
                    Some("CF") => 9.0,
                    Some("RW" | "LW") => 8.0,
                    Some("CAM") => 6.0,
                    Some("CM" | "RM" | "LM") => 4.0,
                    Some("CDM" | "RB" | "LB" | "RWB" | "LWB") => 2.0,
                    Some("CB") => 1.0,
                    Some("GK") => return None,
                    _ => 1.0,
                };
                Some(jsv::max(
                    1.0,
                    jsv::round(base * (ability(p, "shooting") / 50.0)),
                ))
            })
        }

        /// `pickAssister`: `None` for an unassisted goal (20%) or no candidates.
        pub fn pick_assister<'a>(slots: &'a [Value], scorer_id: &Value) -> Option<&'a Value> {
            let candidates: Vec<&Value> = slots
                .iter()
                .filter(|s| !same(path(s, &["player", "id"]), scorer_id))
                .collect();
            if candidates.is_empty() || chance(0.2) {
                return None;
            }
            weighted_pick(candidates.into_iter(), |p| {
                let base = match get(p, "position").as_str() {
                    Some("CAM") => 8.0,
                    Some("CM" | "RW" | "LW" | "RM" | "LM") => 7.0,
                    Some("CF") => 6.0,
                    Some("RWB" | "LWB") => 5.0,
                    Some("ST" | "RB" | "LB" | "CDM") => 4.0,
                    Some("CB") => 1.0,
                    Some("GK") => return None,
                    _ => 1.0,
                };
                let a = (ability(p, "passing") + ability(p, "crossing")) / 100.0;
                Some(jsv::max(1.0, jsv::round(base * a)))
            })
        }

        fn build_side(team: &Value, tactics: &Value) -> Value {
            let layout = layout(get(tactics, "formation"));
            let eleven: Vec<Value> = get_best_eleven(
                get(team, "squad"),
                get(tactics, "formation"),
                &jsv::nn_v(get(tactics, "lineup"), &Value::Null).clone(),
            )
            .into_iter()
            .enumerate()
            .map(|(i, slot)| {
                let mut s = spread(&slot);
                s.insert("enteredMinute".into(), json!(0));
                s.insert(
                    "pitch".into(),
                    items(&layout).get(i).cloned().unwrap_or(Value::Null),
                );
                let fitness = nn_v(path(&slot, &["player", "fitness"]), &json!(100)).clone();
                s.insert("matchFitness".into(), fitness);
                s.insert("hobbled".into(), json!(false));
                Value::Object(s)
            })
            .collect();
            let on_pitch: Vec<&Value> = eleven.iter().map(|s| path(s, &["player", "id"])).collect();
            let bench: Vec<Value> = items(get(team, "squad"))
                .iter()
                .filter(|p| !on_pitch.iter().any(|id| same(id, get(p, "id"))) && !unavailable(p))
                .cloned()
                .collect();
            let mut bench = by_skill_desc(bench);
            bench.truncate(9);
            let mut t = spread(&DEFAULT_TACTICS);
            t.extend(spread(tactics));
            let dna = get(team, "dna");
            json!({
                "name": get(team, "name"),
                "dna": if truthy(dna) { dna.clone() } else { Value::Null },
                "academyLevel": jsv::or_v(get(team, "academyLevel"), &json!(1)),
                "tactics": t.clone(), "baseTactics": t, "preset": "balanced", "talkModifier": 0,
                "halfTimeTalk": null, "eleven": eleven, "bench": bench, "subsUsed": 0,
                "goals": 0, "shots": 0, "onTarget": 0, "xg": 0
            })
        }

        /// The tactics a team takes into a match; old saves map `dna.attackingStyle` onto tempo
        /// (the original writes it into the team's own `dna` object, which the state then holds).
        fn team_with_tactics(team: &Value) -> (Value, Value) {
            let mut team = team.clone();
            let has_tactics = truthy(get(&team, "tactics"));
            let mut tactics = match (get(&team, "tactics"), get(&team, "dna")) {
                (t, _) if truthy(t) => t.clone(),
                (_, d) if truthy(d) => d.clone(),
                _ => json!({}),
            };
            let style = path(&team, &["dna", "attackingStyle"]).clone();
            if truthy(&style) && !has_tactics {
                jsv::set(&mut tactics, "tempo", style);
                if truthy(get(&team, "dna")) {
                    jsv::set(&mut team, "dna", tactics.clone());
                }
            }
            (team, tactics)
        }

        /// `createLive`: the match state at kick-off.
        pub fn create_live(home_team: &Value, away_team: &Value, options: &Value) -> Value {
            let (home_team, home_tactics) = team_with_tactics(home_team);
            let (away_team, away_tactics) = team_with_tactics(away_team);
            let home = build_side(&home_team, &home_tactics);
            let away = build_side(&away_team, &away_tactics);
            let ids = |side: &Value| {
                items(get(side, "eleven"))
                    .iter()
                    .map(|s| path(s, &["player", "id"]).clone())
                    .collect::<Vec<_>>()
            };
            let participants: Vec<Value> = [("home", &home), ("away", &away)]
                .iter()
                .flat_map(|(key, side)| {
                    items(get(side, "eleven"))
                        .iter()
                        .map(move |s| json!({ "player": get(s, "player"), "side": key }))
                })
                .collect();
            let starting = json!({ "home": ids(&home), "away": ids(&away) });
            let ai_sides = jsv::or_v(get(options, "aiSides"), &json!([])).clone();
            let mut state = json!({
                "minute": 0, "finished": false, "options": options, "aiSides": ai_sides,
                "home": home, "away": away, "events": [], "scorers": [], "assists": [],
                "injuries": [], "cards": [], "momentum": [], "segmentSwing": 0,
                "participants": participants, "startingLineups": starting,
                "minutes": {}, "fitnessById": {}, "ball": { "x": 50, "y": 50 }
            });
            refresh_live_strengths(&mut state);
            state
        }

        /// `refreshLiveStrengths`: modifiers and strength for both sides. After kick-off the
        /// team talk counts as calm, so re-computing never re-rolls it.
        pub fn refresh_live_strengths(state: &mut Value) {
            let started = num(get(state, "minute")) > 0.0;
            let effective = |t: &Value| {
                if started {
                    let mut c = spread(t);
                    c.insert("teamTalk".into(), json!("calm"));
                    Value::Object(c)
                } else {
                    t.clone()
                }
            };
            for (key, other) in [("home", "away"), ("away", "home")] {
                let side = &state[key];
                let mods = tactical_modifiers(
                    &effective(get(side, "tactics")),
                    path(state, &[other, "tactics"]),
                    get(side, "dna"),
                    get(side, "academyLevel"),
                );
                jsv::set(&mut state[key], "mods", mods);
            }
            for key in ["home", "away"] {
                let side = &state[key];
                let base = calculate_strength(items(get(side, "eleven")));
                let control = num(path(side, &["mods", "control"]));
                let strength =
                    base * (1.0 + control * 0.3) * (1.0 + or(get(side, "talkModifier"), 0.0))
                        + if key == "home" { 2.0 } else { 0.0 };
                jsv::set(&mut state[key], "strength", number(strength));
            }
        }

        fn add(v: &mut Value, key: &str, by: f64) {
            let n = num(get(v, key)) + by;
            jsv::set(v, key, number(n));
        }

        fn push(v: &mut Value, key: &str, item: Value) {
            if let Some(list) = v.get_mut(key).and_then(Value::as_array_mut) {
                list.push(item);
            }
        }

        fn event(state: &mut Value, kind: &str, team: &str, text: String) {
            let minute = get(state, "minute").clone();
            push(
                state,
                "events",
                json!({ "minute": minute, "type": kind, "team": team, "text": text }),
            );
        }

        /// `stepLive`.
        pub fn step_live(state: &mut Value, minutes: f64) {
            let mut i = 0.0;
            while i < minutes && !truthy(get(state, "finished")) {
                add(state, "minute", 1.0);
                let ai: Vec<Value> = items(get(state, "aiSides")).to_vec();
                for side in ai {
                    ai_manage(state, side.as_str().unwrap_or_default());
                }
                simulate_live_minute(state);
                drain_fitness(state);
                refresh_live_strengths(state);
                let minute = num(get(state, "minute"));
                if minute % 15.0 == 0.0 {
                    let swing = jsv::max(-1.0, jsv::min(1.0, num(get(state, "segmentSwing"))));
                    push(state, "momentum", number(swing));
                    jsv::set(state, "segmentSwing", json!(0));
                }
                if minute >= 90.0 {
                    jsv::set(state, "finished", json!(true));
                }
                i += 1.0;
            }
        }

        /// `drainFitness`: tempo, pressing, style, injury and stamina tire every player on the
        /// pitch (no randomness).
        pub fn drain_fitness(state: &mut Value) {
            for key in ["home", "away"] {
                let side = &state[key];
                let t = get(side, "tactics");
                let style = get(t, "style")
                    .as_str()
                    .and_then(|s| PLAYING_STYLES.get(s))
                    .unwrap_or(&Value::Null);
                let tempo_factor = 1.0 + (nn(get(t, "tempo"), 50.0) - 50.0) / 100.0 * 0.6;
                let press_factor = 1.0 + (nn(get(t, "pressingHeight"), 50.0) - 50.0) / 100.0 * 0.6;
                let style_factor = nn(get(style, "fatigue"), 1.0);
                let intensity = BASE_FITNESS_DRAIN
                    * jsv::max(0.3, tempo_factor)
                    * jsv::max(0.3, press_factor)
                    * style_factor;
                let count = items(get(side, "eleven")).len();
                for i in 0..count {
                    let slot = &state[key]["eleven"][i];
                    let stamina = nn(path(slot, &["player", "attributes", "stamina"]), 50.0);
                    let stamina_factor = 1.0 - ((stamina - 50.0) / 50.0) * 0.4;
                    let hobbled = if truthy(get(slot, "hobbled")) {
                        1.8
                    } else {
                        1.0
                    };
                    let loss = intensity * jsv::max(0.4, stamina_factor) * hobbled;
                    let fitness = jsv::max(0.0, nn(get(slot, "matchFitness"), 100.0) - loss);
                    let id = to_str(path(slot, &["player", "id"]));
                    jsv::set(
                        &mut state[key]["eleven"][i],
                        "matchFitness",
                        number(fitness),
                    );
                    if let Some(map) = state.get_mut("fitnessById").and_then(Value::as_object_mut) {
                        jsv::put(map, id, number(fitness));
                    }
                }
            }
        }

        /// `simulateLiveMinute`: one minute of attacks, chances, goals, cards and injuries.
        pub fn simulate_live_minute(state: &mut Value) {
            let minute = num(get(state, "minute"));
            let home_strength = num(path(state, &["home", "strength"]));
            let home_share =
                home_strength / (home_strength + num(path(state, &["away", "strength"])));
            let is_home = rand() < home_share;
            let (atk, def) = if is_home {
                ("home", "away")
            } else {
                ("away", "home")
            };
            let sign = if is_home { 1.0 } else { -1.0 };
            let x = if is_home {
                rand_int(52.0, 90.0)
            } else {
                rand_int(10.0, 48.0)
            };
            let y = rand_int(12.0, 88.0);
            jsv::set(state, "ball", json!({ "x": number(x), "y": number(y) }));

            let atk_attack = num(path(state, &[atk, "mods", "attack"]));
            let def_defense = num(path(state, &[def, "mods", "defense"]));
            if chance(0.055 * (1.0 + atk_attack) * (1.0 - def_defense * 0.5)) {
                let shot_xg = 0.05 + rand() * 0.35;
                add(&mut state[atk], "shots", 1.0);
                add(&mut state[atk], "xg", shot_xg);
                add(state, "segmentSwing", sign * 0.2);
                let x = if is_home {
                    rand_int(78.0, 95.0)
                } else {
                    rand_int(5.0, 22.0)
                };
                let y = rand_int(30.0, 70.0);
                jsv::set(state, "ball", json!({ "x": number(x), "y": number(y) }));
                let conversion =
                    (num(path(state, &[atk, "strength"])) / 100.0) * (0.28 + atk_attack * 0.25);
                if chance(conversion) {
                    let eleven = items(path(state, &[atk, "eleven"]));
                    let scorer = pick_scorer(eleven).cloned();
                    let assister = scorer
                        .as_ref()
                        .and_then(|s| pick_assister(eleven, get(s, "id")))
                        .cloned();
                    add(&mut state[atk], "goals", 1.0);
                    add(&mut state[atk], "onTarget", 1.0);
                    if let Some(s) = &scorer {
                        push(state, "scorers", get(s, "id").clone());
                    }
                    if let Some(a) = &assister {
                        push(state, "assists", get(a, "id").clone());
                    }
                    let scorer_name = scorer
                        .as_ref()
                        .map_or_else(|| "Unknown".to_string(), |s| to_str(get(s, "name")));
                    let assist = assister.as_ref().map_or_else(String::new, |a| {
                        format!(" (assist: {})", to_str(get(a, "name")))
                    });
                    event(
                        state,
                        "goal",
                        atk,
                        format!("GOAL! {scorer_name} scores{assist}"),
                    );
                    add(state, "segmentSwing", sign * 0.6);
                    jsv::set(
                        state,
                        "ball",
                        json!({ "x": if is_home { 97 } else { 3 }, "y": 50 }),
                    );
                } else if chance(0.45) {
                    add(&mut state[atk], "onTarget", 1.0);
                    if shot_xg > 0.3 {
                        let shooter = pick_scorer(items(path(state, &[atk, "eleven"])))
                            .map(|s| to_str(get(s, "name")));
                        let name = shooter.unwrap_or_else(|| "The attack".into());
                        event(
                            state,
                            "chance",
                            atk,
                            format!("Big chance! {name} forces a save"),
                        );
                    }
                }
            }

            // Cards: pressing and low discipline raise the risk; a second yellow is a red.
            let def_count = items(path(state, &[def, "eleven"])).len();
            let pressing = num(path(state, &[def, "mods", "tactics", "pressingHeight"]));
            if def_count > 0 && chance(0.006 + (pressing - 50.0) / 12000.0) {
                let index = (rand() * def_count as f64).floor() as usize;
                let p = path(state, &[def, "eleven"])[index]["player"].clone();
                let id = get(&p, "id").clone();
                let name = to_str(get(&p, "name"));
                let discipline = nn(path(&p, &["personality", "discipline"]), 10.0);
                if chance(0.06 + jsv::max(0.0, 10.0 - discipline) / 200.0) {
                    push(
                        state,
                        "cards",
                        json!({ "playerId": id, "card": "red", "team": def }),
                    );
                    event(state, "red-card", def, format!("RED CARD for {name}"));
                    send_off(state, def, index);
                } else {
                    push(
                        state,
                        "cards",
                        json!({ "playerId": id, "card": "yellow", "team": def }),
                    );
                    let yellows = items(get(state, "cards"))
                        .iter()
                        .filter(|c| same(get(c, "playerId"), &id) && get(c, "card") == "yellow")
                        .count();
                    if yellows >= 2 {
                        push(
                            state,
                            "cards",
                            json!({ "playerId": id, "card": "red", "team": def, "secondYellow": true }),
                        );
                        event(
                            state,
                            "red-card",
                            def,
                            format!("Second yellow! {name} is sent off"),
                        );
                        send_off(state, def, index);
                    } else {
                        event(state, "yellow-card", def, format!("Yellow card for {name}"));
                    }
                }
            }

            // Injuries: an injured player comes off when a substitution is left.
            if minute % 9.0 == 0.0 {
                let side_key = if chance(0.5) { "home" } else { "away" };
                let count = items(path(state, &[side_key, "eleven"])).len();
                if count > 0 {
                    let index = (rand() * count as f64).floor() as usize;
                    let p = path(state, &[side_key, "eleven"])[index]["player"].clone();
                    let options = get(state, "options");
                    let side_multiplier = num(nn_v(
                        get(options, &format!("{side_key}InjuryMultiplier")),
                        nn_v(get(options, "injuryMultiplier"), &json!(1)),
                    ));
                    let private_life = if num(get(&p, "injuryRiskWeeks")) > 0.0 {
                        1.75
                    } else {
                        1.0
                    };
                    let susceptibility = nn(path(&p, &["hidden", "injurySusceptibility"]), 50.0);
                    let id = get(&p, "id").clone();
                    if let Some(injury) =
                        roll_injury(susceptibility, side_multiplier * private_life * 0.6)
                        && !items(get(state, "injuries"))
                            .iter()
                            .any(|i| same(get(i, "playerId"), &id))
                    {
                        let mut entry = Map::new();
                        entry.insert("playerId".into(), id);
                        entry.extend(spread(&injury));
                        push(state, "injuries", Value::Object(entry));
                        let text = format!(
                            "{} is injured ({}, ~{}w)",
                            to_str(get(&p, "name")),
                            to_str(get(&injury, "type")),
                            to_str(get(&injury, "weeksOut"))
                        );
                        event(state, "injury", side_key, text);
                        force_injury_sub(state, side_key, index);
                    }
                }
            }
        }

        /// `recordMinutes`: bank a player's minutes and fitness so far.
        pub fn record_minutes(state: &mut Value, side_key: &str, index: usize) {
            let slot = state[side_key]["eleven"][index].clone();
            let played = jsv::max(
                0.0,
                num(get(state, "minute")) - or(get(&slot, "enteredMinute"), 0.0),
            );
            let id = to_str(path(&slot, &["player", "id"]));
            let fitness = nn_v(
                get(&slot, "matchFitness"),
                nn_v(path(&slot, &["player", "fitness"]), &json!(100)),
            )
            .clone();
            if let Some(map) = state.get_mut("minutes").and_then(Value::as_object_mut) {
                let total = or(map.get(&id).unwrap_or(&jsv::UNDEFINED), 0.0) + played;
                jsv::put(map, id.clone(), number(total));
            }
            if let Some(map) = state.get_mut("fitnessById").and_then(Value::as_object_mut) {
                jsv::put(map, id, fitness);
            }
        }

        /// `sendOff`: the side plays on a man down.
        pub fn send_off(state: &mut Value, side_key: &str, index: usize) {
            if index >= items(path(state, &[side_key, "eleven"])).len() {
                return;
            }
            record_minutes(state, side_key, index);
            if let Some(list) = state[side_key]
                .get_mut("eleven")
                .and_then(Value::as_array_mut)
            {
                list.remove(index);
            }
            refresh_live_strengths(state);
        }

        /// `forceInjurySub`: substitute when possible, else play on hobbled.
        pub fn force_injury_sub(state: &mut Value, side_key: &str, index: usize) {
            let side = &state[side_key];
            let injured = side["eleven"][index]["player"].clone();
            if num(get(side, "subsUsed")) < MAX_SUBS && !items(get(side, "bench")).is_empty() {
                let bench = items(get(side, "bench"));
                let scored = bench
                    .iter()
                    .map(|p| (p, fit(get(p, "position"), get(&injured, "position"))));
                let best = best_by(scored, |(a, sa), (b, sb)| {
                    sa > sb || (sa == sb && num(get(a, "skill")) > num(get(b, "skill")))
                });
                if let Some((replacement, _)) = best {
                    let in_id = get(replacement, "id").clone();
                    substitute_live(state, side_key, get(&injured, "id"), &in_id, true);
                }
                return;
            }
            if !truthy(get(&side["eleven"][index], "hobbled")) {
                jsv::set(
                    &mut state[side_key]["eleven"][index],
                    "hobbled",
                    json!(true),
                );
                let text = format!(
                    "{} plays on injured - no substitutions left and clearly hampered",
                    to_str(get(&injured, "name"))
                );
                event(state, "injury", side_key, text);
                refresh_live_strengths(state);
            }
        }

        fn fail(message: &str) -> Value {
            json!({ "ok": false, "message": message })
        }

        /// `substituteLive`.
        pub fn substitute_live(
            state: &mut Value,
            side_key: &str,
            out_id: &Value,
            in_id: &Value,
            forced: bool,
        ) -> Value {
            if truthy(get(state, "finished")) {
                return fail("The match is over.");
            }
            let side = &state[side_key];
            if num(get(side, "subsUsed")) >= MAX_SUBS {
                return fail("No substitutions left.");
            }
            let out_index = items(get(side, "eleven"))
                .iter()
                .position(|s| same(path(s, &["player", "id"]), out_id));
            let in_index = items(get(side, "bench"))
                .iter()
                .position(|p| same(get(p, "id"), in_id));
            let (Some(out_index), Some(in_index)) = (out_index, in_index) else {
                return fail("Invalid substitution.");
            };
            let out_slot = side["eleven"][out_index].clone();
            let in_player = side["bench"][in_index].clone();
            record_minutes(state, side_key, out_index);
            let natural = fit(
                get(&in_player, "position"),
                path(&out_slot, &["player", "position"]),
            ) >= 2.0;
            let fitness = nn_v(get(&in_player, "fitness"), &json!(100)).clone();
            let minute = get(state, "minute").clone();
            state[side_key]["eleven"][out_index] = json!({
                "player": in_player, "naturalFit": natural, "enteredMinute": minute,
                "pitch": get(&out_slot, "pitch"), "matchFitness": fitness, "hobbled": false
            });
            if let Some(bench) = state[side_key]
                .get_mut("bench")
                .and_then(Value::as_array_mut)
            {
                bench.remove(in_index);
            }
            add(&mut state[side_key], "subsUsed", 1.0);
            push(
                state,
                "participants",
                json!({ "player": in_player, "side": side_key }),
            );
            if let Some(map) = state.get_mut("fitnessById").and_then(Value::as_object_mut) {
                jsv::put(map, to_str(get(&in_player, "id")), fitness);
            }
            let label = if forced {
                "Forced substitution"
            } else {
                "Substitution"
            };
            let text = format!(
                "{label}: {} on for {}",
                to_str(get(&in_player, "name")),
                to_str(path(&out_slot, &["player", "name"]))
            );
            event(state, "sub", side_key, text);
            refresh_live_strengths(state);
            json!({ "ok": true })
        }

        /// `applyPresetLive`: slider deltas on top of the pre-match tactics.
        pub fn apply_preset_live(state: &mut Value, side_key: &str, preset_id: &Value) -> Value {
            let preset = preset_id.as_str().and_then(|p| MATCH_PRESETS.get(p));
            let Some(preset) = preset.filter(|_| !truthy(get(state, "finished"))) else {
                return json!({ "ok": false });
            };
            let side = &state[side_key];
            let mut tactics = spread(get(side, "tactics"));
            for k in ["tempo", "passRisk", "defensiveLine", "pressingHeight"] {
                let v = clamp_slider(num(path(side, &["baseTactics", k])) + num(get(preset, k)));
                tactics.insert(k.into(), number(v));
            }
            let name = to_str(get(side, "name"));
            jsv::set(&mut state[side_key], "tactics", Value::Object(tactics));
            jsv::set(&mut state[side_key], "preset", preset_id.clone());
            if num(get(state, "minute")) > 0.0 {
                event(
                    state,
                    "tactic",
                    side_key,
                    format!("{name} switch to {}", to_str(get(preset, "name"))),
                );
            }
            refresh_live_strengths(state);
            json!({ "ok": true })
        }

        fn set_both(state: &mut Value, side_key: &str, field: &str, value: Value) {
            for k in ["tactics", "baseTactics"] {
                let mut t = spread(&state[side_key][k]);
                t.insert(field.into(), value.clone());
                jsv::set(&mut state[side_key], k, Value::Object(t));
            }
        }

        /// `setLiveTactic`: a playing style or one of the live sliders.
        pub fn set_live_tactic(
            state: &mut Value,
            side_key: &str,
            field: &Value,
            value: &Value,
        ) -> Value {
            if truthy(get(state, "finished")) {
                return fail("The match is over.");
            }
            let field_name = field.as_str().unwrap_or_default();
            if field_name == "style" {
                if value.as_str().and_then(|s| PLAYING_STYLES.get(s)).is_none() {
                    return fail("Unknown playing style.");
                }
                set_both(state, side_key, "style", value.clone());
            } else if LIVE_SLIDER_FIELDS.contains(&field_name) {
                set_both(
                    state,
                    side_key,
                    field_name,
                    number(clamp_slider(num(value))),
                );
            } else {
                return fail("Unknown tactical control.");
            }
            jsv::set(&mut state[side_key], "preset", json!("custom"));
            if num(get(state, "minute")) > 0.0 {
                let name = to_str(path(state, &[side_key, "name"]));
                event(
                    state,
                    "tactic",
                    side_key,
                    format!("{name} adjust {}", to_str(field)),
                );
            }
            refresh_live_strengths(state);
            json!({ "ok": true })
        }

        /// `setLiveFormation`: re-map the players on the pitch into the new shape by fit.
        pub fn set_live_formation(
            state: &mut Value,
            side_key: &str,
            formation_id: &Value,
        ) -> Value {
            if truthy(get(state, "finished")) {
                return fail("The match is over.");
            }
            let known = formation_id
                .as_str()
                .and_then(|f| engine::formation_layouts::FORMATION_LAYOUTS.get(f));
            if known.is_none() {
                return fail("Unknown formation.");
            }
            let slots = layout(formation_id);
            let mut available: Vec<Value> = items(path(state, &[side_key, "eleven"])).to_vec();
            let mut new_eleven = Vec::with_capacity(available.len());
            for slot in items(&slots) {
                if available.is_empty() {
                    break;
                }
                let (mut best_index, mut best_score) = (0, f64::NEG_INFINITY);
                for (i, entry) in available.iter().enumerate() {
                    let p = get(entry, "player");
                    let score =
                        fit(get(p, "position"), get(slot, "role")) * 100.0 + num(get(p, "skill"));
                    if score > best_score {
                        best_score = score;
                        best_index = i;
                    }
                }
                let entry = available.remove(best_index);
                let mut e = spread(&entry);
                e.insert(
                    "naturalFit".into(),
                    json!(same(
                        path(&entry, &["player", "position"]),
                        get(slot, "role")
                    )),
                );
                e.insert("pitch".into(), slot.clone());
                new_eleven.push(Value::Object(e));
            }
            new_eleven.extend(available);
            jsv::set(&mut state[side_key], "eleven", Value::Array(new_eleven));
            set_both(state, side_key, "formation", formation_id.clone());
            if num(get(state, "minute")) > 0.0 {
                let name = to_str(path(state, &[side_key, "name"]));
                event(
                    state,
                    "tactic",
                    side_key,
                    format!("{name} switch to {}", to_str(formation_id)),
                );
            }
            refresh_live_strengths(state);
            json!({ "ok": true })
        }

        /// `applyHalfTimeTalk`: each player reacts by temperament; nets to a side modifier.
        pub fn apply_half_time_talk(state: &mut Value, side_key: &str, talk_id: &Value) -> Value {
            if truthy(get(state, "finished")) {
                return fail("The match is over.");
            }
            let minute = num(get(state, "minute"));
            if !(44.0..=46.0).contains(&minute) {
                return fail("Team talks are given at half-time.");
            }
            let Some(talk) = talk_id.as_str().and_then(|t| TEAM_TALKS.get(t)) else {
                return fail("Unknown team talk.");
            };
            let eleven = items(path(state, &[side_key, "eleven"]));
            if eleven.is_empty() {
                return fail("No players on the pitch.");
            }
            let boost = get(talk, "boost");
            let (mut sum, mut backfires) = (0.0, 0.0);
            for slot in eleven {
                let p = get(slot, "player");
                let composure = nn(path(p, &["personality", "composure"]), 10.0);
                let professionalism = nn(path(p, &["personality", "professionalism"]), 10.0);
                let factor = ((composure + professionalism) / 2.0 - 10.0) / 10.0;
                if !truthy(boost) {
                    sum += 0.006 * jsv::max(0.0, factor);
                    continue;
                }
                let backfire_chance = or(get(talk, "backfire"), 0.0) * jsv::max(0.0, 1.0 - factor);
                if chance(backfire_chance) {
                    backfires += 1.0;
                    sum += -num(boost) * (0.6 + jsv::max(0.0, -factor));
                } else {
                    sum += num(boost) * (1.0 + factor);
                }
            }
            let modifier = sum / eleven.len() as f64;
            jsv::set(&mut state[side_key], "talkModifier", number(modifier));
            jsv::set(&mut state[side_key], "halfTimeTalk", talk_id.clone());
            let reaction = if modifier > 0.02 {
                "The players respond"
            } else if modifier < -0.02 {
                "It falls flat in the dressing room"
            } else {
                "A measured response"
            };
            let name = to_str(path(state, &[side_key, "name"]));
            event(
                state,
                "tactic",
                side_key,
                format!(
                    "{name} half-time talk: {} - {reaction}",
                    to_str(get(talk, "name"))
                ),
            );
            refresh_live_strengths(state);
            json!({ "ok": true, "talkModifier": number(modifier), "backfires": number(backfires) })
        }

        /// `aiManage`: the opponent reacts to the score and freshens tired legs.
        pub fn ai_manage(state: &mut Value, side_key: &str) {
            let other = if side_key == "home" { "away" } else { "home" };
            let diff = num(path(state, &[side_key, "goals"])) - num(path(state, &[other, "goals"]));
            let minute = num(get(state, "minute"));
            let preset_is = |state: &Value, p: &str| path(state, &[side_key, "preset"]) == p;
            if minute == 60.0 && diff < 0.0 && !preset_is(state, "chase-goal") {
                apply_preset_live(state, side_key, &json!("chase-goal"));
            }
            if minute == 78.0 && diff < 0.0 && !preset_is(state, "all-out-attack") {
                apply_preset_live(state, side_key, &json!("all-out-attack"));
            }
            if minute == 75.0 && diff > 0.0 && !preset_is(state, "protect-lead") {
                apply_preset_live(state, side_key, &json!("protect-lead"));
            }
            let side = &state[side_key];
            let sub_window = [60.0, 68.0, 76.0, 84.0].contains(&minute);
            if !(sub_window
                && num(get(side, "subsUsed")) < MAX_SUBS
                && !items(get(side, "bench")).is_empty())
            {
                return;
            }
            let outfield: Vec<&Value> = items(get(side, "eleven"))
                .iter()
                .filter(|s| {
                    path(s, &["player", "position"]) != "GK"
                        && jsv::as_num(get(s, "enteredMinute")) == Some(0.0)
                })
                .collect();
            if outfield.is_empty() {
                return;
            }
            let fitness = |s: &Value| nn(get(s, "matchFitness"), 100.0);
            let tired = best_by(outfield.iter().filter(|s| fitness(s) < 60.0), |a, b| {
                fitness(a) < fitness(b)
            });
            let target = tired.or_else(|| {
                best_by(outfield.iter(), |a, b| {
                    num(path(a, &["player", "skill"])) < num(path(b, &["player", "skill"]))
                })
            });
            let Some(target) = target else { return };
            let target_player = get(target, "player");
            let scored = items(get(side, "bench"))
                .iter()
                .map(|p| (p, fit(get(p, "position"), get(target_player, "position"))));
            let best = best_by(scored, |(a, sa), (b, sb)| {
                sa > sb || (sa == sb && num(get(a, "skill")) > num(get(b, "skill")))
            });
            let tolerance = if tired.is_some() { 10.0 } else { 4.0 };
            if let Some((best, _)) = best
                && num(get(best, "skill")) >= num(get(target_player, "skill")) - tolerance
            {
                let (out_id, in_id) = (get(target_player, "id").clone(), get(best, "id").clone());
                substitute_live(state, side_key, &out_id, &in_id, false);
            }
        }

        /// `finalizeLive`: the result, ratings, minutes, fitness and stats (state unchanged).
        pub fn finalize_live(state: &Value) -> Value {
            let (home, away) = (get(state, "home"), get(state, "away"));
            let (hg, ag) = (num(get(home, "goals")), num(get(away, "goals")));
            let (home_win, away_win) = (hg > ag, ag > hg);
            let mut ratings = Map::new();
            for entry in items(get(state, "participants")) {
                let p = get(entry, "player");
                let id = get(p, "id");
                let is_home = get(entry, "side") == "home";
                let consistency = nn(path(p, &["personality", "consistency"]), 10.0);
                let variance = 1.0 - jsv::max(-0.4, jsv::min(0.4, (consistency - 10.0) / 25.0));
                let mut rating = 6.0 + (rand() - 0.4) * variance;
                let count =
                    |k: &str| items(get(state, k)).iter().filter(|x| same(x, id)).count() as f64;
                rating += count("scorers") * 0.9;
                rating += count("assists") * 0.5;
                if (is_home && home_win) || (!is_home && away_win) {
                    rating += 0.4;
                }
                if items(get(state, "cards"))
                    .iter()
                    .any(|c| same(get(c, "playerId"), id) && get(c, "card") == "red")
                {
                    rating -= 1.5;
                }
                if truthy(path(state, &["options", "bigMatch"])) {
                    rating += (nn(path(p, &["hidden", "bigMatchMentality"]), 50.0) - 50.0) / 60.0;
                }
                jsv::put(
                    &mut ratings,
                    to_str(id),
                    number(jsv::max(
                        3.0,
                        jsv::min(10.0, jsv::round(rating * 10.0) / 10.0),
                    )),
                );
            }
            let (hs, aws) = (num(get(home, "strength")), num(get(away, "strength")));
            let home_share = hs / (hs + aws);
            let control = |s: &Value| num(path(s, &["mods", "control"]));
            let possession = jsv::round(
                50.0 + (control(home) - control(away)) * 30.0 + (home_share - 0.5) * 40.0,
            );
            let possession = jsv::max(25.0, jsv::min(75.0, possession));
            let mut minutes = spread(get(state, "minutes"));
            let mut fitness = spread(get(state, "fitnessById"));
            let minute = num(get(state, "minute"));
            for side in [home, away] {
                for slot in items(get(side, "eleven")) {
                    let id = to_str(path(slot, &["player", "id"]));
                    let played = jsv::max(0.0, minute - or(get(slot, "enteredMinute"), 0.0));
                    let total = or(minutes.get(&id).unwrap_or(&jsv::UNDEFINED), 0.0) + played;
                    jsv::put(&mut minutes, id.clone(), number(total));
                    let f = num(nn_v(
                        get(slot, "matchFitness"),
                        nn_v(path(slot, &["player", "fitness"]), &json!(100)),
                    ));
                    jsv::put(&mut fitness, id, number(jsv::round(f)));
                }
            }
            for value in fitness.values_mut() {
                *value = number(jsv::round(num(value)));
            }
            let ids = |side: &str| path(state, &["startingLineups", side]).clone();
            let played: Vec<Value> = items(get(state, "participants"))
                .iter()
                .map(|e| path(e, &["player", "id"]).clone())
                .collect();
            let xg = |s: &Value| number(jsv::round(num(get(s, "xg")) * 100.0) / 100.0);
            let result = if hg > ag {
                "H"
            } else if hg < ag {
                "A"
            } else {
                "D"
            };
            json!({
                "homeGoals": get(home, "goals"), "awayGoals": get(away, "goals"),
                "scorers": get(state, "scorers"), "assists": get(state, "assists"),
                "injuries": get(state, "injuries"), "cards": get(state, "cards"),
                "events": get(state, "events"), "momentum": get(state, "momentum"),
                "ratings": ratings, "minutes": minutes, "fitness": fitness,
                "stats": {
                    "possession": [number(possession), number(100.0 - possession)],
                    "shots": [get(home, "shots"), get(away, "shots")],
                    "onTarget": [get(home, "onTarget"), get(away, "onTarget")],
                    "xG": [xg(home), xg(away)]
                },
                "homeLineup": ids("home"), "awayLineup": ids("away"), "playedPlayers": played,
                "homeCleanSheet": ag == 0.0, "awayCleanSheet": hg == 0.0, "result": result
            })
        }

        /// `simulate`: a whole match in one call.
        pub fn simulate(home_team: &Value, away_team: &Value, options: &Value) -> Value {
            let mut state = create_live(home_team, away_team, options);
            step_live(&mut state, 90.0);
            finalize_live(&state)
        }

        /// `quickSimulate`: cheap AI-vs-AI fixtures across the pyramid.
        pub fn quick_simulate(home_strength: f64, away_strength: f64) -> (f64, f64) {
            let total = home_strength + 2.0 + away_strength;
            let (mut home, mut away) = (0.0, 0.0);
            for _ in 0..10 {
                if rand() < (home_strength + 2.0) / total {
                    if chance((home_strength / 100.0) * 0.33) {
                        home += 1.0;
                    }
                } else if chance((away_strength / 100.0) * 0.33) {
                    away += 1.0;
                }
            }
            (home, away)
        }

        /// The value of a side key (`"home"`/`"away"`) given as JSON.
        pub fn side_key(v: &Value) -> &str {
            if is_nullish(v) {
                ""
            } else {
                v.as_str().unwrap_or_default()
            }
        }
    }
}

/// Port of `cardSuspension` (`src/logic/match.js:23`).
pub fn card_suspension(arg0: Option<Value>) -> Result<Value, String> {
    let args = arg0.unwrap_or_else(|| json!({}));
    let n = |k: &str| {
        let v = get(&args, k);
        if jsv::is_undefined(v) { 0.0 } else { num(v) }
    };
    Ok(number(native::card_suspension(
        n("redCards"),
        n("yellowCards"),
        n("priorSeasonYellows"),
    )))
}

/// Port of `rollInjury` (`src/logic/match.js:41`).
pub fn roll_injury(susceptibility: Option<f64>, multiplier: Option<f64>) -> Result<Value, String> {
    Ok(
        native::roll_injury(susceptibility.unwrap_or(50.0), multiplier.unwrap_or(1.0))
            .unwrap_or(Value::Null),
    )
}

/// Port of `dnaTacticalBonus` (`src/logic/match.js:47`).
pub fn dna_tactical_bonus(
    tactics: Value,
    dna: Value,
    academy_level: Option<f64>,
) -> Result<Value, String> {
    let (formation, style, attack, control) =
        native::dna_tactical_bonus(&tactics, &dna, academy_level.unwrap_or(1.0));
    Ok(
        json!({ "formation": formation, "style": style, "attack": number(attack), "control": number(control) }),
    )
}

#[cfg(test)]
mod tests {
    use super::native::match_engine::*;
    use super::native::*;
    use serde_json::json;

    #[test]
    fn suspensions_for_reds_and_every_fifth_yellow() {
        assert_eq!(card_suspension(1.0, 0.0, 0.0), 1.0);
        assert_eq!(card_suspension(0.0, 1.0, 4.0), 1.0);
        assert_eq!(card_suspension(0.0, 1.0, 5.0), 0.0);
    }

    #[test]
    fn strength_averages_over_eleven() {
        let slot =
            json!({ "player": { "skill": 80, "form": 50, "fitness": 100 }, "naturalFit": true });
        let one = calculate_strength(std::slice::from_ref(&slot));
        assert!((one - 80.0 / 11.0).abs() < 1e-9);
        assert_eq!(calculate_strength(&[]), 10.0);
    }

    #[test]
    fn quick_simulate_is_bounded() {
        let (h, a) = quick_simulate(70.0, 60.0);
        assert!(h + a <= 10.0);
    }

    #[test]
    fn best_eleven_prefers_natural_positions() {
        let squad: Vec<_> = [
            "GK", "LB", "CB", "CB", "RB", "CM", "CDM", "CM", "LW", "ST", "RW", "ST",
        ]
        .iter()
        .enumerate()
        .map(|(i, p)| json!({ "id": i, "position": p, "skill": 60 + i }))
        .collect();
        let eleven = get_best_eleven(&json!(squad), &json!("4-3-3"), &json!(null));
        assert_eq!(eleven.len(), 11);
        assert_eq!(eleven[0]["player"]["position"], json!("GK"));
        assert_eq!(eleven[9]["player"]["id"], json!(11));
    }
}
