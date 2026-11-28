//! The Rust port of `src/logic/playerDisplay.js`: display helpers shared by the player profile
//! and the comparison view, and the FM-style pros/cons summary.

#![forbid(unsafe_code)]

use jsv::{Value, json};
use jsv::{get, nn, nn_v, num, or};

/// `KEY_ATTRIBUTES_BY_GROUP`: the attributes that define a role.
fn key_attributes(group: &Value) -> &'static [&'static str] {
    match group.as_str() {
        Some("GK") => &["goalkeeping", "concentration", "agility", "decisions"],
        Some("DEF") => &["defending", "strength", "bravery", "concentration", "pace"],
        Some("FWD") => &["shooting", "pace", "dribbling", "agility", "ballControl"],
        _ => &["passing", "dribbling", "decisions", "stamina", "teamwork"],
    }
}

/// `ATTRIBUTE_PHRASES`: (pro, con) per attribute.
fn phrase(attribute: &str) -> Option<(&'static str, &'static str)> {
    Some(match attribute {
        "pace" => ("Electric Pace", "Lacks Pace"),
        "shooting" => ("Clinical Finisher", "Wasteful in Front of Goal"),
        "passing" => ("Superb Passer", "Sloppy in Possession"),
        "dribbling" => ("Excellent Dribbler", "Easily Dispossessed"),
        "defending" => ("Rock-Solid Defender", "Defensively Suspect"),
        "goalkeeping" => ("Shot-Stopping Specialist", "Shaky Between the Sticks"),
        "ballControl" => ("Silky First Touch", "Loose First Touch"),
        "crossing" => ("Pinpoint Crosser", "Wayward Crosser"),
        "stamina" => ("Engine That Never Stops", "Tires Quickly"),
        "strength" => ("Powerfully Built", "Easily Bullied Off the Ball"),
        "agility" => ("Superb Agility", "Stiff Mover"),
        "decisions" => ("Sharp Decision-Maker", "Poor Decision-Making"),
        "concentration" => ("Never Switches Off", "Prone to Lapses in Concentration"),
        "bravery" => ("Fearless", "Shies Away from Physical Battles"),
        "teamwork" => ("Ultimate Team Player", "Individualistic"),
        _ => return None,
    })
}

/// The personality lines: (trait, pro text, con text).
const PERSONALITY_LINES: [(&str, Option<&str>, Option<&str>); 9] = [
    (
        "professionalism",
        Some("Model Professional"),
        Some("Lacks Professionalism"),
    ),
    ("leadership", Some("Natural Leader"), None),
    (
        "composure",
        Some("Ice in His Veins"),
        Some("Wilts Under Pressure"),
    ),
    (
        "consistency",
        Some("Model of Consistency"),
        Some("Wildly Inconsistent"),
    ),
    (
        "adaptability",
        Some("Settles in Fast"),
        Some("Slow to Settle"),
    ),
    (
        "versatility",
        Some("Fits Any System"),
        Some("One-Trick Player"),
    ),
    (
        "loyalty",
        Some("Fiercely Loyal"),
        Some("Likely to Push for a Move"),
    ),
    ("discipline", None, Some("Disciplinary Concern")),
    ("ambition", Some("Hungry for the Big Time"), None),
];

/// One pro or con: its text, how strongly it applies, and which list it belongs to.
struct Candidate {
    text: &'static str,
    strength: f64,
    pro: bool,
}

/// Typed versions for the UI.
pub mod native {
    use super::*;

    /// `attrColor`.
    pub fn attr_color(score: f64) -> &'static str {
        if score >= 15.0 {
            "var(--success-color)"
        } else if score >= 10.0 {
            "var(--text-color)"
        } else {
            "var(--danger-color)"
        }
    }

    /// `getRatingBadgeClass`: non-numbers are grey.
    pub fn rating_badge_class(rating: &Value) -> &'static str {
        match rating.as_f64() {
            Some(r) if r >= 80.0 => "rating-gold",
            Some(r) if r >= 75.0 => "rating-green",
            Some(r) if r >= 70.0 => "rating-cyan",
            Some(r) if r >= 60.0 => "rating-yellow",
            _ => "rating-gray",
        }
    }

    /// `deriveProsAndCons`: up to five pros and five cons, strongest first, within what scouting
    /// lets the club see.
    pub fn pros_and_cons(player: &Value) -> Value {
        let age = num(get(player, "age"));
        let visibility = engine::player::native::visibility(age);
        if visibility["showRating"] == json!(false) {
            return json!({ "pros": [], "cons": [], "note": "Too young for a full scouting read — only broad development grades are visible." });
        }
        let mut candidates: Vec<Candidate> = Vec::new();
        let mut push = |text, strength, pro| {
            candidates.push(Candidate {
                text,
                strength,
                pro,
            })
        };

        let attributes = get(player, "attributes");
        let group = engine::player::native::group_of(get(player, "position"));
        for key in key_attributes(&group) {
            let Some((pro, con)) = phrase(key) else {
                continue;
            };
            // `toTwentyScale(attributes[key] || 1)`.
            let value = or(get(attributes, key), 1.0);
            let score = jsv::max(1.0, jsv::min(20.0, jsv::round(value / 5.0)));
            if score >= 15.0 {
                push(pro, score, true);
            } else if score <= 7.0 {
                push(con, 21.0 - score, false);
            }
        }

        let personality = get(player, "personality");
        for (key, pro, con) in PERSONALITY_LINES {
            let score = nn(get(personality, key), 12.0);
            match (pro, con) {
                (Some(text), _) if score >= 15.0 => push(text, score, true),
                (_, Some(text)) if score <= 6.0 => push(text, 21.0 - score, false),
                _ => {}
            }
        }

        let hidden = get(player, "hidden");
        let h = |k: &str| num(get(hidden, k));
        let scout_level = nn(get(player, "scoutedLevel"), 3.0);
        if scout_level >= 1.0 {
            let work = h("workRate");
            if work >= 75.0 {
                push("Tireless Work Rate", work, true);
            } else if work <= 30.0 {
                push("Questionable Work Rate", 100.0 - work, false);
            }
        }
        if scout_level >= 2.0 {
            let big = h("bigMatchMentality");
            if big >= 70.0 {
                push("Thrives in Big Games", big, true);
            } else if big <= 30.0 {
                push("Shrinks on the Big Occasion", 100.0 - big, false);
            }
            let injury = h("injurySusceptibility");
            if injury >= 65.0 {
                push("Injury Prone", injury, false);
            } else if injury <= 20.0 {
                push("Rarely Injured", 100.0 - injury, true);
            }
        }
        if scout_level >= 3.0 {
            let chemistry = h("teamChemistry");
            if chemistry >= 70.0 {
                push("Dressing Room Favourite", chemistry, true);
            } else if chemistry <= 30.0 {
                push("Dressing Room Discord", 100.0 - chemistry, false);
            }
            let controversy = h("controversy");
            if controversy >= 45.0 {
                push("Media Liability", controversy, false);
            }
        }

        let potential = num(nn_v(
            get(player, "dynamicPotential"),
            get(player, "potential"),
        ));
        let growth_gap = potential - num(get(player, "skill"));
        if age <= 21.0 && growth_gap >= 18.0 {
            push("Huge Room Left to Grow", growth_gap, true);
        }
        if age >= 29.0 && growth_gap <= 3.0 {
            push(
                "Fully Developed — Little Growth Left",
                30.0 - growth_gap,
                false,
            );
        }

        let top = |pro: bool| -> Vec<&'static str> {
            let mut list: Vec<&Candidate> = candidates.iter().filter(|c| c.pro == pro).collect();
            crate::js::sort(&mut list, |a, b| b.strength - a.strength);
            list.into_iter().take(5).map(|c| c.text).collect()
        };
        json!({ "pros": top(true), "cons": top(false) })
    }
}

/// Port of `attrColor` (`src/logic/playerDisplay.js:23`).
pub fn attr_color(score: serde_json::Value) -> Result<serde_json::Value, String> {
    attr_color_impl(score.into()).map(serde_json::Value::from)
}

fn attr_color_impl(score: Value) -> Result<Value, String> {
    Ok(json!(native::attr_color(num(&score))))
}

/// Port of `getRatingBadgeClass` (`src/logic/playerDisplay.js:25`).
pub fn get_rating_badge_class(rating: serde_json::Value) -> Result<serde_json::Value, String> {
    get_rating_badge_class_impl(rating.into()).map(serde_json::Value::from)
}

fn get_rating_badge_class_impl(rating: Value) -> Result<Value, String> {
    Ok(json!(native::rating_badge_class(&rating)))
}

/// Port of `deriveProsAndCons` (`src/logic/playerDisplay.js:80`).
pub fn derive_pros_and_cons(player: serde_json::Value) -> Result<serde_json::Value, String> {
    derive_pros_and_cons_impl(player.into()).map(serde_json::Value::from)
}

fn derive_pros_and_cons_impl(player: Value) -> Result<Value, String> {
    Ok(native::pros_and_cons(&player))
}

#[cfg(test)]
mod tests {
    use super::native::*;
    use jsv::json;

    #[test]
    fn badges_and_colours_by_threshold() {
        assert_eq!(rating_badge_class(&json!(80)), "rating-gold");
        assert_eq!(rating_badge_class(&json!("80")), "rating-gray");
        assert_eq!(attr_color(10.0), "var(--text-color)");
    }

    #[test]
    fn young_players_get_a_note() {
        let out = pros_and_cons(&json!({ "age": 13 }));
        assert!(out["note"].is_string());
    }

    #[test]
    fn strongest_pros_first() {
        let p = json!({ "age": 25, "position": "ST", "skill": 70, "potential": 70, "attributes": { "shooting": 99, "pace": 80 }, "personality": {}, "hidden": {} });
        assert_eq!(pros_and_cons(&p)["pros"][0], json!("Clinical Finisher"));
    }
}
