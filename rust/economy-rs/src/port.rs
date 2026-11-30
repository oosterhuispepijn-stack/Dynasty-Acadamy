//! The Rust port of `src/logic/economy.js`: the weekly balance sheet, debt, sponsorship offers
//! and stadium expansion.

#![forbid(unsafe_code)]

use engine::constants::LEAGUE_TIERS;
use jsv::{Value, json};
use jsv::{get, items, nn, num, number, or, path, round, truthy, values};

/// Typed versions for the other engine crates.
pub mod native {
    use super::*;

    /// `computeWeeklyFinances` (GDD #21): the full weekly balance sheet.
    pub fn weekly_finances(club: &Value, world: &Value, options: &Value) -> Value {
        let income_multiplier = nn(get(options, "incomeMultiplier"), 1.0);
        let tier = or(get(world, "playerTier"), 2.0);
        let tier_config = jsv::items(&LEAGUE_TIERS)
            .get((tier - 1.0) as usize)
            .unwrap_or(&Value::Null);
        let hardcore = get(club, "hardcoreRules");
        let capacity = num(path(club, &["stadium", "capacity"]));
        let reputation = or(get(club, "reputation"), 50.0);

        let attendance_rate = 0.5 + reputation / 200.0; // 0.5 - 1.0
        let ticket_yield = if truthy(get(hardcore, "reducedTicketYield")) {
            15.0
        } else {
            25.0
        };
        let tickets = round(capacity * attendance_rate * ticket_yield * income_multiplier);
        let merchandise = round(reputation * 360.0 * income_multiplier);
        let broadcast = round(num(get(tier_config, "broadcast")) * income_multiplier);
        // Baseline sponsorship floor; a negotiated `sponsorDeal.weekly` replaces it.
        let floor = if truthy(get(hardcore, "reducedSponsorIncome")) {
            4000.0
        } else {
            22000.0
        };
        let sponsorship =
            round(nn(path(club, &["sponsorDeal", "weekly"]), floor) * income_multiplier);

        let squad = items(get(club, "squad"));
        let squad_wages = squad
            .iter()
            .fold(0.0, |sum, p| sum + or(path(p, &["contract", "wage"]), 0.0));
        let academy_wages = items(get(club, "academy")).iter().fold(0.0, |sum, p| {
            let pro = path(p, &["contract", "type"]) == "professional";
            sum + if pro {
                num(path(p, &["contract", "wage"]))
            } else {
                250.0
            }
        });
        let staff_list = items(get(club, "staffList"));
        let staff_wages = staff_list
            .iter()
            .fold(0.0, |sum, s| sum + or(get(s, "wage"), 0.0))
            + values(get(club, "staff")).fold(0.0, |sum, s| sum + or(get(s, "wage"), 0.0));

        let facility_levels = values(get(club, "facilities")).fold(0.0, |a, b| a + num(b));
        // Facility upkeep is cheaper in lower leagues (follow-up to Phase I).
        let upkeep = engine::constants::rules::FACILITY_UPKEEP_BY_TIER
            [(tier.clamp(1.0, 4.0) - 1.0) as usize];
        let maintenance = round(capacity * 1.2 + facility_levels * 1500.0 * upkeep);
        let academy_costs = or(get(club, "academyLevel"), 1.0) * 2000.0;
        let scouts = staff_list
            .iter()
            .filter(|s| matches!(get(s, "role").as_str(), Some("youthScout" | "recruiter")))
            .count();
        let scouting_costs = scouts as f64 * 800.0 + 500.0;
        let debt = num(get(club, "debt"));
        let debt_interest = if debt > 0.0 { round(debt * 0.005) } else { 0.0 };

        let income = tickets + merchandise + broadcast + sponsorship;
        let expenses = squad_wages
            + academy_wages
            + staff_wages
            + maintenance
            + academy_costs
            + scouting_costs
            + debt_interest;
        json!({
            "income": {
                "tickets": number(tickets), "merchandise": number(merchandise),
                "broadcast": number(broadcast), "sponsorship": number(sponsorship),
                "total": number(income)
            },
            "expenses": {
                "squadWages": number(squad_wages), "academyWages": number(academy_wages),
                "staffWages": number(staff_wages), "maintenance": number(maintenance),
                "academyCosts": number(academy_costs), "scoutingCosts": number(scouting_costs),
                "debtInterest": number(debt_interest), "total": number(expenses)
            },
            "net": number(income - expenses)
        })
    }

    /// `settleBalance`: a negative balance becomes debt; a positive one repays a quarter of it.
    pub fn settle_balance(club: &Value, net: f64) -> (f64, f64) {
        let mut balance = num(get(club, "balance")) + net;
        let mut debt = or(get(club, "debt"), 0.0);
        if balance < 0.0 {
            debt += -balance;
            balance = 0.0;
        } else if debt > 0.0 && balance > 0.0 {
            let repayment = jsv::min(debt, round(balance * 0.25));
            debt -= repayment;
            balance -= repayment;
        }
        (balance, debt)
    }

    /// `generateSponsorOffers`: offers scale with reputation and prestige; one draw decides the
    /// gamble.
    pub fn sponsor_offers(club: &Value) -> Value {
        let base = 8000.0
            + or(get(club, "reputation"), 50.0) * 250.0
            + or(get(club, "prestige"), 50.0) * 150.0;
        let safe = number(round(base * 0.9));
        let bold = number(round(base * 1.15));
        let gamble_factor = if engine::rng::native::chance(0.5) {
            1.45
        } else {
            1.05
        };
        json!([
            { "id": "safe", "name": "SteadyCorp", "weekly": safe, "seasons": 3, "description": "Reliable long-term partner." },
            { "id": "bold", "name": "ApexWear", "weekly": bold, "seasons": 2, "description": "Higher money, shorter deal." },
            { "id": "gamble", "name": "NovaBet", "weekly": number(round(base * gamble_factor)), "seasons": 1, "description": "Big one-season punt." }
        ])
    }

    /// `stadiumExpansionCost`.
    pub fn expansion_cost(capacity: f64) -> f64 {
        round(capacity * 180.0 + 250_000.0)
    }

    /// `stadiumExpansionSeats`: 40% more, between 1000 and 8000 seats.
    pub fn expansion_seats(capacity: f64) -> f64 {
        jsv::min(8000.0, jsv::max(1000.0, round(capacity * 0.4)))
    }

    /// `boardConfidenceDelta`.
    pub fn board_confidence_delta(result: &Value, position: f64, tier: &Value) -> f64 {
        let mut delta = match result.as_str() {
            Some("W") => 2.0,
            Some("D") => 0.0,
            _ => -2.0,
        };
        if position <= 4.0 {
            delta += 1.0;
        }
        if position >= 15.0 {
            delta -= 1.0;
        }
        if jsv::as_num(tier) == Some(1.0) && position <= 6.0 {
            delta += 1.0;
        }
        delta
    }
}

/// Port of `computeWeeklyFinances` (`src/logic/economy.js:5`).
pub fn compute_weekly_finances(
    club: serde_json::Value,
    world: serde_json::Value,
    options: Option<serde_json::Value>,
) -> Result<serde_json::Value, String> {
    compute_weekly_finances_impl(club.into(), world.into(), options.map(Value::from))
        .map(serde_json::Value::from)
}

fn compute_weekly_finances_impl(
    club: Value,
    world: Value,
    options: Option<Value>,
) -> Result<Value, String> {
    let options = options.unwrap_or_else(|| json!({}));
    Ok(native::weekly_finances(&club, &world, &options))
}

/// Port of `settleBalance` (`src/logic/economy.js:45`).
pub fn settle_balance(
    club: serde_json::Value,
    net: serde_json::Value,
) -> Result<serde_json::Value, String> {
    settle_balance_impl(club.into(), net.into()).map(serde_json::Value::from)
}

fn settle_balance_impl(club: Value, net: Value) -> Result<Value, String> {
    let (balance, debt) = native::settle_balance(&club, num(&net));
    Ok(json!({ "balance": number(balance), "debt": number(debt) }))
}

/// Port of `generateSponsorOffers` (`src/logic/economy.js:60`).
pub fn generate_sponsor_offers(club: serde_json::Value) -> Result<serde_json::Value, String> {
    generate_sponsor_offers_impl(club.into()).map(serde_json::Value::from)
}

fn generate_sponsor_offers_impl(club: Value) -> Result<Value, String> {
    Ok(native::sponsor_offers(&club))
}

/// Port of `stadiumExpansionCost` (`src/logic/economy.js:69`).
pub fn stadium_expansion_cost(capacity: serde_json::Value) -> Result<serde_json::Value, String> {
    stadium_expansion_cost_impl(capacity.into()).map(serde_json::Value::from)
}

fn stadium_expansion_cost_impl(capacity: Value) -> Result<Value, String> {
    Ok(number(native::expansion_cost(num(&capacity))))
}

/// Port of `stadiumExpansionSeats` (`src/logic/economy.js:73`).
pub fn stadium_expansion_seats(capacity: serde_json::Value) -> Result<serde_json::Value, String> {
    stadium_expansion_seats_impl(capacity.into()).map(serde_json::Value::from)
}

fn stadium_expansion_seats_impl(capacity: Value) -> Result<Value, String> {
    Ok(number(native::expansion_seats(num(&capacity))))
}

/// Port of `boardConfidenceDelta` (`src/logic/economy.js:77`).
pub fn board_confidence_delta(
    result: serde_json::Value,
    position: serde_json::Value,
    tier: serde_json::Value,
) -> Result<serde_json::Value, String> {
    board_confidence_delta_impl(result.into(), position.into(), tier.into())
        .map(serde_json::Value::from)
}

fn board_confidence_delta_impl(
    result: Value,
    position: Value,
    tier: Value,
) -> Result<Value, String> {
    Ok(number(native::board_confidence_delta(
        &result,
        num(&position),
        &tier,
    )))
}

#[cfg(test)]
mod tests {
    use super::native::*;
    use jsv::json;

    #[test]
    fn negative_balance_becomes_debt_and_surplus_repays_a_quarter() {
        assert_eq!(
            settle_balance(&json!({ "balance": 100, "debt": 0 }), -300.0),
            (0.0, 200.0)
        );
        assert_eq!(
            settle_balance(&json!({ "balance": 0, "debt": 1000 }), 400.0),
            (300.0, 900.0)
        );
    }

    #[test]
    fn expansion_seats_are_bounded() {
        assert_eq!(expansion_seats(1000.0), 1000.0);
        assert_eq!(expansion_seats(50_000.0), 8000.0);
        assert_eq!(expansion_cost(2500.0), 700_000.0);
    }

    #[test]
    fn board_confidence_rewards_wins_and_top_places() {
        assert_eq!(board_confidence_delta(&json!("W"), 3.0, &json!(1)), 4.0);
        assert_eq!(board_confidence_delta(&json!("L"), 16.0, &json!(2)), -3.0);
    }
}
