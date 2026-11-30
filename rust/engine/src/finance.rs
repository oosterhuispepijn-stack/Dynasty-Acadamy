//! Financial regulations (Priority 1, Phase I).
//!
//! The economy first: wage demands follow the league's income (`rules::TIER_WAGE_FACTOR` times
//! the difficulty's income factor), and every new save starts with senior wages fitted to its
//! income (Founder: a young, weak squad of 18-20 on at most 60% of weekly income, breaking even).
//!
//! Then the rules, kept in `world.finance`:
//! - squad cost ratio = (senior wages + agent fees + transfer fees spread over the contract, at
//!   most 5 years) / revenue without player sales; shown next to the wage-to-revenue ratio;
//! - limits: continental 70%, tier 1 85%, tier 2 90%, tiers 3-4 100%;
//! - at the season's end, consecutive breaches bring a warning, then a transfer spending
//!   restriction, then a 6-point deduction; debt above a season's revenue puts the club in
//!   administration (9 points, spending frozen, wage pressure) until debt falls below half a
//!   season's revenue. Nothing here ends a save;
//! - an existing save gets one grace season; points deductions apply to the next season's table.

use crate::constants::rules::*;
use crate::session::Session;
use jsv::{Value, get, items, json, nn, num, number, path, same, spread, truthy};

fn tier_of(world: &Value) -> f64 {
    nn(get(world, "playerTier"), 2.0).clamp(1.0, 4.0)
}

/// The league's and the difficulty's wage level.
pub fn wage_factor(world: &Value) -> f64 {
    let config = crate::difficulty::native::config(world);
    TIER_WAGE_FACTOR[(tier_of(world) - 1.0) as usize]
        * crate::difficulty::native::factor(config, "income")
}

/// What a player asks to earn at this club in this league.
pub fn market_wage(player: &Value, club: &Value, world: &Value) -> f64 {
    let demand = crate::player::native::wage_demand(player, nn(get(club, "prestige"), 50.0));
    let hardcore = if truthy(path(club, &["hardcoreRules", "reducedSponsorIncome"])) {
        HARDCORE_WAGE_FACTOR
    } else {
        1.0
    };
    (demand * wage_factor(world) * hardcore).round().max(250.0)
}

/// The squad cost limit for the club now.
pub fn cost_limit(world: &Value) -> f64 {
    if truthy(get(world, "continental")) {
        COST_RATIO_CONTINENTAL
    } else {
        COST_RATIO_BY_TIER[(tier_of(world) - 1.0) as usize]
    }
}

fn weekly(club: &Value, world: &Value) -> Value {
    let config = crate::difficulty::native::config(world);
    crate::economy::native::weekly_finances(
        club,
        world,
        &json!({ "incomeMultiplier": crate::difficulty::native::factor(config, "income") }),
    )
}

/// The Founder start: a young, weak squad of 18-20 (ids from `start`). (squad, next id)
pub fn founder_squad(start: f64) -> (Vec<Value>, f64) {
    let (lo, hi) = FOUNDER_SQUAD_SIZE;
    let size = crate::rng::native::rand_int(lo, hi) as usize;
    let squad: Vec<Value> = (0..size)
        .map(|i| {
            crate::player::native::random_player(
                number(start + i as f64),
                FOUNDER_SQUAD_AGE.0,
                FOUNDER_SQUAD_AGE.1,
                false,
                &json!({ "qualityBonus": number(FOUNDER_QUALITY_BONUS) }),
            )
        })
        .collect();
    (squad, start + size as f64)
}

/// A new save's senior wages: market wages, scaled down so they stay within `share` of weekly
/// income and the week at least breaks even.
pub fn fit_starting_wages(club: &mut Value, world: &Value, share: f64) {
    let squad: Vec<Value> = items(get(club, "squad"))
        .iter()
        .map(|p| {
            let wage = market_wage(p, club, world);
            let contract =
                crate::session::merged(get(p, "contract"), json!({ "wage": number(wage) }));
            crate::session::merged(p, json!({ "contract": contract }))
        })
        .collect();
    jsv::set(club, "squad", Value::from(squad));
    let f = weekly(club, world);
    let income = num(path(&f, &["income", "total"]));
    let bill = num(path(&f, &["expenses", "squadWages"]));
    let others = num(path(&f, &["expenses", "total"])) - bill;
    let target = (income * share).min(income - others).max(0.0);
    if bill <= target || bill <= 0.0 {
        return;
    }
    let scale = target / bill;
    let squad: Vec<Value> = items(get(club, "squad"))
        .iter()
        .map(|p| {
            let wage = (num(path(p, &["contract", "wage"])) * scale)
                .floor()
                .max(100.0);
            let contract =
                crate::session::merged(get(p, "contract"), json!({ "wage": number(wage) }));
            crate::session::merged(p, json!({ "contract": contract }))
        })
        .collect();
    jsv::set(club, "squad", Value::from(squad));
}

/// Takes `points` off the club's row and re-sorts (a deduction this season).
pub fn apply_deduction(
    table: Vec<Value>,
    world: &Value,
    club_name: &Value,
    season: f64,
) -> Vec<Value> {
    let d = get(world, "pointsDeduction");
    if !truthy(d) || num(get(d, "season")) != season {
        return table;
    }
    let points = num(get(d, "points"));
    let rows: Vec<Value> = table
        .into_iter()
        .map(|r| {
            if same(get(&r, "name"), club_name) {
                crate::session::merged(
                    &r,
                    json!({ "points": number(num(get(&r, "points")) - points) }),
                )
            } else {
                r
            }
        })
        .collect();
    crate::league::native::sort_table(&Value::from(rows))
}

fn ledger(world: &Value) -> Value {
    get(world, "finance").clone()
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
    fn set_ledger(&mut self, f: Value) {
        jsv::set(&mut self.world, "finance", f);
    }

    fn ledger_add(&mut self, key: &str, amount: f64) {
        let mut f = spread(&ledger(&self.world));
        let n = nn(f.get(key).unwrap_or(&jsv::UNDEFINED), 0.0) + amount;
        f.insert(key.to_string(), number(n));
        self.set_ledger(Value::from(f));
    }

    /// A ledger for a save without one. `grace`: an existing save's first season is not judged.
    pub fn ensure_finance(&mut self, grace: bool) {
        if truthy(get(&self.world, "finance")) {
            return;
        }
        self.set_ledger(json!({
            "season": number(self.season), "revenue": 0, "wages": 0, "agentFees": 0, "amortisation": [],
            "breaches": 0, "restricted": false, "administration": false,
            "graceSeason": if grace { number(self.season) } else { Value::Null }
        }));
    }

    /// An agent's fee paid on a contract counts towards the squad cost.
    pub fn record_agent_fee(&mut self, fee: f64) {
        if fee > 0.0 {
            self.ledger_add("agentFees", fee);
        }
    }

    /// A transfer fee, spread over the contract (at most 5 years).
    pub fn record_transfer_fee(&mut self, player_id: &Value, fee: f64, years: f64) {
        if fee <= 0.0 {
            return;
        }
        let mut f = spread(&ledger(&self.world));
        let mut list = items(f.get("amortisation").unwrap_or(&jsv::UNDEFINED)).to_vec();
        list.push(json!({ "playerId": player_id, "fee": number(fee), "years": number(years.clamp(1.0, AMORTISATION_MAX_YEARS)), "startSeason": number(self.season) }));
        f.insert("amortisation", Value::from(list));
        self.set_ledger(Value::from(f));
    }

    /// This season's spread transfer fees (the full yearly share once the season ends).
    fn amortisation_this_season(&self, share_of_season: f64) -> f64 {
        items(path(&self.world, &["finance", "amortisation"]))
            .iter()
            .filter(|a| self.season < num(get(a, "startSeason")) + num(get(a, "years")))
            .map(|a| num(get(a, "fee")) / num(get(a, "years")))
            .sum::<f64>()
            * share_of_season
    }

    /// (squad cost ratio, wage-to-revenue ratio, limit). Early in a season, before much revenue
    /// is in, this week's figures stand in for the season.
    pub fn cost_ratios(&self) -> (f64, f64, f64) {
        let f = ledger(&self.world);
        let limit = cost_limit(&self.world);
        let revenue = nn(get(&f, "revenue"), 0.0);
        let weeks = (self.week - 1.0).max(0.0);
        if revenue <= 0.0 || weeks < 1.0 {
            let w = weekly(&self.club, &self.world);
            let income = num(path(&w, &["income", "total"])).max(1.0);
            let wages = num(path(&w, &["expenses", "squadWages"]));
            let amort = self.amortisation_this_season(1.0) / 34.0;
            return ((wages + amort) / income, wages / income, limit);
        }
        let wages = nn(get(&f, "wages"), 0.0);
        let cost = wages
            + nn(get(&f, "agentFees"), 0.0)
            + self.amortisation_this_season((weeks / 34.0).min(1.0));
        (cost / revenue, wages / revenue, limit)
    }

    /// The week's ledger, after the tick; administration's wage pressure.
    pub fn finance_week(&mut self) {
        self.ensure_finance(false);
        let fin = path(&self.world, &["weeklyReport", "finance"]).clone();
        self.ledger_add("revenue", num(path(&fin, &["income", "total"])));
        self.ledger_add("wages", num(path(&fin, &["expenses", "squadWages"])));
        if truthy(path(&self.world, &["finance", "administration"])) {
            let squad: Vec<Value> = items(get(&self.club, "squad"))
                .iter()
                .map(|p| crate::session::merged(p, json!({ "morale": number((nn(get(p, "morale"), 75.0) - ADMINISTRATION_MORALE_DROP).max(5.0)) })))
                .collect();
            jsv::set(&mut self.club, "squad", Value::from(squad));
        }
    }

    /// Season end (after the last week, before the rollover): the ratio is judged, sanctions and
    /// administration decided, and next season's ledger opened. Returns the season-review lines.
    pub fn finance_season_end(&mut self) -> Vec<String> {
        self.ensure_finance(false);
        let (ratio, wage_ratio, limit) = self.cost_ratios();
        let f = ledger(&self.world);
        let season = self.season;
        let revenue = nn(get(&f, "revenue"), 0.0);
        let debt = nn(get(&self.club, "debt"), 0.0);
        let grace = num(get(&f, "graceSeason")) == season;
        let pct = |x: f64| format!("{}%", jsv::number_to_string((x * 100.0).round()));
        let mut lines = vec![format!(
            "Squad cost ratio {} (wages {} of revenue), limit {}.",
            pct(ratio),
            pct(wage_ratio),
            pct(limit)
        )];
        let mut breaches = nn(get(&f, "breaches"), 0.0);
        let mut restricted = false;
        let mut points = 0.0;
        if grace {
            lines.push("This season was a grace season: no sanctions.".into());
            breaches = 0.0;
        } else if ratio > limit {
            breaches += 1.0;
            match breaches as i64 {
                1 => lines.push("First breach: a warning from the league.".into()),
                2 => {
                    restricted = true;
                    lines.push(
                        "Second breach in a row: transfer fees are blocked next season.".into(),
                    );
                }
                _ => {
                    restricted = true;
                    points += BREACH_POINTS;
                    lines.push(format!("Breach {} in a row: {} points deducted next season and transfer fees blocked.", jsv::number_to_string(breaches), jsv::number_to_string(BREACH_POINTS)));
                }
            }
        } else {
            breaches = 0.0;
        }
        let was_admin = truthy(get(&f, "administration"));
        let mut admin = was_admin;
        if !grace && revenue > 0.0 && debt > revenue * ADMINISTRATION_DEBT_SEASONS && !was_admin {
            admin = true;
            points += ADMINISTRATION_POINTS;
            lines.push(format!("Debt above a season's revenue: the club enters administration ({} points deducted next season, spending frozen, wage pressure).", jsv::number_to_string(ADMINISTRATION_POINTS)));
        } else if was_admin && debt < revenue * ADMINISTRATION_EXIT_SHARE {
            admin = false;
            lines.push("Debt is under control: the club leaves administration.".into());
        }
        if points > 0.0 {
            jsv::set(
                &mut self.world,
                "pointsDeduction",
                json!({ "season": number(season + 1.0), "points": number(points) }),
            );
        }
        let amort: Vec<Value> = items(get(&f, "amortisation"))
            .iter()
            .filter(|a| season + 1.0 < num(get(a, "startSeason")) + num(get(a, "years")))
            .cloned()
            .collect();
        let history = {
            let mut h = items(get(&f, "history")).to_vec();
            h.push(json!({ "season": number(season), "ratio": number(ratio), "wageRatio": number(wage_ratio), "limit": number(limit), "revenue": number(revenue), "breach": ratio > limit && !grace }));
            let start = h.len().saturating_sub(10);
            h[start..].to_vec()
        };
        self.set_ledger(json!({
            "season": number(season + 1.0), "revenue": 0, "wages": 0, "agentFees": 0, "amortisation": amort,
            "breaches": number(breaches), "restricted": restricted, "administration": admin, "graceSeason": null,
            "history": history
        }));
        inbox(self, "Financial regulations", lines.join(" "));
        lines
    }

    /// Spending the regulations stop: frozen in administration, transfer fees blocked under a
    /// restriction.
    pub fn finance_block(&self, kind: &str, amount: f64) -> Option<String> {
        let f = ledger(&self.world);
        if truthy(get(&f, "administration")) && (kind == "upgrade" || amount > 0.0) {
            return Some("The club is in administration: spending is frozen.".into());
        }
        if kind == "transfer" && amount > 0.0 && truthy(get(&f, "restricted")) {
            return Some("Financial regulations: transfer fees are blocked this season after repeated breaches.".into());
        }
        None
    }

    /// In administration a contract may not raise a player's wage.
    pub fn wage_pressure_block(&self, current: f64, offered: f64) -> Option<String> {
        if truthy(path(&self.world, &["finance", "administration"])) && offered > current {
            return Some("The club is in administration: no wage rises.".into());
        }
        None
    }

    /// Relegation clause: senior and staff wages fall when the club goes down a tier. Returns
    /// the season-review line.
    pub fn apply_relegation_clause(&mut self) -> String {
        let cut = 1.0 - RELEGATION_WAGE_CUT;
        let squad: Vec<Value> = items(get(&self.club, "squad"))
            .iter()
            .map(|p| {
                let wage = (nn(path(p, &["contract", "wage"]), 0.0) * cut).round();
                let contract =
                    crate::session::merged(get(p, "contract"), json!({ "wage": number(wage) }));
                crate::session::merged(p, json!({ "contract": contract }))
            })
            .collect();
        jsv::set(&mut self.club, "squad", Value::from(squad));
        let mut staff = jsv::Map::new();
        if let Some(roles) = get(&self.club, "staff").as_object() {
            for (role, s) in roles.iter() {
                let next = if truthy(get(s, "wage")) {
                    crate::session::merged(
                        s,
                        json!({ "wage": number((num(get(s, "wage")) * cut).round()) }),
                    )
                } else {
                    s.clone()
                };
                staff.insert(role.to_string(), next);
            }
            jsv::set(&mut self.club, "staff", Value::from(staff));
        }
        let list: Vec<Value> = items(get(&self.club, "staffList"))
            .iter()
            .map(|s| {
                crate::session::merged(
                    s,
                    json!({ "wage": number((nn(get(s, "wage"), 0.0) * cut).round()) }),
                )
            })
            .collect();
        jsv::set(&mut self.club, "staffList", Value::from(list));
        format!(
            "Relegation clauses: player and staff wages fall by {}%.",
            jsv::number_to_string(RELEGATION_WAGE_CUT * 100.0)
        )
    }

    /// The finance summary for the UI.
    pub fn finance_summary(&self) -> Value {
        let (ratio, wage_ratio, limit) = self.cost_ratios();
        let f = ledger(&self.world);
        json!({
            "ratio": number(ratio), "wageRatio": number(wage_ratio), "limit": number(limit),
            "breaches": get(&f, "breaches"), "restricted": get(&f, "restricted"), "administration": get(&f, "administration"),
            "grace": number(num(get(&f, "graceSeason"))) == number(self.season), "deduction": get(&self.world, "pointsDeduction")
        })
    }
}
