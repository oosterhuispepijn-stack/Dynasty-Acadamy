//! Free agents: unattached players who sign for wages only (no fee). A fresh pool of
//! `rules::FREE_AGENT_COUNT` appears when each transfer window opens, a little below the club's
//! league level; a signing needs an open window, a club outside administration and, to play, a
//! free registration place.

use crate::constants::rules::*;
use crate::session::{Session, find_by_id, merged, without_id};
use jsv::{Value, get, items, json, nn, num, number, path, to_str, truthy};

impl Session {
    /// A new pool when a window opens (weeks 1 and 17), else nothing changes.
    pub fn refresh_free_agents(&mut self) {
        let opens = crate::constants::TRANSFER_WINDOWS
            .iter()
            .any(|(_, a, _)| *a == self.week);
        if !opens && truthy(get(&self.world, "freeAgents")) {
            return;
        }
        if !opens && !crate::constants::native::transfer_window_open(self.week) {
            return;
        }
        let tier = nn(get(&self.world, "playerTier"), 2.0);
        let strengths: Vec<f64> = items(get(&self.world, "aiClubs"))
            .iter()
            .filter(|c| num(get(c, "tier")) == tier)
            .map(|c| num(get(c, "strength")))
            .collect();
        let level = if strengths.is_empty() {
            60.0
        } else {
            strengths.iter().sum::<f64>() / strengths.len() as f64
        };
        let start = self.player_id_counter;
        let pool: Vec<Value> = (0..FREE_AGENT_COUNT)
            .map(|i| {
                // Around the league level minus the gap (a senior's base averages about 60), and
                // never better than the league level itself.
                let draw = || {
                    crate::player::native::random_player(
                        number(start + i as f64),
                        FREE_AGENT_AGE.0,
                        FREE_AGENT_AGE.1,
                        false,
                        &json!({ "qualityBonus": number(level - FREE_AGENT_QUALITY_GAP - 60.0 - 10.0) }),
                    )
                };
                let mut p = draw();
                for _ in 0..20 {
                    if num(get(&p, "skill")) <= level {
                        break;
                    }
                    p = draw();
                }
                let wage = crate::finance::market_wage(&p, &self.club, &self.world);
                merged(&p, json!({ "freeAgent": true, "askingWage": number(wage) }))
            })
            .collect();
        self.player_id_counter = start + FREE_AGENT_COUNT as f64;
        jsv::set(&mut self.world, "freeAgents", Value::from(pool));
    }

    /// Signs a free agent at his asking wage. The message.
    pub fn sign_free_agent(&mut self, id: &Value) -> String {
        let Some(p) = find_by_id(get(&self.world, "freeAgents"), id).cloned() else {
            return String::new();
        };
        if !crate::constants::native::transfer_window_open(self.week) {
            return "Free agents can only be signed in a transfer window.".into();
        }
        let wage = num(get(&p, "askingWage"));
        // In administration only free agents on no more than the squad's median wage.
        if truthy(path(&self.world, &["finance", "administration"])) {
            let mut wages: Vec<f64> = items(get(&self.club, "squad"))
                .iter()
                .map(|x| num(path(x, &["contract", "wage"])))
                .collect();
            wages.sort_by(f64::total_cmp);
            let median = wages.get(wages.len() / 2).copied().unwrap_or(0.0);
            if wage > median {
                return format!(
                    "The club is in administration: only free agents on up to {}/week (the squad's median wage).",
                    crate::constants::native::format_money(median)
                );
            }
        }
        let years = if num(get(&p, "age")) >= 30.0 {
            FREE_AGENT_YEARS.1
        } else {
            FREE_AGENT_YEARS.0
        };
        let contract = merged(
            get(&p, "contract"),
            json!({ "wage": number(wage), "years": number(years), "type": "professional" }),
        );
        let signed = merged(
            &p,
            json!({ "contract": contract, "freeAgent": false, "morale": number(crate::transfers::native::settling_in_morale(&p)) }),
        );
        let mut squad = items(get(&self.club, "squad")).to_vec();
        squad.push(signed);
        jsv::set(&mut self.club, "squad", Value::from(squad));
        let pool = without_id(get(&self.world, "freeAgents"), id);
        jsv::set(&mut self.world, "freeAgents", pool);
        self.sync_registration();
        self.register_if_free(id);
        let listed = items(path(&self.club, &["registration", "domestic"]))
            .iter()
            .any(|x| jsv::same(x, id))
            || crate::registration::is_exempt(&p);
        format!(
            "{} signs as a free agent on {}/week for {} year(s){}.",
            to_str(get(&p, "name")),
            crate::constants::native::format_money(wage),
            jsv::number_to_string(years),
            if listed {
                ""
            } else {
                " (no registration place free: he cannot play until one opens)"
            }
        )
    }
}
