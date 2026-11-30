//! The youth contract ladder (Priority 1, Phase D).
//!
//! - 13-15: youth registration (`contract.type = "registration"`), renewed every year.
//! - 16: a scholarship of 1-2 years (`"scholarship"`).
//! - 17+: professional contracts; under 18 at most 3 years, 18+ at most 5.
//! - Every season the club decides, by the end of week 30, whom to retain and whom to release
//!   among academy players whose deal ends (inbox reminders in weeks 24 and 28). Undecided:
//!   retained at potential 70+, otherwise released. A retained 16+ player may still turn the
//!   offer down (personality, family trust, agent, pathway, a rival's approach).
//! - Decisions take effect at the season's end: `pendingContract` replaces the expired deal,
//!   `releaseAtSeasonEnd` removes the player into `world.formerPlayers` (with a prestige cost
//!   for a high-potential release).
//! - Every player carries `clubHistory`: joined season and age, seasons at this club aged 15-21,
//!   seasons trained in the country aged 15-21.

use crate::constants::rules::*;
use crate::session::{Session, merged};
use jsv::{Value, get, items, json, nn, num, number, path, same, spread, to_str, truthy};

/// The contract type the ladder gives at an age.
pub fn ladder_type(age: f64) -> &'static str {
    if age <= REGISTRATION_MAX_AGE {
        "registration"
    } else if age < FIRST_PRO_AGE {
        "scholarship"
    } else {
        "professional"
    }
}

/// The longest contract allowed at an age (registration: one year at a time).
pub fn max_years(age: f64) -> f64 {
    if age <= REGISTRATION_MAX_AGE {
        1.0
    } else if age < FIRST_PRO_AGE {
        SCHOLARSHIP_YEARS.1
    } else if age < 18.0 {
        MAX_CONTRACT_YEARS_UNDER_18
    } else {
        MAX_CONTRACT_YEARS
    }
}

/// Why a contract of this kind and length cannot be offered at this age, if it cannot.
pub fn offer_refusal(age: f64, kind: &str, years: f64) -> Option<String> {
    if kind == "professional" && age < FIRST_PRO_AGE {
        return Some(format!(
            "Players under {} cannot sign a professional contract.",
            jsv::number_to_string(FIRST_PRO_AGE)
        ));
    }
    if years > max_years(age) {
        return Some(format!(
            "At {} the longest contract allowed is {} year(s).",
            jsv::number_to_string(age),
            jsv::number_to_string(max_years(age))
        ));
    }
    None
}

/// A player's club history, with defaults for one who has none.
fn history_of(p: &Value, season: f64, estimate: bool) -> Value {
    let h = get(p, "clubHistory");
    if truthy(h) {
        return h.clone();
    }
    let age = num(get(p, "age"));
    let (lo, hi) = TRAINING_AGE_WINDOW;
    // Seasons already spent aged 15-21 before now.
    let past = (age.min(hi + 1.0) - lo).max(0.0);
    let homegrown = truthy(get(p, "homegrown"));
    let (club, country, joined) = if estimate && homegrown {
        (past, past, (age - past).min(age))
    } else {
        (0.0, 0.0, age)
    };
    json!({
        "joinedSeason": number(season - (age - joined)), "joinedAge": number(joined),
        "clubSeasons15to21": number(club), "countrySeasons15to21": number(country), "estimated": estimate
    })
}

/// Fills in `clubHistory` and puts academy contracts on the ladder, without removing anyone.
/// Safe to run on every load: it only adds what is missing and caps what is too long.
pub fn migrate_club(club: &mut Value, season: f64) {
    for list in ["squad", "academy"] {
        let academy = list == "academy";
        let out: Vec<Value> = items(get(club, list))
            .iter()
            .map(|p| {
                let mut m = spread(p);
                m.insert("clubHistory", history_of(p, season, true));
                let age = num(get(p, "age"));
                let mut contract = spread(get(p, "contract"));
                let years = nn(contract.get("years").unwrap_or(&jsv::UNDEFINED), 1.0);
                if academy {
                    let kind = to_str(contract.get("type").unwrap_or(&jsv::UNDEFINED));
                    let kind = if kind == "professional" && age >= FIRST_PRO_AGE {
                        "professional"
                    } else {
                        ladder_type(age)
                    };
                    contract.insert("type", Value::from(kind));
                    contract.insert("years", number(years.clamp(1.0, max_years(age))));
                } else {
                    contract.insert("years", number(years.min(MAX_CONTRACT_YEARS)));
                }
                m.insert("contract", Value::from(contract));
                Value::from(m)
            })
            .collect();
        jsv::set(club, list, Value::from(out));
    }
}

/// Whether an academy player's deal ends this season and needs a retain-or-release decision
/// (registrations under 15 simply roll over).
pub fn needs_decision(p: &Value) -> bool {
    let years = nn(path(p, &["contract", "years"]), 1.0);
    years <= 1.0 && num(get(p, "age")) >= REGISTRATION_MAX_AGE && num(get(p, "age")) <= 21.0
}

/// The contract a retained player gets for next season (age + 1).
pub fn retain_contract(p: &Value, prestige: f64) -> Value {
    let next = num(get(p, "age")) + 1.0;
    let kind = ladder_type(next);
    let (years, wage) = match kind {
        "registration" => (1.0, SCHOLARSHIP_WAGE),
        "scholarship" => (
            RETAIN_SCHOLARSHIP_YEARS.min(max_years(next)),
            SCHOLARSHIP_WAGE,
        ),
        _ => (
            RETAIN_PRO_YEARS.min(max_years(next)),
            crate::player::native::wage_demand(p, prestige).round(),
        ),
    };
    let mut c = spread(get(p, "contract"));
    c.insert("type", Value::from(kind));
    c.insert("years", number(years));
    c.insert("wage", number(wage));
    Value::from(c)
}

/// The chance a 16+ player accepts the club's offer.
pub fn accept_chance(p: &Value, club: &Value) -> f64 {
    let trust = nn(get(p, "familyTrust"), 60.0);
    let loyalty = nn(path(p, &["personality", "loyalty"]), 10.0);
    let ambition = nn(path(p, &["personality", "ambition"]), 10.0);
    let agent = nn(path(p, &["agent", "aggression"]), 0.0);
    let mut skills: Vec<f64> = items(get(club, "squad"))
        .iter()
        .map(|x| num(get(x, "skill")))
        .collect();
    skills.sort_by(f64::total_cmp);
    let median = skills.get(skills.len() / 2).copied().unwrap_or(100.0);
    let mut chance = OFFER_ACCEPT_BASE
        + (trust - 50.0) * OFFER_FAMILY_TRUST_WEIGHT
        + (loyalty - 10.0) * OFFER_LOYALTY_WEIGHT
        - agent * OFFER_AGENT_WEIGHT;
    if ambition >= 15.0 && nn(get(club, "prestige"), 50.0) < OFFER_AMBITION_PRESTIGE {
        chance -= OFFER_AMBITION_PENALTY;
    }
    if num(get(p, "skill")) >= median {
        chance += OFFER_PATHWAY_BONUS;
    }
    if truthy(get(p, "approachedBy")) {
        chance -= OFFER_APPROACH_PENALTY;
    }
    chance.clamp(OFFER_ACCEPT_RANGE.0, OFFER_ACCEPT_RANGE.1)
}

/// The prestige a release costs.
pub fn release_cost(potential: f64) -> f64 {
    RELEASE_PRESTIGE_COST
        .iter()
        .find(|(min, _)| potential >= *min)
        .map_or(0.0, |(_, cost)| *cost)
}

fn inbox(s: &mut Session, title: &str, body: String) {
    let item = crate::events::native::inbox_item(
        number(s.week),
        number(s.season),
        json!("board"),
        Value::from(title),
        Value::from(body),
        &json!({}),
    );
    let mut all = vec![item];
    all.extend(items(get(&s.world, "inbox")).iter().cloned());
    all.truncate(120);
    jsv::set(&mut s.world, "inbox", Value::from(all));
}

impl Session {
    /// Academy players whose deal ends this season and who have no decision yet.
    pub fn pending_youth_decisions(&self) -> Vec<Value> {
        items(get(&self.club, "academy"))
            .iter()
            .filter(|p| {
                needs_decision(p)
                    && !truthy(get(p, "pendingContract"))
                    && !truthy(get(p, "releaseAtSeasonEnd"))
            })
            .cloned()
            .collect()
    }

    fn update_academy(&mut self, id: &Value, f: impl Fn(&Value) -> Value) {
        let list = crate::session::with_id(get(&self.club, "academy"), id, f);
        jsv::set(&mut self.club, "academy", list);
    }

    /// The manager's decision for one player: retain (an offer he may refuse) or release.
    pub fn decide_youth(&mut self, id: &Value, retain: bool) -> String {
        let Some(p) = crate::session::find_by_id(get(&self.club, "academy"), id).cloned() else {
            return String::new();
        };
        let name = to_str(get(&p, "name"));
        if !retain {
            self.update_academy(id, |p| merged(p, json!({ "releaseAtSeasonEnd": true, "releaseReason": "released", "pendingContract": null })));
            return format!("{name} will be released at the end of the season.");
        }
        self.offer_ladder_contract(&p)
    }

    fn offer_ladder_contract(&mut self, p: &Value) -> String {
        let id = get(p, "id").clone();
        let name = to_str(get(p, "name"));
        let contract = retain_contract(p, nn(get(&self.club, "prestige"), 50.0));
        let kind = to_str(get(&contract, "type"));
        let accepts =
            kind == "registration" || crate::rng::native::chance(accept_chance(p, &self.club));
        if accepts {
            self.update_academy(&id, |p| {
                merged(
                    p,
                    json!({ "pendingContract": contract.clone(), "releaseAtSeasonEnd": false }),
                )
            });
            format!(
                "{name} accepted a {}-year {kind} for next season.",
                jsv::number_to_string(num(get(&contract, "years")))
            )
        } else {
            self.update_academy(&id, |p| {
                merged(
                    p,
                    json!({ "releaseAtSeasonEnd": true, "releaseReason": "rejected" }),
                )
            });
            format!("{name} turned down the {kind} and will leave at the end of the season.")
        }
    }

    /// The weekly part of the ladder, after the week's tick: rival approaches, reminders, and
    /// the deadline's default decisions. `week` is the week that just ended.
    pub fn youth_contract_week(&mut self, week: f64) {
        if (RIVAL_APPROACH_FROM_WEEK..=RETAIN_DEADLINE_WEEK).contains(&week) {
            for p in self.pending_youth_decisions() {
                if num(get(&p, "age")) < SCHOLARSHIP_AGE || truthy(get(&p, "approachedBy")) {
                    continue;
                }
                let chance = RIVAL_APPROACH_BASE
                    + (num(get(&p, "potential")) - 60.0).max(0.0) * RIVAL_APPROACH_PER_POTENTIAL;
                if crate::rng::native::chance(chance) {
                    let rival = crate::rng::native::pick(items(get(&self.world, "aiClubs")))
                        .map(|c| to_str(get(c, "name")))
                        .unwrap_or_else(|| "A rival club".into());
                    self.update_academy(get(&p, "id"), |x| {
                        merged(x, json!({ "approachedBy": rival.clone() }))
                    });
                    inbox(
                        self,
                        "Rival approach",
                        format!(
                            "{rival} have approached {}, whose deal ends this season. Decide on his future before week {}.",
                            to_str(get(&p, "name")),
                            jsv::number_to_string(RETAIN_DEADLINE_WEEK)
                        ),
                    );
                }
            }
        }
        if RETAIN_REMINDER_WEEKS.contains(&week) {
            let pending = self.pending_youth_decisions();
            if !pending.is_empty() {
                let names: Vec<String> = pending.iter().map(|p| to_str(get(p, "name"))).collect();
                inbox(
                    self,
                    "Retain or release",
                    format!(
                        "{} academy deal(s) end this season: {}. Decide in the Academy by the end of week {}; undecided players are retained at potential {}+ and released otherwise.",
                        pending.len(),
                        names.join(", "),
                        jsv::number_to_string(RETAIN_DEADLINE_WEEK),
                        jsv::number_to_string(ACADEMY_RETAIN_POTENTIAL)
                    ),
                );
            }
        }
        if week == RETAIN_DEADLINE_WEEK {
            self.apply_default_decisions();
        }
    }

    /// Decides for every undecided player: retain at potential 70+, otherwise release.
    pub fn apply_default_decisions(&mut self) {
        let mut lines = Vec::new();
        for p in self.pending_youth_decisions() {
            let retain = num(get(&p, "potential")) >= ACADEMY_RETAIN_POTENTIAL;
            lines.push(self.decide_youth(get(&p, "id"), retain));
        }
        if !lines.is_empty() {
            inbox(self, "Retain-or-release deadline", lines.join(" "));
        }
    }

    /// Season end, before the rollover: retained players' new deals, releases into the
    /// career record, registrations rolled over, and club history counted.
    pub fn youth_contracts_season_end(&mut self) -> Vec<String> {
        // Anyone still undecided (an old save past week 30) gets the default now.
        self.apply_default_decisions();
        let season = self.season;
        let mut events = Vec::new();
        let mut former = items(get(&self.world, "formerPlayers")).to_vec();
        let mut prestige = nn(get(&self.club, "prestige"), 0.0);
        let mut kept = Vec::new();
        let mut walkouts: Vec<Value> = Vec::new();
        for p in items(get(&self.club, "academy")) {
            if truthy(get(p, "releaseAtSeasonEnd")) {
                let potential = num(get(p, "potential"));
                let cost = release_cost(potential);
                prestige -= cost;
                let reason = to_str(get(p, "releaseReason"));
                former.push(json!({
                    "id": get(p, "id"), "name": get(p, "name"), "position": get(p, "position"), "age": get(p, "age"),
                    "skill": get(p, "skill"), "potential": get(p, "potential"), "season": number(season),
                    "reason": if reason.is_empty() { "released".to_string() } else { reason.clone() },
                    "careerStats": get(p, "careerStats"), "clubHistory": get(p, "clubHistory")
                }));
                let cost_text = if cost > 0.0 {
                    format!(" (academy prestige -{})", jsv::number_to_string(cost))
                } else {
                    String::new()
                };
                if reason == "rejected" {
                    walkouts.push(p.clone());
                }
                events.push(if reason == "rejected" {
                    format!(
                        "{} left the academy after turning down a new deal{cost_text}.",
                        to_str(get(p, "name"))
                    )
                } else {
                    format!(
                        "{} was released by the academy (potential {}){cost_text}.",
                        to_str(get(p, "name")),
                        jsv::number_to_string(potential)
                    )
                });
                continue;
            }
            kept.push(p.clone());
        }
        jsv::set(&mut self.club, "academy", Value::from(kept));
        // A player who walked out signs elsewhere: training compensation (Phase H).
        for p in walkouts {
            if let Some(line) = self.walkout_compensation(&p) {
                events.push(line);
            }
        }
        jsv::set(
            &mut self.club,
            "prestige",
            number(prestige.clamp(0.0, 100.0)),
        );
        jsv::set(&mut self.world, "formerPlayers", Value::from(former));
        // Club history: this season counts if the player was 15-21 during it.
        let (lo, hi) = TRAINING_AGE_WINDOW;
        for list in ["squad", "academy"] {
            let out: Vec<Value> = items(get(&self.club, list))
                .iter()
                .map(|p| {
                    let age = num(get(p, "age"));
                    let mut h = spread(&history_of(p, season, false));
                    if (lo..=hi).contains(&age) {
                        for k in ["clubSeasons15to21", "countrySeasons15to21"] {
                            let n = nn(h.get(k).unwrap_or(&jsv::UNDEFINED), 0.0) + 1.0;
                            h.insert(k, number(n));
                        }
                    }
                    merged(p, json!({ "clubHistory": Value::from(h) }))
                })
                .collect();
            jsv::set(&mut self.club, list, Value::from(out));
        }
        events
    }

    /// After the rollover (ages and years moved on): pending deals take effect and
    /// registrations roll over a year.
    pub fn youth_contracts_new_season(&mut self) {
        let season = self.season;
        let academy: Vec<Value> = items(get(&self.club, "academy"))
            .iter()
            .map(|p| {
                let mut m = spread(p);
                m.insert("clubHistory", history_of(p, season, false));
                let pending = get(p, "pendingContract");
                if truthy(pending) {
                    m.insert("contract", pending.clone());
                } else if path(p, &["contract", "type"]) == "registration"
                    || num(get(p, "age")) <= REGISTRATION_MAX_AGE
                {
                    let mut c = spread(get(p, "contract"));
                    c.insert("type", json!("registration"));
                    c.insert("years", number(1.0));
                    c.insert("wage", number(SCHOLARSHIP_WAGE));
                    m.insert("contract", Value::from(c));
                }
                m.insert("pendingContract", Value::Null);
                m.insert("approachedBy", Value::Null);
                m.insert("releaseAtSeasonEnd", json!(false));
                Value::from(m)
            })
            .collect();
        jsv::set(&mut self.club, "academy", Value::from(academy));
        let squad: Vec<Value> = items(get(&self.club, "squad"))
            .iter()
            .map(|p| merged(p, json!({ "clubHistory": history_of(p, season, false) })))
            .collect();
        jsv::set(&mut self.club, "squad", Value::from(squad));
        let _ = same;
    }
}
