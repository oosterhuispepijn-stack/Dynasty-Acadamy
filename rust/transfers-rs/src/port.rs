//! The Rust port of `src/logic/transfers.js`: sales and sell-on clauses (GDD #21), whether a
//! player accepts a move (GDD #16), bids and contract talks (GDD #19, #30), incoming offers and
//! agent pitches (GDD #19, #20), loans (GDD #31) and poaching compensation (GDD #14).

#![forbid(unsafe_code)]

use engine::constants::native::transfer_window_open;
use engine::player::native::{group_of, market_value, random_player, wage_demand};
use engine::rng::native::{chance, pick, rand, rand_int};
use engine::staff::native::{system_ability, trait_bonus};
use jsv::{
    Map, Value, get, is_undefined, items, json, nn, num, number, or, path, same, to_str, truthy,
};

/// `MAX_SELL_ON_PCT`.
pub const MAX_SELL_ON_PCT: f64 = 30.0;
const SELL_NOW_DISCOUNT: f64 = 0.9;
const SELL_ON_FEE_TRADEOFF: f64 = 0.6;

/// Typed versions for the other engine crates.
pub mod native {
    use super::*;

    /// `pickSaleBuyer`: better players attract stronger clubs.
    pub fn pick_sale_buyer(world: &Value, player: &Value) -> Value {
        let clubs: Vec<&Value> = items(get(world, "aiClubs"))
            .iter()
            .filter(|c| truthy(c))
            .collect();
        let Some(first) = clubs.first() else {
            return json!("a rival club");
        };
        let mut sorted = clubs.clone();
        crate::js::sort(&mut sorted, |a, b| {
            or(get(b, "strength"), 60.0) - or(get(a, "strength"), 60.0)
        });
        let pool: &[&Value] = if nn(get(player, "skill"), 50.0) >= 70.0 {
            let n = jsv::max(1.0, (sorted.len() as f64 / 4.0).ceil()) as usize;
            &sorted[..n.min(sorted.len())]
        } else {
            &sorted
        };
        let name = pick(pool).map_or(&jsv::UNDEFINED, |c| get(c, "name"));
        if truthy(name) {
            name.clone()
        } else {
            get(first, "name").clone()
        }
    }

    /// `computeSaleValuation`: { fee, sellOnPct, base, buyer }.
    pub fn sale_valuation(player: &Value, sell_on_pct: f64, world: &Value) -> Value {
        let pct = if sell_on_pct == 0.0 || sell_on_pct.is_nan() {
            0.0
        } else {
            sell_on_pct
        };
        let pct = jsv::max(0.0, jsv::min(MAX_SELL_ON_PCT, jsv::round(pct)));
        let base = jsv::round(market_value(player) * SELL_NOW_DISCOUNT);
        let fee = jsv::max(
            1000.0,
            jsv::round(base * (1.0 - (pct / 100.0) * SELL_ON_FEE_TRADEOFF)),
        );
        let buyer = pick_sale_buyer(world, player);
        json!({ "fee": number(fee), "sellOnPct": number(pct), "base": number(base), "buyer": buyer })
    }

    /// `createSellOnClause`.
    pub fn sell_on_clause(args: &Value) -> Value {
        let player = get(args, "player");
        let season = get(args, "season");
        let id = format!(
            "soc-{}-{}-{}",
            to_str(get(player, "id")),
            to_str(season),
            jsv::number_to_string(rand_int(1000.0, 9999.0))
        );
        json!({
            "id": id, "playerId": get(player, "id"), "playerName": get(player, "name"),
            "buyer": get(args, "buyer"), "sellOnPct": get(args, "sellOnPct"),
            "originalFee": get(args, "fee"), "season": season
        })
    }

    /// `processSellOnClauses`: buyers may resell (paying our share); old clauses expire.
    pub fn process_sell_on_clauses(
        clauses: &Value,
        season: f64,
        resale_chance: f64,
        max_age: f64,
    ) -> (Vec<Value>, Vec<Value>) {
        let (mut survivors, mut payouts) = (Vec::new(), Vec::new());
        for clause in items(clauses) {
            let age = season - num(get(clause, "season"));
            let pct = num(get(clause, "sellOnPct"));
            if pct > 0.0 && age >= 1.0 && chance(resale_chance) {
                let resale_fee = jsv::round(num(get(clause, "originalFee")) * (1.2 + rand() * 1.3));
                let amount = jsv::round(resale_fee * pct / 100.0);
                payouts.push(json!({
                    "playerName": get(clause, "playerName"), "buyer": get(clause, "buyer"),
                    "resaleFee": number(resale_fee), "amount": number(amount), "sellOnPct": get(clause, "sellOnPct")
                }));
            } else if age < max_age {
                survivors.push(clause.clone());
            }
        }
        (survivors, payouts)
    }

    /// `playerAcceptsMove` (GDD #16): (accepts, score).
    pub fn accepts_move(player: &Value, club: &Value, context: &Value) -> (bool, f64) {
        let prestige = or(get(club, "prestige"), 50.0);
        let tier = or(get(context, "tier"), 2.0);
        let wage_offer = get(context, "wageOffer");
        let playing_time = truthy(get(context, "playingTime"));
        let mut score = 50.0;
        match get(player, "decisionProfile").as_str() {
            Some("ambitious") => score += (prestige - 55.0) * 0.8 + (2.0 - tier) * 12.0,
            Some("loyal") => {
                score -= 15.0;
                score += if num(get(player, "morale")) < 45.0 {
                    25.0
                } else {
                    0.0
                };
            }
            Some("financial") => {
                let meets = truthy(wage_offer) && num(wage_offer) >= wage_demand(player, prestige);
                score += if meets { 30.0 } else { -20.0 };
            }
            _ => score += (prestige - 50.0) * 0.4 + if playing_time { 15.0 } else { 0.0 },
        }
        let goal = get(player, "careerGoal");
        if goal == "Champions League football" && tier > 1.0 {
            score -= 15.0;
        }
        if goal == "First-team playing time" {
            score += if playing_time { 20.0 } else { -10.0 };
        }
        if goal == "Financial security" && num(wage_offer) >= wage_demand(player, prestige) * 1.1 {
            score += 20.0;
        }
        if goal == "Become a club legend" {
            score -= 20.0;
        }
        (
            score >= 50.0 || chance(jsv::max(0.05, score / 100.0)),
            score,
        )
    }

    /// `settlingInMorale`: adaptability softens the dip after a move.
    pub fn settling_in_morale(player: &Value) -> f64 {
        let adaptability = nn(path(player, &["personality", "adaptability"]), 10.0);
        jsv::max(
            30.0,
            jsv::min(90.0, jsv::round(55.0 + (adaptability - 10.0) * 2.5)),
        )
    }

    /// `evaluateBid` (GDD #19).
    pub fn evaluate_bid(player: &Value, bid: f64) -> Value {
        let value = market_value(player);
        if bid >= value * 1.1 {
            json!({ "verdict": "accept" })
        } else if bid >= value * 0.85 {
            json!({ "verdict": "counter", "counter": number(jsv::round(value * 1.12)) })
        } else {
            json!({ "verdict": "reject", "counter": number(jsv::round(value * 1.25)) })
        }
    }

    /// `evaluateContractOffer` (GDD #30).
    pub fn contract_offer(player: &Value, club: &Value, wage_offer: f64) -> Value {
        let demand = wage_demand(player, or(get(club, "prestige"), 50.0));
        let agent = get(player, "agent");
        if truthy(agent) && num(get(agent, "aggression")) >= 8.0 && chance(0.25) {
            let message = format!(
                "{} is blocking the renewal - he wants a bigger club or a bigger fee.",
                to_str(get(agent, "name"))
            );
            return json!({ "verdict": "agent-block", "demand": number(demand), "message": message });
        }
        let loyalty_bonus = (nn(path(player, &["personality", "loyalty"]), 10.0) - 10.0) * 0.02;
        let recruiter = system_ability(
            club,
            &json!("recruiter"),
            &[json!("negotiation"), json!("manManagement")],
        );
        let negotiation = recruiter * 0.0012
            + trait_bonus(club, &json!("recruiter"), &json!("negotiation")) * 0.015;
        let threshold = demand * (1.0 - loyalty_bonus - negotiation);
        if wage_offer >= threshold {
            let fee = if truthy(agent) {
                get(agent, "fee").clone()
            } else {
                json!(0)
            };
            return json!({ "verdict": "accept", "demand": number(demand), "agentFee": fee });
        }
        if wage_offer >= threshold * 0.85 {
            return json!({ "verdict": "counter", "demand": number(jsv::round(threshold)), "message": "Close - he wants a little more." });
        }
        json!({ "verdict": "reject", "demand": number(jsv::round(threshold)), "message": "The offer was dismissed as far too low." })
    }

    /// `generateIncomingOffers` (GDD #19/#20): AI interest in your best and listed players.
    pub fn incoming_offers(club: &Value, world: &Value, week: &Value) -> Vec<Value> {
        let w = num(week);
        if !transfer_window_open(w) {
            return Vec::new();
        }
        let mut ranked: Vec<&Value> = items(get(club, "squad")).iter().collect();
        crate::js::sort(&mut ranked, |a, b| {
            num(get(b, "skill")) - num(get(a, "skill"))
        });
        let listed_ids = items(get(club, "transferList"));
        let is_listed = |p: &Value| listed_ids.iter().any(|id| same(id, get(p, "id")));
        // `new Map(entries)`: first position per id, last value.
        let mut candidates: Vec<&Value> = Vec::new();
        for p in ranked
            .iter()
            .take(8)
            .copied()
            .chain(ranked.iter().copied().filter(|p| is_listed(p)))
        {
            match candidates
                .iter()
                .position(|c| same(get(c, "id"), get(p, "id")))
            {
                Some(i) => candidates[i] = p,
                None => candidates.push(p),
            }
        }
        let ai_clubs = items(get(world, "aiClubs"));
        let mut offers = Vec::new();
        for player in candidates {
            let listed = is_listed(player);
            let probability = (if listed { 0.35 } else { 0.06 })
                + if num(get(player, "skill")) > 75.0 {
                    0.08
                } else {
                    0.0
                };
            if !chance(probability) {
                continue;
            }
            let tier = or(get(world, "playerTier"), 2.0);
            let eligible: Vec<&Value> = ai_clubs
                .iter()
                .filter(|c| num(get(c, "tier")) <= tier)
                .collect();
            let all: Vec<&Value> = ai_clubs.iter().collect();
            let Some(buyer) =
                pick(if eligible.is_empty() { &all } else { &eligible }).filter(|b| truthy(b))
            else {
                continue;
            };
            let value = market_value(player);
            let id = format!(
                "offer-{}-{}-{}",
                to_str(week),
                to_str(get(player, "id")),
                jsv::number_to_string(rand_int(1.0, 9999.0))
            );
            let factor = if listed {
                0.9 + rand_int(0.0, 25.0) / 100.0
            } else {
                0.7 + rand_int(0.0, 30.0) / 100.0
            };
            let amount = jsv::round(value * factor);
            let sell_on = if chance(0.4) { 10 } else { 0 };
            offers.push(json!({
                "id": id, "playerId": get(player, "id"), "playerName": get(player, "name"),
                "from": get(buyer, "name"), "amount": number(amount), "sellOn": sell_on,
                "expiresWeek": number(w + 2.0)
            }));
        }
        offers
    }

    /// `generateAgentOffer` (GDD #20): an agent pushing a client, a quarter of window weeks.
    pub fn agent_offer(player_id_counter: &Value, week: f64) -> Value {
        if !transfer_window_open(week) || !chance(0.25) {
            return Value::Null;
        }
        let player = random_player(
            player_id_counter.clone(),
            18.0,
            29.0,
            false,
            &json!({ "scoutedLevel": 1 }),
        );
        let agent_name = path(&player, &["agent", "name"]);
        let agent = if truthy(agent_name) {
            to_str(agent_name)
        } else {
            "An agent".to_string()
        };
        let age = get(&player, "age");
        let position = if num(age) <= 13.0 {
            group_of(get(&player, "position"))
        } else {
            get(&player, "position").clone()
        };
        let message = format!(
            "{agent} is offering {} ({}, {}) around the market.",
            to_str(get(&player, "name")),
            to_str(&position),
            to_str(age)
        );
        let asking = number(jsv::round(market_value(&player) * 0.85));
        json!({ "player": player, "askingPrice": asking, "message": message })
    }

    /// `canLoanOut` (GDD #31): loans begin in the U17 band.
    pub fn can_loan_out(player: &Value) -> Value {
        if num(get(player, "age")) < 17.0 {
            return json!({ "allowed": false, "reason": "Players must reach the U17 age group before going on loan." });
        }
        if truthy(get(player, "loanedTo")) {
            return json!({ "allowed": false, "reason": "Already out on loan." });
        }
        json!({ "allowed": true })
    }

    /// `loanDestination`: a club in your tier or below.
    pub fn loan_destination(world: &Value) -> Value {
        let clubs = items(get(world, "aiClubs"));
        let tier = or(get(world, "playerTier"), 2.0);
        let lower: Vec<&Value> = clubs
            .iter()
            .filter(|c| num(get(c, "tier")) >= tier)
            .collect();
        let all: Vec<&Value> = clubs.iter().collect();
        let name = pick(if lower.is_empty() { &all } else { &lower })
            .map_or(&jsv::UNDEFINED, |c| get(c, "name"));
        if truthy(name) {
            name.clone()
        } else {
            json!("Harbor Town")
        }
    }

    /// `poachingCompensation` (GDD #14).
    pub fn poaching_compensation(player: &Value) -> Value {
        let base = market_value(player) * 0.35;
        let training = jsv::round(base * 0.6);
        let development = jsv::round(base * 0.4);
        json!({ "trainingComp": number(training), "developmentComp": number(development), "sellOn": 15, "total": number(training + development) })
    }
}

/// Port of `pickSaleBuyer` (`src/logic/transfers.js:15`).
pub fn pick_sale_buyer(
    world: serde_json::Value,
    player: serde_json::Value,
) -> Result<serde_json::Value, String> {
    pick_sale_buyer_impl(world.into(), player.into()).map(serde_json::Value::from)
}

fn pick_sale_buyer_impl(world: Value, player: Value) -> Result<Value, String> {
    Ok(native::pick_sale_buyer(&world, &player))
}

/// Port of `computeSaleValuation` (`src/logic/transfers.js:25`).
pub fn compute_sale_valuation(
    player: serde_json::Value,
    sell_on_pct: Option<f64>,
    world: Option<serde_json::Value>,
) -> Result<serde_json::Value, String> {
    compute_sale_valuation_impl(player.into(), sell_on_pct, world.map(Value::from))
        .map(serde_json::Value::from)
}

fn compute_sale_valuation_impl(
    player: Value,
    sell_on_pct: Option<f64>,
    world: Option<Value>,
) -> Result<Value, String> {
    Ok(native::sale_valuation(
        &player,
        sell_on_pct.unwrap_or(0.0),
        &world.unwrap_or(Value::Null),
    ))
}

/// Port of `createSellOnClause` (`src/logic/transfers.js:32`).
pub fn create_sell_on_clause(arg0: serde_json::Value) -> Result<serde_json::Value, String> {
    create_sell_on_clause_impl(arg0.into()).map(serde_json::Value::from)
}

fn create_sell_on_clause_impl(arg0: Value) -> Result<Value, String> {
    Ok(native::sell_on_clause(&arg0))
}

/// Port of `processSellOnClauses` (`src/logic/transfers.js:48`).
pub fn process_sell_on_clauses(
    clauses: serde_json::Value,
    season: serde_json::Value,
    arg2: Option<serde_json::Value>,
) -> Result<serde_json::Value, String> {
    process_sell_on_clauses_impl(clauses.into(), season.into(), arg2.map(Value::from))
        .map(serde_json::Value::from)
}

fn process_sell_on_clauses_impl(
    clauses: Value,
    season: Value,
    arg2: Option<Value>,
) -> Result<Value, String> {
    let opts = arg2.unwrap_or_else(|| json!({}));
    let opt = |k: &str, d: f64| {
        if is_undefined(get(&opts, k)) {
            d
        } else {
            num(get(&opts, k))
        }
    };
    let (survivors, payouts) = native::process_sell_on_clauses(
        &clauses,
        num(&season),
        opt("resaleChance", 0.35),
        opt("maxAgeSeasons", 4.0),
    );
    let mut out = Map::new();
    out.insert("clauses", Value::from(survivors));
    out.insert("payouts", Value::from(payouts));
    Ok(Value::from(out))
}

/// Port of `playerAcceptsMove` (`src/logic/transfers.js:67`).
pub fn player_accepts_move(
    player: serde_json::Value,
    club: serde_json::Value,
    context: Option<serde_json::Value>,
) -> Result<serde_json::Value, String> {
    player_accepts_move_impl(player.into(), club.into(), context.map(Value::from))
        .map(serde_json::Value::from)
}

fn player_accepts_move_impl(
    player: Value,
    club: Value,
    context: Option<Value>,
) -> Result<Value, String> {
    let (accepts, score) =
        native::accepts_move(&player, &club, &context.unwrap_or_else(|| json!({})));
    Ok(json!({ "accepts": accepts, "score": number(score) }))
}

/// Port of `settlingInMorale` (`src/logic/transfers.js:97`).
pub fn settling_in_morale(player: serde_json::Value) -> Result<serde_json::Value, String> {
    settling_in_morale_impl(player.into()).map(serde_json::Value::from)
}

fn settling_in_morale_impl(player: Value) -> Result<Value, String> {
    Ok(number(native::settling_in_morale(&player)))
}

/// Port of `evaluateBid` (`src/logic/transfers.js:103`).
pub fn evaluate_bid(
    player: serde_json::Value,
    bid_amount: serde_json::Value,
) -> Result<serde_json::Value, String> {
    evaluate_bid_impl(player.into(), bid_amount.into()).map(serde_json::Value::from)
}

fn evaluate_bid_impl(player: Value, bid_amount: Value) -> Result<Value, String> {
    Ok(native::evaluate_bid(&player, num(&bid_amount)))
}

/// Port of `evaluateContractOffer` (`src/logic/transfers.js:111`).
pub fn evaluate_contract_offer(
    player: serde_json::Value,
    club: serde_json::Value,
    wage_offer: serde_json::Value,
    years: serde_json::Value,
) -> Result<serde_json::Value, String> {
    evaluate_contract_offer_impl(player.into(), club.into(), wage_offer.into(), years.into())
        .map(serde_json::Value::from)
}

fn evaluate_contract_offer_impl(
    player: Value,
    club: Value,
    wage_offer: Value,
    years: Value,
) -> Result<Value, String> {
    let _ = years;
    Ok(native::contract_offer(&player, &club, num(&wage_offer)))
}

/// Port of `generateIncomingOffers` (`src/logic/transfers.js:132`).
pub fn generate_incoming_offers(
    club: serde_json::Value,
    world: serde_json::Value,
    week: serde_json::Value,
) -> Result<serde_json::Value, String> {
    generate_incoming_offers_impl(club.into(), world.into(), week.into())
        .map(serde_json::Value::from)
}

fn generate_incoming_offers_impl(club: Value, world: Value, week: Value) -> Result<Value, String> {
    Ok(Value::from(native::incoming_offers(&club, &world, &week)))
}

/// Port of `generateAgentOffer` (`src/logic/transfers.js:162`).
pub fn generate_agent_offer(
    player_id_counter: serde_json::Value,
    week: serde_json::Value,
) -> Result<serde_json::Value, String> {
    generate_agent_offer_impl(player_id_counter.into(), week.into()).map(serde_json::Value::from)
}

fn generate_agent_offer_impl(player_id_counter: Value, week: Value) -> Result<Value, String> {
    Ok(native::agent_offer(&player_id_counter, num(&week)))
}

/// Port of `canLoanOut` (`src/logic/transfers.js:173`).
pub fn can_loan_out(player: serde_json::Value) -> Result<serde_json::Value, String> {
    can_loan_out_impl(player.into()).map(serde_json::Value::from)
}

fn can_loan_out_impl(player: Value) -> Result<Value, String> {
    Ok(native::can_loan_out(&player))
}

/// Port of `loanDestination` (`src/logic/transfers.js:180`).
pub fn loan_destination(world: serde_json::Value) -> Result<serde_json::Value, String> {
    loan_destination_impl(world.into()).map(serde_json::Value::from)
}

fn loan_destination_impl(world: Value) -> Result<Value, String> {
    Ok(native::loan_destination(&world))
}

/// Port of `poachingCompensation` (`src/logic/transfers.js:186`).
pub fn poaching_compensation(player: serde_json::Value) -> Result<serde_json::Value, String> {
    poaching_compensation_impl(player.into()).map(serde_json::Value::from)
}

fn poaching_compensation_impl(player: Value) -> Result<Value, String> {
    Ok(native::poaching_compensation(&player))
}

#[cfg(test)]
mod tests {
    use super::native::*;
    use jsv::json;

    #[test]
    fn young_and_loaned_players_cannot_go_on_loan() {
        assert_eq!(can_loan_out(&json!({ "age": 16 }))["allowed"], json!(false));
        assert_eq!(
            can_loan_out(&json!({ "age": 18, "loanedTo": "X" }))["reason"],
            json!("Already out on loan.")
        );
        assert_eq!(can_loan_out(&json!({ "age": 18 }))["allowed"], json!(true));
    }

    #[test]
    fn settling_in_is_bounded() {
        assert_eq!(
            settling_in_morale(&json!({ "personality": { "adaptability": 30 } })),
            90.0
        );
        assert_eq!(settling_in_morale(&json!({})), 55.0);
    }

    #[test]
    fn no_buyers_means_a_rival_club() {
        assert_eq!(
            pick_sale_buyer(&json!({}), &json!({})),
            json!("a rival club")
        );
    }
}
