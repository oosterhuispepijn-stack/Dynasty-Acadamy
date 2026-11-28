//! The recording shim for `MatchEngine` (`rust/shims/matchEngine.js`, ADR-017): each export
//! runs one engine method from `engine::match` and returns what the shim returns, so the
//! recorded cases prove the match engine itself. The engine code is in `rust/match-rs`.

#![forbid(unsafe_code)]

use engine::r#match::native::match_engine as me;
use jsv::{Value, json};
use jsv::{is_undefined, items, num, number};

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
    squad: serde_json::Value,
    formation_id: serde_json::Value,
    lineup_ids: serde_json::Value,
) -> Result<serde_json::Value, String> {
    get_best_eleven_impl(squad.into(), formation_id.into(), lineup_ids.into())
        .map(serde_json::Value::from)
}

fn get_best_eleven_impl(
    squad: Value,
    formation_id: Value,
    lineup_ids: Value,
) -> Result<Value, String> {
    Ok(Value::from(me::get_best_eleven(
        &squad,
        &formation_id,
        &lineup_ids,
    )))
}

/// Port of `calculateStrength` (`rust/shims/matchEngine.js:10`).
pub fn calculate_strength(eleven_slots: serde_json::Value) -> Result<serde_json::Value, String> {
    calculate_strength_impl(eleven_slots.into()).map(serde_json::Value::from)
}

fn calculate_strength_impl(eleven_slots: Value) -> Result<Value, String> {
    Ok(number(me::calculate_strength(items(&eleven_slots))))
}

/// Port of `tacticalModifiers` (`rust/shims/matchEngine.js:11`).
pub fn tactical_modifiers(
    tactics: serde_json::Value,
    opponent_tactics: serde_json::Value,
    dna: serde_json::Value,
    academy_level: serde_json::Value,
) -> Result<serde_json::Value, String> {
    tactical_modifiers_impl(
        tactics.into(),
        opponent_tactics.into(),
        dna.into(),
        academy_level.into(),
    )
    .map(serde_json::Value::from)
}

fn tactical_modifiers_impl(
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
pub fn pick_scorer(eleven_slots: serde_json::Value) -> Result<serde_json::Value, String> {
    pick_scorer_impl(eleven_slots.into()).map(serde_json::Value::from)
}

fn pick_scorer_impl(eleven_slots: Value) -> Result<Value, String> {
    Ok(me::pick_scorer(items(&eleven_slots))
        .cloned()
        .unwrap_or(Value::Null))
}

/// Port of `pickAssister` (`rust/shims/matchEngine.js:13`).
pub fn pick_assister(
    eleven_slots: serde_json::Value,
    scorer_id: serde_json::Value,
) -> Result<serde_json::Value, String> {
    pick_assister_impl(eleven_slots.into(), scorer_id.into()).map(serde_json::Value::from)
}

fn pick_assister_impl(eleven_slots: Value, scorer_id: Value) -> Result<Value, String> {
    Ok(me::pick_assister(items(&eleven_slots), &scorer_id)
        .cloned()
        .unwrap_or(Value::Null))
}

/// Port of `createLive` (`rust/shims/matchEngine.js:14`).
pub fn create_live(
    home_team: serde_json::Value,
    away_team: serde_json::Value,
    options: serde_json::Value,
) -> Result<serde_json::Value, String> {
    create_live_impl(home_team.into(), away_team.into(), options.into())
        .map(serde_json::Value::from)
}

fn create_live_impl(home_team: Value, away_team: Value, options: Value) -> Result<Value, String> {
    Ok(me::create_live(&home_team, &away_team, &or_empty(options)))
}

/// Port of `refreshLiveStrengths` (`rust/shims/matchEngine.js:15`).
pub fn refresh_live_strengths(state: serde_json::Value) -> Result<serde_json::Value, String> {
    refresh_live_strengths_impl(state.into()).map(serde_json::Value::from)
}

fn refresh_live_strengths_impl(mut state: Value) -> Result<Value, String> {
    me::refresh_live_strengths(&mut state);
    Ok(after(state, Value::Null))
}

/// Port of `stepLive` (`rust/shims/matchEngine.js:16`).
pub fn step_live(
    state: serde_json::Value,
    minutes: serde_json::Value,
) -> Result<serde_json::Value, String> {
    step_live_impl(state.into(), minutes.into()).map(serde_json::Value::from)
}

fn step_live_impl(mut state: Value, minutes: Value) -> Result<Value, String> {
    let minutes = if is_undefined(&minutes) {
        1.0
    } else {
        num(&minutes)
    };
    me::step_live(&mut state, minutes);
    Ok(after(state, Value::Null))
}

/// Port of `drainFitness` (`rust/shims/matchEngine.js:17`).
pub fn drain_fitness(state: serde_json::Value) -> Result<serde_json::Value, String> {
    drain_fitness_impl(state.into()).map(serde_json::Value::from)
}

fn drain_fitness_impl(mut state: Value) -> Result<Value, String> {
    me::drain_fitness(&mut state);
    Ok(after(state, Value::Null))
}

/// Port of `simulateLiveMinute` (`rust/shims/matchEngine.js:18`).
pub fn simulate_live_minute(state: serde_json::Value) -> Result<serde_json::Value, String> {
    simulate_live_minute_impl(state.into()).map(serde_json::Value::from)
}

fn simulate_live_minute_impl(mut state: Value) -> Result<Value, String> {
    me::simulate_live_minute(&mut state);
    Ok(after(state, Value::Null))
}

/// Port of `recordMinutes` (`rust/shims/matchEngine.js:19`).
pub fn record_minutes(
    state: serde_json::Value,
    side_key: serde_json::Value,
    index: serde_json::Value,
) -> Result<serde_json::Value, String> {
    record_minutes_impl(state.into(), side_key.into(), index.into()).map(serde_json::Value::from)
}

fn record_minutes_impl(mut state: Value, side_key: Value, index: Value) -> Result<Value, String> {
    me::record_minutes(&mut state, me::side_key(&side_key), self::index(&index));
    Ok(after(state, Value::Null))
}

/// Port of `sendOff` (`rust/shims/matchEngine.js:20`).
pub fn send_off(
    state: serde_json::Value,
    side_key: serde_json::Value,
    index: serde_json::Value,
) -> Result<serde_json::Value, String> {
    send_off_impl(state.into(), side_key.into(), index.into()).map(serde_json::Value::from)
}

fn send_off_impl(mut state: Value, side_key: Value, index: Value) -> Result<Value, String> {
    me::send_off(&mut state, me::side_key(&side_key), self::index(&index));
    Ok(after(state, Value::Null))
}

/// Port of `forceInjurySub` (`rust/shims/matchEngine.js:21`).
pub fn force_injury_sub(
    state: serde_json::Value,
    side_key: serde_json::Value,
    index: serde_json::Value,
) -> Result<serde_json::Value, String> {
    force_injury_sub_impl(state.into(), side_key.into(), index.into()).map(serde_json::Value::from)
}

fn force_injury_sub_impl(mut state: Value, side_key: Value, index: Value) -> Result<Value, String> {
    me::force_injury_sub(&mut state, me::side_key(&side_key), self::index(&index));
    Ok(after(state, Value::Null))
}

/// Port of `substituteLive` (`rust/shims/matchEngine.js:22`).
pub fn substitute_live(
    state: serde_json::Value,
    side_key: serde_json::Value,
    out_id: serde_json::Value,
    in_id: serde_json::Value,
    forced: serde_json::Value,
) -> Result<serde_json::Value, String> {
    substitute_live_impl(
        state.into(),
        side_key.into(),
        out_id.into(),
        in_id.into(),
        forced.into(),
    )
    .map(serde_json::Value::from)
}

fn substitute_live_impl(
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
    state: serde_json::Value,
    side_key: serde_json::Value,
    preset_id: serde_json::Value,
) -> Result<serde_json::Value, String> {
    apply_preset_live_impl(state.into(), side_key.into(), preset_id.into())
        .map(serde_json::Value::from)
}

fn apply_preset_live_impl(
    mut state: Value,
    side_key: Value,
    preset_id: Value,
) -> Result<Value, String> {
    let result = me::apply_preset_live(&mut state, me::side_key(&side_key), &preset_id);
    Ok(after(state, result))
}

/// Port of `setLiveTactic` (`rust/shims/matchEngine.js:24`).
pub fn set_live_tactic(
    state: serde_json::Value,
    side_key: serde_json::Value,
    field: serde_json::Value,
    value: serde_json::Value,
) -> Result<serde_json::Value, String> {
    set_live_tactic_impl(state.into(), side_key.into(), field.into(), value.into())
        .map(serde_json::Value::from)
}

fn set_live_tactic_impl(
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
    state: serde_json::Value,
    side_key: serde_json::Value,
    formation_id: serde_json::Value,
) -> Result<serde_json::Value, String> {
    set_live_formation_impl(state.into(), side_key.into(), formation_id.into())
        .map(serde_json::Value::from)
}

fn set_live_formation_impl(
    mut state: Value,
    side_key: Value,
    formation_id: Value,
) -> Result<Value, String> {
    let result = me::set_live_formation(&mut state, me::side_key(&side_key), &formation_id);
    Ok(after(state, result))
}

/// Port of `applyHalfTimeTalk` (`rust/shims/matchEngine.js:26`).
pub fn apply_half_time_talk(
    state: serde_json::Value,
    side_key: serde_json::Value,
    talk_id: serde_json::Value,
) -> Result<serde_json::Value, String> {
    apply_half_time_talk_impl(state.into(), side_key.into(), talk_id.into())
        .map(serde_json::Value::from)
}

fn apply_half_time_talk_impl(
    mut state: Value,
    side_key: Value,
    talk_id: Value,
) -> Result<Value, String> {
    let result = me::apply_half_time_talk(&mut state, me::side_key(&side_key), &talk_id);
    Ok(after(state, result))
}

/// Port of `aiManage` (`rust/shims/matchEngine.js:27`).
pub fn ai_manage(
    state: serde_json::Value,
    side_key: serde_json::Value,
) -> Result<serde_json::Value, String> {
    ai_manage_impl(state.into(), side_key.into()).map(serde_json::Value::from)
}

fn ai_manage_impl(mut state: Value, side_key: Value) -> Result<Value, String> {
    me::ai_manage(&mut state, me::side_key(&side_key));
    Ok(after(state, Value::Null))
}

/// Port of `finalizeLive` (`rust/shims/matchEngine.js:28`).
pub fn finalize_live(state: serde_json::Value) -> Result<serde_json::Value, String> {
    finalize_live_impl(state.into()).map(serde_json::Value::from)
}

fn finalize_live_impl(state: Value) -> Result<Value, String> {
    Ok(me::finalize_live(&state))
}

/// Port of `simulate` (`rust/shims/matchEngine.js:29`).
pub fn simulate(
    home_team: serde_json::Value,
    away_team: serde_json::Value,
    options: serde_json::Value,
) -> Result<serde_json::Value, String> {
    simulate_impl(home_team.into(), away_team.into(), options.into()).map(serde_json::Value::from)
}

fn simulate_impl(home_team: Value, away_team: Value, options: Value) -> Result<Value, String> {
    Ok(me::simulate(&home_team, &away_team, &or_empty(options)))
}

/// Port of `quickSimulate` (`rust/shims/matchEngine.js:30`).
pub fn quick_simulate(
    home_strength: serde_json::Value,
    away_strength: serde_json::Value,
) -> Result<serde_json::Value, String> {
    quick_simulate_impl(home_strength.into(), away_strength.into()).map(serde_json::Value::from)
}

fn quick_simulate_impl(home_strength: Value, away_strength: Value) -> Result<Value, String> {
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
