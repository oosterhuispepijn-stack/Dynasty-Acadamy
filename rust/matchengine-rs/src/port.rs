//! The recording shim for `MatchEngine` (`rust/shims/matchEngine.js`, ADR-017): each export
//! runs one engine method from `engine::match` and returns what the shim returns, so the
//! recorded cases prove the match engine itself. The engine code is in `rust/match-rs`.

#![forbid(unsafe_code)]

use engine::r#match::native::match_engine as me;
use jsv::{is_undefined, items, num, number};
use serde_json::{Value, json};

/// The shim's `{ result, state }` for methods that change the state.
fn after(state: Value, result: Value) -> Value {
    json!({ "result": result, "state": state })
}

fn index(v: &Value) -> usize {
    num(v).max(0.0) as usize
}

fn or_empty(v: Value) -> Value {
    if is_undefined(&v) { json!({}) } else { v }
}

/// Port of `getBestEleven` (`rust/shims/matchEngine.js:9`).
pub fn get_best_eleven(
    squad: Value,
    formation_id: Value,
    lineup_ids: Value,
) -> Result<Value, String> {
    Ok(Value::Array(me::get_best_eleven(
        &squad,
        &formation_id,
        &lineup_ids,
    )))
}

/// Port of `calculateStrength` (`rust/shims/matchEngine.js:10`).
pub fn calculate_strength(eleven_slots: Value) -> Result<Value, String> {
    Ok(number(me::calculate_strength(items(&eleven_slots))))
}

/// Port of `tacticalModifiers` (`rust/shims/matchEngine.js:11`).
pub fn tactical_modifiers(
    tactics: Value,
    opponent_tactics: Value,
    dna: Value,
    academy_level: Value,
) -> Result<Value, String> {
    Ok(me::tactical_modifiers(
        &tactics,
        &opponent_tactics,
        &dna,
        &academy_level,
    ))
}

/// Port of `pickScorer` (`rust/shims/matchEngine.js:12`).
pub fn pick_scorer(eleven_slots: Value) -> Result<Value, String> {
    Ok(me::pick_scorer(items(&eleven_slots))
        .cloned()
        .unwrap_or(Value::Null))
}

/// Port of `pickAssister` (`rust/shims/matchEngine.js:13`).
pub fn pick_assister(eleven_slots: Value, scorer_id: Value) -> Result<Value, String> {
    Ok(me::pick_assister(items(&eleven_slots), &scorer_id)
        .cloned()
        .unwrap_or(Value::Null))
}

/// Port of `createLive` (`rust/shims/matchEngine.js:14`).
pub fn create_live(home_team: Value, away_team: Value, options: Value) -> Result<Value, String> {
    Ok(me::create_live(&home_team, &away_team, &or_empty(options)))
}

/// Port of `refreshLiveStrengths` (`rust/shims/matchEngine.js:15`).
pub fn refresh_live_strengths(mut state: Value) -> Result<Value, String> {
    me::refresh_live_strengths(&mut state);
    Ok(after(state, Value::Null))
}

/// Port of `stepLive` (`rust/shims/matchEngine.js:16`).
pub fn step_live(mut state: Value, minutes: Value) -> Result<Value, String> {
    let minutes = if is_undefined(&minutes) {
        1.0
    } else {
        num(&minutes)
    };
    me::step_live(&mut state, minutes);
    Ok(after(state, Value::Null))
}

/// Port of `drainFitness` (`rust/shims/matchEngine.js:17`).
pub fn drain_fitness(mut state: Value) -> Result<Value, String> {
    me::drain_fitness(&mut state);
    Ok(after(state, Value::Null))
}

/// Port of `simulateLiveMinute` (`rust/shims/matchEngine.js:18`).
pub fn simulate_live_minute(mut state: Value) -> Result<Value, String> {
    me::simulate_live_minute(&mut state);
    Ok(after(state, Value::Null))
}

/// Port of `recordMinutes` (`rust/shims/matchEngine.js:19`).
pub fn record_minutes(mut state: Value, side_key: Value, index: Value) -> Result<Value, String> {
    me::record_minutes(&mut state, me::side_key(&side_key), self::index(&index));
    Ok(after(state, Value::Null))
}

/// Port of `sendOff` (`rust/shims/matchEngine.js:20`).
pub fn send_off(mut state: Value, side_key: Value, index: Value) -> Result<Value, String> {
    me::send_off(&mut state, me::side_key(&side_key), self::index(&index));
    Ok(after(state, Value::Null))
}

/// Port of `forceInjurySub` (`rust/shims/matchEngine.js:21`).
pub fn force_injury_sub(mut state: Value, side_key: Value, index: Value) -> Result<Value, String> {
    me::force_injury_sub(&mut state, me::side_key(&side_key), self::index(&index));
    Ok(after(state, Value::Null))
}

/// Port of `substituteLive` (`rust/shims/matchEngine.js:22`).
pub fn substitute_live(
    mut state: Value,
    side_key: Value,
    out_id: Value,
    in_id: Value,
    forced: Value,
) -> Result<Value, String> {
    let result = me::substitute_live(
        &mut state,
        me::side_key(&side_key),
        &out_id,
        &in_id,
        forced == json!(true),
    );
    Ok(after(state, result))
}

/// Port of `applyPresetLive` (`rust/shims/matchEngine.js:23`).
pub fn apply_preset_live(
    mut state: Value,
    side_key: Value,
    preset_id: Value,
) -> Result<Value, String> {
    let result = me::apply_preset_live(&mut state, me::side_key(&side_key), &preset_id);
    Ok(after(state, result))
}

/// Port of `setLiveTactic` (`rust/shims/matchEngine.js:24`).
pub fn set_live_tactic(
    mut state: Value,
    side_key: Value,
    field: Value,
    value: Value,
) -> Result<Value, String> {
    let result = me::set_live_tactic(&mut state, me::side_key(&side_key), &field, &value);
    Ok(after(state, result))
}

/// Port of `setLiveFormation` (`rust/shims/matchEngine.js:25`).
pub fn set_live_formation(
    mut state: Value,
    side_key: Value,
    formation_id: Value,
) -> Result<Value, String> {
    let result = me::set_live_formation(&mut state, me::side_key(&side_key), &formation_id);
    Ok(after(state, result))
}

/// Port of `applyHalfTimeTalk` (`rust/shims/matchEngine.js:26`).
pub fn apply_half_time_talk(
    mut state: Value,
    side_key: Value,
    talk_id: Value,
) -> Result<Value, String> {
    let result = me::apply_half_time_talk(&mut state, me::side_key(&side_key), &talk_id);
    Ok(after(state, result))
}

/// Port of `aiManage` (`rust/shims/matchEngine.js:27`).
pub fn ai_manage(mut state: Value, side_key: Value) -> Result<Value, String> {
    me::ai_manage(&mut state, me::side_key(&side_key));
    Ok(after(state, Value::Null))
}

/// Port of `finalizeLive` (`rust/shims/matchEngine.js:28`).
pub fn finalize_live(state: Value) -> Result<Value, String> {
    Ok(me::finalize_live(&state))
}

/// Port of `simulate` (`rust/shims/matchEngine.js:29`).
pub fn simulate(home_team: Value, away_team: Value, options: Value) -> Result<Value, String> {
    Ok(me::simulate(&home_team, &away_team, &or_empty(options)))
}

/// Port of `quickSimulate` (`rust/shims/matchEngine.js:30`).
pub fn quick_simulate(home_strength: Value, away_strength: Value) -> Result<Value, String> {
    let (home, away) = me::quick_simulate(num(&home_strength), num(&away_strength));
    Ok(json!({ "homeGoals": number(home), "awayGoals": number(away) }))
}

#[cfg(test)]
mod tests {
    use super::*;
    use jsv::truthy;

    #[test]
    fn a_whole_match_finishes_at_ninety() {
        let squad: Vec<Value> = (0..14).map(|i| json!({ "id": i, "position": "CM", "skill": 60, "personality": {}, "attributes": {} })).collect();
        let team = json!({ "name": "T", "squad": squad, "tactics": {} });
        let mut state = me::create_live(&team, &team, &json!({}));
        me::step_live(&mut state, 200.0);
        assert_eq!(state["minute"], json!(90));
        assert!(truthy(&state["finished"]));
    }

    #[test]
    fn substitutions_after_full_time_are_refused() {
        let mut state = json!({ "finished": true, "home": {} });
        let result = me::substitute_live(&mut state, "home", &json!(1), &json!(2), false);
        assert_eq!(result["ok"], json!(false));
    }
}
