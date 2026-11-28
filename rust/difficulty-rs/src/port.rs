//! The Rust port of `src/logic/difficulty.js`: difficulty settings and how they scale the game.
//!
//! Every helper takes a difficulty id, a world (which holds `difficulty`), or an already
//! resolved config, as the original does.

#![forbid(unsafe_code)]

use engine::constants::DIFFICULTIES;
use jsv::{Value, json};
use jsv::{clamp, get, num};

/// Typed versions for the other engine crates.
pub mod native {
    use super::*;

    /// `getDifficultyConfig`: the config for an id or a world's `difficulty`.
    pub fn config(difficulty_or_world: &Value) -> &'static Value {
        let id = match difficulty_or_world {
            Value::String(s) => Some(&**s),
            other => get(other, "difficulty").as_str(),
        };
        id.and_then(|id| DIFFICULTIES.get(id))
            .unwrap_or(&DIFFICULTIES["academy-director"])
    }

    /// The value itself when its `key` holds a value of the right type, else its config.
    fn resolve<'a>(v: &'a Value, key: &str, string: bool) -> &'a Value {
        let field = get(v, key);
        let fits = if string {
            field.is_string()
        } else {
            jsv::is_number(field)
        };
        if fits { v } else { config(v) }
    }

    /// `scaleAiStrength`.
    pub fn scale_ai_strength(base_strength: &Value, difficulty_or_config: &Value) -> f64 {
        let cfg = resolve(difficulty_or_config, "aiStrength", false);
        let base = num(base_strength);
        let base = if base.is_nan() { 0.0 } else { base };
        clamp(base + num(get(cfg, "aiStrength")), 1.0, 99.0)
    }

    /// `scaleAiSquad`: every AI player's skill scaled, potential never below it.
    pub fn scale_ai_squad(squad: &Value, difficulty_or_config: &Value) -> Value {
        let cfg = resolve(difficulty_or_config, "aiStrength", false);
        let scaled = jsv::items(squad).iter().map(|player| {
            let skill = scale_ai_strength(get(player, "skill"), cfg);
            let mut copy = jsv::spread(player);
            let potential = jsv::nn(get(player, "potential"), skill);
            copy.insert("skill", jsv::number(skill));
            copy.insert("potential", jsv::number(jsv::max(skill, potential)));
            Value::from(copy)
        });
        Value::from(scaled.collect::<Vec<_>>())
    }

    /// The numeric `key` of the resolved config.
    pub fn factor(difficulty_or_config: &Value, key: &str) -> f64 {
        num(get(resolve(difficulty_or_config, key, false), key))
    }

    /// `matchInjuryMultiplier`.
    pub fn match_injury_multiplier(difficulty_or_config: &Value, staff_discount: f64) -> f64 {
        factor(difficulty_or_config, "injury") * clamp(staff_discount, 0.5, 1.0)
    }

    /// `careerCanEnd`: only Legend Mode (`noSacking: false`) ends a career.
    pub fn career_can_end(difficulty_or_config: &Value) -> bool {
        get(resolve(difficulty_or_config, "name", true), "noSacking") == &json!(false)
    }
}

/// Port of `getDifficultyConfig` (`src/logic/difficulty.js:5`).
pub fn get_difficulty_config(
    difficulty_or_world: serde_json::Value,
) -> Result<serde_json::Value, String> {
    get_difficulty_config_impl(difficulty_or_world.into()).map(serde_json::Value::from)
}

fn get_difficulty_config_impl(difficulty_or_world: Value) -> Result<Value, String> {
    Ok(native::config(&difficulty_or_world).clone())
}

/// Port of `scaleAiStrength` (`src/logic/difficulty.js:10`).
pub fn scale_ai_strength(
    base_strength: serde_json::Value,
    difficulty_or_config: serde_json::Value,
) -> Result<serde_json::Value, String> {
    scale_ai_strength_impl(base_strength.into(), difficulty_or_config.into())
        .map(serde_json::Value::from)
}

fn scale_ai_strength_impl(
    base_strength: Value,
    difficulty_or_config: Value,
) -> Result<Value, String> {
    Ok(jsv::number(native::scale_ai_strength(
        &base_strength,
        &difficulty_or_config,
    )))
}

/// Port of `scaleAiSquad` (`src/logic/difficulty.js:17`).
pub fn scale_ai_squad(
    squad: serde_json::Value,
    difficulty_or_config: serde_json::Value,
) -> Result<serde_json::Value, String> {
    scale_ai_squad_impl(squad.into(), difficulty_or_config.into()).map(serde_json::Value::from)
}

fn scale_ai_squad_impl(squad: Value, difficulty_or_config: Value) -> Result<Value, String> {
    Ok(native::scale_ai_squad(&squad, &difficulty_or_config))
}

/// Port of `applyGrowthDifficulty` (`src/logic/difficulty.js:27`).
pub fn apply_growth_difficulty(
    base_growth: serde_json::Value,
    difficulty_or_config: serde_json::Value,
) -> Result<serde_json::Value, String> {
    apply_growth_difficulty_impl(base_growth.into(), difficulty_or_config.into())
        .map(serde_json::Value::from)
}

fn apply_growth_difficulty_impl(
    base_growth: Value,
    difficulty_or_config: Value,
) -> Result<Value, String> {
    let growth = native::factor(&difficulty_or_config, "growth");
    Ok(jsv::number(num(&base_growth) * growth))
}

/// Port of `difficultyIncomeMultiplier` (`src/logic/difficulty.js:34`).
pub fn difficulty_income_multiplier(
    difficulty_or_config: serde_json::Value,
) -> Result<serde_json::Value, String> {
    difficulty_income_multiplier_impl(difficulty_or_config.into()).map(serde_json::Value::from)
}

fn difficulty_income_multiplier_impl(difficulty_or_config: Value) -> Result<Value, String> {
    Ok(jsv::number(native::factor(&difficulty_or_config, "income")))
}

/// Port of `difficultyPoachingMultiplier` (`src/logic/difficulty.js:41`).
pub fn difficulty_poaching_multiplier(
    difficulty_or_config: serde_json::Value,
) -> Result<serde_json::Value, String> {
    difficulty_poaching_multiplier_impl(difficulty_or_config.into()).map(serde_json::Value::from)
}

fn difficulty_poaching_multiplier_impl(difficulty_or_config: Value) -> Result<Value, String> {
    Ok(jsv::number(native::factor(
        &difficulty_or_config,
        "poaching",
    )))
}

/// Port of `matchInjuryMultiplier` (`src/logic/difficulty.js:48`).
pub fn match_injury_multiplier(
    difficulty_or_config: serde_json::Value,
    staff_discount: Option<f64>,
) -> Result<serde_json::Value, String> {
    match_injury_multiplier_impl(difficulty_or_config.into(), staff_discount)
        .map(serde_json::Value::from)
}

fn match_injury_multiplier_impl(
    difficulty_or_config: Value,
    staff_discount: Option<f64>,
) -> Result<Value, String> {
    let m = native::match_injury_multiplier(&difficulty_or_config, staff_discount.unwrap_or(1.0));
    Ok(jsv::number(m))
}

/// Port of `careerCanEnd` (`src/logic/difficulty.js:55`).
pub fn career_can_end(
    difficulty_or_config: serde_json::Value,
) -> Result<serde_json::Value, String> {
    career_can_end_impl(difficulty_or_config.into()).map(serde_json::Value::from)
}

fn career_can_end_impl(difficulty_or_config: Value) -> Result<Value, String> {
    Ok(json!(native::career_can_end(&difficulty_or_config)))
}

#[cfg(test)]
mod tests {
    use super::native::*;
    use jsv::json;

    #[test]
    fn unknown_difficulty_falls_back_to_academy_director() {
        assert_eq!(config(&json!("nope"))["name"], json!("Academy Director"));
        assert_eq!(
            config(&json!({ "difficulty": "legend" }))["name"],
            json!("Legend Mode")
        );
    }

    #[test]
    fn ai_strength_is_clamped() {
        assert_eq!(scale_ai_strength(&json!(97), &json!("legend")), 99.0);
        assert_eq!(scale_ai_strength(&json!(null), &json!("youth-coach")), 1.0);
    }

    #[test]
    fn only_legend_can_end_a_career() {
        assert!(career_can_end(&json!("legend")));
        assert!(!career_can_end(&json!("academy-director")));
    }
}
