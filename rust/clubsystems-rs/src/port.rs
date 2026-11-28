//! The Rust port of `src/logic/clubSystems.js`: how staff and facilities feed the club's
//! systems (training, youth intake, mentoring, medical, psychology, scouting, analysis).

#![forbid(unsafe_code)]

use engine::staff::native::{system_ability, trait_bonus};
use jsv::{Value, json, num, number, path};

/// `FACILITY_UPGRADE_BASE_WEEKS`.
fn base_weeks(key: &Value) -> f64 {
    match key.as_str() {
        Some("trainingGround" | "dataHub") => 2.0,
        Some("youthCampus" | "medicalCenter") => 3.0,
        _ => 2.0,
    }
}

/// Typed versions for the other engine crates.
pub mod native {
    use super::*;

    fn clamp(value: f64, min: f64, max: f64) -> f64 {
        jsv::max(min, jsv::min(max, value))
    }

    /// `level`: a facility level, 1-5 (`Number(x) || 1`).
    fn level(club: &Value, key: &str) -> f64 {
        let n = num(path(club, &["facilities", key]));
        clamp(if n == 0.0 || n.is_nan() { 1.0 } else { n }, 1.0, 5.0)
    }

    fn ability(club: &Value, role: &'static str, attributes: &[&'static str]) -> f64 {
        let attrs: Vec<Value> = attributes.iter().map(|a| Value::from_static(a)).collect();
        system_ability(club, &Value::from_static(role), &attrs)
    }

    fn traits(club: &Value, roles: Value, tag: &str) -> f64 {
        trait_bonus(club, &roles, &Value::str(tag))
    }

    /// A number's JS truthiness.
    fn truthy(n: f64) -> bool {
        n != 0.0 && !n.is_nan()
    }

    /// `facilityUpgradeWeeks`.
    pub fn facility_upgrade_weeks(facility_key: &Value, target_level: &Value) -> f64 {
        base_weeks(facility_key) + jsv::max(0.0, num(target_level) - 2.0) * 2.0
    }

    /// `coachTrainingBonus`.
    pub fn coach_training_bonus(club: &Value) -> f64 {
        let a = ability(club, "coach", &["coaching", "motivation", "discipline"]);
        if truthy(a) { 0.008 + a * 0.00048 } else { 0.0 }
    }

    /// `headOfYouthDevelopmentBonus`.
    pub fn head_of_youth_development_bonus(club: &Value) -> f64 {
        let a = ability(
            club,
            "headOfYouth",
            &["youthDevelopment", "coaching", "motivation"],
        );
        if truthy(a) { 0.008 + a * 0.00052 } else { 0.0 }
    }

    /// `intakeQualityBonus`.
    pub fn intake_quality_bonus(club: &Value) -> f64 {
        let a = ability(
            club,
            "headOfYouth",
            &["youthDevelopment", "judgingPotential"],
        );
        let staff = if truthy(a) {
            jsv::round((a - 45.0) / 9.0)
        } else {
            -4.0
        };
        clamp(staff + (level(club, "youthCampus") - 1.0), -4.0, 10.0)
    }

    /// `mentorDevelopmentMultiplier`: only for players with a mentor.
    pub fn mentor_development_multiplier(club: &Value, player: &Value) -> f64 {
        if !jsv::truthy(jsv::get(player, "mentorId")) {
            return 1.0;
        }
        let a = ability(
            club,
            "mentor",
            &["manManagement", "motivation", "youthDevelopment"],
        );
        if !truthy(a) {
            return 1.0;
        }
        let t = traits(club, json!("mentor"), "youthGrowth");
        clamp(1.0 + a / 250.0 + t * 0.025, 1.0, 1.65)
    }

    /// `mentorActionMultiplier`.
    pub fn mentor_action_multiplier(club: &Value) -> f64 {
        let a = ability(club, "mentor", &["manManagement", "motivation"]);
        if !truthy(a) {
            return 1.0;
        }
        clamp(
            0.75 + a / 100.0 + traits(club, json!("mentor"), "youthGrowth") * 0.04,
            0.75,
            1.8,
        )
    }

    /// `medicalInjuryMultiplier`.
    pub fn medical_injury_multiplier(club: &Value) -> f64 {
        let a = ability(club, "sportsScientist", &["sportsScience", "discipline"]);
        let t = traits(club, json!("sportsScientist"), "injury");
        clamp(
            1.12 - a * 0.0045 - (level(club, "medicalCenter") - 1.0) * 0.07 - t * 0.025,
            0.4,
            1.2,
        )
    }

    /// `medicalRecoveryChance`.
    pub fn medical_recovery_chance(club: &Value) -> f64 {
        let a = ability(club, "sportsScientist", &["sportsScience", "manManagement"]);
        let t = traits(club, json!("sportsScientist"), "injury");
        clamp(
            0.08 + a * 0.006 + (level(club, "medicalCenter") - 1.0) * 0.07 + t * 0.035,
            0.08,
            0.9,
        )
    }

    /// `weeklyFitnessRecovery`.
    pub fn weekly_fitness_recovery(club: &Value, injured: bool) -> f64 {
        let a = ability(club, "sportsScientist", &["sportsScience"]);
        let base = if injured { 3.0 } else { 2.0 };
        base + level(club, "medicalCenter") + jsv::round(a / 30.0)
    }

    /// `psychologistOutcomeMultiplier`.
    pub fn psychologist_outcome_multiplier(club: &Value) -> f64 {
        let a = ability(
            club,
            "psychologist",
            &["manManagement", "motivation", "discipline"],
        );
        if !truthy(a) {
            return 1.0;
        }
        clamp(
            0.7 + a / 100.0 + traits(club, json!("psychologist"), "morale") * 0.04,
            0.6,
            1.8,
        )
    }

    /// `scoutingProgressPerWeek`.
    pub fn scouting_progress_per_week(club: &Value) -> f64 {
        let scout = ability(club, "youthScout", &["judgingAbility", "judgingPotential"]);
        let analyst = ability(
            club,
            "talentAnalyst",
            &["judgingAbility", "judgingPotential", "tacticalKnowledge"],
        );
        let data = jsv::max(scout, analyst) + (level(club, "dataHub") - 1.0) * 8.0;
        clamp(1.0 + (data / 55.0).floor(), 1.0, 3.0)
    }

    /// `scoutingProspectQualityBonus`.
    pub fn scouting_prospect_quality_bonus(club: &Value) -> f64 {
        let scout = ability(club, "youthScout", &["judgingPotential"]);
        let analyst = ability(club, "talentAnalyst", &["judgingAbility"]);
        let network = traits(club, json!(["youthScout", "recruiter"]), "recruitment");
        clamp(
            jsv::round((scout * 0.7 + analyst * 0.3 - 45.0) / 12.0 + network),
            -3.0,
            8.0,
        )
    }

    /// `opponentAnalysisMargin`.
    pub fn opponent_analysis_margin(club: &Value) -> f64 {
        let analyst = ability(
            club,
            "talentAnalyst",
            &["judgingAbility", "tacticalKnowledge"],
        );
        clamp(
            12.0 - level(club, "dataHub") * 2.0 - jsv::round(analyst / 15.0),
            1.0,
            10.0,
        )
    }

    /// `opponentStrengthEstimate`: the strength rounded to the analysis margin.
    pub fn opponent_strength_estimate(actual_strength: f64, club: &Value) -> f64 {
        let margin = opponent_analysis_margin(club);
        clamp(jsv::round(actual_strength / margin) * margin, 1.0, 99.0)
    }
}

/// Port of `facilityUpgradeWeeks` (`src/logic/clubSystems.js:13`).
pub fn facility_upgrade_weeks(
    facility_key: serde_json::Value,
    target_level: serde_json::Value,
) -> Result<serde_json::Value, String> {
    facility_upgrade_weeks_impl(facility_key.into(), target_level.into())
        .map(serde_json::Value::from)
}

fn facility_upgrade_weeks_impl(facility_key: Value, target_level: Value) -> Result<Value, String> {
    Ok(number(native::facility_upgrade_weeks(
        &facility_key,
        &target_level,
    )))
}

/// Port of `coachTrainingBonus` (`src/logic/clubSystems.js:18`).
pub fn coach_training_bonus(club: serde_json::Value) -> Result<serde_json::Value, String> {
    coach_training_bonus_impl(club.into()).map(serde_json::Value::from)
}

fn coach_training_bonus_impl(club: Value) -> Result<Value, String> {
    Ok(number(native::coach_training_bonus(&club)))
}

/// Port of `headOfYouthDevelopmentBonus` (`src/logic/clubSystems.js:23`).
pub fn head_of_youth_development_bonus(
    club: serde_json::Value,
) -> Result<serde_json::Value, String> {
    head_of_youth_development_bonus_impl(club.into()).map(serde_json::Value::from)
}

fn head_of_youth_development_bonus_impl(club: Value) -> Result<Value, String> {
    Ok(number(native::head_of_youth_development_bonus(&club)))
}

/// Port of `intakeQualityBonus` (`src/logic/clubSystems.js:28`).
pub fn intake_quality_bonus(club: serde_json::Value) -> Result<serde_json::Value, String> {
    intake_quality_bonus_impl(club.into()).map(serde_json::Value::from)
}

fn intake_quality_bonus_impl(club: Value) -> Result<Value, String> {
    Ok(number(native::intake_quality_bonus(&club)))
}

/// Port of `mentorDevelopmentMultiplier` (`src/logic/clubSystems.js:34`).
pub fn mentor_development_multiplier(
    club: serde_json::Value,
    player: serde_json::Value,
) -> Result<serde_json::Value, String> {
    mentor_development_multiplier_impl(club.into(), player.into()).map(serde_json::Value::from)
}

fn mentor_development_multiplier_impl(club: Value, player: Value) -> Result<Value, String> {
    Ok(number(native::mentor_development_multiplier(
        &club, &player,
    )))
}

/// Port of `mentorActionMultiplier` (`src/logic/clubSystems.js:42`).
pub fn mentor_action_multiplier(club: serde_json::Value) -> Result<serde_json::Value, String> {
    mentor_action_multiplier_impl(club.into()).map(serde_json::Value::from)
}

fn mentor_action_multiplier_impl(club: Value) -> Result<Value, String> {
    Ok(number(native::mentor_action_multiplier(&club)))
}

/// Port of `medicalInjuryMultiplier` (`src/logic/clubSystems.js:48`).
pub fn medical_injury_multiplier(club: serde_json::Value) -> Result<serde_json::Value, String> {
    medical_injury_multiplier_impl(club.into()).map(serde_json::Value::from)
}

fn medical_injury_multiplier_impl(club: Value) -> Result<Value, String> {
    Ok(number(native::medical_injury_multiplier(&club)))
}

/// Port of `medicalRecoveryChance` (`src/logic/clubSystems.js:54`).
pub fn medical_recovery_chance(club: serde_json::Value) -> Result<serde_json::Value, String> {
    medical_recovery_chance_impl(club.into()).map(serde_json::Value::from)
}

fn medical_recovery_chance_impl(club: Value) -> Result<Value, String> {
    Ok(number(native::medical_recovery_chance(&club)))
}

/// Port of `weeklyFitnessRecovery` (`src/logic/clubSystems.js:60`).
pub fn weekly_fitness_recovery(
    club: serde_json::Value,
    injured: Option<bool>,
) -> Result<serde_json::Value, String> {
    weekly_fitness_recovery_impl(club.into(), injured).map(serde_json::Value::from)
}

fn weekly_fitness_recovery_impl(club: Value, injured: Option<bool>) -> Result<Value, String> {
    Ok(number(native::weekly_fitness_recovery(
        &club,
        injured.unwrap_or(false),
    )))
}

/// Port of `psychologistOutcomeMultiplier` (`src/logic/clubSystems.js:66`).
pub fn psychologist_outcome_multiplier(
    club: serde_json::Value,
) -> Result<serde_json::Value, String> {
    psychologist_outcome_multiplier_impl(club.into()).map(serde_json::Value::from)
}

fn psychologist_outcome_multiplier_impl(club: Value) -> Result<Value, String> {
    Ok(number(native::psychologist_outcome_multiplier(&club)))
}

/// Port of `scoutingProgressPerWeek` (`src/logic/clubSystems.js:72`).
pub fn scouting_progress_per_week(club: serde_json::Value) -> Result<serde_json::Value, String> {
    scouting_progress_per_week_impl(club.into()).map(serde_json::Value::from)
}

fn scouting_progress_per_week_impl(club: Value) -> Result<Value, String> {
    Ok(number(native::scouting_progress_per_week(&club)))
}

/// Port of `scoutingProspectQualityBonus` (`src/logic/clubSystems.js:79`).
pub fn scouting_prospect_quality_bonus(
    club: serde_json::Value,
) -> Result<serde_json::Value, String> {
    scouting_prospect_quality_bonus_impl(club.into()).map(serde_json::Value::from)
}

fn scouting_prospect_quality_bonus_impl(club: Value) -> Result<Value, String> {
    Ok(number(native::scouting_prospect_quality_bonus(&club)))
}

/// Port of `opponentAnalysisMargin` (`src/logic/clubSystems.js:86`).
pub fn opponent_analysis_margin(club: serde_json::Value) -> Result<serde_json::Value, String> {
    opponent_analysis_margin_impl(club.into()).map(serde_json::Value::from)
}

fn opponent_analysis_margin_impl(club: Value) -> Result<Value, String> {
    Ok(number(native::opponent_analysis_margin(&club)))
}

/// Port of `opponentStrengthEstimate` (`src/logic/clubSystems.js:91`).
pub fn opponent_strength_estimate(
    actual_strength: serde_json::Value,
    club: serde_json::Value,
) -> Result<serde_json::Value, String> {
    opponent_strength_estimate_impl(actual_strength.into(), club.into())
        .map(serde_json::Value::from)
}

fn opponent_strength_estimate_impl(actual_strength: Value, club: Value) -> Result<Value, String> {
    Ok(number(native::opponent_strength_estimate(
        num(&actual_strength),
        &club,
    )))
}

#[cfg(test)]
mod tests {
    use super::native::*;
    use jsv::json;

    #[test]
    fn empty_clubs_get_the_baselines() {
        let club = json!({});
        assert_eq!(coach_training_bonus(&club), 0.0);
        assert_eq!(intake_quality_bonus(&club), -4.0);
        assert_eq!(weekly_fitness_recovery(&club, true), 4.0);
        assert_eq!(opponent_analysis_margin(&club), 10.0);
    }

    #[test]
    fn facility_upgrades_take_longer_at_higher_levels() {
        assert_eq!(
            facility_upgrade_weeks(&json!("youthCampus"), &json!(4)),
            7.0
        );
        assert_eq!(facility_upgrade_weeks(&json!("bogus"), &json!(1)), 2.0);
    }
}
