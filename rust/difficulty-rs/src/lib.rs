//! JS bindings for `src/logic/difficulty.js`: generated from the signatures in `port.rs` by rust-anything.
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

/// `getDifficultyConfig`.
#[napi(js_name = "getDifficultyConfig")]
pub fn get_difficulty_config(difficulty_or_world: String) -> napi::Result<String> {
    run(move || {
        let difficulty_or_world = crate::js::from_json(&difficulty_or_world)?;
        let out = port::get_difficulty_config(difficulty_or_world)?;
        crate::js::to_json(&out)
    })
}

/// `scaleAiStrength`.
#[napi(js_name = "scaleAiStrength")]
pub fn scale_ai_strength(
    base_strength: String,
    difficulty_or_config: String,
) -> napi::Result<String> {
    run(move || {
        let base_strength = crate::js::from_json(&base_strength)?;
        let difficulty_or_config = crate::js::from_json(&difficulty_or_config)?;
        let out = port::scale_ai_strength(base_strength, difficulty_or_config)?;
        crate::js::to_json(&out)
    })
}

/// `scaleAiSquad`.
#[napi(js_name = "scaleAiSquad")]
pub fn scale_ai_squad(squad: String, difficulty_or_config: String) -> napi::Result<String> {
    run(move || {
        let squad = crate::js::from_json(&squad)?;
        let difficulty_or_config = crate::js::from_json(&difficulty_or_config)?;
        let out = port::scale_ai_squad(squad, difficulty_or_config)?;
        crate::js::to_json(&out)
    })
}

/// `applyGrowthDifficulty`.
#[napi(js_name = "applyGrowthDifficulty")]
pub fn apply_growth_difficulty(
    base_growth: String,
    difficulty_or_config: String,
) -> napi::Result<String> {
    run(move || {
        let base_growth = crate::js::from_json(&base_growth)?;
        let difficulty_or_config = crate::js::from_json(&difficulty_or_config)?;
        let out = port::apply_growth_difficulty(base_growth, difficulty_or_config)?;
        crate::js::to_json(&out)
    })
}

/// `difficultyIncomeMultiplier`.
#[napi(js_name = "difficultyIncomeMultiplier")]
pub fn difficulty_income_multiplier(difficulty_or_config: String) -> napi::Result<String> {
    run(move || {
        let difficulty_or_config = crate::js::from_json(&difficulty_or_config)?;
        let out = port::difficulty_income_multiplier(difficulty_or_config)?;
        crate::js::to_json(&out)
    })
}

/// `difficultyPoachingMultiplier`.
#[napi(js_name = "difficultyPoachingMultiplier")]
pub fn difficulty_poaching_multiplier(difficulty_or_config: String) -> napi::Result<String> {
    run(move || {
        let difficulty_or_config = crate::js::from_json(&difficulty_or_config)?;
        let out = port::difficulty_poaching_multiplier(difficulty_or_config)?;
        crate::js::to_json(&out)
    })
}

/// `matchInjuryMultiplier`.
#[napi(js_name = "matchInjuryMultiplier")]
pub fn match_injury_multiplier(
    difficulty_or_config: String,
    staff_discount: Option<f64>,
) -> napi::Result<String> {
    run(move || {
        let difficulty_or_config = crate::js::from_json(&difficulty_or_config)?;
        let out = port::match_injury_multiplier(difficulty_or_config, staff_discount)?;
        crate::js::to_json(&out)
    })
}

/// `careerCanEnd`.
#[napi(js_name = "careerCanEnd")]
pub fn career_can_end(difficulty_or_config: String) -> napi::Result<String> {
    run(move || {
        let difficulty_or_config = crate::js::from_json(&difficulty_or_config)?;
        let out = port::career_can_end(difficulty_or_config)?;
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

static S_GET_DIFFICULTY_CONFIG_0: wire::Schema = wire::Schema::Dyn;
static S_GET_DIFFICULTY_CONFIG_OUT: wire::Schema = wire::Schema::Dyn;

/// `getDifficultyConfig` over the binary wire.
#[napi(js_name = "getDifficultyConfigWire")]
pub fn get_difficulty_config_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let difficulty_or_world: serde_json::Value =
            wire::read_value(r, &S_GET_DIFFICULTY_CONFIG_0)?;
        let out = &port::get_difficulty_config(difficulty_or_world)?;
        wire::write_value(w, out, &S_GET_DIFFICULTY_CONFIG_OUT)?;
        Ok(())
    })
}

static S_SCALE_AI_STRENGTH_0: wire::Schema = wire::Schema::Dyn;
static S_SCALE_AI_STRENGTH_1: wire::Schema = wire::Schema::Dyn;
static S_SCALE_AI_STRENGTH_OUT: wire::Schema = wire::Schema::Dyn;

/// `scaleAiStrength` over the binary wire.
#[napi(js_name = "scaleAiStrengthWire")]
pub fn scale_ai_strength_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let base_strength: serde_json::Value = wire::read_value(r, &S_SCALE_AI_STRENGTH_0)?;
        let difficulty_or_config: serde_json::Value = wire::read_value(r, &S_SCALE_AI_STRENGTH_1)?;
        let out = &port::scale_ai_strength(base_strength, difficulty_or_config)?;
        wire::write_value(w, out, &S_SCALE_AI_STRENGTH_OUT)?;
        Ok(())
    })
}

static S_SCALE_AI_SQUAD_0: wire::Schema = wire::Schema::Dyn;
static S_SCALE_AI_SQUAD_1: wire::Schema = wire::Schema::Dyn;
static S_SCALE_AI_SQUAD_OUT: wire::Schema = wire::Schema::Dyn;

/// `scaleAiSquad` over the binary wire.
#[napi(js_name = "scaleAiSquadWire")]
pub fn scale_ai_squad_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let squad: serde_json::Value = wire::read_value(r, &S_SCALE_AI_SQUAD_0)?;
        let difficulty_or_config: serde_json::Value = wire::read_value(r, &S_SCALE_AI_SQUAD_1)?;
        let out = &port::scale_ai_squad(squad, difficulty_or_config)?;
        wire::write_value(w, out, &S_SCALE_AI_SQUAD_OUT)?;
        Ok(())
    })
}

static S_APPLY_GROWTH_DIFFICULTY_0: wire::Schema = wire::Schema::Dyn;
static S_APPLY_GROWTH_DIFFICULTY_1: wire::Schema = wire::Schema::Dyn;
static S_APPLY_GROWTH_DIFFICULTY_OUT: wire::Schema = wire::Schema::Dyn;

/// `applyGrowthDifficulty` over the binary wire.
#[napi(js_name = "applyGrowthDifficultyWire")]
pub fn apply_growth_difficulty_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let base_growth: serde_json::Value = wire::read_value(r, &S_APPLY_GROWTH_DIFFICULTY_0)?;
        let difficulty_or_config: serde_json::Value =
            wire::read_value(r, &S_APPLY_GROWTH_DIFFICULTY_1)?;
        let out = &port::apply_growth_difficulty(base_growth, difficulty_or_config)?;
        wire::write_value(w, out, &S_APPLY_GROWTH_DIFFICULTY_OUT)?;
        Ok(())
    })
}

static S_DIFFICULTY_INCOME_MULTIPLIER_0: wire::Schema = wire::Schema::Dyn;
static S_DIFFICULTY_INCOME_MULTIPLIER_OUT: wire::Schema = wire::Schema::Dyn;

/// `difficultyIncomeMultiplier` over the binary wire.
#[napi(js_name = "difficultyIncomeMultiplierWire")]
pub fn difficulty_income_multiplier_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let difficulty_or_config: serde_json::Value =
            wire::read_value(r, &S_DIFFICULTY_INCOME_MULTIPLIER_0)?;
        let out = &port::difficulty_income_multiplier(difficulty_or_config)?;
        wire::write_value(w, out, &S_DIFFICULTY_INCOME_MULTIPLIER_OUT)?;
        Ok(())
    })
}

static S_DIFFICULTY_POACHING_MULTIPLIER_0: wire::Schema = wire::Schema::Dyn;
static S_DIFFICULTY_POACHING_MULTIPLIER_OUT: wire::Schema = wire::Schema::Dyn;

/// `difficultyPoachingMultiplier` over the binary wire.
#[napi(js_name = "difficultyPoachingMultiplierWire")]
pub fn difficulty_poaching_multiplier_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let difficulty_or_config: serde_json::Value =
            wire::read_value(r, &S_DIFFICULTY_POACHING_MULTIPLIER_0)?;
        let out = &port::difficulty_poaching_multiplier(difficulty_or_config)?;
        wire::write_value(w, out, &S_DIFFICULTY_POACHING_MULTIPLIER_OUT)?;
        Ok(())
    })
}

static S_MATCH_INJURY_MULTIPLIER_0: wire::Schema = wire::Schema::Dyn;
static S_MATCH_INJURY_MULTIPLIER_OUT: wire::Schema = wire::Schema::Dyn;

/// `matchInjuryMultiplier` over the binary wire.
#[napi(js_name = "matchInjuryMultiplierWire")]
pub fn match_injury_multiplier_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let difficulty_or_config: serde_json::Value =
            wire::read_value(r, &S_MATCH_INJURY_MULTIPLIER_0)?;
        let staff_discount: Option<f64> = r.opt_js(|r| r.f64())?;
        let out = &port::match_injury_multiplier(difficulty_or_config, staff_discount)?;
        wire::write_value(w, out, &S_MATCH_INJURY_MULTIPLIER_OUT)?;
        Ok(())
    })
}

static S_CAREER_CAN_END_0: wire::Schema = wire::Schema::Dyn;
static S_CAREER_CAN_END_OUT: wire::Schema = wire::Schema::Dyn;

/// `careerCanEnd` over the binary wire.
#[napi(js_name = "careerCanEndWire")]
pub fn career_can_end_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let difficulty_or_config: serde_json::Value = wire::read_value(r, &S_CAREER_CAN_END_0)?;
        let out = &port::career_can_end(difficulty_or_config)?;
        wire::write_value(w, out, &S_CAREER_CAN_END_OUT)?;
        Ok(())
    })
}
