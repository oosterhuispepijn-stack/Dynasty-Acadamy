//! The Rust port of `src/logic/match.js`: suspensions, injuries, DNA tactical fit, and the
//! live match engine (`MatchEngine`).
//!
//! A live match is one mutable state object advanced minute by minute, as in the original. The
//! engine functions take it as `&mut Value` and change it in place in the original's order;
//! where the original passes a slot object and finds it by identity, these take its index.

#![forbid(unsafe_code)]

use engine::constants::{DEFAULT_TACTICS, FORMATIONS, MATCH_PRESETS, PLAYING_STYLES, TEAM_TALKS};
use engine::rng::native::{chance, pick, rand, rand_int};
use jsv::{Map, Value, json};
use jsv::{get, is_nullish, items, nn, nn_v, num, number, or, path, same, spread, to_str, truthy};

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
        let strands = engine::constants::native::active_dna_types(dna, academy_level);
        let has = |t: &Value| t.as_str().is_some_and(|t| strands.iter().any(|s| s == t));
        let formation_id = jsv::or_v(get(tactics, "formation"), &DEFAULT_TACTICS["formation"]);
        let style_id = jsv::or_v(get(tactics, "style"), &DEFAULT_TACTICS["style"]);
        let formation = formation_id.as_str().and_then(|f| FORMATIONS.get(f));
        let style = style_id.as_str().and_then(|s| PLAYING_STYLES.get(s));
        let formation_fit = formation.is_some_and(|f| items(get(f, "dnaFit")).iter().any(has));
        let requires = style.map_or(&jsv::UNDEFINED, |s| get(s, "requires"));
        let style_fit = truthy(requires) && has(requires);
        let attack = if style_fit { 0.025 } else { 0.0 };
        let control =
            (if formation_fit { 0.025 } else { 0.0 }) + if style_fit { 0.015 } else { 0.0 };
        (formation_fit, style_fit, attack, control)
    }

    /// `MatchEngine`.
    pub mod match_engine {
        use super::*;

        fn layout(formation_id: &Value) -> Value {
            let id = formation_id.as_str().unwrap_or("4-3-3");
            engine::formation_layouts::native::formation_slots(id).clone()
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
            // An automatic line-up rests tired players when enough fit ones are left (Phase C);
            // a manual line-up is the manager's choice.
            let pool: Vec<&Value> = if lineup.is_none() {
                let floor = engine::constants::rules::ROTATION_FITNESS_FLOOR;
                let rested: Vec<&Value> = pool
                    .iter()
                    .copied()
                    .filter(|p| nn(get(p, "fitness"), 100.0) >= floor)
                    .collect();
                if rested.len() >= slots.len().max(11) {
                    rested
                } else {
                    pool
                }
            } else {
                pool
            };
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
            let t = Value::from(t);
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

        use std::rc::Rc;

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

        // ---------- The typed live engine (ADR-020) ----------
        //
        // The live state as Rust structs: what the engine reads of each player is extracted once,
        // slots and sides are plain fields, and the tactical modifiers are cached while tactics
        // stay the same (after kick-off they are pure: the team talk counts as calm). `Live`
        // converts to and from the original's state object at the edges.

        fn opt(v: &Value) -> Option<f64> {
            if jsv::is_nullish(v) {
                None
            } else {
                Some(num(v))
            }
        }

        /// What the engine reads of a player; `v` is the player object itself.
        pub struct Player {
            pub v: Value,
            id: Value,
            key: String,
            name: String,
            position: Value,
            skill: f64,
            skill_or_50: f64,
            form: Option<f64>,
            fitness_or_100: f64,
            versatility: Option<f64>,
            discipline: Option<f64>,
            composure: Option<f64>,
            professionalism: Option<f64>,
            consistency: Option<f64>,
            stamina: Option<f64>,
            shooting: Option<f64>,
            passing: Option<f64>,
            crossing: Option<f64>,
            injury_susceptibility: Option<f64>,
            big_match: Option<f64>,
            injury_risk_weeks: f64,
            unavailable: bool,
            suspended: bool,
            loaned: bool,
        }

        type P = Rc<Player>;

        impl Player {
            fn from(v: &Value) -> P {
                let personality = |k: &str| opt(path(v, &["personality", k]));
                let attribute = |k: &str| opt(path(v, &["attributes", k]));
                let id = get(v, "id").clone();
                Rc::new(Player {
                    key: to_str(&id),
                    id,
                    name: to_str(get(v, "name")),
                    position: get(v, "position").clone(),
                    skill: num(get(v, "skill")),
                    skill_or_50: nn(get(v, "skill"), 50.0),
                    form: opt(get(v, "form")),
                    fitness_or_100: num(nn_v(get(v, "fitness"), &json!(100))),
                    versatility: personality("versatility"),
                    discipline: personality("discipline"),
                    composure: personality("composure"),
                    professionalism: personality("professionalism"),
                    consistency: personality("consistency"),
                    stamina: attribute("stamina"),
                    shooting: attribute("shooting"),
                    passing: attribute("passing"),
                    crossing: attribute("crossing"),
                    injury_susceptibility: opt(path(v, &["hidden", "injurySusceptibility"])),
                    big_match: opt(path(v, &["hidden", "bigMatchMentality"])),
                    injury_risk_weeks: num(get(v, "injuryRiskWeeks")),
                    unavailable: unavailable(v),
                    suspended: num(get(v, "suspension")) > 0.0,
                    loaned: truthy(get(v, "loanedTo")),
                    v: v.clone(),
                })
            }
            fn pos(&self) -> Option<&str> {
                self.position.as_str()
            }
        }

        /// A place on the pitch.
        pub struct Slot {
            p: P,
            natural_fit: bool,
            entered_minute: f64,
            pitch: Value,
            match_fitness: f64,
            hobbled: bool,
        }

        impl Slot {
            fn to_value(&self) -> Value {
                json!({
                    "player": self.p.v, "naturalFit": self.natural_fit,
                    "enteredMinute": number(self.entered_minute), "pitch": self.pitch,
                    "matchFitness": number(self.match_fitness), "hobbled": self.hobbled
                })
            }
            fn from_value(s: &Value) -> Slot {
                let p = Player::from(get(s, "player"));
                let fitness = nn_v(get(s, "matchFitness"), &json!(p.fitness_or_100)).clone();
                Slot {
                    natural_fit: truthy(get(s, "naturalFit")),
                    entered_minute: or(get(s, "enteredMinute"), 0.0),
                    pitch: get(s, "pitch").clone(),
                    match_fitness: num(&fitness),
                    hobbled: truthy(get(s, "hobbled")),
                    p,
                }
            }
        }

        /// The modifiers `tacticalModifiers` returns.
        pub struct Mods {
            attack: f64,
            defense: f64,
            control: f64,
            tactics: Value,
        }

        /// One team in the match.
        pub struct Side {
            name: Value,
            dna: Value,
            academy_level: Value,
            tactics: Value,
            base_tactics: Value,
            preset: Value,
            talk_modifier: f64,
            half_time_talk: Value,
            eleven: Vec<Slot>,
            bench: Vec<P>,
            subs_used: f64,
            goals: f64,
            shots: f64,
            on_target: f64,
            xg: f64,
            mods: Option<Mods>,
            strength: Option<f64>,
        }

        impl Side {
            fn to_value(&self) -> Value {
                let mut m = Map::with_capacity(17);
                m.insert("name", self.name.clone());
                m.insert("dna", self.dna.clone());
                m.insert("academyLevel", self.academy_level.clone());
                m.insert("tactics", self.tactics.clone());
                m.insert("baseTactics", self.base_tactics.clone());
                m.insert("preset", self.preset.clone());
                m.insert("talkModifier", number(self.talk_modifier));
                m.insert("halfTimeTalk", self.half_time_talk.clone());
                m.insert(
                    "eleven",
                    Value::from(self.eleven.iter().map(Slot::to_value).collect::<Vec<_>>()),
                );
                m.insert(
                    "bench",
                    Value::from(self.bench.iter().map(|p| p.v.clone()).collect::<Vec<_>>()),
                );
                m.insert("subsUsed", number(self.subs_used));
                m.insert("goals", number(self.goals));
                m.insert("shots", number(self.shots));
                m.insert("onTarget", number(self.on_target));
                m.insert("xg", number(self.xg));
                if let Some(mods) = &self.mods {
                    let v = json!({ "attack": number(mods.attack), "defense": number(mods.defense), "control": number(mods.control), "tactics": mods.tactics });
                    m.insert("mods", v);
                }
                if let Some(s) = self.strength {
                    m.insert("strength", number(s));
                }
                Value::from(m)
            }
            fn from_value(s: &Value) -> Side {
                let mods = get(s, "mods");
                Side {
                    name: get(s, "name").clone(),
                    dna: get(s, "dna").clone(),
                    academy_level: get(s, "academyLevel").clone(),
                    tactics: get(s, "tactics").clone(),
                    base_tactics: get(s, "baseTactics").clone(),
                    preset: get(s, "preset").clone(),
                    talk_modifier: num(get(s, "talkModifier")),
                    half_time_talk: get(s, "halfTimeTalk").clone(),
                    eleven: items(get(s, "eleven"))
                        .iter()
                        .map(Slot::from_value)
                        .collect(),
                    bench: items(get(s, "bench")).iter().map(Player::from).collect(),
                    subs_used: num(get(s, "subsUsed")),
                    goals: num(get(s, "goals")),
                    shots: num(get(s, "shots")),
                    on_target: num(get(s, "onTarget")),
                    xg: num(get(s, "xg")),
                    mods: truthy(mods).then(|| Mods {
                        attack: num(get(mods, "attack")),
                        defense: num(get(mods, "defense")),
                        control: num(get(mods, "control")),
                        tactics: get(mods, "tactics").clone(),
                    }),
                    strength: opt(get(s, "strength")),
                }
            }
            fn control(&self) -> f64 {
                self.mods.as_ref().map_or(f64::NAN, |m| m.control)
            }
        }

        /// A live match: the original's state object as Rust data.
        pub struct Live {
            minute: f64,
            finished: bool,
            options: Value,
            ai_sides: Vec<Value>,
            home: Side,
            away: Side,
            events: Vec<Value>,
            scorers: Vec<Value>,
            assists: Vec<Value>,
            injuries: Vec<Value>,
            cards: Vec<Value>,
            momentum: Vec<f64>,
            segment_swing: f64,
            participants: Vec<(P, Value)>,
            starting_lineups: Value,
            minutes: Map,
            fitness_by_id: Map,
            ball: Value,
            /// Tactics changed since the modifiers were computed.
            mods_dirty: bool,
            /// The cached modifiers were computed after kick-off (team talk counted as calm).
            mods_started: bool,
        }

        fn other(key: &str) -> &'static str {
            if key == "home" { "away" } else { "home" }
        }

        fn fail(message: &str) -> Value {
            json!({ "ok": false, "message": message })
        }

        fn same_key(a: &Value, b: &Value) -> bool {
            same(a, b)
        }

        impl Live {
            fn side(&self, key: &str) -> &Side {
                if key == "home" {
                    &self.home
                } else {
                    &self.away
                }
            }
            fn side_mut(&mut self, key: &str) -> &mut Side {
                if key == "home" {
                    &mut self.home
                } else {
                    &mut self.away
                }
            }

            /// `createLive`.
            pub fn create(home_team: &Value, away_team: &Value, options: &Value) -> Live {
                let (home_team, home_tactics) = team_with_tactics(home_team);
                let (away_team, away_tactics) = team_with_tactics(away_team);
                let home = Self::build_side(&home_team, &home_tactics);
                let away = Self::build_side(&away_team, &away_tactics);
                let ids = |s: &Side| {
                    Value::from(s.eleven.iter().map(|x| x.p.id.clone()).collect::<Vec<_>>())
                };
                let starting = json!({ "home": ids(&home), "away": ids(&away) });
                let mut participants: Vec<(P, Value)> = home
                    .eleven
                    .iter()
                    .map(|s| (Rc::clone(&s.p), json!("home")))
                    .collect();
                participants.extend(away.eleven.iter().map(|s| (Rc::clone(&s.p), json!("away"))));
                let mut live = Live {
                    minute: 0.0,
                    finished: false,
                    options: options.clone(),
                    ai_sides: items(jsv::or_v(get(options, "aiSides"), &json!([]))).to_vec(),
                    home,
                    away,
                    events: Vec::new(),
                    scorers: Vec::new(),
                    assists: Vec::new(),
                    injuries: Vec::new(),
                    cards: Vec::new(),
                    momentum: Vec::new(),
                    segment_swing: 0.0,
                    participants,
                    starting_lineups: starting,
                    minutes: Map::new(),
                    fitness_by_id: Map::new(),
                    ball: json!({ "x": 50, "y": 50 }),
                    mods_dirty: true,
                    mods_started: false,
                };
                live.refresh();
                live
            }

            fn build_side(team: &Value, tactics: &Value) -> Side {
                let layout = layout(get(tactics, "formation"));
                let lineup = jsv::nn_v(get(tactics, "lineup"), &Value::Null).clone();
                let squad: Vec<P> = items(get(team, "squad")).iter().map(Player::from).collect();
                let eleven: Vec<Slot> =
                    best_eleven_typed(&squad, get(tactics, "formation"), &lineup)
                        .into_iter()
                        .enumerate()
                        .map(|(i, (p, natural_fit))| Slot {
                            natural_fit,
                            entered_minute: 0.0,
                            pitch: items(&layout).get(i).cloned().unwrap_or(Value::Null),
                            match_fitness: p.fitness_or_100,
                            hobbled: false,
                            p,
                        })
                        .collect();
                let mut bench: Vec<P> = squad
                    .iter()
                    .filter(|p| !eleven.iter().any(|s| same(&s.p.id, &p.id)) && !p.unavailable)
                    .cloned()
                    .collect();
                crate::js::sort(&mut bench, |a, b| b.skill - a.skill);
                bench.truncate(9);
                let mut t = spread(&DEFAULT_TACTICS);
                t.extend(spread(tactics));
                let t = Value::from(t);
                let dna = get(team, "dna");
                Side {
                    name: get(team, "name").clone(),
                    dna: if truthy(dna) {
                        dna.clone()
                    } else {
                        Value::Null
                    },
                    academy_level: jsv::or_v(get(team, "academyLevel"), &json!(1)).clone(),
                    tactics: t.clone(),
                    base_tactics: t,
                    preset: json!("balanced"),
                    talk_modifier: 0.0,
                    half_time_talk: Value::Null,
                    eleven,
                    bench,
                    subs_used: 0.0,
                    goals: 0.0,
                    shots: 0.0,
                    on_target: 0.0,
                    xg: 0.0,
                    mods: None,
                    strength: None,
                }
            }

            /// The original's state object.
            pub fn to_value(&self) -> Value {
                let participants: Vec<Value> = self
                    .participants
                    .iter()
                    .map(|(p, side)| json!({ "player": p.v, "side": side }))
                    .collect();
                let mut m = Map::with_capacity(18);
                m.insert("minute", number(self.minute));
                m.insert("finished", Value::Bool(self.finished));
                m.insert("options", self.options.clone());
                m.insert("aiSides", Value::from(self.ai_sides.clone()));
                m.insert("home", self.home.to_value());
                m.insert("away", self.away.to_value());
                m.insert("events", Value::from(self.events.clone()));
                m.insert("scorers", Value::from(self.scorers.clone()));
                m.insert("assists", Value::from(self.assists.clone()));
                m.insert("injuries", Value::from(self.injuries.clone()));
                m.insert("cards", Value::from(self.cards.clone()));
                m.insert(
                    "momentum",
                    Value::from(self.momentum.iter().map(|x| number(*x)).collect::<Vec<_>>()),
                );
                m.insert("segmentSwing", number(self.segment_swing));
                m.insert("participants", Value::from(participants));
                m.insert("startingLineups", self.starting_lineups.clone());
                m.insert("minutes", Value::from(self.minutes.clone()));
                m.insert("fitnessById", Value::from(self.fitness_by_id.clone()));
                m.insert("ball", self.ball.clone());
                Value::from(m)
            }

            /// A state object as a `Live`.
            pub fn from_value(s: &Value) -> Live {
                Live {
                    minute: num(get(s, "minute")),
                    finished: truthy(get(s, "finished")),
                    options: get(s, "options").clone(),
                    ai_sides: items(get(s, "aiSides")).to_vec(),
                    home: Side::from_value(get(s, "home")),
                    away: Side::from_value(get(s, "away")),
                    events: items(get(s, "events")).to_vec(),
                    scorers: items(get(s, "scorers")).to_vec(),
                    assists: items(get(s, "assists")).to_vec(),
                    injuries: items(get(s, "injuries")).to_vec(),
                    cards: items(get(s, "cards")).to_vec(),
                    momentum: items(get(s, "momentum")).iter().map(num).collect(),
                    segment_swing: num(get(s, "segmentSwing")),
                    participants: items(get(s, "participants"))
                        .iter()
                        .map(|e| (Player::from(get(e, "player")), get(e, "side").clone()))
                        .collect(),
                    starting_lineups: get(s, "startingLineups").clone(),
                    minutes: spread(get(s, "minutes")),
                    fitness_by_id: spread(get(s, "fitnessById")),
                    ball: get(s, "ball").clone(),
                    mods_dirty: true,
                    mods_started: false,
                }
            }

            fn event(&mut self, kind: &'static str, team: &str, text: String) {
                self.events.push(json!({ "minute": number(self.minute), "type": kind, "team": team, "text": text }));
            }

            /// `refreshLiveStrengths`.
            pub fn refresh(&mut self) {
                let started = self.minute > 0.0;
                if !started || self.mods_dirty || !self.mods_started {
                    let effective = |t: &Value| {
                        if started {
                            let mut c = spread(t);
                            c.insert("teamTalk", json!("calm"));
                            Value::from(c)
                        } else {
                            t.clone()
                        }
                    };
                    let parse = |v: Value| Mods {
                        attack: num(get(&v, "attack")),
                        defense: num(get(&v, "defense")),
                        control: num(get(&v, "control")),
                        tactics: get(&v, "tactics").clone(),
                    };
                    let home = tactical_modifiers(
                        &effective(&self.home.tactics),
                        &self.away.tactics,
                        &self.home.dna,
                        &self.home.academy_level,
                    );
                    self.home.mods = Some(parse(home));
                    let away = tactical_modifiers(
                        &effective(&self.away.tactics),
                        &self.home.tactics,
                        &self.away.dna,
                        &self.away.academy_level,
                    );
                    self.away.mods = Some(parse(away));
                    self.mods_dirty = false;
                    self.mods_started = started;
                }
                for key in ["home", "away"] {
                    let side = self.side(key);
                    let talk = if side.talk_modifier != 0.0 && !side.talk_modifier.is_nan() {
                        side.talk_modifier
                    } else {
                        0.0
                    };
                    let base =
                        strength_of(&side.eleven) * (1.0 + side.control() * 0.3) * (1.0 + talk);
                    let strength = base + if key == "home" { 2.0 } else { 0.0 };
                    self.side_mut(key).strength = Some(strength);
                }
            }

            /// `stepLive`.
            pub fn step(&mut self, minutes: f64) {
                let mut i = 0.0;
                while i < minutes && !self.finished {
                    self.minute += 1.0;
                    for side in self.ai_sides.clone() {
                        self.ai_manage(side_key(&side));
                    }
                    self.simulate_minute();
                    self.drain();
                    self.refresh();
                    if self.minute % 15.0 == 0.0 {
                        self.momentum
                            .push(jsv::max(-1.0, jsv::min(1.0, self.segment_swing)));
                        self.segment_swing = 0.0;
                    }
                    if self.minute >= 90.0 {
                        self.finished = true;
                    }
                    i += 1.0;
                }
            }

            /// `drainFitness`.
            pub fn drain(&mut self) {
                for key in ["home", "away"] {
                    let side = self.side(key);
                    let t = &side.tactics;
                    let style = get(t, "style")
                        .as_str()
                        .and_then(|s| PLAYING_STYLES.get(s))
                        .unwrap_or(&Value::Null);
                    let tempo = 1.0 + (nn(get(t, "tempo"), 50.0) - 50.0) / 100.0 * 0.6;
                    let press = 1.0 + (nn(get(t, "pressingHeight"), 50.0) - 50.0) / 100.0 * 0.6;
                    let style_factor = nn(get(style, "fatigue"), 1.0);
                    let intensity = BASE_FITNESS_DRAIN
                        * jsv::max(0.3, tempo)
                        * jsv::max(0.3, press)
                        * style_factor;
                    let side = if key == "home" {
                        &mut self.home
                    } else {
                        &mut self.away
                    };
                    for slot in &mut side.eleven {
                        let stamina = slot.p.stamina.unwrap_or(50.0);
                        let stamina_factor = 1.0 - ((stamina - 50.0) / 50.0) * 0.4;
                        let hobbled = if slot.hobbled { 1.8 } else { 1.0 };
                        let loss = intensity * jsv::max(0.4, stamina_factor) * hobbled;
                        slot.match_fitness = jsv::max(0.0, slot.match_fitness - loss);
                        jsv::put_ref(
                            &mut self.fitness_by_id,
                            &slot.p.key,
                            number(slot.match_fitness),
                        );
                    }
                }
            }

            /// `simulateLiveMinute`.
            pub fn simulate_minute(&mut self) {
                let minute = self.minute;
                let hs = self.home.strength.unwrap_or(f64::NAN);
                let home_share = hs / (hs + self.away.strength.unwrap_or(f64::NAN));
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
                self.ball = json!({ "x": number(x), "y": number(y) });

                let atk_attack = self.side(atk).mods.as_ref().map_or(f64::NAN, |m| m.attack);
                let def_defense = self.side(def).mods.as_ref().map_or(f64::NAN, |m| m.defense);
                if chance(0.055 * (1.0 + atk_attack) * (1.0 - def_defense * 0.5)) {
                    let shot_xg = 0.05 + rand() * 0.35;
                    let a = self.side_mut(atk);
                    a.shots += 1.0;
                    a.xg += shot_xg;
                    self.segment_swing += sign * 0.2;
                    let x = if is_home {
                        rand_int(78.0, 95.0)
                    } else {
                        rand_int(5.0, 22.0)
                    };
                    let y = rand_int(30.0, 70.0);
                    self.ball = json!({ "x": number(x), "y": number(y) });
                    let conversion = (self.side(atk).strength.unwrap_or(f64::NAN) / 100.0)
                        * (0.28 + atk_attack * 0.25);
                    if chance(conversion) {
                        let scorer = pick_scorer_typed(&self.side(atk).eleven);
                        let assister = scorer
                            .as_ref()
                            .and_then(|s| pick_assister_typed(&self.side(atk).eleven, &s.id));
                        let a = self.side_mut(atk);
                        a.goals += 1.0;
                        a.on_target += 1.0;
                        if let Some(s) = &scorer {
                            self.scorers.push(s.id.clone());
                        }
                        if let Some(a) = &assister {
                            self.assists.push(a.id.clone());
                        }
                        let scorer_name = scorer.as_ref().map_or("Unknown", |s| s.name.as_str());
                        let assist = assister
                            .as_ref()
                            .map_or_else(String::new, |a| format!(" (assist: {})", a.name));
                        let text = format!("GOAL! {scorer_name} scores{assist}");
                        self.event("goal", atk, text);
                        self.segment_swing += sign * 0.6;
                        self.ball = json!({ "x": if is_home { 97 } else { 3 }, "y": 50 });
                    } else if chance(0.45) {
                        self.side_mut(atk).on_target += 1.0;
                        if shot_xg > 0.3 {
                            let shooter = pick_scorer_typed(&self.side(atk).eleven);
                            let name = shooter
                                .as_ref()
                                .map_or("The attack", |s| s.name.as_str())
                                .to_string();
                            self.event("chance", atk, format!("Big chance! {name} forces a save"));
                        }
                    }
                }

                // Cards: pressing and low discipline raise the risk; a second yellow is a red.
                let def_count = self.side(def).eleven.len();
                let pressing = self
                    .side(def)
                    .mods
                    .as_ref()
                    .map_or(f64::NAN, |m| num(get(&m.tactics, "pressingHeight")));
                if def_count > 0 && chance(0.006 + (pressing - 50.0) / 12000.0) {
                    let index = (rand() * def_count as f64).floor() as usize;
                    let p = Rc::clone(&self.side(def).eleven[index].p);
                    let discipline = p.discipline.unwrap_or(10.0);
                    if chance(0.06 + jsv::max(0.0, 10.0 - discipline) / 200.0) {
                        self.cards
                            .push(json!({ "playerId": p.id, "card": "red", "team": def }));
                        self.event("red-card", def, format!("RED CARD for {}", p.name));
                        self.send_off(def, index);
                    } else {
                        self.cards
                            .push(json!({ "playerId": p.id, "card": "yellow", "team": def }));
                        let yellows = self
                            .cards
                            .iter()
                            .filter(|c| {
                                same(get(c, "playerId"), &p.id) && get(c, "card") == "yellow"
                            })
                            .count();
                        if yellows >= 2 {
                            self.cards.push(json!({ "playerId": p.id, "card": "red", "team": def, "secondYellow": true }));
                            self.event(
                                "red-card",
                                def,
                                format!("Second yellow! {} is sent off", p.name),
                            );
                            self.send_off(def, index);
                        } else {
                            self.event("yellow-card", def, format!("Yellow card for {}", p.name));
                        }
                    }
                }

                // Injuries: an injured player comes off when a substitution is left.
                if minute % 9.0 == 0.0 {
                    let side_key = if chance(0.5) { "home" } else { "away" };
                    let count = self.side(side_key).eleven.len();
                    if count > 0 {
                        let index = (rand() * count as f64).floor() as usize;
                        let p = Rc::clone(&self.side(side_key).eleven[index].p);
                        // Tired legs get hurt more (Phase C): +100% risk per
                        // FATIGUE_INJURY_SCALE points below FATIGUE_INJURY_THRESHOLD.
                        let tired = {
                            use engine::constants::rules::{
                                FATIGUE_INJURY_SCALE, FATIGUE_INJURY_THRESHOLD,
                            };
                            let f = self.side(side_key).eleven[index].match_fitness;
                            1.0 + jsv::max(0.0, FATIGUE_INJURY_THRESHOLD - f) / FATIGUE_INJURY_SCALE
                        };
                        let multiplier_key = if side_key == "home" {
                            "homeInjuryMultiplier"
                        } else {
                            "awayInjuryMultiplier"
                        };
                        let side_multiplier = num(nn_v(
                            get(&self.options, multiplier_key),
                            nn_v(get(&self.options, "injuryMultiplier"), &json!(1)),
                        ));
                        let private_life = if p.injury_risk_weeks > 0.0 { 1.75 } else { 1.0 };
                        let susceptibility = p.injury_susceptibility.unwrap_or(50.0);
                        if let Some(injury) = roll_injury(
                            susceptibility,
                            side_multiplier * private_life * tired * 0.6,
                        ) && !self
                            .injuries
                            .iter()
                            .any(|i| same(get(i, "playerId"), &p.id))
                        {
                            let mut entry = Map::new();
                            entry.insert("playerId", p.id.clone());
                            entry.extend(spread(&injury));
                            self.injuries.push(Value::from(entry));
                            let text = format!(
                                "{} is injured ({}, ~{}w)",
                                p.name,
                                to_str(get(&injury, "type")),
                                to_str(get(&injury, "weeksOut"))
                            );
                            self.event("injury", side_key, text);
                            self.force_injury_sub(side_key, index);
                        }
                    }
                }
            }

            /// `recordMinutes`.
            pub fn record_minutes(&mut self, side_key: &str, index: usize) {
                let Some(slot) = self.side(side_key).eleven.get(index) else {
                    return;
                };
                let played = jsv::max(0.0, self.minute - slot.entered_minute);
                let (key, fitness) = (slot.p.key.clone(), slot.match_fitness);
                let total = or(self.minutes.get(&key).unwrap_or(&jsv::UNDEFINED), 0.0) + played;
                jsv::put(&mut self.minutes, key.clone(), number(total));
                jsv::put(&mut self.fitness_by_id, key, number(fitness));
            }

            /// `sendOff`.
            pub fn send_off(&mut self, side_key: &str, index: usize) {
                if index >= self.side(side_key).eleven.len() {
                    return;
                }
                self.record_minutes(side_key, index);
                self.side_mut(side_key).eleven.remove(index);
                self.refresh();
            }

            /// `forceInjurySub`.
            pub fn force_injury_sub(&mut self, side_key: &str, index: usize) {
                let side = self.side(side_key);
                let injured = Rc::clone(&side.eleven[index].p);
                if side.subs_used < MAX_SUBS && !side.bench.is_empty() {
                    let scored = side
                        .bench
                        .iter()
                        .map(|p| (p, fit(&p.position, &injured.position)));
                    let best = best_by(scored, |(a, sa), (b, sb)| {
                        sa > sb || (sa == sb && a.skill > b.skill)
                    });
                    if let Some((replacement, _)) = best {
                        let in_id = replacement.id.clone();
                        self.substitute(side_key, &injured.id, &in_id, true);
                    }
                    return;
                }
                if !self.side(side_key).eleven[index].hobbled {
                    self.side_mut(side_key).eleven[index].hobbled = true;
                    let text = format!(
                        "{} plays on injured - no substitutions left and clearly hampered",
                        injured.name
                    );
                    self.event("injury", side_key, text);
                    self.refresh();
                }
            }

            /// `substituteLive`.
            pub fn substitute(
                &mut self,
                side_key: &str,
                out_id: &Value,
                in_id: &Value,
                forced: bool,
            ) -> Value {
                if self.finished {
                    return fail("The match is over.");
                }
                let side = self.side(side_key);
                if side.subs_used >= MAX_SUBS {
                    return fail("No substitutions left.");
                }
                let out_index = side.eleven.iter().position(|s| same_key(&s.p.id, out_id));
                let in_index = side.bench.iter().position(|p| same_key(&p.id, in_id));
                let (Some(out_index), Some(in_index)) = (out_index, in_index) else {
                    return fail("Invalid substitution.");
                };
                self.record_minutes(side_key, out_index);
                let minute = self.minute;
                let side = self.side_mut(side_key);
                let in_player = side.bench.remove(in_index);
                let out_slot = &side.eleven[out_index];
                let natural = fit(&in_player.position, &out_slot.p.position) >= 2.0;
                let out_name = out_slot.p.name.clone();
                let pitch = out_slot.pitch.clone();
                side.eleven[out_index] = Slot {
                    p: Rc::clone(&in_player),
                    natural_fit: natural,
                    entered_minute: minute,
                    pitch,
                    match_fitness: in_player.fitness_or_100,
                    hobbled: false,
                };
                side.subs_used += 1.0;
                self.participants
                    .push((Rc::clone(&in_player), Value::str(side_key)));
                jsv::put_ref(
                    &mut self.fitness_by_id,
                    &in_player.key,
                    number(in_player.fitness_or_100),
                );
                let label = if forced {
                    "Forced substitution"
                } else {
                    "Substitution"
                };
                self.event(
                    "sub",
                    side_key,
                    format!("{label}: {} on for {out_name}", in_player.name),
                );
                self.refresh();
                json!({ "ok": true })
            }

            /// `applyPresetLive`.
            pub fn apply_preset(&mut self, side_key: &str, preset_id: &Value) -> Value {
                let preset = preset_id.as_str().and_then(|p| MATCH_PRESETS.get(p));
                let Some(preset) = preset.filter(|_| !self.finished) else {
                    return json!({ "ok": false });
                };
                let side = self.side_mut(side_key);
                let mut tactics = spread(&side.tactics);
                for k in ["tempo", "passRisk", "defensiveLine", "pressingHeight"] {
                    let v = clamp_slider(num(get(&side.base_tactics, k)) + num(get(preset, k)));
                    tactics.insert(k, number(v));
                }
                side.tactics = Value::from(tactics);
                side.preset = preset_id.clone();
                let name = to_str(&side.name);
                self.mods_dirty = true;
                if self.minute > 0.0 {
                    self.event(
                        "tactic",
                        side_key,
                        format!("{name} switch to {}", to_str(get(preset, "name"))),
                    );
                }
                self.refresh();
                json!({ "ok": true })
            }

            fn set_both(&mut self, side_key: &str, field: &'static str, value: Value) {
                let side = self.side_mut(side_key);
                for t in [&mut side.tactics, &mut side.base_tactics] {
                    let mut m = spread(t);
                    m.insert(field, value.clone());
                    *t = Value::from(m);
                }
                self.mods_dirty = true;
            }

            /// `setLiveTactic`.
            pub fn set_tactic(&mut self, side_key: &str, field: &Value, value: &Value) -> Value {
                if self.finished {
                    return fail("The match is over.");
                }
                let field_name = field.as_str().unwrap_or_default();
                if field_name == "style" {
                    if value.as_str().and_then(|s| PLAYING_STYLES.get(s)).is_none() {
                        return fail("Unknown playing style.");
                    }
                    self.set_both(side_key, "style", value.clone());
                } else if let Some(&slider) = LIVE_SLIDER_FIELDS.iter().find(|f| **f == field_name)
                {
                    self.set_both(side_key, slider, number(clamp_slider(num(value))));
                } else {
                    return fail("Unknown tactical control.");
                }
                self.side_mut(side_key).preset = json!("custom");
                if self.minute > 0.0 {
                    let name = to_str(&self.side(side_key).name);
                    self.event(
                        "tactic",
                        side_key,
                        format!("{name} adjust {}", to_str(field)),
                    );
                }
                self.refresh();
                json!({ "ok": true })
            }

            /// `setLiveFormation`.
            pub fn set_formation(&mut self, side_key: &str, formation_id: &Value) -> Value {
                if self.finished {
                    return fail("The match is over.");
                }
                if formation_id
                    .as_str()
                    .and_then(|f| engine::formation_layouts::FORMATION_LAYOUTS.get(f))
                    .is_none()
                {
                    return fail("Unknown formation.");
                }
                let slots = layout(formation_id);
                let side = self.side_mut(side_key);
                let mut available: Vec<Slot> = std::mem::take(&mut side.eleven);
                let mut new_eleven = Vec::with_capacity(available.len());
                for slot in items(&slots) {
                    if available.is_empty() {
                        break;
                    }
                    let (mut best_index, mut best_score) = (0, f64::NEG_INFINITY);
                    for (i, entry) in available.iter().enumerate() {
                        let score =
                            fit(&entry.p.position, get(slot, "role")) * 100.0 + entry.p.skill;
                        if score > best_score {
                            best_score = score;
                            best_index = i;
                        }
                    }
                    let mut entry = available.remove(best_index);
                    entry.natural_fit = same(&entry.p.position, get(slot, "role"));
                    entry.pitch = slot.clone();
                    new_eleven.push(entry);
                }
                new_eleven.extend(available);
                side.eleven = new_eleven;
                self.set_both(side_key, "formation", formation_id.clone());
                if self.minute > 0.0 {
                    let name = to_str(&self.side(side_key).name);
                    self.event(
                        "tactic",
                        side_key,
                        format!("{name} switch to {}", to_str(formation_id)),
                    );
                }
                self.refresh();
                json!({ "ok": true })
            }

            /// `applyHalfTimeTalk`.
            pub fn half_time_talk(&mut self, side_key: &str, talk_id: &Value) -> Value {
                if self.finished {
                    return fail("The match is over.");
                }
                if !(44.0..=46.0).contains(&self.minute) {
                    return fail("Team talks are given at half-time.");
                }
                let Some(talk) = talk_id.as_str().and_then(|t| TEAM_TALKS.get(t)) else {
                    return fail("Unknown team talk.");
                };
                let side = self.side(side_key);
                if side.eleven.is_empty() {
                    return fail("No players on the pitch.");
                }
                let boost = get(talk, "boost");
                let (mut sum, mut backfires) = (0.0, 0.0);
                for slot in &side.eleven {
                    let composure = slot.p.composure.unwrap_or(10.0);
                    let professionalism = slot.p.professionalism.unwrap_or(10.0);
                    let factor = ((composure + professionalism) / 2.0 - 10.0) / 10.0;
                    if !truthy(boost) {
                        sum += 0.006 * jsv::max(0.0, factor);
                        continue;
                    }
                    let backfire_chance =
                        or(get(talk, "backfire"), 0.0) * jsv::max(0.0, 1.0 - factor);
                    if chance(backfire_chance) {
                        backfires += 1.0;
                        sum += -num(boost) * (0.6 + jsv::max(0.0, -factor));
                    } else {
                        sum += num(boost) * (1.0 + factor);
                    }
                }
                let modifier = sum / side.eleven.len() as f64;
                let name = to_str(&side.name);
                let side = self.side_mut(side_key);
                side.talk_modifier = modifier;
                side.half_time_talk = talk_id.clone();
                let reaction = if modifier > 0.02 {
                    "The players respond"
                } else if modifier < -0.02 {
                    "It falls flat in the dressing room"
                } else {
                    "A measured response"
                };
                self.event(
                    "tactic",
                    side_key,
                    format!(
                        "{name} half-time talk: {} - {reaction}",
                        to_str(get(talk, "name"))
                    ),
                );
                self.refresh();
                json!({ "ok": true, "talkModifier": number(modifier), "backfires": number(backfires) })
            }

            /// `aiManage`.
            pub fn ai_manage(&mut self, side_key: &str) {
                let diff = self.side(side_key).goals - self.side(other(side_key)).goals;
                let minute = self.minute;
                let preset_is = |l: &Live, p: &str| l.side(side_key).preset == p;
                if minute == 60.0 && diff < 0.0 && !preset_is(self, "chase-goal") {
                    self.apply_preset(side_key, &json!("chase-goal"));
                }
                if minute == 78.0 && diff < 0.0 && !preset_is(self, "all-out-attack") {
                    self.apply_preset(side_key, &json!("all-out-attack"));
                }
                if minute == 75.0 && diff > 0.0 && !preset_is(self, "protect-lead") {
                    self.apply_preset(side_key, &json!("protect-lead"));
                }
                let side = self.side(side_key);
                let window = [60.0, 68.0, 76.0, 84.0].contains(&minute);
                if !(window && side.subs_used < MAX_SUBS && !side.bench.is_empty()) {
                    return;
                }
                let outfield: Vec<&Slot> = side
                    .eleven
                    .iter()
                    .filter(|s| s.p.pos() != Some("GK") && s.entered_minute == 0.0)
                    .collect();
                if outfield.is_empty() {
                    return;
                }
                let tired = best_by(
                    outfield.iter().filter(|s| s.match_fitness < 60.0),
                    |a, b| a.match_fitness < b.match_fitness,
                );
                let target =
                    tired.or_else(|| best_by(outfield.iter(), |a, b| a.p.skill < b.p.skill));
                let Some(target) = target else { return };
                let scored = side
                    .bench
                    .iter()
                    .map(|p| (p, fit(&p.position, &target.p.position)));
                let best = best_by(scored, |(a, sa), (b, sb)| {
                    sa > sb || (sa == sb && a.skill > b.skill)
                });
                let tolerance = if tired.is_some() { 10.0 } else { 4.0 };
                if let Some((best, _)) = best
                    && best.skill >= target.p.skill - tolerance
                {
                    let (out_id, in_id) = (target.p.id.clone(), best.id.clone());
                    self.substitute(side_key, &out_id, &in_id, false);
                }
            }

            /// `finalizeLive`: the result (the state stays as it is).
            pub fn finalize(&self) -> Value {
                let (home, away) = (&self.home, &self.away);
                let (hg, ag) = (home.goals, away.goals);
                let (home_win, away_win) = (hg > ag, ag > hg);
                let big_match = truthy(get(&self.options, "bigMatch"));
                let mut ratings = Map::new();
                for (p, side) in &self.participants {
                    let is_home = side == "home";
                    let consistency = p.consistency.unwrap_or(10.0);
                    let variance = 1.0 - jsv::max(-0.4, jsv::min(0.4, (consistency - 10.0) / 25.0));
                    let mut rating = 6.0 + (rand() - 0.4) * variance;
                    rating += self.scorers.iter().filter(|x| same(x, &p.id)).count() as f64 * 0.9;
                    rating += self.assists.iter().filter(|x| same(x, &p.id)).count() as f64 * 0.5;
                    if (is_home && home_win) || (!is_home && away_win) {
                        rating += 0.4;
                    }
                    if self
                        .cards
                        .iter()
                        .any(|c| same(get(c, "playerId"), &p.id) && get(c, "card") == "red")
                    {
                        rating -= 1.5;
                    }
                    if big_match {
                        rating += (p.big_match.unwrap_or(50.0) - 50.0) / 60.0;
                    }
                    jsv::put(
                        &mut ratings,
                        p.key.clone(),
                        number(jsv::max(
                            3.0,
                            jsv::min(10.0, jsv::round(rating * 10.0) / 10.0),
                        )),
                    );
                }
                let (hs, aws) = (
                    home.strength.unwrap_or(f64::NAN),
                    away.strength.unwrap_or(f64::NAN),
                );
                let home_share = hs / (hs + aws);
                let possession = jsv::round(
                    50.0 + (home.control() - away.control()) * 30.0 + (home_share - 0.5) * 40.0,
                );
                let possession = jsv::max(25.0, jsv::min(75.0, possession));
                let mut minutes = self.minutes.clone();
                let mut fitness = self.fitness_by_id.clone();
                for side in [home, away] {
                    for slot in &side.eleven {
                        let played = jsv::max(0.0, self.minute - slot.entered_minute);
                        let total =
                            or(minutes.get(&slot.p.key).unwrap_or(&jsv::UNDEFINED), 0.0) + played;
                        jsv::put_ref(&mut minutes, &slot.p.key, number(total));
                        jsv::put_ref(
                            &mut fitness,
                            &slot.p.key,
                            number(jsv::round(slot.match_fitness)),
                        );
                    }
                }
                for value in fitness.values_mut() {
                    *value = number(jsv::round(num(value)));
                }
                let played: Vec<Value> = self
                    .participants
                    .iter()
                    .map(|(p, _)| p.id.clone())
                    .collect();
                let xg = |s: &Side| number(jsv::round(s.xg * 100.0) / 100.0);
                let result = if hg > ag {
                    "H"
                } else if hg < ag {
                    "A"
                } else {
                    "D"
                };
                json!({
                    "homeGoals": number(hg), "awayGoals": number(ag),
                    "scorers": self.scorers, "assists": self.assists,
                    "injuries": self.injuries, "cards": self.cards,
                    "events": self.events,
                    "momentum": Value::from(self.momentum.iter().map(|x| number(*x)).collect::<Vec<_>>()),
                    "ratings": ratings, "minutes": minutes, "fitness": fitness,
                    "stats": {
                        "possession": [number(possession), number(100.0 - possession)],
                        "shots": [number(home.shots), number(away.shots)],
                        "onTarget": [number(home.on_target), number(away.on_target)],
                        "xG": [xg(home), xg(away)]
                    },
                    "homeLineup": get(&self.starting_lineups, "home"), "awayLineup": get(&self.starting_lineups, "away"),
                    "playedPlayers": played,
                    "homeCleanSheet": ag == 0.0, "awayCleanSheet": hg == 0.0, "result": result
                })
            }
        }

        /// `getBestEleven` on typed players: (player, natural fit) for each formation slot.
        fn best_eleven_typed(
            squad: &[P],
            formation_id: &Value,
            lineup_ids: &Value,
        ) -> Vec<(P, bool)> {
            if squad.is_empty() {
                return Vec::new();
            }
            let available: Vec<&P> = squad.iter().filter(|p| !p.unavailable).collect();
            let not_suspended: Vec<&P> =
                squad.iter().filter(|p| !p.suspended && !p.loaned).collect();
            let pool: Vec<&P> = if available.len() >= 11 {
                available
            } else if not_suspended.len() >= 11 {
                not_suspended
            } else {
                squad.iter().filter(|p| !p.loaned).collect()
            };
            let id = if jsv::is_undefined(formation_id) {
                "4-3-3"
            } else {
                formation_id.as_str().unwrap_or("")
            };
            let slots = items(engine::formation_layouts::native::formation_slots(id));
            let lineup = lineup_ids
                .as_array()
                .filter(|l| l.len() == slots.len() && l.iter().any(|id| !id.is_null()));
            let mut used: Vec<&Value> = Vec::with_capacity(11);
            let mut eleven: Vec<Option<(P, bool)>> = Vec::with_capacity(slots.len());
            for (index, slot) in slots.iter().enumerate() {
                // `poolById.get(id)`: the last pool player with that id.
                let assigned =
                    lineup.and_then(|l| pool.iter().rev().find(|p| same(&p.id, &l[index])));
                match assigned {
                    Some(p) if !used.iter().any(|u| same(u, &p.id)) => {
                        used.push(&p.id);
                        eleven.push(Some((Rc::clone(p), same(&p.position, get(slot, "role")))));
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
                    .filter(|p| !used.iter().any(|u| same(u, &p.id)))
                    .map(|p| (*p, fit(&p.position, role)));
                let best = best_by(candidates, |(a, sa), (b, sb)| {
                    sa > sb || (sa == sb && a.skill > b.skill)
                });
                if let Some((p, _)) = best {
                    used.push(&p.id);
                    eleven[index] = Some((Rc::clone(p), same(&p.position, role)));
                }
            }
            let mut filled: Vec<(P, bool)> = eleven.into_iter().flatten().collect();
            let mut remaining: Vec<&P> = pool
                .iter()
                .filter(|p| !used.iter().any(|u| same(u, &p.id)))
                .copied()
                .collect();
            crate::js::sort(&mut remaining, |a, b| b.skill - a.skill);
            for p in remaining {
                if filled.len() >= 11 {
                    break;
                }
                filled.push((Rc::clone(p), false));
            }
            filled
        }

        /// `calculateStrength` on typed slots.
        fn strength_of(slots: &[Slot]) -> f64 {
            if slots.is_empty() {
                return 10.0;
            }
            let total = slots.iter().fold(0.0, |sum, slot| {
                let p = &slot.p;
                let versatility = p.versatility.unwrap_or(10.0);
                let fit_penalty = if slot.natural_fit {
                    1.0
                } else {
                    jsv::min(0.97, 0.88 + jsv::max(0.0, versatility - 10.0) * 0.008)
                };
                let form_factor = 0.92 + (p.form.unwrap_or(50.0) / 100.0) * 0.16;
                let fitness_factor = 0.85 + (slot.match_fitness / 100.0) * 0.15;
                let hobble = if slot.hobbled {
                    HOBBLED_STRENGTH_FACTOR
                } else {
                    1.0
                };
                sum + p.skill * fit_penalty * form_factor * fitness_factor * hobble
            });
            total / jsv::max(11.0, slots.len() as f64)
        }

        /// A weighted pick over typed slots (`pickScorer`, `pickAssister`).
        fn weighted_pick_typed<'a>(
            slots: impl Iterator<Item = &'a Slot>,
            weight_of: impl Fn(&Player) -> Option<f64>,
        ) -> Option<P> {
            let mut players: Vec<(&P, f64)> = Vec::with_capacity(11);
            for slot in slots {
                if let Some(w) = weight_of(&slot.p) {
                    players.push((&slot.p, w));
                }
            }
            let total: f64 = players.iter().map(|(_, w)| w).sum();
            if total <= 0.0 {
                return None;
            }
            let mut index = (rand() * total).floor();
            for (p, w) in players {
                if index < w {
                    return Some(Rc::clone(p));
                }
                index -= w;
            }
            None
        }

        fn pick_scorer_typed(slots: &[Slot]) -> Option<P> {
            weighted_pick_typed(slots.iter(), |p| {
                let base = scorer_weight(p.pos())?;
                let ability = p.shooting.unwrap_or(p.skill_or_50) / 50.0;
                Some(jsv::max(1.0, jsv::round(base * ability)))
            })
        }

        fn pick_assister_typed(slots: &[Slot], scorer_id: &Value) -> Option<P> {
            let candidates: Vec<&Slot> =
                slots.iter().filter(|s| !same(&s.p.id, scorer_id)).collect();
            if candidates.is_empty() || chance(0.2) {
                return None;
            }
            weighted_pick_typed(candidates.into_iter(), |p| {
                let base = assister_weight(p.pos())?;
                let a = (p.passing.unwrap_or(p.skill_or_50) + p.crossing.unwrap_or(p.skill_or_50))
                    / 100.0;
                Some(jsv::max(1.0, jsv::round(base * a)))
            })
        }

        /// `pickScorer`'s position weights (`None` for keepers).
        fn scorer_weight(position: Option<&str>) -> Option<f64> {
            Some(match position {
                Some("ST") => 11.0,
                Some("CF") => 9.0,
                Some("RW" | "LW") => 8.0,
                Some("CAM") => 6.0,
                Some("CM" | "RM" | "LM") => 4.0,
                Some("CDM" | "RB" | "LB" | "RWB" | "LWB") => 2.0,
                Some("CB") => 1.0,
                Some("GK") => return None,
                _ => 1.0,
            })
        }

        /// `pickAssister`'s position weights (`None` for keepers).
        fn assister_weight(position: Option<&str>) -> Option<f64> {
            Some(match position {
                Some("CAM") => 8.0,
                Some("CM" | "RW" | "LW" | "RM" | "LM") => 7.0,
                Some("CF") => 6.0,
                Some("RWB" | "LWB") => 5.0,
                Some("ST" | "RB" | "LB" | "CDM") => 4.0,
                Some("CB") => 1.0,
                Some("GK") => return None,
                _ => 1.0,
            })
        }

        // ---------- The original's state-object API, through `Live` ----------

        fn with_live<R>(state: &mut Value, f: impl FnOnce(&mut Live) -> R) -> R {
            let mut live = Live::from_value(state);
            let result = f(&mut live);
            *state = live.to_value();
            result
        }

        /// `createLive`: the match state at kick-off.
        pub fn create_live(home_team: &Value, away_team: &Value, options: &Value) -> Value {
            Live::create(home_team, away_team, options).to_value()
        }

        /// `refreshLiveStrengths`.
        pub fn refresh_live_strengths(state: &mut Value) {
            with_live(state, Live::refresh);
        }

        /// `stepLive`.
        pub fn step_live(state: &mut Value, minutes: f64) {
            with_live(state, |l| l.step(minutes));
        }

        /// `drainFitness`.
        pub fn drain_fitness(state: &mut Value) {
            with_live(state, Live::drain);
        }

        /// `simulateLiveMinute`.
        pub fn simulate_live_minute(state: &mut Value) {
            with_live(state, Live::simulate_minute);
        }

        /// `recordMinutes`.
        pub fn record_minutes(state: &mut Value, side_key: &str, index: usize) {
            with_live(state, |l| l.record_minutes(side_key, index));
        }

        /// `sendOff`.
        pub fn send_off(state: &mut Value, side_key: &str, index: usize) {
            with_live(state, |l| l.send_off(side_key, index));
        }

        /// `forceInjurySub`.
        pub fn force_injury_sub(state: &mut Value, side_key: &str, index: usize) {
            with_live(state, |l| l.force_injury_sub(side_key, index));
        }

        /// `substituteLive`.
        pub fn substitute_live(
            state: &mut Value,
            side_key: &str,
            out_id: &Value,
            in_id: &Value,
            forced: bool,
        ) -> Value {
            with_live(state, |l| l.substitute(side_key, out_id, in_id, forced))
        }

        /// `applyPresetLive`.
        pub fn apply_preset_live(state: &mut Value, side_key: &str, preset_id: &Value) -> Value {
            with_live(state, |l| l.apply_preset(side_key, preset_id))
        }

        /// `setLiveTactic`.
        pub fn set_live_tactic(
            state: &mut Value,
            side_key: &str,
            field: &Value,
            value: &Value,
        ) -> Value {
            with_live(state, |l| l.set_tactic(side_key, field, value))
        }

        /// `setLiveFormation`.
        pub fn set_live_formation(
            state: &mut Value,
            side_key: &str,
            formation_id: &Value,
        ) -> Value {
            with_live(state, |l| l.set_formation(side_key, formation_id))
        }

        /// `applyHalfTimeTalk`.
        pub fn apply_half_time_talk(state: &mut Value, side_key: &str, talk_id: &Value) -> Value {
            with_live(state, |l| l.half_time_talk(side_key, talk_id))
        }

        /// `aiManage`.
        pub fn ai_manage(state: &mut Value, side_key: &str) {
            with_live(state, |l| l.ai_manage(side_key));
        }

        /// `finalizeLive`.
        pub fn finalize_live(state: &Value) -> Value {
            Live::from_value(state).finalize()
        }

        /// `simulate`: a whole match in one call, typed throughout.
        pub fn simulate(home_team: &Value, away_team: &Value, options: &Value) -> Value {
            let mut live = Live::create(home_team, away_team, options);
            live.step(90.0);
            live.finalize()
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
pub fn card_suspension(arg0: Option<serde_json::Value>) -> Result<serde_json::Value, String> {
    card_suspension_impl(arg0.map(Value::from)).map(serde_json::Value::from)
}

fn card_suspension_impl(arg0: Option<Value>) -> Result<Value, String> {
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
pub fn roll_injury(
    susceptibility: Option<f64>,
    multiplier: Option<f64>,
) -> Result<serde_json::Value, String> {
    roll_injury_impl(susceptibility, multiplier).map(serde_json::Value::from)
}

fn roll_injury_impl(susceptibility: Option<f64>, multiplier: Option<f64>) -> Result<Value, String> {
    Ok(
        native::roll_injury(susceptibility.unwrap_or(50.0), multiplier.unwrap_or(1.0))
            .unwrap_or(Value::Null),
    )
}

/// Port of `dnaTacticalBonus` (`src/logic/match.js:47`).
pub fn dna_tactical_bonus(
    tactics: serde_json::Value,
    dna: serde_json::Value,
    academy_level: Option<f64>,
) -> Result<serde_json::Value, String> {
    dna_tactical_bonus_impl(tactics.into(), dna.into(), academy_level).map(serde_json::Value::from)
}

fn dna_tactical_bonus_impl(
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
    use jsv::json;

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
