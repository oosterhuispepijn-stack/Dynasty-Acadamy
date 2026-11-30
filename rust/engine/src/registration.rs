//! Squad registration and homegrown rules (Priority 1, Phase E).
//!
//! - A senior list (`club.registration.domestic`, ids) holds at most 25 players. A full list
//!   needs 8 homegrown players, at least 4 of them club-trained; each missing one removes one of
//!   the 25 places (at most 4 association-trained players count towards the 8).
//! - Players 21 or younger at the season's start (their age during the season) need no place
//!   and may always play.
//! - Club-trained: 3 seasons at this club aged 15-21; homegrown: 3 seasons in the country aged
//!   15-21 (club-trained counts), from `clubHistory` (Phase D).
//! - Lists are set at the end of each transfer window (weeks 5 and 20); a list the manager did not
//!   confirm is registered automatically. Between windows a player may only be added if a legal
//!   place is free. Continental matches use their own list (`continental`), same rules.
//! - Only eligible players are in the team the match engine gets, so manual line-ups, the best
//!   XI, the AI and live substitutions all respect it. Below 14 eligible seniors, academy players
//!   aged 16+ may play as emergency cover.

use crate::constants::rules::*;
use crate::session::Session;
use jsv::{Value, get, items, json, nn, num, number, path, same, spread, truthy};

/// 3 seasons at the club aged 15-21.
pub fn is_club_trained(p: &Value) -> bool {
    nn(path(p, &["clubHistory", "clubSeasons15to21"]), 0.0) >= TRAINED_SEASONS
}

/// 3 seasons in the country aged 15-21 (club-trained players are homegrown too).
pub fn is_homegrown(p: &Value) -> bool {
    is_club_trained(p)
        || nn(path(p, &["clubHistory", "countrySeasons15to21"]), 0.0) >= TRAINED_SEASONS
}

/// 21 or younger at the season's start: no place needed.
pub fn is_exempt(p: &Value) -> bool {
    num(get(p, "age")) <= LIST_EXEMPT_MAX_AGE
}

/// How many of the 25 places a list of (non-exempt) players opens, given its homegrown mix.
pub fn capacity(listed: &[&Value]) -> usize {
    let ct = listed.iter().filter(|p| is_club_trained(p)).count();
    let assoc = listed
        .iter()
        .filter(|p| is_homegrown(p) && !is_club_trained(p))
        .count();
    let counted = (ct.min(LIST_HOMEGROWN_MIN)
        + assoc.min(LIST_HOMEGROWN_MIN - LIST_CLUB_TRAINED_MIN))
    .min(LIST_HOMEGROWN_MIN);
    SQUAD_LIST_PLACES - (LIST_HOMEGROWN_MIN - counted)
}

/// The list's non-exempt players (ids that are in the squad and need a place).
fn listed<'a>(squad: &'a [Value], ids: &[Value]) -> Vec<&'a Value> {
    squad
        .iter()
        .filter(|p| !is_exempt(p) && ids.iter().any(|id| same(id, get(p, "id"))))
        .collect()
}

/// Whether a list is legal for this squad.
pub fn validate(squad: &[Value], ids: &[Value]) -> Result<(), String> {
    let on = listed(squad, ids);
    let cap = capacity(&on);
    if on.len() > cap {
        let ct = on.iter().filter(|p| is_club_trained(p)).count();
        let hg = on.iter().filter(|p| is_homegrown(p)).count();
        return Err(format!(
            "{} players need a place but only {cap} are open ({hg} homegrown, {ct} club-trained on the list).",
            on.len()
        ));
    }
    Ok(())
}

fn by_skill(mut list: Vec<&Value>) -> Vec<&Value> {
    list.sort_by(|a, b| num(get(b, "skill")).total_cmp(&num(get(a, "skill"))));
    list
}

/// The strongest legal list: club-trained first (up to 8), association-trained to fill the
/// homegrown places (up to 4), then the best of the rest while places are open.
pub fn auto_list(squad: &[Value]) -> Vec<Value> {
    let need: Vec<&Value> = squad.iter().filter(|p| !is_exempt(p)).collect();
    let ct = by_skill(
        need.iter()
            .copied()
            .filter(|p| is_club_trained(p))
            .collect(),
    );
    let assoc = by_skill(
        need.iter()
            .copied()
            .filter(|p| is_homegrown(p) && !is_club_trained(p))
            .collect(),
    );
    let mut chosen: Vec<&Value> = ct.iter().copied().take(LIST_HOMEGROWN_MIN).collect();
    let room = (LIST_HOMEGROWN_MIN - chosen.len()).min(LIST_HOMEGROWN_MIN - LIST_CLUB_TRAINED_MIN);
    chosen.extend(assoc.iter().copied().take(room));
    let cap = capacity(&chosen);
    let rest = by_skill(
        need.iter()
            .copied()
            .filter(|p| !chosen.iter().any(|c| same(get(c, "id"), get(p, "id"))))
            .collect(),
    );
    for p in rest {
        if chosen.len() >= cap {
            break;
        }
        chosen.push(p);
    }
    chosen.iter().map(|p| get(p, "id").clone()).collect()
}

fn available(p: &Value) -> bool {
    let injury = get(p, "injury");
    !(truthy(injury) && num(get(injury, "weeksOut")) > 0.0)
        && num(get(p, "suspension")) <= 0.0
        && !truthy(get(p, "loanedTo"))
}

/// The players allowed to play a competition: exempt or listed seniors, plus academy players
/// 16+ as emergency cover when fewer than 14 eligible seniors are available.
pub fn eligible_squad(club: &Value, continental: bool) -> Vec<Value> {
    let squad = items(get(club, "squad"));
    let key = if continental {
        "continental"
    } else {
        "domestic"
    };
    let reg = get(club, "registration");
    if !truthy(reg) {
        return squad.to_vec();
    }
    let ids = items(get(reg, key));
    let mut out: Vec<Value> = squad
        .iter()
        .filter(|p| is_exempt(p) || ids.iter().any(|id| same(id, get(p, "id"))))
        .cloned()
        .collect();
    if out.iter().filter(|p| available(p)).count() < EMERGENCY_ELIGIBLE_MIN {
        out.extend(
            items(get(club, "academy"))
                .iter()
                .filter(|p| {
                    num(get(p, "age")) >= EMERGENCY_ACADEMY_MIN_AGE && !truthy(get(p, "loanedTo"))
                })
                .cloned(),
        );
    }
    out
}

/// An AI club's eligible squad (AI clubs register automatically, same rules).
pub fn ai_eligible(squad: &Value) -> Value {
    let list = items(squad);
    let ids = auto_list(list);
    Value::from(
        list.iter()
            .filter(|p| is_exempt(p) || ids.iter().any(|id| same(id, get(p, "id"))))
            .cloned()
            .collect::<Vec<_>>(),
    )
}

/// The open window's key ("<season>-<window>") or None outside the windows.
pub fn window_key(season: f64, week: f64) -> Option<String> {
    crate::constants::TRANSFER_WINDOWS
        .iter()
        .find(|(_, a, b)| week >= *a && week <= *b)
        .map(|(name, _, _)| format!("{}-{name}", jsv::number_to_string(season)))
}

/// The window whose deadline is the end of this week.
fn deadline_window(week: f64) -> Option<&'static str> {
    crate::constants::TRANSFER_WINDOWS
        .iter()
        .find(|(_, _, b)| week == *b)
        .map(|(name, _, _)| *name)
}

fn roll_history(p: &Value, club_trained_share: f64) -> Value {
    let mut h = spread(get(p, "clubHistory"));
    if crate::rng::native::chance(MIGRATION_HOMEGROWN_SHARE) {
        let country = nn(
            h.get("countrySeasons15to21").unwrap_or(&jsv::UNDEFINED),
            0.0,
        )
        .max(TRAINED_SEASONS);
        h.insert("countrySeasons15to21", number(country));
        if club_trained_share > 0.0 && crate::rng::native::chance(club_trained_share) {
            let club =
                nn(h.get("clubSeasons15to21").unwrap_or(&jsv::UNDEFINED), 0.0).max(TRAINED_SEASONS);
            h.insert("clubSeasons15to21", number(club));
        }
    }
    h.insert("hgStatusSet", json!(true));
    let mut m = spread(p);
    m.insert("clubHistory", Value::from(h));
    Value::from(m)
}

/// Marks a player's homegrown status the first time it is needed.
/// `first_migration`: an existing `homegrown: true` player counts as club-trained (3 seasons),
/// about 70% of the others as homegrown. Later, academy players only get the flag (they earn
/// their seasons) and signings get the 70% roll.
fn mark(p: &Value, first_migration: bool, academy: bool) -> Value {
    if truthy(path(p, &["clubHistory", "hgStatusSet"])) {
        return p.clone();
    }
    if truthy(get(p, "homegrown")) && first_migration {
        let mut h = spread(get(p, "clubHistory"));
        for k in ["clubSeasons15to21", "countrySeasons15to21"] {
            let n = nn(h.get(k).unwrap_or(&jsv::UNDEFINED), 0.0).max(TRAINED_SEASONS);
            h.insert(k, number(n));
        }
        h.insert("hgStatusSet", json!(true));
        let mut m = spread(p);
        m.insert("clubHistory", Value::from(h));
        return Value::from(m);
    }
    if academy || truthy(get(p, "homegrown")) {
        let mut h = spread(get(p, "clubHistory"));
        h.insert("hgStatusSet", json!(true));
        let mut m = spread(p);
        m.insert("clubHistory", Value::from(h));
        return Value::from(m);
    }
    roll_history(p, 0.0)
}

impl Session {
    /// Homegrown statuses, AI squads at 22-28 with their statuses, a list for a club without
    /// one, and dropped players pruned from the lists. Safe to run at any time.
    pub fn sync_registration(&mut self) {
        crate::youth_contracts::migrate_club(&mut self.club, self.season);
        let first = !truthy(get(&self.world, "registrationMigrated"));
        for (list, academy) in [("squad", false), ("academy", true)] {
            let out: Vec<Value> = items(get(&self.club, list))
                .iter()
                .map(|p| mark(p, first, academy))
                .collect();
            jsv::set(&mut self.club, list, Value::from(out));
        }
        if first
            || items(get(&self.world, "aiClubs"))
                .iter()
                .any(|c| items(get(c, "squad")).len() < AI_SQUAD_SIZE_RANGE.0 as usize)
        {
            let clubs: Vec<Value> = items(get(&self.world, "aiClubs"))
                .iter()
                .map(|c| {
                    let topped = crate::league::native::top_up_ai_squad(c);
                    let squad: Vec<Value> = items(get(&topped, "squad"))
                        .iter()
                        .map(|p| {
                            if truthy(path(p, &["clubHistory", "hgStatusSet"])) {
                                p.clone()
                            } else {
                                roll_history(p, AI_CLUB_TRAINED_SHARE)
                            }
                        })
                        .collect();
                    crate::session::merged(&topped, json!({ "squad": squad }))
                })
                .collect();
            jsv::set(&mut self.world, "aiClubs", Value::from(clubs));
        }
        jsv::set(&mut self.world, "registrationMigrated", json!(true));
        let squad = items(get(&self.club, "squad")).to_vec();
        let reg = get(&self.club, "registration").clone();
        let next = if !truthy(&reg) {
            let ids = auto_list(&squad);
            json!({ "domestic": ids.clone(), "continental": ids, "confirmedWindow": null })
        } else {
            let prune = |k: &str| -> Value {
                Value::from(
                    items(get(&reg, k))
                        .iter()
                        .filter(|id| squad.iter().any(|p| same(get(p, "id"), id)))
                        .cloned()
                        .collect::<Vec<_>>(),
                )
            };
            crate::session::merged(
                &reg,
                json!({ "domestic": prune("domestic"), "continental": prune("continental") }),
            )
        };
        jsv::set(&mut self.club, "registration", next);
    }

    fn list_ids(&self, continental: bool) -> Vec<Value> {
        let key = if continental {
            "continental"
        } else {
            "domestic"
        };
        items(path(&self.club, &["registration", key])).to_vec()
    }

    fn set_list(&mut self, continental: bool, ids: Vec<Value>) {
        let key = if continental {
            "continental"
        } else {
            "domestic"
        };
        let mut reg = spread(get(&self.club, "registration"));
        reg.insert(key, Value::from(ids));
        jsv::set(&mut self.club, "registration", Value::from(reg));
    }

    /// Puts a player on or off a list. In a window anything legal goes; outside one a player may
    /// only be added, and only into a free legal place.
    pub fn set_registered(
        &mut self,
        id: &Value,
        on: bool,
        continental: bool,
    ) -> Result<(), String> {
        let squad = items(get(&self.club, "squad")).to_vec();
        let mut ids = self.list_ids(continental);
        let open = window_key(self.season, self.week).is_some();
        if !on {
            if !open {
                return Err("Registration is locked until the next transfer window.".into());
            }
            ids.retain(|x| !same(x, id));
            self.set_list(continental, ids);
            return Ok(());
        }
        if ids.iter().any(|x| same(x, id)) {
            return Ok(());
        }
        ids.push(id.clone());
        validate(&squad, &ids)?;
        self.set_list(continental, ids);
        Ok(())
    }

    /// Registers the strongest legal lists.
    pub fn auto_register(&mut self) {
        let squad = items(get(&self.club, "squad")).to_vec();
        let ids = auto_list(&squad);
        self.set_list(false, ids.clone());
        self.set_list(true, ids);
    }

    /// The manager confirms this window's lists (checked first).
    pub fn confirm_registration(&mut self) -> Result<String, String> {
        let Some(key) = window_key(self.season, self.week) else {
            return Err("Lists can only be confirmed during a transfer window.".into());
        };
        let squad = items(get(&self.club, "squad")).to_vec();
        validate(&squad, &self.list_ids(false))?;
        validate(&squad, &self.list_ids(true))?;
        let mut reg = spread(get(&self.club, "registration"));
        reg.insert("confirmedWindow", Value::from(key));
        jsv::set(&mut self.club, "registration", Value::from(reg));
        Ok("Squad lists registered.".into())
    }

    /// A new senior (a signing or an emergency) goes on both lists if a legal place is free.
    pub fn register_if_free(&mut self, id: &Value) {
        let _ = self.set_registered(id, true, false);
        let _ = self.set_registered(id, true, true);
    }

    /// End of the week: at a window's deadline, an unconfirmed (or now illegal) list is
    /// registered automatically.
    pub fn registration_week(&mut self, week: f64) {
        let Some(name) = deadline_window(week) else {
            return;
        };
        let key = format!("{}-{name}", jsv::number_to_string(self.season));
        let squad = items(get(&self.club, "squad")).to_vec();
        let confirmed = path(&self.club, &["registration", "confirmedWindow"]) == key.as_str();
        let legal = validate(&squad, &self.list_ids(false)).is_ok()
            && validate(&squad, &self.list_ids(true)).is_ok();
        if confirmed && legal {
            return;
        }
        self.auto_register();
        let item = crate::events::native::inbox_item(
            number(week),
            number(self.season),
            json!("board"),
            json!("Squad registered automatically"),
            Value::from(format!(
                "The {name} deadline passed without confirmed lists, so the strongest legal lists were registered for you."
            )),
            &json!({}),
        );
        let mut all = vec![item];
        all.extend(items(get(&self.world, "inbox")).iter().cloned());
        all.truncate(120);
        jsv::set(&mut self.world, "inbox", Value::from(all));
    }
}
