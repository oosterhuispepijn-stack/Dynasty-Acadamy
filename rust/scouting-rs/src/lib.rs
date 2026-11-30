//! JS bindings for `src/logic/scouting.js`: generated from the signatures in `port.rs` by rust-anything.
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

/// `scoutAccuracy`.
#[napi(js_name = "scoutAccuracy")]
pub fn scout_accuracy(
    watched_weeks: Option<f64>,
    staff_reveal_level: Option<f64>,
) -> napi::Result<String> {
    run(move || {
        let out = port::scout_accuracy(watched_weeks, staff_reveal_level)?;
        crate::js::to_json(&out)
    })
}

/// `accuracyTier`.
#[napi(js_name = "accuracyTier")]
pub fn accuracy_tier(accuracy: String) -> napi::Result<String> {
    run(move || {
        let accuracy = crate::js::from_json(&accuracy)?;
        let out = port::accuracy_tier(accuracy)?;
        crate::js::to_json(&out)
    })
}

/// `scoutedEstimate`.
#[napi(js_name = "scoutedEstimate")]
pub fn scouted_estimate(true_value: String, accuracy: String) -> napi::Result<String> {
    run(move || {
        let true_value = crate::js::from_json(&true_value)?;
        let accuracy = crate::js::from_json(&accuracy)?;
        let out = port::scouted_estimate(true_value, accuracy)?;
        crate::js::to_json(&out)
    })
}

/// `recruitmentEstimate`.
#[napi(js_name = "recruitmentEstimate")]
pub fn recruitment_estimate(true_value: String, scout_level: Option<f64>) -> napi::Result<String> {
    run(move || {
        let true_value = crate::js::from_json(&true_value)?;
        let out = port::recruitment_estimate(true_value, scout_level)?;
        crate::js::to_json(&out)
    })
}

/// `recruitmentScoutLevel`.
#[napi(js_name = "recruitmentScoutLevel")]
pub fn recruitment_scout_level(
    watched_weeks: Option<f64>,
    staff_reveal_level: Option<f64>,
) -> napi::Result<String> {
    run(move || {
        let out = port::recruitment_scout_level(watched_weeks, staff_reveal_level)?;
        crate::js::to_json(&out)
    })
}

/// `progressScouting`.
#[napi(js_name = "progressScouting")]
pub fn progress_scouting(list: String, progress: Option<f64>) -> napi::Result<String> {
    run(move || {
        let list = crate::js::from_json(&list)?;
        let out = port::progress_scouting(list, progress)?;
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

static S_SCOUT_ACCURACY_OUT: wire::Schema = wire::Schema::Dyn;

/// `scoutAccuracy` over the binary wire.
#[napi(js_name = "scoutAccuracyWire")]
pub fn scout_accuracy_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let watched_weeks: Option<f64> = r.opt_js(|r| r.f64())?;
        let staff_reveal_level: Option<f64> = r.opt_js(|r| r.f64())?;
        let out = &port::scout_accuracy(watched_weeks, staff_reveal_level)?;
        wire::write_value(w, out, &S_SCOUT_ACCURACY_OUT)?;
        Ok(())
    })
}

static S_ACCURACY_TIER_0: wire::Schema = wire::Schema::Dyn;
static S_ACCURACY_TIER_OUT: wire::Schema = wire::Schema::Dyn;

/// `accuracyTier` over the binary wire.
#[napi(js_name = "accuracyTierWire")]
pub fn accuracy_tier_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let accuracy: serde_json::Value = wire::read_value(r, &S_ACCURACY_TIER_0)?;
        let out = &port::accuracy_tier(accuracy)?;
        wire::write_value(w, out, &S_ACCURACY_TIER_OUT)?;
        Ok(())
    })
}

static S_SCOUTED_ESTIMATE_0: wire::Schema = wire::Schema::Dyn;
static S_SCOUTED_ESTIMATE_1: wire::Schema = wire::Schema::Dyn;
static S_SCOUTED_ESTIMATE_OUT: wire::Schema = wire::Schema::Dyn;

/// `scoutedEstimate` over the binary wire.
#[napi(js_name = "scoutedEstimateWire")]
pub fn scouted_estimate_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let true_value: serde_json::Value = wire::read_value(r, &S_SCOUTED_ESTIMATE_0)?;
        let accuracy: serde_json::Value = wire::read_value(r, &S_SCOUTED_ESTIMATE_1)?;
        let out = &port::scouted_estimate(true_value, accuracy)?;
        wire::write_value(w, out, &S_SCOUTED_ESTIMATE_OUT)?;
        Ok(())
    })
}

static S_RECRUITMENT_ESTIMATE_0: wire::Schema = wire::Schema::Dyn;
static S_RECRUITMENT_ESTIMATE_OUT: wire::Schema = wire::Schema::Dyn;

/// `recruitmentEstimate` over the binary wire.
#[napi(js_name = "recruitmentEstimateWire")]
pub fn recruitment_estimate_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let true_value: serde_json::Value = wire::read_value(r, &S_RECRUITMENT_ESTIMATE_0)?;
        let scout_level: Option<f64> = r.opt_js(|r| r.f64())?;
        let out = &port::recruitment_estimate(true_value, scout_level)?;
        wire::write_value(w, out, &S_RECRUITMENT_ESTIMATE_OUT)?;
        Ok(())
    })
}

static S_RECRUITMENT_SCOUT_LEVEL_OUT: wire::Schema = wire::Schema::Dyn;

/// `recruitmentScoutLevel` over the binary wire.
#[napi(js_name = "recruitmentScoutLevelWire")]
pub fn recruitment_scout_level_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let watched_weeks: Option<f64> = r.opt_js(|r| r.f64())?;
        let staff_reveal_level: Option<f64> = r.opt_js(|r| r.f64())?;
        let out = &port::recruitment_scout_level(watched_weeks, staff_reveal_level)?;
        wire::write_value(w, out, &S_RECRUITMENT_SCOUT_LEVEL_OUT)?;
        Ok(())
    })
}

static S_PROGRESS_SCOUTING_0: wire::Schema = wire::Schema::Dyn;
static S_PROGRESS_SCOUTING_OUT: wire::Schema = wire::Schema::Dyn;

/// `progressScouting` over the binary wire.
#[napi(js_name = "progressScoutingWire")]
pub fn progress_scouting_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let list: serde_json::Value = wire::read_value(r, &S_PROGRESS_SCOUTING_0)?;
        let progress: Option<f64> = r.opt_js(|r| r.f64())?;
        let out = &port::progress_scouting(list, progress)?;
        wire::write_value(w, out, &S_PROGRESS_SCOUTING_OUT)?;
        Ok(())
    })
}
