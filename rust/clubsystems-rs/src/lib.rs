//! JS bindings for `src/logic/clubSystems.js`: generated from the signatures in `port.rs` by rust-anything.
//! Regenerate with `rust-anything refresh` after changing them.

use napi_derive::napi;

pub mod js;
pub mod port;
pub mod wire;

#[allow(unused_imports)]
use serde_json::Value;
pub mod utf16;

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

/// `facilityUpgradeWeeks`.
#[napi(js_name = "facilityUpgradeWeeks")]
pub fn facility_upgrade_weeks(facility_key: String, target_level: String) -> napi::Result<String> {
    run(move || {
        let facility_key = crate::js::from_json(&facility_key)?;
        let target_level = crate::js::from_json(&target_level)?;
        let out = port::facility_upgrade_weeks(facility_key, target_level)?;
        crate::js::to_json(&out)
    })
}

/// `coachTrainingBonus`.
#[napi(js_name = "coachTrainingBonus")]
pub fn coach_training_bonus(club: String) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let out = port::coach_training_bonus(club)?;
        crate::js::to_json(&out)
    })
}

/// `headOfYouthDevelopmentBonus`.
#[napi(js_name = "headOfYouthDevelopmentBonus")]
pub fn head_of_youth_development_bonus(club: String) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let out = port::head_of_youth_development_bonus(club)?;
        crate::js::to_json(&out)
    })
}

/// `intakeQualityBonus`.
#[napi(js_name = "intakeQualityBonus")]
pub fn intake_quality_bonus(club: String) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let out = port::intake_quality_bonus(club)?;
        crate::js::to_json(&out)
    })
}

/// `mentorDevelopmentMultiplier`.
#[napi(js_name = "mentorDevelopmentMultiplier")]
pub fn mentor_development_multiplier(club: String, player: String) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let player = crate::js::from_json(&player)?;
        let out = port::mentor_development_multiplier(club, player)?;
        crate::js::to_json(&out)
    })
}

/// `mentorActionMultiplier`.
#[napi(js_name = "mentorActionMultiplier")]
pub fn mentor_action_multiplier(club: String) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let out = port::mentor_action_multiplier(club)?;
        crate::js::to_json(&out)
    })
}

/// `medicalInjuryMultiplier`.
#[napi(js_name = "medicalInjuryMultiplier")]
pub fn medical_injury_multiplier(club: String) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let out = port::medical_injury_multiplier(club)?;
        crate::js::to_json(&out)
    })
}

/// `medicalRecoveryChance`.
#[napi(js_name = "medicalRecoveryChance")]
pub fn medical_recovery_chance(club: String) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let out = port::medical_recovery_chance(club)?;
        crate::js::to_json(&out)
    })
}

/// `weeklyFitnessRecovery`.
#[napi(js_name = "weeklyFitnessRecovery")]
pub fn weekly_fitness_recovery(club: String, injured: Option<bool>) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let out = port::weekly_fitness_recovery(club, injured)?;
        crate::js::to_json(&out)
    })
}

/// `psychologistOutcomeMultiplier`.
#[napi(js_name = "psychologistOutcomeMultiplier")]
pub fn psychologist_outcome_multiplier(club: String) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let out = port::psychologist_outcome_multiplier(club)?;
        crate::js::to_json(&out)
    })
}

/// `scoutingProgressPerWeek`.
#[napi(js_name = "scoutingProgressPerWeek")]
pub fn scouting_progress_per_week(club: String) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let out = port::scouting_progress_per_week(club)?;
        crate::js::to_json(&out)
    })
}

/// `scoutingProspectQualityBonus`.
#[napi(js_name = "scoutingProspectQualityBonus")]
pub fn scouting_prospect_quality_bonus(club: String) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let out = port::scouting_prospect_quality_bonus(club)?;
        crate::js::to_json(&out)
    })
}

/// `opponentAnalysisMargin`.
#[napi(js_name = "opponentAnalysisMargin")]
pub fn opponent_analysis_margin(club: String) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let out = port::opponent_analysis_margin(club)?;
        crate::js::to_json(&out)
    })
}

/// `opponentStrengthEstimate`.
#[napi(js_name = "opponentStrengthEstimate")]
pub fn opponent_strength_estimate(actual_strength: String, club: String) -> napi::Result<String> {
    run(move || {
        let actual_strength = crate::js::from_json(&actual_strength)?;
        let club = crate::js::from_json(&club)?;
        let out = port::opponent_strength_estimate(actual_strength, club)?;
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

static S_FACILITY_UPGRADE_WEEKS_0: wire::Schema = wire::Schema::Dyn;
static S_FACILITY_UPGRADE_WEEKS_1: wire::Schema = wire::Schema::Dyn;
static S_FACILITY_UPGRADE_WEEKS_OUT: wire::Schema = wire::Schema::Dyn;

/// `facilityUpgradeWeeks` over the binary wire.
#[napi(js_name = "facilityUpgradeWeeksWire")]
pub fn facility_upgrade_weeks_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let facility_key: serde_json::Value = wire::read_value(r, &S_FACILITY_UPGRADE_WEEKS_0)?;
        let target_level: serde_json::Value = wire::read_value(r, &S_FACILITY_UPGRADE_WEEKS_1)?;
        let out = &port::facility_upgrade_weeks(facility_key, target_level)?;
        wire::write_value(w, out, &S_FACILITY_UPGRADE_WEEKS_OUT)?;
        Ok(())
    })
}

static S_COACH_TRAINING_BONUS_0: wire::Schema = wire::Schema::Dyn;
static S_COACH_TRAINING_BONUS_OUT: wire::Schema = wire::Schema::Dyn;

/// `coachTrainingBonus` over the binary wire.
#[napi(js_name = "coachTrainingBonusWire")]
pub fn coach_training_bonus_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_COACH_TRAINING_BONUS_0)?;
        let out = &port::coach_training_bonus(club)?;
        wire::write_value(w, out, &S_COACH_TRAINING_BONUS_OUT)?;
        Ok(())
    })
}

static S_HEAD_OF_YOUTH_DEVELOPMENT_BONUS_0: wire::Schema = wire::Schema::Dyn;
static S_HEAD_OF_YOUTH_DEVELOPMENT_BONUS_OUT: wire::Schema = wire::Schema::Dyn;

/// `headOfYouthDevelopmentBonus` over the binary wire.
#[napi(js_name = "headOfYouthDevelopmentBonusWire")]
pub fn head_of_youth_development_bonus_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_HEAD_OF_YOUTH_DEVELOPMENT_BONUS_0)?;
        let out = &port::head_of_youth_development_bonus(club)?;
        wire::write_value(w, out, &S_HEAD_OF_YOUTH_DEVELOPMENT_BONUS_OUT)?;
        Ok(())
    })
}

static S_INTAKE_QUALITY_BONUS_0: wire::Schema = wire::Schema::Dyn;
static S_INTAKE_QUALITY_BONUS_OUT: wire::Schema = wire::Schema::Dyn;

/// `intakeQualityBonus` over the binary wire.
#[napi(js_name = "intakeQualityBonusWire")]
pub fn intake_quality_bonus_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_INTAKE_QUALITY_BONUS_0)?;
        let out = &port::intake_quality_bonus(club)?;
        wire::write_value(w, out, &S_INTAKE_QUALITY_BONUS_OUT)?;
        Ok(())
    })
}

static S_MENTOR_DEVELOPMENT_MULTIPLIER_0: wire::Schema = wire::Schema::Dyn;
static S_MENTOR_DEVELOPMENT_MULTIPLIER_1: wire::Schema = wire::Schema::Dyn;
static S_MENTOR_DEVELOPMENT_MULTIPLIER_OUT: wire::Schema = wire::Schema::Dyn;

/// `mentorDevelopmentMultiplier` over the binary wire.
#[napi(js_name = "mentorDevelopmentMultiplierWire")]
pub fn mentor_development_multiplier_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_MENTOR_DEVELOPMENT_MULTIPLIER_0)?;
        let player: serde_json::Value = wire::read_value(r, &S_MENTOR_DEVELOPMENT_MULTIPLIER_1)?;
        let out = &port::mentor_development_multiplier(club, player)?;
        wire::write_value(w, out, &S_MENTOR_DEVELOPMENT_MULTIPLIER_OUT)?;
        Ok(())
    })
}

static S_MENTOR_ACTION_MULTIPLIER_0: wire::Schema = wire::Schema::Dyn;
static S_MENTOR_ACTION_MULTIPLIER_OUT: wire::Schema = wire::Schema::Dyn;

/// `mentorActionMultiplier` over the binary wire.
#[napi(js_name = "mentorActionMultiplierWire")]
pub fn mentor_action_multiplier_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_MENTOR_ACTION_MULTIPLIER_0)?;
        let out = &port::mentor_action_multiplier(club)?;
        wire::write_value(w, out, &S_MENTOR_ACTION_MULTIPLIER_OUT)?;
        Ok(())
    })
}

static S_MEDICAL_INJURY_MULTIPLIER_0: wire::Schema = wire::Schema::Dyn;
static S_MEDICAL_INJURY_MULTIPLIER_OUT: wire::Schema = wire::Schema::Dyn;

/// `medicalInjuryMultiplier` over the binary wire.
#[napi(js_name = "medicalInjuryMultiplierWire")]
pub fn medical_injury_multiplier_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_MEDICAL_INJURY_MULTIPLIER_0)?;
        let out = &port::medical_injury_multiplier(club)?;
        wire::write_value(w, out, &S_MEDICAL_INJURY_MULTIPLIER_OUT)?;
        Ok(())
    })
}

static S_MEDICAL_RECOVERY_CHANCE_0: wire::Schema = wire::Schema::Dyn;
static S_MEDICAL_RECOVERY_CHANCE_OUT: wire::Schema = wire::Schema::Dyn;

/// `medicalRecoveryChance` over the binary wire.
#[napi(js_name = "medicalRecoveryChanceWire")]
pub fn medical_recovery_chance_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_MEDICAL_RECOVERY_CHANCE_0)?;
        let out = &port::medical_recovery_chance(club)?;
        wire::write_value(w, out, &S_MEDICAL_RECOVERY_CHANCE_OUT)?;
        Ok(())
    })
}

static S_WEEKLY_FITNESS_RECOVERY_0: wire::Schema = wire::Schema::Dyn;
static S_WEEKLY_FITNESS_RECOVERY_OUT: wire::Schema = wire::Schema::Dyn;

/// `weeklyFitnessRecovery` over the binary wire.
#[napi(js_name = "weeklyFitnessRecoveryWire")]
pub fn weekly_fitness_recovery_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_WEEKLY_FITNESS_RECOVERY_0)?;
        let injured: Option<bool> = r.opt_js(|r| r.bool())?;
        let out = &port::weekly_fitness_recovery(club, injured)?;
        wire::write_value(w, out, &S_WEEKLY_FITNESS_RECOVERY_OUT)?;
        Ok(())
    })
}

static S_PSYCHOLOGIST_OUTCOME_MULTIPLIER_0: wire::Schema = wire::Schema::Dyn;
static S_PSYCHOLOGIST_OUTCOME_MULTIPLIER_OUT: wire::Schema = wire::Schema::Dyn;

/// `psychologistOutcomeMultiplier` over the binary wire.
#[napi(js_name = "psychologistOutcomeMultiplierWire")]
pub fn psychologist_outcome_multiplier_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_PSYCHOLOGIST_OUTCOME_MULTIPLIER_0)?;
        let out = &port::psychologist_outcome_multiplier(club)?;
        wire::write_value(w, out, &S_PSYCHOLOGIST_OUTCOME_MULTIPLIER_OUT)?;
        Ok(())
    })
}

static S_SCOUTING_PROGRESS_PER_WEEK_0: wire::Schema = wire::Schema::Dyn;
static S_SCOUTING_PROGRESS_PER_WEEK_OUT: wire::Schema = wire::Schema::Dyn;

/// `scoutingProgressPerWeek` over the binary wire.
#[napi(js_name = "scoutingProgressPerWeekWire")]
pub fn scouting_progress_per_week_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_SCOUTING_PROGRESS_PER_WEEK_0)?;
        let out = &port::scouting_progress_per_week(club)?;
        wire::write_value(w, out, &S_SCOUTING_PROGRESS_PER_WEEK_OUT)?;
        Ok(())
    })
}

static S_SCOUTING_PROSPECT_QUALITY_BONUS_0: wire::Schema = wire::Schema::Dyn;
static S_SCOUTING_PROSPECT_QUALITY_BONUS_OUT: wire::Schema = wire::Schema::Dyn;

/// `scoutingProspectQualityBonus` over the binary wire.
#[napi(js_name = "scoutingProspectQualityBonusWire")]
pub fn scouting_prospect_quality_bonus_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_SCOUTING_PROSPECT_QUALITY_BONUS_0)?;
        let out = &port::scouting_prospect_quality_bonus(club)?;
        wire::write_value(w, out, &S_SCOUTING_PROSPECT_QUALITY_BONUS_OUT)?;
        Ok(())
    })
}

static S_OPPONENT_ANALYSIS_MARGIN_0: wire::Schema = wire::Schema::Dyn;
static S_OPPONENT_ANALYSIS_MARGIN_OUT: wire::Schema = wire::Schema::Dyn;

/// `opponentAnalysisMargin` over the binary wire.
#[napi(js_name = "opponentAnalysisMarginWire")]
pub fn opponent_analysis_margin_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_OPPONENT_ANALYSIS_MARGIN_0)?;
        let out = &port::opponent_analysis_margin(club)?;
        wire::write_value(w, out, &S_OPPONENT_ANALYSIS_MARGIN_OUT)?;
        Ok(())
    })
}

static S_OPPONENT_STRENGTH_ESTIMATE_0: wire::Schema = wire::Schema::Dyn;
static S_OPPONENT_STRENGTH_ESTIMATE_1: wire::Schema = wire::Schema::Dyn;
static S_OPPONENT_STRENGTH_ESTIMATE_OUT: wire::Schema = wire::Schema::Dyn;

/// `opponentStrengthEstimate` over the binary wire.
#[napi(js_name = "opponentStrengthEstimateWire")]
pub fn opponent_strength_estimate_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let actual_strength: serde_json::Value =
            wire::read_value(r, &S_OPPONENT_STRENGTH_ESTIMATE_0)?;
        let club: serde_json::Value = wire::read_value(r, &S_OPPONENT_STRENGTH_ESTIMATE_1)?;
        let out = &port::opponent_strength_estimate(actual_strength, club)?;
        wire::write_value(w, out, &S_OPPONENT_STRENGTH_ESTIMATE_OUT)?;
        Ok(())
    })
}
