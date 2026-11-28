//! JS bindings for `src/logic/scoutingMissions.js`: generated from the signatures in `port.rs` by rust-anything.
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

/// `scoutCountry`.
#[napi(js_name = "scoutCountry")]
pub fn scout_country(id: String) -> napi::Result<String> {
    run(move || {
        let id = crate::js::from_json(&id)?;
        let out = port::scout_country(id)?;
        crate::js::to_json(&out)
    })
}

/// `scoutCountryName`.
#[napi(js_name = "scoutCountryName")]
pub fn scout_country_name(id: String) -> napi::Result<String> {
    run(move || {
        let id = crate::js::from_json(&id)?;
        let out = port::scout_country_name(id)?;
        crate::js::to_json(&out)
    })
}

/// `scoutMissionQuote`.
#[napi(js_name = "scoutMissionQuote")]
pub fn scout_mission_quote(budget: String, country_id: String) -> napi::Result<String> {
    run(move || {
        let budget = crate::js::from_json(&budget)?;
        let country_id = crate::js::from_json(&country_id)?;
        let out = port::scout_mission_quote(budget, country_id)?;
        crate::js::to_json(&out)
    })
}

/// `createScoutMission`.
#[napi(js_name = "createScoutMission")]
pub fn create_scout_mission(arg0: String) -> napi::Result<String> {
    run(move || {
        let arg0 = crate::js::from_json(&arg0)?;
        let out = port::create_scout_mission(arg0)?;
        crate::js::to_json(&out)
    })
}

/// `tickScoutMissions`.
#[napi(js_name = "tickScoutMissions")]
pub fn tick_scout_missions(missions: String) -> napi::Result<String> {
    run(move || {
        let missions = crate::js::from_json(&missions)?;
        let out = port::tick_scout_missions(missions)?;
        crate::js::to_json(&out)
    })
}

/// `resolveScoutMission`.
#[napi(js_name = "resolveScoutMission")]
pub fn resolve_scout_mission(mission: String, arg1: String) -> napi::Result<String> {
    run(move || {
        let mission = crate::js::from_json(&mission)?;
        let arg1 = crate::js::from_json(&arg1)?;
        let out = port::resolve_scout_mission(mission, arg1)?;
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

static S_SCOUT_COUNTRY_0: wire::Schema = wire::Schema::Dyn;
static S_SCOUT_COUNTRY_OUT: wire::Schema = wire::Schema::Dyn;

/// `scoutCountry` over the binary wire.
#[napi(js_name = "scoutCountryWire")]
pub fn scout_country_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let id: serde_json::Value = wire::read_value(r, &S_SCOUT_COUNTRY_0)?;
        let out = &port::scout_country(id)?;
        wire::write_value(w, out, &S_SCOUT_COUNTRY_OUT)?;
        Ok(())
    })
}

static S_SCOUT_COUNTRY_NAME_0: wire::Schema = wire::Schema::Dyn;
static S_SCOUT_COUNTRY_NAME_OUT: wire::Schema = wire::Schema::Dyn;

/// `scoutCountryName` over the binary wire.
#[napi(js_name = "scoutCountryNameWire")]
pub fn scout_country_name_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let id: serde_json::Value = wire::read_value(r, &S_SCOUT_COUNTRY_NAME_0)?;
        let out = &port::scout_country_name(id)?;
        wire::write_value(w, out, &S_SCOUT_COUNTRY_NAME_OUT)?;
        Ok(())
    })
}

static S_SCOUT_MISSION_QUOTE_0: wire::Schema = wire::Schema::Dyn;
static S_SCOUT_MISSION_QUOTE_1: wire::Schema = wire::Schema::Dyn;
static S_SCOUT_MISSION_QUOTE_OUT: wire::Schema = wire::Schema::Dyn;

/// `scoutMissionQuote` over the binary wire.
#[napi(js_name = "scoutMissionQuoteWire")]
pub fn scout_mission_quote_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let budget: serde_json::Value = wire::read_value(r, &S_SCOUT_MISSION_QUOTE_0)?;
        let country_id: serde_json::Value = wire::read_value(r, &S_SCOUT_MISSION_QUOTE_1)?;
        let out = &port::scout_mission_quote(budget, country_id)?;
        wire::write_value(w, out, &S_SCOUT_MISSION_QUOTE_OUT)?;
        Ok(())
    })
}

static S_CREATE_SCOUT_MISSION_0: wire::Schema = wire::Schema::Dyn;
static S_CREATE_SCOUT_MISSION_OUT: wire::Schema = wire::Schema::Dyn;

/// `createScoutMission` over the binary wire.
#[napi(js_name = "createScoutMissionWire")]
pub fn create_scout_mission_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let arg0: serde_json::Value = wire::read_value(r, &S_CREATE_SCOUT_MISSION_0)?;
        let out = &port::create_scout_mission(arg0)?;
        wire::write_value(w, out, &S_CREATE_SCOUT_MISSION_OUT)?;
        Ok(())
    })
}

static S_TICK_SCOUT_MISSIONS_OUT: wire::Schema = wire::Schema::Dyn;

/// `tickScoutMissions` over the binary wire.
#[napi(js_name = "tickScoutMissionsWire")]
pub fn tick_scout_missions_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let missions: Option<serde_json::Value> = wire::read_dyn_opt(r)?;
        let out = &port::tick_scout_missions(missions)?;
        wire::write_value(w, out, &S_TICK_SCOUT_MISSIONS_OUT)?;
        Ok(())
    })
}

static S_RESOLVE_SCOUT_MISSION_0: wire::Schema = wire::Schema::Dyn;
static S_RESOLVE_SCOUT_MISSION_OUT: wire::Schema = wire::Schema::Dyn;

/// `resolveScoutMission` over the binary wire.
#[napi(js_name = "resolveScoutMissionWire")]
pub fn resolve_scout_mission_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let mission: serde_json::Value = wire::read_value(r, &S_RESOLVE_SCOUT_MISSION_0)?;
        let arg1: Option<serde_json::Value> = wire::read_dyn_opt(r)?;
        let out = &port::resolve_scout_mission(mission, arg1)?;
        wire::write_value(w, out, &S_RESOLVE_SCOUT_MISSION_OUT)?;
        Ok(())
    })
}
