//! The Rust port of `src/logic/saveCompatibility.js`: checking, migrating and renaming saves.

#![forbid(unsafe_code)]

use engine::game::native::migrate_game_state;
use jsv::{Map, Value, get, is_undefined, items, json, number, path, same, spread, to_str, truthy};

/// `SAVE_SCHEMA_VERSION`.
pub const SAVE_SCHEMA_VERSION: f64 = 5.0;
/// `PLAYER_CLUB_ID`.
pub const PLAYER_CLUB_ID: &str = "player-club";

/// Typed versions for the app.
pub mod native {
    use super::*;

    /// `isObject`: a plain object, not null and not an array.
    fn is_object(v: &Value) -> bool {
        v.is_object()
    }

    /// `finitePositiveInteger`.
    fn positive_integer(v: &Value) -> bool {
        v.as_f64()
            .is_some_and(|n| n.is_finite() && n.fract() == 0.0 && n > 0.0)
    }

    /// `String.prototype.trim`: JS whitespace, which takes U+FEFF and leaves U+0085.
    pub fn js_trim(s: &str) -> &str {
        s.trim_matches(|c: char| (c.is_whitespace() && c != '\u{85}') || c == '\u{feff}')
    }

    fn check_schema(data: &Value) -> Result<(), String> {
        let version = get(data, "schemaVersion");
        if !is_undefined(version)
            && (!positive_integer(version)
                || version.as_f64().is_some_and(|v| v > SAVE_SCHEMA_VERSION))
        {
            return Err("Error: This save uses an unsupported schema version.".into());
        }
        Ok(())
    }

    /// `derivePlayerIdCounter`: one past the highest numeric player id in the save.
    pub fn derive_player_id_counter(save: &Value) -> f64 {
        let players = items(path(save, &["club", "squad"]))
            .iter()
            .chain(items(path(save, &["club", "academy"])))
            .chain(items(get(save, "scoutReports")))
            .chain(items(get(save, "transferTargets")))
            .chain(
                items(path(save, &["world", "recruitmentTargets"]))
                    .iter()
                    .map(|t| get(t, "player")),
            )
            .chain(std::iter::once(path(
                save,
                &["world", "agentOffer", "player"],
            )))
            .chain(
                items(path(save, &["world", "incomingOffers"]))
                    .iter()
                    .map(|o| get(o, "player")),
            )
            .filter(|p| truthy(p));
        let highest = players.fold(0.0_f64, |highest, p| {
            let id = get(p, "id");
            let numeric = match id.as_f64() {
                Some(n) => n,
                None => {
                    let text = if id.is_null() || is_undefined(id) {
                        String::new()
                    } else {
                        to_str(id)
                    };
                    if !text.is_empty() && text.bytes().all(|b| b.is_ascii_digit()) {
                        text.parse().unwrap_or(f64::NAN)
                    } else {
                        f64::NAN
                    }
                }
            };
            let safe = numeric.fract() == 0.0 && numeric.abs() <= 9_007_199_254_740_991.0;
            if safe && numeric >= 0.0 {
                jsv::max(highest, numeric)
            } else {
                highest
            }
        });
        highest + 1.0
    }

    /// `migrateSaveData`: a raw save brought up to the current schema.
    pub fn migrate_save_data(raw: &Value) -> Result<Value, String> {
        if !is_object(raw) || !is_object(get(raw, "club")) {
            return Err("Error: Save data must contain a club object.".into());
        }
        check_schema(raw)?;
        let migrated = migrate_game_state(get(raw, "club"), get(raw, "world"), raw);
        let counter = get(raw, "playerIdCounter");
        let counter = if positive_integer(counter) {
            counter.clone()
        } else {
            number(derive_player_id_counter(&migrated))
        };
        let mut out = spread(&migrated);
        out.insert("schemaVersion", number(SAVE_SCHEMA_VERSION));
        out.insert("playerIdCounter", counter);
        Ok(Value::from(out))
    }

    /// `validateImportedSave`: a parsed save file checked field by field, then migrated.
    pub fn validate_imported_save(parsed: &Value) -> Result<Value, String> {
        if !is_object(parsed) {
            return Err("Error: The selected file is not a save object.".into());
        }
        check_schema(parsed)?;
        let data = if is_object(get(parsed, "data")) {
            get(parsed, "data")
        } else {
            parsed
        };
        let club = get(data, "club");
        if !is_object(club) {
            return Err("Error: The selected file does not contain club data.".into());
        }
        if !get(club, "name")
            .as_str()
            .is_some_and(|n| !js_trim(n).is_empty())
        {
            return Err("Error: The selected save has no valid club name.".into());
        }
        for field in ["squad", "academy"] {
            let v = get(club, field);
            if !is_undefined(v) && !v.is_array() {
                return Err(format!("Error: Invalid club {field} data."));
            }
        }
        for field in [
            "schedule",
            "scoutReports",
            "transferTargets",
            "completedTaskIds",
        ] {
            let v = get(data, field);
            if !is_undefined(v) && !v.is_array() {
                return Err(format!("Error: Invalid {field} data."));
            }
        }
        let defined = |k: &str| Some(get(data, k)).filter(|v| !is_undefined(v));
        if defined("world").is_some_and(|w| !is_object(w)) {
            return Err("Error: Invalid world data.".into());
        }
        if defined("week").is_some_and(|v| !positive_integer(v)) {
            return Err("Error: Invalid week value.".into());
        }
        if defined("season").is_some_and(|v| !positive_integer(v)) {
            return Err("Error: Invalid season value.".into());
        }
        if defined("day")
            .is_some_and(|v| !positive_integer(v) || v.as_f64().is_some_and(|d| d > 7.0))
        {
            return Err("Error: Invalid day value.".into());
        }
        migrate_save_data(data)
    }

    /// `renameNestedReferences`: every string in the tree with the old name replaced.
    fn rename_nested(value: &Value, old: &str, new: &str) -> Value {
        if let Some(list) = value.as_array() {
            return Value::from(
                list.iter()
                    .map(|v| rename_nested(v, old, new))
                    .collect::<Vec<_>>(),
            );
        }
        if let Some(map) = value.as_object() {
            let mut out = Map::new();
            for (k, v) in map.iter() {
                out.insert(k.to_string(), rename_nested(v, old, new));
            }
            return Value::from(out);
        }
        match value.as_str() {
            Some(s) if !old.is_empty() && old != new => Value::from(s.replace(old, new)),
            _ => value.clone(),
        }
    }

    /// `renamePlayerClub`: (club, world, schedule) under the new name, unchanged when the name
    /// is empty, the same, or taken by an AI club.
    pub fn rename_player_club(
        club: &Value,
        world: &Value,
        schedule: &Value,
        requested: &Value,
    ) -> Result<(Value, Value, Value), String> {
        let unchanged = || Ok((club.clone(), world.clone(), schedule.clone()));
        if requested.is_null() || is_undefined(requested) {
            return unchanged();
        }
        let Some(requested) = requested.as_str() else {
            return Err("TypeError: requestedName?.trim is not a function".into());
        };
        let new_name = js_trim(requested);
        if new_name.is_empty() || get(club, "name").as_str() == Some(new_name) {
            return unchanged();
        }
        let lower = new_name.to_lowercase();
        if items(get(world, "aiClubs"))
            .iter()
            .any(|ai| to_str(get(ai, "name")).to_lowercase() == lower)
        {
            return unchanged();
        }
        let old_name = to_str(get(club, "name"));
        let id = get(club, "id");
        let club_id = if truthy(id) {
            id.clone()
        } else {
            Value::from_static(PLAYER_CLUB_ID)
        };
        let mut c = spread(&rename_nested(club, &old_name, new_name));
        c.insert("id", club_id.clone());
        c.insert("name", Value::from(new_name));
        let mut w = spread(&rename_nested(world, &old_name, new_name));
        w.insert("playerClubId", club_id);
        let schedule = if truthy(schedule) {
            schedule.clone()
        } else {
            json!([])
        };
        Ok((
            Value::from(c),
            Value::from(w),
            rename_nested(&schedule, &old_name, new_name),
        ))
    }

    /// `isPlayerFixtureTeam`: whether that side of a fixture is the player's club.
    pub fn is_player_fixture_team(fixture: &Value, side: &Value, club: &Value) -> bool {
        let home = side == "home";
        let id = get(fixture, if home { "homeClubId" } else { "awayClubId" });
        let name = get(fixture, if home { "home" } else { "away" });
        same(id, get(club, "id")) || (!truthy(id) && same(name, get(club, "name")))
    }

    /// `comparablePlayers`: every player the save knows about, once per id.
    pub fn comparable_players(args: &Value) -> Vec<Value> {
        let world = get(args, "world");
        let sources = items(path(args, &["club", "squad"]))
            .iter()
            .chain(items(path(args, &["club", "academy"])))
            .chain(items(get(args, "scoutReports")))
            .chain(items(get(args, "transferTargets")))
            .chain(std::iter::once(path(world, &["agentOffer", "player"])))
            .chain(
                items(get(world, "recruitmentTargets"))
                    .iter()
                    .map(|t| get(t, "player")),
            )
            .filter(|p| truthy(p));
        let mut seen: Vec<String> = Vec::new();
        sources
            .filter(|p| {
                let key = to_str(get(p, "id"));
                if seen.contains(&key) {
                    return false;
                }
                seen.push(key);
                true
            })
            .cloned()
            .collect()
    }
}

/// Port of `derivePlayerIdCounter` (`src/logic/saveCompatibility.js:9`).
pub fn derive_player_id_counter(save_data: serde_json::Value) -> Result<serde_json::Value, String> {
    derive_player_id_counter_impl(save_data.into()).map(serde_json::Value::from)
}

fn derive_player_id_counter_impl(save_data: Value) -> Result<Value, String> {
    Ok(number(native::derive_player_id_counter(&save_data)))
}

/// Port of `migrateSaveData` (`src/logic/saveCompatibility.js:28`).
pub fn migrate_save_data(raw_data: serde_json::Value) -> Result<serde_json::Value, String> {
    migrate_save_data_impl(raw_data.into()).map(serde_json::Value::from)
}

fn migrate_save_data_impl(raw_data: Value) -> Result<Value, String> {
    native::migrate_save_data(&raw_data)
}

/// Port of `validateImportedSave` (`src/logic/saveCompatibility.js:44`).
pub fn validate_imported_save(parsed: serde_json::Value) -> Result<serde_json::Value, String> {
    validate_imported_save_impl(parsed.into()).map(serde_json::Value::from)
}

fn validate_imported_save_impl(parsed: Value) -> Result<Value, String> {
    native::validate_imported_save(&parsed)
}

/// Port of `renamePlayerClub` (`src/logic/saveCompatibility.js:84`).
pub fn rename_player_club(
    club: serde_json::Value,
    world: serde_json::Value,
    schedule: serde_json::Value,
    requested_name: serde_json::Value,
) -> Result<serde_json::Value, String> {
    rename_player_club_impl(
        club.into(),
        world.into(),
        schedule.into(),
        requested_name.into(),
    )
    .map(serde_json::Value::from)
}

fn rename_player_club_impl(
    club: Value,
    world: Value,
    schedule: Value,
    requested_name: Value,
) -> Result<Value, String> {
    let (club, world, schedule) =
        native::rename_player_club(&club, &world, &schedule, &requested_name)?;
    Ok(json!({ "club": club, "world": world, "schedule": schedule }))
}

/// Port of `isPlayerFixtureTeam` (`src/logic/saveCompatibility.js:99`).
pub fn is_player_fixture_team(
    r#match: serde_json::Value,
    side: serde_json::Value,
    club: serde_json::Value,
) -> Result<serde_json::Value, String> {
    is_player_fixture_team_impl(r#match.into(), side.into(), club.into())
        .map(serde_json::Value::from)
}

fn is_player_fixture_team_impl(r#match: Value, side: Value, club: Value) -> Result<Value, String> {
    Ok(Value::Bool(native::is_player_fixture_team(
        &r#match, &side, &club,
    )))
}

/// Port of `comparablePlayers` (`src/logic/saveCompatibility.js:105`).
pub fn comparable_players(arg0: serde_json::Value) -> Result<serde_json::Value, String> {
    comparable_players_impl(arg0.into()).map(serde_json::Value::from)
}

fn comparable_players_impl(arg0: Value) -> Result<Value, String> {
    if arg0.is_null() || is_undefined(&arg0) {
        return Err("TypeError: Cannot destructure the argument because it is undefined.".into());
    }
    Ok(Value::from(native::comparable_players(&arg0)))
}

#[cfg(test)]
mod tests {
    use super::native::*;
    use jsv::json;

    #[test]
    fn trim_follows_js_whitespace() {
        assert_eq!(js_trim("\u{feff} a\u{a0}"), "a");
        assert_eq!(js_trim("\u{85}a"), "\u{85}a");
    }

    #[test]
    fn id_counter_skips_non_numeric_ids() {
        let save = json!({ "club": { "squad": [{ "id": "007" }, { "id": "12a" }, { "id": -4 }] } });
        assert_eq!(derive_player_id_counter(&save), 8.0);
    }

    #[test]
    fn fixtures_match_by_id_then_name() {
        assert!(is_player_fixture_team(
            &json!({ "away": "A" }),
            &json!("away"),
            &json!({ "name": "A" })
        ));
        assert!(!is_player_fixture_team(
            &json!({ "awayClubId": "x", "away": "A" }),
            &json!("away"),
            &json!({ "name": "A", "id": "y" })
        ));
    }
}
