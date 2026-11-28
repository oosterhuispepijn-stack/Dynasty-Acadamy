//! JS bindings for `rust/shims/matchEngine.js`: generated from the signatures in `port.rs` by rust-anything.
//! Regenerate with `rust-anything refresh` after changing them.

use napi_derive::napi;

pub mod js;
pub mod port;
pub mod wire;

#[allow(unused_imports)]
use serde_json::Value;

fn panic_message(payload: &(dyn std::any::Any + Send)) -> String {
    payload
        .downcast_ref::<&str>()
        .map(|s| (*s).to_string())
        .or_else(|| payload.downcast_ref::<String>().cloned())
        .unwrap_or_else(|| "unknown panic".into())
}

#[allow(dead_code)]
fn run<T>(f: impl FnOnce() -> Result<T, String>) -> napi::Result<T> {
    match std::panic::catch_unwind(std::panic::AssertUnwindSafe(f)) {
        Ok(result) => result.map_err(napi::Error::from_reason),
        Err(payload) => Err(napi::Error::from_reason(format!(
            "Rust panic: {}",
            panic_message(&*payload)
        ))),
    }
}

/// `getBestEleven`.
#[napi(js_name = "getBestEleven")]
pub fn get_best_eleven(
    squad: String,
    formation_id: String,
    lineup_ids: String,
) -> napi::Result<String> {
    run(move || {
        let squad = crate::js::from_json(&squad)?;
        let formation_id = crate::js::from_json(&formation_id)?;
        let lineup_ids = crate::js::from_json(&lineup_ids)?;
        let out = port::get_best_eleven(squad, formation_id, lineup_ids)?;
        crate::js::to_json(&out)
    })
}

/// `calculateStrength`.
#[napi(js_name = "calculateStrength")]
pub fn calculate_strength(eleven_slots: String) -> napi::Result<String> {
    run(move || {
        let eleven_slots = crate::js::from_json(&eleven_slots)?;
        let out = port::calculate_strength(eleven_slots)?;
        crate::js::to_json(&out)
    })
}

/// `tacticalModifiers`.
#[napi(js_name = "tacticalModifiers")]
pub fn tactical_modifiers(
    tactics: String,
    opponent_tactics: String,
    dna: String,
    academy_level: String,
) -> napi::Result<String> {
    run(move || {
        let tactics = crate::js::from_json(&tactics)?;
        let opponent_tactics = crate::js::from_json(&opponent_tactics)?;
        let dna = crate::js::from_json(&dna)?;
        let academy_level = crate::js::from_json(&academy_level)?;
        let out = port::tactical_modifiers(tactics, opponent_tactics, dna, academy_level)?;
        crate::js::to_json(&out)
    })
}

/// `pickScorer`.
#[napi(js_name = "pickScorer")]
pub fn pick_scorer(eleven_slots: String) -> napi::Result<String> {
    run(move || {
        let eleven_slots = crate::js::from_json(&eleven_slots)?;
        let out = port::pick_scorer(eleven_slots)?;
        crate::js::to_json(&out)
    })
}

/// `pickAssister`.
#[napi(js_name = "pickAssister")]
pub fn pick_assister(eleven_slots: String, scorer_id: String) -> napi::Result<String> {
    run(move || {
        let eleven_slots = crate::js::from_json(&eleven_slots)?;
        let scorer_id = crate::js::from_json(&scorer_id)?;
        let out = port::pick_assister(eleven_slots, scorer_id)?;
        crate::js::to_json(&out)
    })
}

/// `createLive`.
#[napi(js_name = "createLive")]
pub fn create_live(home_team: String, away_team: String, options: String) -> napi::Result<String> {
    run(move || {
        let home_team = crate::js::from_json(&home_team)?;
        let away_team = crate::js::from_json(&away_team)?;
        let options = crate::js::from_json(&options)?;
        let out = port::create_live(home_team, away_team, options)?;
        crate::js::to_json(&out)
    })
}

/// `refreshLiveStrengths`.
#[napi(js_name = "refreshLiveStrengths")]
pub fn refresh_live_strengths(state: String) -> napi::Result<String> {
    run(move || {
        let state = crate::js::from_json(&state)?;
        let out = port::refresh_live_strengths(state)?;
        crate::js::to_json(&out)
    })
}

/// `stepLive`.
#[napi(js_name = "stepLive")]
pub fn step_live(state: String, minutes: String) -> napi::Result<String> {
    run(move || {
        let state = crate::js::from_json(&state)?;
        let minutes = crate::js::from_json(&minutes)?;
        let out = port::step_live(state, minutes)?;
        crate::js::to_json(&out)
    })
}

/// `drainFitness`.
#[napi(js_name = "drainFitness")]
pub fn drain_fitness(state: String) -> napi::Result<String> {
    run(move || {
        let state = crate::js::from_json(&state)?;
        let out = port::drain_fitness(state)?;
        crate::js::to_json(&out)
    })
}

/// `simulateLiveMinute`.
#[napi(js_name = "simulateLiveMinute")]
pub fn simulate_live_minute(state: String) -> napi::Result<String> {
    run(move || {
        let state = crate::js::from_json(&state)?;
        let out = port::simulate_live_minute(state)?;
        crate::js::to_json(&out)
    })
}

/// `recordMinutes`.
#[napi(js_name = "recordMinutes")]
pub fn record_minutes(state: String, side_key: String, index: String) -> napi::Result<String> {
    run(move || {
        let state = crate::js::from_json(&state)?;
        let side_key = crate::js::from_json(&side_key)?;
        let index = crate::js::from_json(&index)?;
        let out = port::record_minutes(state, side_key, index)?;
        crate::js::to_json(&out)
    })
}

/// `sendOff`.
#[napi(js_name = "sendOff")]
pub fn send_off(state: String, side_key: String, index: String) -> napi::Result<String> {
    run(move || {
        let state = crate::js::from_json(&state)?;
        let side_key = crate::js::from_json(&side_key)?;
        let index = crate::js::from_json(&index)?;
        let out = port::send_off(state, side_key, index)?;
        crate::js::to_json(&out)
    })
}

/// `forceInjurySub`.
#[napi(js_name = "forceInjurySub")]
pub fn force_injury_sub(state: String, side_key: String, index: String) -> napi::Result<String> {
    run(move || {
        let state = crate::js::from_json(&state)?;
        let side_key = crate::js::from_json(&side_key)?;
        let index = crate::js::from_json(&index)?;
        let out = port::force_injury_sub(state, side_key, index)?;
        crate::js::to_json(&out)
    })
}

/// `substituteLive`.
#[napi(js_name = "substituteLive")]
pub fn substitute_live(
    state: String,
    side_key: String,
    out_id: String,
    in_id: String,
    forced: String,
) -> napi::Result<String> {
    run(move || {
        let state = crate::js::from_json(&state)?;
        let side_key = crate::js::from_json(&side_key)?;
        let out_id = crate::js::from_json(&out_id)?;
        let in_id = crate::js::from_json(&in_id)?;
        let forced = crate::js::from_json(&forced)?;
        let out = port::substitute_live(state, side_key, out_id, in_id, forced)?;
        crate::js::to_json(&out)
    })
}

/// `applyPresetLive`.
#[napi(js_name = "applyPresetLive")]
pub fn apply_preset_live(
    state: String,
    side_key: String,
    preset_id: String,
) -> napi::Result<String> {
    run(move || {
        let state = crate::js::from_json(&state)?;
        let side_key = crate::js::from_json(&side_key)?;
        let preset_id = crate::js::from_json(&preset_id)?;
        let out = port::apply_preset_live(state, side_key, preset_id)?;
        crate::js::to_json(&out)
    })
}

/// `setLiveTactic`.
#[napi(js_name = "setLiveTactic")]
pub fn set_live_tactic(
    state: String,
    side_key: String,
    field: String,
    value: String,
) -> napi::Result<String> {
    run(move || {
        let state = crate::js::from_json(&state)?;
        let side_key = crate::js::from_json(&side_key)?;
        let field = crate::js::from_json(&field)?;
        let value = crate::js::from_json(&value)?;
        let out = port::set_live_tactic(state, side_key, field, value)?;
        crate::js::to_json(&out)
    })
}

/// `setLiveFormation`.
#[napi(js_name = "setLiveFormation")]
pub fn set_live_formation(
    state: String,
    side_key: String,
    formation_id: String,
) -> napi::Result<String> {
    run(move || {
        let state = crate::js::from_json(&state)?;
        let side_key = crate::js::from_json(&side_key)?;
        let formation_id = crate::js::from_json(&formation_id)?;
        let out = port::set_live_formation(state, side_key, formation_id)?;
        crate::js::to_json(&out)
    })
}

/// `applyHalfTimeTalk`.
#[napi(js_name = "applyHalfTimeTalk")]
pub fn apply_half_time_talk(
    state: String,
    side_key: String,
    talk_id: String,
) -> napi::Result<String> {
    run(move || {
        let state = crate::js::from_json(&state)?;
        let side_key = crate::js::from_json(&side_key)?;
        let talk_id = crate::js::from_json(&talk_id)?;
        let out = port::apply_half_time_talk(state, side_key, talk_id)?;
        crate::js::to_json(&out)
    })
}

/// `aiManage`.
#[napi(js_name = "aiManage")]
pub fn ai_manage(state: String, side_key: String) -> napi::Result<String> {
    run(move || {
        let state = crate::js::from_json(&state)?;
        let side_key = crate::js::from_json(&side_key)?;
        let out = port::ai_manage(state, side_key)?;
        crate::js::to_json(&out)
    })
}

/// `finalizeLive`.
#[napi(js_name = "finalizeLive")]
pub fn finalize_live(state: String) -> napi::Result<String> {
    run(move || {
        let state = crate::js::from_json(&state)?;
        let out = port::finalize_live(state)?;
        crate::js::to_json(&out)
    })
}

/// `simulate`.
#[napi(js_name = "simulate")]
pub fn simulate(home_team: String, away_team: String, options: String) -> napi::Result<String> {
    run(move || {
        let home_team = crate::js::from_json(&home_team)?;
        let away_team = crate::js::from_json(&away_team)?;
        let options = crate::js::from_json(&options)?;
        let out = port::simulate(home_team, away_team, options)?;
        crate::js::to_json(&out)
    })
}

/// `quickSimulate`.
#[napi(js_name = "quickSimulate")]
pub fn quick_simulate(home_strength: String, away_strength: String) -> napi::Result<String> {
    run(move || {
        let home_strength = crate::js::from_json(&home_strength)?;
        let away_strength = crate::js::from_json(&away_strength)?;
        let out = port::quick_simulate(home_strength, away_strength)?;
        crate::js::to_json(&out)
    })
}

// ---- the binary wire ------------------------------------------------------------------------

type WireBuffers = (
    napi::bindgen_prelude::Uint8Array,
    napi::bindgen_prelude::Uint8Array,
    napi::bindgen_prelude::Uint32Array,
);

thread_local! {
    static WIRE: std::cell::RefCell<Option<WireBuffers>> = const { std::cell::RefCell::new(None) };
    static PENDING: std::cell::RefCell<Vec<u8>> = const { std::cell::RefCell::new(Vec::new()) };
    static SCRATCH: std::cell::RefCell<Vec<u8>> = const { std::cell::RefCell::new(Vec::new()) };
}

/// Registers the argument, result and argument-length buffers `index.cjs` uses.
#[napi(js_name = "rustAnythingWireInit")]
pub fn rust_anything_wire_init(
    input: napi::bindgen_prelude::Uint8Array,
    output: napi::bindgen_prelude::Uint8Array,
    len: napi::bindgen_prelude::Uint32Array,
) {
    WIRE.with(|w| *w.borrow_mut() = Some((input, output, len)));
}

/// Copies a result that did not fit into the (now larger) result buffer.
#[napi(js_name = "rustAnythingWireFlush")]
pub fn rust_anything_wire_flush() -> f64 {
    let bytes = PENDING.with(|p| std::mem::take(&mut *p.borrow_mut()));
    WIRE.with(|w| {
        let mut w = w.borrow_mut();
        let Some((_, output, _)) = w.as_mut() else {
            return -1.0;
        };
        // SAFETY: the call is synchronous; JS does not touch `output` until it returns.
        let out = unsafe { output.as_mut() };
        let n = bytes.len().min(out.len());
        out[..n].copy_from_slice(&bytes[..n]);
        n as f64
    })
}

/// Reads the argument bytes (`wLen[0]` of them), runs `f`, and writes its result; a negative
/// return is the size of a result that did not fit, kept for `rustAnythingWireFlush`.
fn wire_io(
    f: impl FnOnce(&mut wire::Reader, &mut wire::Writer) -> Result<(), String>,
) -> napi::Result<f64> {
    WIRE.with(|cell| {
        let mut guard = cell.borrow_mut();
        let Some((input, output, len)) = guard.as_mut() else {
            return Err(napi::Error::from_reason(
                "rust-anything: the wire buffers are not registered",
            ));
        };
        let len = (len.first().copied().unwrap_or(0) as usize).min(input.len());
        let mut w = wire::Writer(SCRATCH.with(|s| std::mem::take(&mut *s.borrow_mut())));
        w.0.clear();
        let result = run(|| f(&mut wire::Reader::new(&input[..len]), &mut w));
        let keep = |w: wire::Writer| SCRATCH.with(|s| *s.borrow_mut() = w.0);
        match result {
            // A result of another shape than the TS type: JS runs the call through JSON.
            Err(e) if e.reason.starts_with(wire::MISMATCH) => {
                keep(w);
                return Ok(f64::NAN);
            }
            Err(e) => {
                keep(w);
                let mut m = wire::Writer::default();
                m.string16(&e.reason);
                // SAFETY: the call is synchronous; JS does not touch `output` until it returns.
                let out = unsafe { output.as_mut() };
                if m.0.len() > out.len() {
                    return Err(e);
                }
                out[..m.0.len()].copy_from_slice(&m.0);
                return Ok(f64::INFINITY);
            }
            Ok(()) => {}
        }
        // SAFETY: the call is synchronous; JS does not touch `output` until it returns.
        let out = unsafe { output.as_mut() };
        let n = w.0.len();
        if n > out.len() {
            PENDING.with(|p| *p.borrow_mut() = w.0);
            return Ok(-(n as f64));
        }
        out[..n].copy_from_slice(&w.0);
        keep(w);
        Ok(n as f64)
    })
}

static S_GET_BEST_ELEVEN_0: wire::Schema = wire::Schema::Dyn;
static S_GET_BEST_ELEVEN_1: wire::Schema = wire::Schema::Dyn;
static S_GET_BEST_ELEVEN_2: wire::Schema = wire::Schema::Dyn;
static S_GET_BEST_ELEVEN_OUT: wire::Schema = wire::Schema::Dyn;

/// `getBestEleven` over the binary wire.
#[napi(js_name = "getBestElevenWire")]
pub fn get_best_eleven_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let squad: serde_json::Value = wire::read_value(r, &S_GET_BEST_ELEVEN_0)?;
        let formation_id: serde_json::Value = wire::read_value(r, &S_GET_BEST_ELEVEN_1)?;
        let lineup_ids: serde_json::Value = wire::read_value(r, &S_GET_BEST_ELEVEN_2)?;
        let out = &port::get_best_eleven(squad, formation_id, lineup_ids)?;
        wire::write_value(w, out, &S_GET_BEST_ELEVEN_OUT)?;
        Ok(())
    })
}

static S_CALCULATE_STRENGTH_0: wire::Schema = wire::Schema::Dyn;
static S_CALCULATE_STRENGTH_OUT: wire::Schema = wire::Schema::Dyn;

/// `calculateStrength` over the binary wire.
#[napi(js_name = "calculateStrengthWire")]
pub fn calculate_strength_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let eleven_slots: serde_json::Value = wire::read_value(r, &S_CALCULATE_STRENGTH_0)?;
        let out = &port::calculate_strength(eleven_slots)?;
        wire::write_value(w, out, &S_CALCULATE_STRENGTH_OUT)?;
        Ok(())
    })
}

static S_TACTICAL_MODIFIERS_0: wire::Schema = wire::Schema::Dyn;
static S_TACTICAL_MODIFIERS_1: wire::Schema = wire::Schema::Dyn;
static S_TACTICAL_MODIFIERS_2: wire::Schema = wire::Schema::Dyn;
static S_TACTICAL_MODIFIERS_3: wire::Schema = wire::Schema::Dyn;
static S_TACTICAL_MODIFIERS_OUT: wire::Schema = wire::Schema::Dyn;

/// `tacticalModifiers` over the binary wire.
#[napi(js_name = "tacticalModifiersWire")]
pub fn tactical_modifiers_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let tactics: serde_json::Value = wire::read_value(r, &S_TACTICAL_MODIFIERS_0)?;
        let opponent_tactics: serde_json::Value = wire::read_value(r, &S_TACTICAL_MODIFIERS_1)?;
        let dna: serde_json::Value = wire::read_value(r, &S_TACTICAL_MODIFIERS_2)?;
        let academy_level: serde_json::Value = wire::read_value(r, &S_TACTICAL_MODIFIERS_3)?;
        let out = &port::tactical_modifiers(tactics, opponent_tactics, dna, academy_level)?;
        wire::write_value(w, out, &S_TACTICAL_MODIFIERS_OUT)?;
        Ok(())
    })
}

static S_PICK_SCORER_0: wire::Schema = wire::Schema::Dyn;
static S_PICK_SCORER_OUT: wire::Schema = wire::Schema::Dyn;

/// `pickScorer` over the binary wire.
#[napi(js_name = "pickScorerWire")]
pub fn pick_scorer_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let eleven_slots: serde_json::Value = wire::read_value(r, &S_PICK_SCORER_0)?;
        let out = &port::pick_scorer(eleven_slots)?;
        wire::write_value(w, out, &S_PICK_SCORER_OUT)?;
        Ok(())
    })
}

static S_PICK_ASSISTER_0: wire::Schema = wire::Schema::Dyn;
static S_PICK_ASSISTER_1: wire::Schema = wire::Schema::Dyn;
static S_PICK_ASSISTER_OUT: wire::Schema = wire::Schema::Dyn;

/// `pickAssister` over the binary wire.
#[napi(js_name = "pickAssisterWire")]
pub fn pick_assister_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let eleven_slots: serde_json::Value = wire::read_value(r, &S_PICK_ASSISTER_0)?;
        let scorer_id: serde_json::Value = wire::read_value(r, &S_PICK_ASSISTER_1)?;
        let out = &port::pick_assister(eleven_slots, scorer_id)?;
        wire::write_value(w, out, &S_PICK_ASSISTER_OUT)?;
        Ok(())
    })
}

static S_CREATE_LIVE_0: wire::Schema = wire::Schema::Dyn;
static S_CREATE_LIVE_1: wire::Schema = wire::Schema::Dyn;
static S_CREATE_LIVE_2: wire::Schema = wire::Schema::Dyn;
static S_CREATE_LIVE_OUT: wire::Schema = wire::Schema::Dyn;

/// `createLive` over the binary wire.
#[napi(js_name = "createLiveWire")]
pub fn create_live_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let home_team: serde_json::Value = wire::read_value(r, &S_CREATE_LIVE_0)?;
        let away_team: serde_json::Value = wire::read_value(r, &S_CREATE_LIVE_1)?;
        let options: serde_json::Value = wire::read_value(r, &S_CREATE_LIVE_2)?;
        let out = &port::create_live(home_team, away_team, options)?;
        wire::write_value(w, out, &S_CREATE_LIVE_OUT)?;
        Ok(())
    })
}

static S_REFRESH_LIVE_STRENGTHS_0: wire::Schema = wire::Schema::Dyn;
static S_REFRESH_LIVE_STRENGTHS_OUT: wire::Schema = wire::Schema::Dyn;

/// `refreshLiveStrengths` over the binary wire.
#[napi(js_name = "refreshLiveStrengthsWire")]
pub fn refresh_live_strengths_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let state: serde_json::Value = wire::read_value(r, &S_REFRESH_LIVE_STRENGTHS_0)?;
        let out = &port::refresh_live_strengths(state)?;
        wire::write_value(w, out, &S_REFRESH_LIVE_STRENGTHS_OUT)?;
        Ok(())
    })
}

static S_STEP_LIVE_0: wire::Schema = wire::Schema::Dyn;
static S_STEP_LIVE_1: wire::Schema = wire::Schema::Dyn;
static S_STEP_LIVE_OUT: wire::Schema = wire::Schema::Dyn;

/// `stepLive` over the binary wire.
#[napi(js_name = "stepLiveWire")]
pub fn step_live_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let state: serde_json::Value = wire::read_value(r, &S_STEP_LIVE_0)?;
        let minutes: serde_json::Value = wire::read_value(r, &S_STEP_LIVE_1)?;
        let out = &port::step_live(state, minutes)?;
        wire::write_value(w, out, &S_STEP_LIVE_OUT)?;
        Ok(())
    })
}

static S_DRAIN_FITNESS_0: wire::Schema = wire::Schema::Dyn;
static S_DRAIN_FITNESS_OUT: wire::Schema = wire::Schema::Dyn;

/// `drainFitness` over the binary wire.
#[napi(js_name = "drainFitnessWire")]
pub fn drain_fitness_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let state: serde_json::Value = wire::read_value(r, &S_DRAIN_FITNESS_0)?;
        let out = &port::drain_fitness(state)?;
        wire::write_value(w, out, &S_DRAIN_FITNESS_OUT)?;
        Ok(())
    })
}

static S_SIMULATE_LIVE_MINUTE_0: wire::Schema = wire::Schema::Dyn;
static S_SIMULATE_LIVE_MINUTE_OUT: wire::Schema = wire::Schema::Dyn;

/// `simulateLiveMinute` over the binary wire.
#[napi(js_name = "simulateLiveMinuteWire")]
pub fn simulate_live_minute_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let state: serde_json::Value = wire::read_value(r, &S_SIMULATE_LIVE_MINUTE_0)?;
        let out = &port::simulate_live_minute(state)?;
        wire::write_value(w, out, &S_SIMULATE_LIVE_MINUTE_OUT)?;
        Ok(())
    })
}

static S_RECORD_MINUTES_0: wire::Schema = wire::Schema::Dyn;
static S_RECORD_MINUTES_1: wire::Schema = wire::Schema::Dyn;
static S_RECORD_MINUTES_2: wire::Schema = wire::Schema::Dyn;
static S_RECORD_MINUTES_OUT: wire::Schema = wire::Schema::Dyn;

/// `recordMinutes` over the binary wire.
#[napi(js_name = "recordMinutesWire")]
pub fn record_minutes_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let state: serde_json::Value = wire::read_value(r, &S_RECORD_MINUTES_0)?;
        let side_key: serde_json::Value = wire::read_value(r, &S_RECORD_MINUTES_1)?;
        let index: serde_json::Value = wire::read_value(r, &S_RECORD_MINUTES_2)?;
        let out = &port::record_minutes(state, side_key, index)?;
        wire::write_value(w, out, &S_RECORD_MINUTES_OUT)?;
        Ok(())
    })
}

static S_SEND_OFF_0: wire::Schema = wire::Schema::Dyn;
static S_SEND_OFF_1: wire::Schema = wire::Schema::Dyn;
static S_SEND_OFF_2: wire::Schema = wire::Schema::Dyn;
static S_SEND_OFF_OUT: wire::Schema = wire::Schema::Dyn;

/// `sendOff` over the binary wire.
#[napi(js_name = "sendOffWire")]
pub fn send_off_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let state: serde_json::Value = wire::read_value(r, &S_SEND_OFF_0)?;
        let side_key: serde_json::Value = wire::read_value(r, &S_SEND_OFF_1)?;
        let index: serde_json::Value = wire::read_value(r, &S_SEND_OFF_2)?;
        let out = &port::send_off(state, side_key, index)?;
        wire::write_value(w, out, &S_SEND_OFF_OUT)?;
        Ok(())
    })
}

static S_FORCE_INJURY_SUB_0: wire::Schema = wire::Schema::Dyn;
static S_FORCE_INJURY_SUB_1: wire::Schema = wire::Schema::Dyn;
static S_FORCE_INJURY_SUB_2: wire::Schema = wire::Schema::Dyn;
static S_FORCE_INJURY_SUB_OUT: wire::Schema = wire::Schema::Dyn;

/// `forceInjurySub` over the binary wire.
#[napi(js_name = "forceInjurySubWire")]
pub fn force_injury_sub_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let state: serde_json::Value = wire::read_value(r, &S_FORCE_INJURY_SUB_0)?;
        let side_key: serde_json::Value = wire::read_value(r, &S_FORCE_INJURY_SUB_1)?;
        let index: serde_json::Value = wire::read_value(r, &S_FORCE_INJURY_SUB_2)?;
        let out = &port::force_injury_sub(state, side_key, index)?;
        wire::write_value(w, out, &S_FORCE_INJURY_SUB_OUT)?;
        Ok(())
    })
}

static S_SUBSTITUTE_LIVE_0: wire::Schema = wire::Schema::Dyn;
static S_SUBSTITUTE_LIVE_1: wire::Schema = wire::Schema::Dyn;
static S_SUBSTITUTE_LIVE_2: wire::Schema = wire::Schema::Dyn;
static S_SUBSTITUTE_LIVE_3: wire::Schema = wire::Schema::Dyn;
static S_SUBSTITUTE_LIVE_4: wire::Schema = wire::Schema::Dyn;
static S_SUBSTITUTE_LIVE_OUT: wire::Schema = wire::Schema::Dyn;

/// `substituteLive` over the binary wire.
#[napi(js_name = "substituteLiveWire")]
pub fn substitute_live_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let state: serde_json::Value = wire::read_value(r, &S_SUBSTITUTE_LIVE_0)?;
        let side_key: serde_json::Value = wire::read_value(r, &S_SUBSTITUTE_LIVE_1)?;
        let out_id: serde_json::Value = wire::read_value(r, &S_SUBSTITUTE_LIVE_2)?;
        let in_id: serde_json::Value = wire::read_value(r, &S_SUBSTITUTE_LIVE_3)?;
        let forced: serde_json::Value = wire::read_value(r, &S_SUBSTITUTE_LIVE_4)?;
        let out = &port::substitute_live(state, side_key, out_id, in_id, forced)?;
        wire::write_value(w, out, &S_SUBSTITUTE_LIVE_OUT)?;
        Ok(())
    })
}

static S_APPLY_PRESET_LIVE_0: wire::Schema = wire::Schema::Dyn;
static S_APPLY_PRESET_LIVE_1: wire::Schema = wire::Schema::Dyn;
static S_APPLY_PRESET_LIVE_2: wire::Schema = wire::Schema::Dyn;
static S_APPLY_PRESET_LIVE_OUT: wire::Schema = wire::Schema::Dyn;

/// `applyPresetLive` over the binary wire.
#[napi(js_name = "applyPresetLiveWire")]
pub fn apply_preset_live_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let state: serde_json::Value = wire::read_value(r, &S_APPLY_PRESET_LIVE_0)?;
        let side_key: serde_json::Value = wire::read_value(r, &S_APPLY_PRESET_LIVE_1)?;
        let preset_id: serde_json::Value = wire::read_value(r, &S_APPLY_PRESET_LIVE_2)?;
        let out = &port::apply_preset_live(state, side_key, preset_id)?;
        wire::write_value(w, out, &S_APPLY_PRESET_LIVE_OUT)?;
        Ok(())
    })
}

static S_SET_LIVE_TACTIC_0: wire::Schema = wire::Schema::Dyn;
static S_SET_LIVE_TACTIC_1: wire::Schema = wire::Schema::Dyn;
static S_SET_LIVE_TACTIC_2: wire::Schema = wire::Schema::Dyn;
static S_SET_LIVE_TACTIC_3: wire::Schema = wire::Schema::Dyn;
static S_SET_LIVE_TACTIC_OUT: wire::Schema = wire::Schema::Dyn;

/// `setLiveTactic` over the binary wire.
#[napi(js_name = "setLiveTacticWire")]
pub fn set_live_tactic_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let state: serde_json::Value = wire::read_value(r, &S_SET_LIVE_TACTIC_0)?;
        let side_key: serde_json::Value = wire::read_value(r, &S_SET_LIVE_TACTIC_1)?;
        let field: serde_json::Value = wire::read_value(r, &S_SET_LIVE_TACTIC_2)?;
        let value: serde_json::Value = wire::read_value(r, &S_SET_LIVE_TACTIC_3)?;
        let out = &port::set_live_tactic(state, side_key, field, value)?;
        wire::write_value(w, out, &S_SET_LIVE_TACTIC_OUT)?;
        Ok(())
    })
}

static S_SET_LIVE_FORMATION_0: wire::Schema = wire::Schema::Dyn;
static S_SET_LIVE_FORMATION_1: wire::Schema = wire::Schema::Dyn;
static S_SET_LIVE_FORMATION_2: wire::Schema = wire::Schema::Dyn;
static S_SET_LIVE_FORMATION_OUT: wire::Schema = wire::Schema::Dyn;

/// `setLiveFormation` over the binary wire.
#[napi(js_name = "setLiveFormationWire")]
pub fn set_live_formation_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let state: serde_json::Value = wire::read_value(r, &S_SET_LIVE_FORMATION_0)?;
        let side_key: serde_json::Value = wire::read_value(r, &S_SET_LIVE_FORMATION_1)?;
        let formation_id: serde_json::Value = wire::read_value(r, &S_SET_LIVE_FORMATION_2)?;
        let out = &port::set_live_formation(state, side_key, formation_id)?;
        wire::write_value(w, out, &S_SET_LIVE_FORMATION_OUT)?;
        Ok(())
    })
}

static S_APPLY_HALF_TIME_TALK_0: wire::Schema = wire::Schema::Dyn;
static S_APPLY_HALF_TIME_TALK_1: wire::Schema = wire::Schema::Dyn;
static S_APPLY_HALF_TIME_TALK_2: wire::Schema = wire::Schema::Dyn;
static S_APPLY_HALF_TIME_TALK_OUT: wire::Schema = wire::Schema::Dyn;

/// `applyHalfTimeTalk` over the binary wire.
#[napi(js_name = "applyHalfTimeTalkWire")]
pub fn apply_half_time_talk_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let state: serde_json::Value = wire::read_value(r, &S_APPLY_HALF_TIME_TALK_0)?;
        let side_key: serde_json::Value = wire::read_value(r, &S_APPLY_HALF_TIME_TALK_1)?;
        let talk_id: serde_json::Value = wire::read_value(r, &S_APPLY_HALF_TIME_TALK_2)?;
        let out = &port::apply_half_time_talk(state, side_key, talk_id)?;
        wire::write_value(w, out, &S_APPLY_HALF_TIME_TALK_OUT)?;
        Ok(())
    })
}

static S_AI_MANAGE_0: wire::Schema = wire::Schema::Dyn;
static S_AI_MANAGE_1: wire::Schema = wire::Schema::Dyn;
static S_AI_MANAGE_OUT: wire::Schema = wire::Schema::Dyn;

/// `aiManage` over the binary wire.
#[napi(js_name = "aiManageWire")]
pub fn ai_manage_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let state: serde_json::Value = wire::read_value(r, &S_AI_MANAGE_0)?;
        let side_key: serde_json::Value = wire::read_value(r, &S_AI_MANAGE_1)?;
        let out = &port::ai_manage(state, side_key)?;
        wire::write_value(w, out, &S_AI_MANAGE_OUT)?;
        Ok(())
    })
}

static S_FINALIZE_LIVE_0: wire::Schema = wire::Schema::Dyn;
static S_FINALIZE_LIVE_OUT: wire::Schema = wire::Schema::Dyn;

/// `finalizeLive` over the binary wire.
#[napi(js_name = "finalizeLiveWire")]
pub fn finalize_live_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let state: serde_json::Value = wire::read_value(r, &S_FINALIZE_LIVE_0)?;
        let out = &port::finalize_live(state)?;
        wire::write_value(w, out, &S_FINALIZE_LIVE_OUT)?;
        Ok(())
    })
}

static S_SIMULATE_0: wire::Schema = wire::Schema::Dyn;
static S_SIMULATE_1: wire::Schema = wire::Schema::Dyn;
static S_SIMULATE_2: wire::Schema = wire::Schema::Dyn;
static S_SIMULATE_OUT: wire::Schema = wire::Schema::Dyn;

/// `simulate` over the binary wire.
#[napi(js_name = "simulateWire")]
pub fn simulate_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let home_team: serde_json::Value = wire::read_value(r, &S_SIMULATE_0)?;
        let away_team: serde_json::Value = wire::read_value(r, &S_SIMULATE_1)?;
        let options: serde_json::Value = wire::read_value(r, &S_SIMULATE_2)?;
        let out = &port::simulate(home_team, away_team, options)?;
        wire::write_value(w, out, &S_SIMULATE_OUT)?;
        Ok(())
    })
}

static S_QUICK_SIMULATE_0: wire::Schema = wire::Schema::Dyn;
static S_QUICK_SIMULATE_1: wire::Schema = wire::Schema::Dyn;
static S_QUICK_SIMULATE_OUT: wire::Schema = wire::Schema::Dyn;

/// `quickSimulate` over the binary wire.
#[napi(js_name = "quickSimulateWire")]
pub fn quick_simulate_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let home_strength: serde_json::Value = wire::read_value(r, &S_QUICK_SIMULATE_0)?;
        let away_strength: serde_json::Value = wire::read_value(r, &S_QUICK_SIMULATE_1)?;
        let out = &port::quick_simulate(home_strength, away_strength)?;
        wire::write_value(w, out, &S_QUICK_SIMULATE_OUT)?;
        Ok(())
    })
}
