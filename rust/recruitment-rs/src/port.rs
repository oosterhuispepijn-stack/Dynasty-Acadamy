//! The Rust port of `src/logic/recruitment.js`: recruiting external youth talent (GDD #14) and
//! protecting your own academy from poachers (GDD #14/#15).

#![forbid(unsafe_code)]

use engine::club_systems::native::scouting_prospect_quality_bonus;
use engine::constants::native::{active_dna_types, format_money};
use engine::player::native::random_player;
use engine::promises::native::create as create_promise;
use engine::rng::native::{chance, pick, rand_int};
use engine::scouting::native::recruitment_scout_level;
use engine::staff::native::{reveal_level, system_ability, trait_bonus};
use engine::transfers::native::poaching_compensation;
use jsv::{
    Map, Value, get, is_undefined, items, json, nn, nn_v, num, number, or, or_v, path, same,
    spread, to_str, truthy,
};
use std::sync::LazyLock;

/// `RECRUIT_ACTIONS`.
pub static RECRUIT_ACTIONS: LazyLock<Value> = LazyLock::new(|| {
    json!({
        "scoutFurther": { "name": "Scout Further", "cost": 1000, "scouting": 2 },
        "contactFamily": { "name": "Contact Family", "cost": 2000, "interest": [3, 8] },
        "inviteTrial": { "name": "Invite to Trial", "cost": 5000, "interest": [5, 12] },
        "facilityTour": { "name": "Facility Tour", "cost": 3000, "interest": [4, 10], "needsFacilities": true },
        "meetAgent": { "name": "Meet the Agent", "cost": 8000, "interest": [6, 14], "needsAgent": true },
        "offerScholarship": { "name": "Offer Scholarship", "cost": 15000, "decisive": true }
    })
});

/// `PROTECTION_ACTIONS`.
pub static PROTECTION_ACTIONS: LazyLock<Value> = LazyLock::new(|| {
    json!({
        "loyaltyProgramme": { "name": "Loyalty Programme", "cost": 10000, "attachment": [8, 15] },
        "familySupport": { "name": "Family Support Package", "cost": 6000, "attachment": [5, 12] },
        "academyPromise": { "name": "Promise: First-Team Pathway", "cost": 0, "attachment": [10, 18], "promise": true },
        "wonderkidStatus": { "name": "Wonderkid Protection", "cost": 20000, "attachment": [6, 10], "wonderkid": true },
        "assignMentor": { "name": "Assign Mentor", "cost": 0, "attachment": [6, 10], "needsMentor": true }
    })
});

const CURRENT_CLUBS: [&str; 6] = [
    "Local grassroots",
    "Riverport Youth",
    "Kings Academy",
    "Northbridge U",
    "Unattached",
    "School team",
];
const RIVALS: [&str; 4] = [
    "Capital City",
    "Kings Athletic",
    "Imperial FC",
    "Riverport FC",
];
const POACHERS: [&str; 5] = [
    "Capital City",
    "Kings Athletic",
    "Imperial FC",
    "Steelworks United",
    "Royal Oak",
];

fn ability(club: &Value, role: &'static str, attributes: &[&'static str]) -> f64 {
    let attrs: Vec<Value> = attributes.iter().map(|a| Value::from_static(a)).collect();
    system_ability(club, &Value::from_static(role), &attrs)
}

fn pick_str(list: &[&'static str]) -> Value {
    pick(list).map_or_else(jsv::undefined, |s| Value::from_static(s))
}

/// Typed versions for the other engine crates.
pub mod native {
    use super::*;

    /// `eliteStatus`: prestige 90+.
    pub fn elite_status(club: &Value) -> bool {
        or(get(club, "prestige"), 0.0) >= 90.0
    }

    /// `canRecruitExternally`: academy level 3+.
    pub fn can_recruit_externally(club: &Value) -> bool {
        or(get(club, "academyLevel"), 1.0) >= 3.0
    }

    /// `createRecruitmentTarget`: a prospect and the structural factors behind his interest.
    pub fn create_target(id: Value, club: &Value, options: &Value) -> Value {
        let quality = match get(options, "qualityBonus") {
            q if jsv::is_nullish(q) => number(scouting_prospect_quality_bonus(club)),
            q => q.clone(),
        };
        let player = random_player(
            id,
            nn(get(options, "minAge"), 13.0),
            nn(get(options, "maxAge"), 18.0),
            true,
            &json!({ "scoutedLevel": 0, "qualityBonus": quality }),
        );
        let distance = rand_int(5.0, 400.0);
        let mut factors = Map::new();
        factors.insert(
            "clubPrestige",
            number(or(get(club, "prestige"), 50.0) / 5.0),
        );
        factors.insert(
            "academyLevel",
            number(or(get(club, "academyLevel"), 1.0) * 3.0),
        );
        factors.insert("pathway", number(rand_int(0.0, 10.0)));
        factors.insert("distance", number(jsv::max(0.0, 12.0 - distance / 40.0)));
        factors.insert("dnaFit", number(if chance(0.4) { 6.0 } else { 0.0 }));
        factors.insert("familyPreference", number(rand_int(-5.0, 8.0)));
        let agent = if truthy(get(&player, "agent")) {
            rand_int(-6.0, 4.0)
        } else {
            0.0
        };
        factors.insert("agentInfluence", number(agent));
        let total = factors.values().fold(0.0, |a, b| a + num(b));
        let interest = jsv::max(5.0, jsv::min(60.0, jsv::round(total)));
        json!({
            "player": player, "interest": number(interest), "factors": Value::from(factors),
            "distanceKm": number(distance), "rivalBidder": null, "rivalInterest": 0, "actionsTaken": [],
            "watched": 0, "currentClub": pick_str(&CURRENT_CLUBS), "status": "monitoring"
        })
    }

    fn with_action(list: &Value, action_id: &Value) -> Value {
        let mut l = items(list).to_vec();
        l.push(action_id.clone());
        Value::from(l)
    }

    /// `applyRecruitAction`.
    pub fn apply_recruit_action(target: &Value, action_id: &Value, club: &Value) -> Value {
        let Some(action) = action_id.as_str().and_then(|a| RECRUIT_ACTIONS.get(a)) else {
            return json!({ "target": target, "message": "Unknown action." });
        };
        let discount = if elite_status(club) { 0.5 } else { 1.0 };
        let cost = number(jsv::round(num(get(action, "cost")) * discount));
        let name = to_str(get(action, "name"));
        if truthy(get(action, "scouting")) {
            let watched = or(get(target, "watched"), 0.0) + num(get(action, "scouting"));
            let level = recruitment_scout_level(watched, f64::from(reveal_level(club)));
            let mut player = spread(get(target, "player"));
            player.insert("scoutedLevel", number(f64::from(level)));
            let mut t = spread(target);
            t.insert("watched", number(watched));
            t.insert(
                "actionsTaken",
                with_action(get(target, "actionsTaken"), action_id),
            );
            t.insert("player", Value::from(player));
            let message = format!("{name}: scouting report improved to level {level}/3.");
            return json!({ "target": Value::from(t), "cost": cost, "success": true, "message": message });
        }
        let player_name = to_str(path(target, &["player", "name"]));
        if action_id == "offerScholarship" {
            let recruiter = ability(
                club,
                "recruiter",
                &["negotiation", "judgingPotential", "manManagement"],
            );
            let threshold = 60.0 - recruiter / 10.0;
            let interest = num(get(target, "interest"));
            let success = interest + rand_int(-8.0, 8.0) >= threshold;
            let mut t = spread(target);
            t.insert(
                "status",
                Value::from_static(if success { "signed" } else { "monitoring" }),
            );
            t.insert(
                "interest",
                number(if success {
                    100.0
                } else {
                    jsv::max(5.0, interest - 10.0)
                }),
            );
            let message = if success {
                format!("{player_name} has accepted your scholarship offer!")
            } else {
                format!(
                    "{player_name}'s family rejected the scholarship - build more interest first."
                )
            };
            return json!({ "target": Value::from(t), "cost": cost, "success": success, "message": message });
        }
        let range = get(action, "interest");
        let gain = rand_int(num(&range[0]), num(&range[1]))
            + (ability(club, "recruiter", &["negotiation", "manManagement"]) / 30.0).floor()
            + trait_bonus(
                club,
                &json!(["recruiter", "youthScout"]),
                &json!("recruitment"),
            );
        let interest = jsv::min(99.0, num(get(target, "interest")) + gain);
        let mut t = spread(target);
        t.insert("interest", number(interest));
        t.insert(
            "actionsTaken",
            with_action(get(target, "actionsTaken"), action_id),
        );
        let message = format!(
            "{name}: interest +{} (now {}).",
            jsv::number_to_string(gain),
            jsv::number_to_string(interest)
        );
        json!({ "target": Value::from(t), "cost": cost, "success": true, "message": message })
    }

    /// `progressRecruitmentBattles`: rivals escalate; hidden attributes reveal with time.
    pub fn progress_battles(targets: &Value, club: &Value) -> (Vec<Value>, Vec<Value>) {
        let mut alerts = Vec::new();
        let staff_reveal = f64::from(reveal_level(club));
        let updated = items(targets)
            .iter()
            .map(|target| {
                let status = get(target, "status");
                if status != "monitoring" && status != "battle" {
                    return target.clone();
                }
                let watched = or(get(target, "watched"), 0.0) + 1.0;
                let level = number(f64::from(recruitment_scout_level(watched, staff_reveal)));
                let player = get(target, "player");
                let mut next = spread(target);
                next.insert("watched", number(watched));
                let new_player = if same(&level, get(player, "scoutedLevel")) {
                    player.clone()
                } else {
                    let mut p = spread(player);
                    p.insert("scoutedLevel", level);
                    Value::from(p)
                };
                let name = to_str(get(&new_player, "name"));
                next.insert("player", new_player);
                if !truthy(next.get("rivalBidder").unwrap_or(&jsv::UNDEFINED)) && chance(0.12) {
                    let bidder = pick_str(&RIVALS);
                    let text = format!("Recruitment battle: {} are now chasing {name}.", to_str(&bidder));
                    next.insert("rivalBidder", bidder);
                    next.insert("rivalInterest", number(rand_int(20.0, 45.0)));
                    next.insert("status", json!("battle"));
                    alerts.push(json!({ "level": "battle", "text": text }));
                } else if truthy(next.get("rivalBidder").unwrap_or(&jsv::UNDEFINED)) {
                    let bidder = to_str(next.get("rivalBidder").unwrap_or(&jsv::UNDEFINED));
                    let rival = jsv::min(99.0, num(next.get("rivalInterest").unwrap_or(&jsv::UNDEFINED)) + rand_int(2.0, 8.0));
                    next.insert("rivalInterest", number(rival));
                    if rival >= 75.0 && chance(0.35) {
                        next.insert("status", json!("lost"));
                        alerts.push(json!({ "level": "critical", "text": format!("{name} has signed for {bidder}.") }));
                    } else if rival >= 55.0 {
                        alerts.push(json!({ "level": "threat", "text": format!("Transfer threat: {bidder} are close to signing {name}.") }));
                    }
                }
                // Interest decays if ignored.
                if chance(0.3) {
                    let interest = num(next.get("interest").unwrap_or(&jsv::UNDEFINED));
                    next.insert("interest", number(jsv::max(5.0, interest - rand_int(1.0, 3.0))));
                }
                Value::from(next)
            })
            .collect();
        (updated, alerts)
    }

    /// `wonderkidSlots`: scarce, more at higher academy levels.
    pub fn wonderkid_slots(club: &Value) -> f64 {
        1.0 + (or(get(club, "academyLevel"), 1.0) / 2.0).floor()
    }

    /// `wonderkidCount`.
    pub fn wonderkid_count(academy: &Value) -> usize {
        items(academy)
            .iter()
            .filter(|p| truthy(path(p, &["protection", "wonderkidStatus"])))
            .count()
    }

    /// `applyProtectionAction`.
    pub fn apply_protection(player: &Value, action_id: &Value, context: &Value) -> Value {
        let Some(action) = action_id.as_str().and_then(|a| PROTECTION_ACTIONS.get(a)) else {
            return json!({ "player": player, "message": "Unknown action." });
        };
        let refuse = |message: String| json!({ "player": player, "cost": 0, "success": false, "message": message });
        let needs_mentor = truthy(get(action, "needsMentor"));
        if needs_mentor && !truthy(get(context, "hasMentor")) {
            return refuse("You need a Club Legend Mentor on staff first.".into());
        }
        let wonderkid = truthy(get(action, "wonderkid"));
        if wonderkid {
            if truthy(path(player, &["protection", "wonderkidStatus"])) {
                return refuse(format!(
                    "{} already holds Wonderkid Protection.",
                    to_str(get(player, "name"))
                ));
            }
            if nn(get(context, "wonderkidSlotsAvailable"), 1.0) <= 0.0 {
                return refuse("No Wonderkid Protection slots free — upgrade the academy or release a protected prospect first.".into());
            }
        }
        let range = get(action, "attachment");
        let mentor = if needs_mentor {
            or(get(context, "mentorMultiplier"), 1.0)
        } else {
            1.0
        };
        let gain = jsv::max(
            1.0,
            jsv::round(rand_int(num(&range[0]), num(&range[1])) * mentor),
        );
        let attachment = jsv::min(100.0, or(get(player, "homegrownAttachment"), 50.0) + gain);
        let protection = get(player, "protection");
        let mut prot = spread(protection);
        for key in ["loyaltyProgramme", "familySupport", "wonderkidStatus"] {
            let current = get(protection, key);
            let value = if truthy(current) {
                current.clone()
            } else {
                Value::Bool(action_id == key)
            };
            prot.insert(key, value);
        }
        let mentor_id = if action_id == "assignMentor" {
            or_v(get(context, "mentorId"), &json!("club-mentor")).clone()
        } else {
            get(player, "mentorId").clone()
        };
        let contract = if wonderkid {
            let mut c = spread(get(player, "contract"));
            c.insert(
                "wage",
                number(jsv::round(
                    or(path(player, &["contract", "wage"]), 0.0) * 1.1,
                )),
            );
            Value::from(c)
        } else {
            get(player, "contract").clone()
        };
        let promises = if truthy(get(action, "promise")) {
            let mut list = items(get(player, "promises")).to_vec();
            let opts = json!({ "season": get(context, "season"), "week": get(context, "week"), "player": player });
            list.push(create_promise(&json!("first-team-pathway"), &opts));
            Value::from(list)
        } else {
            get(player, "promises").clone()
        };
        let mut updated = spread(player);
        updated.insert("homegrownAttachment", number(attachment));
        updated.insert("protection", Value::from(prot));
        updated.insert("mentorId", mentor_id);
        updated.insert("contract", contract);
        updated.insert("promises", promises);
        let extra = if wonderkid {
            " Wonderkid status set — expect a higher wage demand and extra rival attention."
        } else {
            ""
        };
        let message = format!(
            "{}: attachment +{} (now {}).{extra}",
            to_str(get(action, "name")),
            jsv::number_to_string(gain),
            jsv::number_to_string(attachment)
        );
        json!({ "player": Value::from(updated), "cost": get(action, "cost"), "success": true, "message": message })
    }

    /// `accrueHomegrownAttachment`: attachment drifts with tenure, involvement and mood.
    pub fn accrue_attachment(academy: &Value) -> Vec<Value> {
        items(academy)
            .iter()
            .map(|player| {
                let apps = or(path(player, &["youthStats", "matches"]), 0.0);
                let avg = or(path(player, &["youthStats", "avgRating"]), 0.0);
                let mut gain = 0.0;
                if chance(0.35) {
                    gain += 1.0;
                }
                if apps > 0.0 && chance(0.4) {
                    gain += 1.0;
                }
                if avg >= 7.0 && chance(0.5) {
                    gain += 1.0;
                }
                let mut loss = 0.0;
                if nn(get(player, "morale"), 75.0) < 45.0 && chance(0.4) {
                    loss += 1.0;
                }
                if apps == 0.0 && nn(get(player, "skill"), 0.0) >= 55.0 && chance(0.25) {
                    loss += 1.0;
                }
                let delta = gain - loss;
                if delta == 0.0 {
                    return player.clone();
                }
                let next = jsv::max(
                    0.0,
                    jsv::min(100.0, nn(get(player, "homegrownAttachment"), 50.0) + delta),
                );
                if same(&number(next), get(player, "homegrownAttachment")) {
                    return player.clone();
                }
                let mut p = spread(player);
                p.insert("homegrownAttachment", number(next));
                Value::from(p)
            })
            .collect()
    }

    /// `processPoachingThreats`: rival pressure on the best prospects each week.
    pub fn poaching_threats(academy: &Value, club: &Value, multiplier: f64) -> Value {
        let mut alerts = Vec::new();
        let mut income = 0.0;
        let mut poached: Vec<Value> = Vec::new();
        let mut raids: Vec<Value> = Vec::new();
        let mut illegal: Vec<Value> = Vec::new();
        let trait_defense = trait_bonus(
            club,
            &json!(["recruiter", "mentor", "headOfYouth"]),
            &json!("poachingDefense"),
        ) * 3.0;
        let staff_defense = jsv::round(
            jsv::max(
                jsv::max(
                    ability(club, "recruiter", &["judgingPotential", "negotiation"]),
                    ability(club, "mentor", &["manManagement", "motivation"]),
                ),
                ability(club, "headOfYouth", &["youthDevelopment", "manManagement"]),
            ) / 12.0,
        );
        let updated: Vec<Value> = items(academy)
            .iter()
            .map(|player| {
                let potential = num(nn_v(get(player, "dynamicPotential"), get(player, "potential")));
                let appeal = (potential - 60.0) + (num(get(player, "skill")) - 40.0) / 2.0;
                if appeal < 5.0 {
                    return player.clone();
                }
                let flag = |k: &str, v: f64| if truthy(path(player, &["protection", k])) { v } else { 0.0 };
                let protection = or(get(player, "homegrownAttachment"), 50.0)
                    + flag("loyaltyProgramme", 10.0)
                    + flag("familySupport", 8.0)
                    + flag("wonderkidStatus", 15.0)
                    + if truthy(get(player, "mentorId")) { 6.0 } else { 0.0 }
                    + trait_defense
                    + staff_defense;
                let threat = jsv::max(0.0, (appeal - protection / 4.0) / 400.0) * multiplier;
                if !chance(threat * 3.0) {
                    return player.clone();
                }
                let rival = to_str(&pick_str(&POACHERS));
                let name = to_str(get(player, "name"));
                if chance(0.12) {
                    // Illegal approach: reported and fined (GDD #15).
                    // The offender is fined; part of the fine is paid to the club (Phase H).
                    let comp = engine::constants::rules::ILLEGAL_APPROACH_COMPENSATION;
                    let fine = engine::constants::rules::ILLEGAL_APPROACH_FINE;
                    income += comp;
                    illegal.push(json!({ "offender": rival.clone(), "player": get(player, "name") }));
                    alerts.push(json!({ "level": "investigation", "text": format!("{rival} made an illegal approach for {name}. They were fined {} - you receive {} and he stays.", format_money(fine), format_money(comp)) }));
                    let mut p = spread(player);
                    p.insert("homegrownAttachment", number(jsv::min(100.0, or(get(player, "homegrownAttachment"), 50.0) + 5.0)));
                    return Value::from(p);
                }
                if chance(threat) && protection < 70.0 {
                    // Training compensation by seasons and academy level replaces the
                    // training part of the old payment (Phase H); the development part stays.
                    let comp = poaching_compensation(player);
                    let (training, development) = engine::compensation::poaching_payment(club, player);
                    let total = training + development;
                    income += total;
                    poached.push(get(player, "id").clone());
                    raids.push(json!({ "player": player.clone(), "buyer": rival.clone(), "sellOnPct": get(&comp, "sellOn"), "fee": number(total) }));
                    let text = format!(
                        "ACADEMY RAID: {rival} poached {name}. Compensation: {} (training {} + development {}, {}% sell-on retained).",
                        format_money(total),
                        format_money(training),
                        format_money(development),
                        to_str(get(&comp, "sellOn"))
                    );
                    alerts.push(json!({ "level": "critical", "text": text }));
                    return player.clone();
                }
                let level = if protection < 50.0 { "threat" } else { "interest" };
                let attachment = to_str(or_v(get(player, "homegrownAttachment"), &json!(50)));
                alerts.push(json!({ "level": level, "text": format!("{rival} scouts were spotted watching {name}. Attachment: {attachment}.") }));
                player.clone()
            })
            .collect();
        let academy: Vec<Value> = updated
            .into_iter()
            .filter(|p| !poached.iter().any(|id| same(id, get(p, "id"))))
            .collect();
        json!({ "academy": academy, "alerts": alerts, "compensationIncome": number(income), "poachedCount": poached.len(), "raids": raids, "illegal": illegal })
    }

    /// `maybeSelfApplication` (GDD #14/#23): elite academies get applications.
    pub fn self_application(club: &Value, player_id_counter: &Value) -> Value {
        if !elite_status(club) || !chance(0.15) {
            return Value::Null;
        }
        let level = get(club, "academyLevel");
        let level = if is_undefined(level) { 1.0 } else { num(level) };
        let dna = get(club, "dna");
        let dna = if is_undefined(dna) {
            json!({})
        } else {
            dna.clone()
        };
        let strands: Vec<Value> = active_dna_types(&dna, level)
            .into_iter()
            .map(Value::from)
            .collect();
        let options = json!({ "qualityBonus": number(6.0 + jsv::max(0.0, scouting_prospect_quality_bonus(club))), "scoutedLevel": 2, "dnaTypes": strands });
        random_player(player_id_counter.clone(), 14.0, 17.0, true, &options)
    }
}

/// Port of `eliteStatus` (`src/logic/recruitment.js:25`).
pub fn elite_status(club: serde_json::Value) -> Result<serde_json::Value, String> {
    elite_status_impl(club.into()).map(serde_json::Value::from)
}

fn elite_status_impl(club: Value) -> Result<Value, String> {
    Ok(Value::Bool(native::elite_status(&club)))
}

/// Port of `canRecruitExternally` (`src/logic/recruitment.js:29`).
pub fn can_recruit_externally(club: serde_json::Value) -> Result<serde_json::Value, String> {
    can_recruit_externally_impl(club.into()).map(serde_json::Value::from)
}

fn can_recruit_externally_impl(club: Value) -> Result<Value, String> {
    Ok(Value::Bool(native::can_recruit_externally(&club)))
}

/// Port of `createRecruitmentTarget` (`src/logic/recruitment.js:34`).
pub fn create_recruitment_target(
    id: serde_json::Value,
    club: serde_json::Value,
    options: Option<serde_json::Value>,
) -> Result<serde_json::Value, String> {
    create_recruitment_target_impl(id.into(), club.into(), options.map(Value::from))
        .map(serde_json::Value::from)
}

fn create_recruitment_target_impl(
    id: Value,
    club: Value,
    options: Option<Value>,
) -> Result<Value, String> {
    Ok(native::create_target(
        id,
        &club,
        &options.unwrap_or_else(|| json!({})),
    ))
}

/// Port of `applyRecruitAction` (`src/logic/recruitment.js:67`).
pub fn apply_recruit_action(
    target: serde_json::Value,
    action_id: serde_json::Value,
    club: serde_json::Value,
) -> Result<serde_json::Value, String> {
    apply_recruit_action_impl(target.into(), action_id.into(), club.into())
        .map(serde_json::Value::from)
}

fn apply_recruit_action_impl(
    target: Value,
    action_id: Value,
    club: Value,
) -> Result<Value, String> {
    Ok(native::apply_recruit_action(&target, &action_id, &club))
}

/// Port of `progressRecruitmentBattles` (`src/logic/recruitment.js:118`).
pub fn progress_recruitment_battles(
    targets: serde_json::Value,
    club: serde_json::Value,
) -> Result<serde_json::Value, String> {
    progress_recruitment_battles_impl(targets.into(), club.into()).map(serde_json::Value::from)
}

fn progress_recruitment_battles_impl(targets: Value, club: Value) -> Result<Value, String> {
    let (targets, alerts) = native::progress_battles(&targets, &club);
    let mut out = Map::new();
    out.insert("targets", Value::from(targets));
    out.insert("alerts", Value::from(alerts));
    Ok(Value::from(out))
}

/// Port of `wonderkidSlots` (`src/logic/recruitment.js:160`).
pub fn wonderkid_slots(club: serde_json::Value) -> Result<serde_json::Value, String> {
    wonderkid_slots_impl(club.into()).map(serde_json::Value::from)
}

fn wonderkid_slots_impl(club: Value) -> Result<Value, String> {
    Ok(number(native::wonderkid_slots(&club)))
}

/// Port of `wonderkidCount` (`src/logic/recruitment.js:164`).
pub fn wonderkid_count(academy: serde_json::Value) -> Result<serde_json::Value, String> {
    wonderkid_count_impl(academy.into()).map(serde_json::Value::from)
}

fn wonderkid_count_impl(academy: Value) -> Result<Value, String> {
    Ok(number(native::wonderkid_count(&academy) as f64))
}

/// Port of `applyProtectionAction` (`src/logic/recruitment.js:168`).
pub fn apply_protection_action(
    player: serde_json::Value,
    action_id: serde_json::Value,
    context: Option<serde_json::Value>,
) -> Result<serde_json::Value, String> {
    apply_protection_action_impl(player.into(), action_id.into(), context.map(Value::from))
        .map(serde_json::Value::from)
}

fn apply_protection_action_impl(
    player: Value,
    action_id: Value,
    context: Option<Value>,
) -> Result<Value, String> {
    Ok(native::apply_protection(
        &player,
        &action_id,
        &context.unwrap_or_else(|| json!({})),
    ))
}

/// Port of `accrueHomegrownAttachment` (`src/logic/recruitment.js:209`).
pub fn accrue_homegrown_attachment(
    academy: serde_json::Value,
) -> Result<serde_json::Value, String> {
    accrue_homegrown_attachment_impl(academy.into()).map(serde_json::Value::from)
}

fn accrue_homegrown_attachment_impl(academy: Value) -> Result<Value, String> {
    Ok(Value::from(native::accrue_attachment(&academy)))
}

/// Port of `processPoachingThreats` (`src/logic/recruitment.js:230`).
pub fn process_poaching_threats(
    academy: serde_json::Value,
    club: serde_json::Value,
    options: Option<serde_json::Value>,
) -> Result<serde_json::Value, String> {
    process_poaching_threats_impl(academy.into(), club.into(), options.map(Value::from))
        .map(serde_json::Value::from)
}

fn process_poaching_threats_impl(
    academy: Value,
    club: Value,
    options: Option<Value>,
) -> Result<Value, String> {
    let options = options.unwrap_or_else(|| json!({}));
    Ok(native::poaching_threats(
        &academy,
        &club,
        nn(get(&options, "poachingMultiplier"), 1.0),
    ))
}

/// Port of `maybeSelfApplication` (`src/logic/recruitment.js:293`).
pub fn maybe_self_application(
    club: serde_json::Value,
    player_id_counter: serde_json::Value,
) -> Result<serde_json::Value, String> {
    maybe_self_application_impl(club.into(), player_id_counter.into()).map(serde_json::Value::from)
}

fn maybe_self_application_impl(club: Value, player_id_counter: Value) -> Result<Value, String> {
    Ok(native::self_application(&club, &player_id_counter))
}

#[cfg(test)]
mod tests {
    use super::native::*;
    use jsv::json;

    #[test]
    fn elite_and_external_recruitment_thresholds() {
        assert!(elite_status(&json!({ "prestige": 90 })));
        assert!(!can_recruit_externally(&json!({ "academyLevel": 2 })));
        assert_eq!(wonderkid_slots(&json!({ "academyLevel": 5 })), 3.0);
    }

    #[test]
    fn unknown_actions_change_nothing() {
        let t = json!({ "interest": 10 });
        assert_eq!(
            apply_recruit_action(&t, &json!("bogus"), &json!({}))["message"],
            json!("Unknown action.")
        );
        assert_eq!(
            apply_protection(&json!({}), &json!("assignMentor"), &json!({}))["success"],
            json!(false)
        );
    }
}
