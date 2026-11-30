//! The Rust port of `src/logic/gameModes.js`: which screens each game mode shows.

#![forbid(unsafe_code)]

use jsv::{Value, json};

/// `GAME_MODES` ids.
pub const COACH: &str = "coach";
pub const MANAGER: &str = "manager";
pub const DYNASTY: &str = "dynasty";
pub const FOUNDER: &str = "founder";

// Dashboard is the common shell/home rather than a management system.
const COACH_VIEWS: [&str; 9] = [
    "dashboard",
    "squad",
    "tactics",
    "training",
    "league",
    "matchday",
    "analytics",
    "inbox",
    "settings",
];
const MANAGER_ADDITIONS: [&str; 9] = [
    "registration",
    "academy",
    "youth-competitions",
    "recruitment",
    "scouting",
    "shortlist",
    "transfers",
    "contracts",
    "staff",
];
const DYNASTY_ADDITIONS: [&str; 4] = ["finances", "facilities", "competitions", "legacy"];

/// `MODE_VIEWS[mode]`, falling back to Dynasty for an unknown mode.
fn views(game_mode: Option<&str>) -> Vec<&'static str> {
    let mut v: Vec<&'static str> = COACH_VIEWS.to_vec();
    match game_mode {
        Some(COACH) => {}
        Some(MANAGER) => v.extend(MANAGER_ADDITIONS),
        _ => {
            v.extend(MANAGER_ADDITIONS);
            v.extend(DYNASTY_ADDITIONS);
        }
    }
    v
}

/// `ALL_GAME_VIEWS`: every view of every mode, first occurrence order.
fn all_views() -> Vec<&'static str> {
    views(Some(DYNASTY))
}

fn can_access(game_mode: Option<&str>, view: Option<&str>) -> bool {
    view.is_some_and(|v| views(game_mode).contains(&v))
}

/// Port of `getAvailableViews` (`src/logic/gameModes.js:28`).
pub fn get_available_views(game_mode: serde_json::Value) -> Result<serde_json::Value, String> {
    get_available_views_impl(game_mode.into()).map(serde_json::Value::from)
}

fn get_available_views_impl(game_mode: Value) -> Result<Value, String> {
    Ok(json!(views(game_mode.as_str())))
}

/// Port of `canAccessView` (`src/logic/gameModes.js:32`).
pub fn can_access_view(
    game_mode: serde_json::Value,
    view: serde_json::Value,
) -> Result<serde_json::Value, String> {
    can_access_view_impl(game_mode.into(), view.into()).map(serde_json::Value::from)
}

fn can_access_view_impl(game_mode: Value, view: Value) -> Result<Value, String> {
    Ok(json!(can_access(game_mode.as_str(), view.as_str())))
}

/// Port of `getSafeView` (`src/logic/gameModes.js:36`).
pub fn get_safe_view(
    target_view: serde_json::Value,
    game_mode: serde_json::Value,
) -> Result<serde_json::Value, String> {
    get_safe_view_impl(target_view.into(), game_mode.into()).map(serde_json::Value::from)
}

fn get_safe_view_impl(target_view: Value, game_mode: Value) -> Result<Value, String> {
    let target = target_view.as_str();
    let safe =
        target.is_some_and(|t| all_views().contains(&t)) && can_access(game_mode.as_str(), target);
    Ok(if safe {
        target_view
    } else {
        json!("dashboard")
    })
}

/// Port of `filterTasksForMode` (`src/logic/gameModes.js:42`).
pub fn filter_tasks_for_mode(
    tasks: serde_json::Value,
    game_mode: serde_json::Value,
    fallback_task: serde_json::Value,
) -> Result<serde_json::Value, String> {
    filter_tasks_for_mode_impl(tasks.into(), game_mode.into(), fallback_task.into())
        .map(serde_json::Value::from)
}

fn filter_tasks_for_mode_impl(
    tasks: Value,
    game_mode: Value,
    fallback_task: Value,
) -> Result<Value, String> {
    let mode = game_mode.as_str();
    let accessible: Vec<Value> = tasks
        .as_array()
        .map(Vec::as_slice)
        .unwrap_or_default()
        .iter()
        .filter(|task| can_access(mode, task.get("view").and_then(Value::as_str)))
        .cloned()
        .collect();
    if !accessible.is_empty() {
        return Ok(Value::from(accessible));
    }
    let truthy = match &fallback_task {
        Value::Null => false,
        Value::Bool(b) => *b,
        Value::Number(n) => *n != 0.0 && !n.is_nan(),
        Value::String(s) => !s.is_empty(),
        other => !jsv::is_undefined(other),
    };
    Ok(if truthy {
        json!([fallback_task])
    } else {
        json!([])
    })
}

fn dynasty_scope(game_mode: Option<&str>) -> bool {
    matches!(game_mode, Some(DYNASTY | FOUNDER))
}

/// Port of `hasDynastyScope` (`src/logic/gameModes.js:48`).
pub fn has_dynasty_scope(game_mode: serde_json::Value) -> Result<serde_json::Value, String> {
    has_dynasty_scope_impl(game_mode.into()).map(serde_json::Value::from)
}

fn has_dynasty_scope_impl(game_mode: Value) -> Result<Value, String> {
    Ok(json!(dynasty_scope(game_mode.as_str())))
}

fn mode_label(game_mode: Option<&str>) -> &'static str {
    match game_mode {
        Some(COACH) => "Coach Mode",
        Some(MANAGER) => "Manager Mode",
        Some(FOUNDER) => "Founder Mode",
        _ => "Dynasty Mode",
    }
}

/// Port of `getModeLabel` (`src/logic/gameModes.js:52`).
pub fn get_mode_label(game_mode: serde_json::Value) -> Result<serde_json::Value, String> {
    get_mode_label_impl(game_mode.into()).map(serde_json::Value::from)
}

fn get_mode_label_impl(game_mode: Value) -> Result<Value, String> {
    Ok(json!(mode_label(game_mode.as_str())))
}

/// Typed entry points for the other engine crates and the UI (not bridged to JS).
pub mod native {
    /// `getAvailableViews`.
    pub fn available_views(game_mode: &str) -> Vec<&'static str> {
        super::views(Some(game_mode))
    }
    /// `canAccessView`.
    pub fn can_access_view(game_mode: &str, view: &str) -> bool {
        super::can_access(Some(game_mode), Some(view))
    }
    /// `hasDynastyScope`.
    pub fn has_dynasty_scope(game_mode: &str) -> bool {
        super::dynasty_scope(Some(game_mode))
    }
    /// `getModeLabel`.
    pub fn mode_label(game_mode: &str) -> &'static str {
        super::mode_label(Some(game_mode))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn coach_sees_only_coach_views() {
        assert!(can_access(Some(COACH), Some("squad")));
        assert!(!can_access(Some(COACH), Some("academy")));
        assert!(can_access(Some("bogus"), Some("legacy")));
    }

    #[test]
    fn all_views_has_no_duplicates() {
        let all = all_views();
        let mut seen = all.clone();
        seen.sort_unstable();
        seen.dedup();
        assert_eq!(seen.len(), all.len());
    }

    #[test]
    fn labels_default_to_dynasty() {
        assert_eq!(mode_label(None), "Dynasty Mode");
        assert_eq!(mode_label(Some(FOUNDER)), "Founder Mode");
    }
}
