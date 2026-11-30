//! Transfer compensation (Priority 1, Phase H).
//!
//! - Training compensation: per season trained (aged 15-21 at the club, at least one) by academy
//!   level, 10k/20k/40k/70k/100k. Paid when a club takes an academy player: a raid (it replaces the
//!   training part of the old poaching payment) or a player who walks out after turning down a
//!   deal. A player is compensated for once (`trainingCompPaid`).
//! - Every departure of a graduate (sold, poached, walked out) leaves an appearance clause: 25k,
//!   50k and 100k when he reaches 10, 25 and 50 senior appearances at his new club.
//! - Every sale carries a performance add-on: 10% of the fee at 25 appearances for the buyer. A
//!   graduate's sale also carries a buy-back: the club may re-sign him for twice the fee for three
//!   seasons. Sell-on clauses (max 30%) stay in `world.sellOnClauses`.
//! - Clauses live in `world.transferClauses`; each milestone is paid once (`paid` lists them) and a
//!   clause expires when everything is paid or its time runs out.
//! - Illegal approaches: the offender is fined and the affected club receives part of it; both are
//!   logged in `world.disciplinary`.

use crate::constants::rules::*;
use crate::session::{Session, find_by_id, merged};
use jsv::{Value, get, items, json, nn, num, number, path, same, spread, to_str, truthy};

/// Seasons a player trained at the club aged 15-21 (at least one).
pub fn seasons_trained(p: &Value) -> f64 {
    nn(path(p, &["clubHistory", "clubSeasons15to21"]), 0.0).max(1.0)
}

/// Training compensation owed for a player leaving this club.
pub fn training_compensation(club: &Value, p: &Value) -> f64 {
    let level = nn(get(club, "academyLevel"), 1.0).clamp(1.0, 5.0);
    TRAINING_COMP_PER_SEASON[(level - 1.0) as usize] * seasons_trained(p)
}

/// Training compensation the club owes when it signs a young player (age 23 or younger): seasons
/// he trained aged 15-21 elsewhere (1-7) at the rate of a level-3 academy.
pub fn signing_compensation(p: &Value) -> f64 {
    let age = num(get(p, "age"));
    if age > SIGNING_COMP_MAX_AGE {
        return 0.0;
    }
    let seasons = (age.min(21.0) - 15.0 + 1.0).clamp(1.0, 7.0);
    TRAINING_COMP_PER_SEASON[(SIGNING_COMP_ACADEMY_LEVEL - 1.0) as usize] * seasons
}

/// A player developed by the club: from its academy, or trained there aged 15-21.
pub fn is_graduate(p: &Value) -> bool {
    truthy(get(p, "homegrown"))
        || truthy(get(p, "intakeClass"))
        || nn(path(p, &["clubHistory", "clubSeasons15to21"]), 0.0) >= 1.0
}

/// A raid's payment: (training compensation, development part). The development part is the
/// original 40% share of 35% of market value; training compensation replaces the 60% share.
pub fn poaching_payment(club: &Value, p: &Value) -> (f64, f64) {
    let development = (crate::player::native::market_value(p) * 0.35 * 0.4).round();
    let training = if truthy(get(p, "trainingCompPaid")) {
        0.0
    } else {
        training_compensation(club, p)
    };
    (training, development)
}

fn clause_id(kind: &str, p: &Value, season: f64) -> String {
    format!(
        "{kind}-{}-{}-{}",
        to_str(get(p, "id")),
        jsv::number_to_string(season),
        jsv::number_to_string(crate::rng::native::rand_int(1000.0, 9999.0))
    )
}

fn inbox(s: &mut Session, title: &str, body: String) {
    let item = crate::events::native::inbox_item(
        number(s.week),
        number(s.season),
        json!("result"),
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
    fn push_clause(&mut self, clause: Value) {
        let mut list = items(get(&self.world, "transferClauses")).to_vec();
        list.push(clause);
        jsv::set(&mut self.world, "transferClauses", Value::from(list));
    }

    fn add_balance_by(&mut self, amount: f64) {
        let b = nn(get(&self.club, "balance"), 0.0) + amount;
        jsv::set(&mut self.club, "balance", number(b));
    }

    /// The clauses a departure leaves. `kind`: "sale", "poached" or "walkout".
    pub fn record_departure(&mut self, player: &Value, buyer: &Value, fee: f64, kind: &str) {
        let season = self.season;
        let snapshot = json!({ "id": get(player, "id"), "name": get(player, "name"), "skill": get(player, "skill"), "age": get(player, "age") });
        if is_graduate(player) {
            let milestones: Vec<Value> = APPEARANCE_MILESTONES
                .iter()
                .map(|(apps, amount)| json!({ "apps": number(*apps), "amount": number(*amount) }))
                .collect();
            self.push_clause(json!({
                "id": clause_id("apps", player, season), "type": "appearances", "playerId": get(player, "id"),
                "playerName": get(player, "name"), "club": buyer, "season": number(season),
                "expiresSeason": number(season + APPEARANCE_CLAUSE_SEASONS), "milestones": milestones, "paid": [],
                "apps": 0, "player": snapshot.clone(), "reason": kind
            }));
        }
        if kind == "sale" && fee > 0.0 {
            self.push_clause(json!({
                "id": clause_id("addon", player, season), "type": "addon", "playerId": get(player, "id"),
                "playerName": get(player, "name"), "club": buyer, "season": number(season),
                "expiresSeason": number(season + APPEARANCE_CLAUSE_SEASONS),
                "milestones": [{ "apps": number(ADDON_APPEARANCES), "amount": number((fee * ADDON_SHARE).round()) }], "paid": [],
                "apps": 0, "player": snapshot.clone()
            }));
            if is_graduate(player) {
                self.push_clause(json!({
                    "id": clause_id("buyback", player, season), "type": "buyBack", "playerId": get(player, "id"),
                    "playerName": get(player, "name"), "club": buyer, "season": number(season),
                    "expiresSeason": number(season + BUY_BACK_SEASONS), "price": number((fee * BUY_BACK_MULTIPLIER).round()),
                    "player": player.clone()
                }));
            }
        }
    }

    /// A player who walks out after turning down a deal: the club that signs him pays training
    /// compensation (once).
    pub fn walkout_compensation(&mut self, player: &Value) -> Option<String> {
        if truthy(get(player, "trainingCompPaid")) || num(get(player, "age")) < SCHOLARSHIP_AGE {
            return None;
        }
        let amount = training_compensation(&self.club, player);
        let buyer = get(player, "approachedBy").clone();
        let buyer = if truthy(&buyer) {
            buyer
        } else {
            crate::rng::native::pick(items(get(&self.world, "aiClubs")))
                .map_or(json!("Another club"), |c| get(c, "name").clone())
        };
        self.add_balance_by(amount);
        self.record_departure(player, &buyer, 0.0, "walkout");
        Some(format!(
            "{} joined {}: training compensation {} ({} season(s) trained).",
            to_str(get(player, "name")),
            to_str(&buyer),
            crate::constants::native::format_money(amount),
            jsv::number_to_string(seasons_trained(player))
        ))
    }

    /// Season end: departed players' appearances, milestone payments (each once) and expiry.
    pub fn process_transfer_clauses(&mut self) -> Vec<String> {
        let season = self.season;
        let mut lines = Vec::new();
        let mut income = 0.0;
        let mut kept = Vec::new();
        for c in items(get(&self.world, "transferClauses")).to_vec() {
            let kind = to_str(get(&c, "type"));
            if kind == "buyBack" {
                if season < num(get(&c, "expiresSeason")) && !truthy(get(&c, "used")) {
                    kept.push(c);
                }
                continue;
            }
            let buyer = get(&c, "club");
            let strength = items(get(&self.world, "aiClubs"))
                .iter()
                .find(|x| same(get(x, "name"), buyer))
                .map_or(60.0, |x| num(get(x, "strength")));
            let skill = num(path(&c, &["player", "skill"]));
            let (lo, hi) = if skill >= strength - 5.0 {
                DEPARTED_APPS_REGULAR
            } else {
                DEPARTED_APPS_SQUAD
            };
            let apps = num(get(&c, "apps")) + crate::rng::native::rand_int(lo, hi);
            let mut paid = items(get(&c, "paid")).to_vec();
            for m in items(get(&c, "milestones")) {
                let at = num(get(m, "apps"));
                if apps >= at && !paid.iter().any(|p| num(p) == at) {
                    let amount = num(get(m, "amount"));
                    income += amount;
                    paid.push(number(at));
                    let what = if kind == "addon" {
                        "performance add-on"
                    } else {
                        "appearance payment"
                    };
                    lines.push(format!(
                        "{} reached {} appearances at {}: {what} of {}.",
                        to_str(get(&c, "playerName")),
                        jsv::number_to_string(at),
                        to_str(buyer),
                        crate::constants::native::format_money(amount)
                    ));
                }
            }
            let all_paid = paid.len() >= items(get(&c, "milestones")).len();
            let expired = season >= num(get(&c, "expiresSeason"));
            if !all_paid && !expired {
                kept.push(merged(&c, json!({ "apps": number(apps), "paid": paid })));
            }
        }
        jsv::set(&mut self.world, "transferClauses", Value::from(kept));
        if income > 0.0 {
            self.add_balance_by(income);
        }
        lines
    }

    /// Re-signs a graduate through his buy-back clause (in a transfer window, if affordable and
    /// the board allows it). The message.
    pub fn activate_buy_back(&mut self, clause_id: &Value) -> String {
        let Some(c) = find_by_id(get(&self.world, "transferClauses"), clause_id).cloned() else {
            return String::new();
        };
        if !crate::constants::native::transfer_window_open(self.week) {
            return "Buy-backs can only be used in a transfer window.".into();
        }
        let price = num(get(&c, "price"));
        if nn(get(&self.club, "balance"), 0.0) < price {
            return format!(
                "The buy-back costs {}.",
                crate::constants::native::format_money(price)
            );
        }
        if let Some(reason) = self.spending_block("transfer", price) {
            return reason;
        }
        let snapshot = get(&c, "player").clone();
        let years_away = self.season - num(get(&c, "season"));
        let age = num(get(&snapshot, "age")) + years_away;
        let player = merged(
            &snapshot,
            json!({ "age": number(age), "transferListed": false, "loanedTo": null }),
        );
        self.add_balance_by(-price);
        let mut squad = items(get(&self.club, "squad")).to_vec();
        squad.push(player.clone());
        jsv::set(&mut self.club, "squad", Value::from(squad));
        let list: Vec<Value> = items(get(&self.world, "transferClauses"))
            .iter()
            .filter(|x| {
                !(same(get(x, "playerId"), get(&c, "playerId")) && get(x, "type") != "buyBack")
                    && !same(get(x, "id"), clause_id)
            })
            .cloned()
            .collect();
        jsv::set(&mut self.world, "transferClauses", Value::from(list));
        self.sync_registration();
        self.register_if_free(get(&player, "id"));
        let msg = format!(
            "{} is back: bought back from {} for {}.",
            to_str(get(&player, "name")),
            to_str(get(&c, "club")),
            crate::constants::native::format_money(price)
        );
        inbox(self, "Buy-back", msg.clone());
        msg
    }

    /// The tick's raids and illegal approaches: clauses for the departed, log entries for the
    /// fined.
    pub fn settle_pending_departures(&mut self) {
        for raid in items(get(&self.world, "pendingDepartures")).to_vec() {
            self.record_departure(get(&raid, "player"), get(&raid, "buyer"), 0.0, "poached");
        }
        for i in items(get(&self.world, "pendingIllegal")).to_vec() {
            self.log_illegal_approach(get(&i, "offender"), get(&i, "player"));
        }
        jsv::set(&mut self.world, "pendingDepartures", json!([]));
        jsv::set(&mut self.world, "pendingIllegal", json!([]));
    }

    /// Logs an illegal approach: the offender's fine and the compensation paid to the club.
    pub fn log_illegal_approach(&mut self, offender: &Value, player_name: &Value) {
        let mut list = items(get(&self.world, "disciplinary")).to_vec();
        list.push(json!({ "season": number(self.season), "week": number(self.week), "offender": offender, "player": player_name, "fine": number(ILLEGAL_APPROACH_FINE), "compensation": number(ILLEGAL_APPROACH_COMPENSATION) }));
        let start = list.len().saturating_sub(30);
        jsv::set(
            &mut self.world,
            "disciplinary",
            Value::from(list[start..].to_vec()),
        );
        let _ = spread;
    }
}
