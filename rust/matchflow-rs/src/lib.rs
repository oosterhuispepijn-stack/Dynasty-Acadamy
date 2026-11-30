//! JS bindings for `src/logic/matchFlow.js`: generated from the signatures in `port.rs` by rust-anything.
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

/// `applyResultToSquad`.
#[napi(js_name = "applyResultToSquad")]
pub fn apply_result_to_squad(
    squad: String,
    result: String,
    is_player_home: String,
) -> napi::Result<String> {
    run(move || {
        let squad = crate::js::from_json(&squad)?;
        let result = crate::js::from_json(&result)?;
        let is_player_home = crate::js::from_json(&is_player_home)?;
        let out = port::apply_result_to_squad(squad, result, is_player_home)?;
        crate::js::to_json(&out)
    })
}

/// `applyLeagueResult`.
#[napi(js_name = "applyLeagueResult")]
pub fn apply_league_result(arg0: String) -> napi::Result<String> {
    run(move || {
        let arg0 = crate::js::from_json(&arg0)?;
        let out = port::apply_league_result(arg0)?;
        crate::js::to_json(&out)
    })
}

/// `applyCupResult`.
#[napi(js_name = "applyCupResult")]
pub fn apply_cup_result(arg0: String) -> napi::Result<String> {
    run(move || {
        let arg0 = crate::js::from_json(&arg0)?;
        let out = port::apply_cup_result(arg0)?;
        crate::js::to_json(&out)
    })
}

/// `getDueUnplayedFixture`.
#[napi(js_name = "getDueUnplayedFixture")]
pub fn get_due_unplayed_fixture(arg0: String) -> napi::Result<String> {
    run(move || {
        let arg0 = crate::js::from_json(&arg0)?;
        let out = port::get_due_unplayed_fixture(arg0)?;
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

static S_APPLY_RESULT_TO_SQUAD_0: wire::Schema = wire::Schema::Dyn;
static S_APPLY_RESULT_TO_SQUAD_1: wire::Schema = wire::Schema::Dyn;
static S_APPLY_RESULT_TO_SQUAD_2: wire::Schema = wire::Schema::Dyn;
static S_APPLY_RESULT_TO_SQUAD_OUT: wire::Schema = wire::Schema::Dyn;

/// `applyResultToSquad` over the binary wire.
#[napi(js_name = "applyResultToSquadWire")]
pub fn apply_result_to_squad_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let squad: serde_json::Value = wire::read_value(r, &S_APPLY_RESULT_TO_SQUAD_0)?;
        let result: serde_json::Value = wire::read_value(r, &S_APPLY_RESULT_TO_SQUAD_1)?;
        let is_player_home: serde_json::Value = wire::read_value(r, &S_APPLY_RESULT_TO_SQUAD_2)?;
        let out = &port::apply_result_to_squad(squad, result, is_player_home)?;
        wire::write_value(w, out, &S_APPLY_RESULT_TO_SQUAD_OUT)?;
        Ok(())
    })
}

static S_APPLY_LEAGUE_RESULT_0: wire::Schema = wire::Schema::Dyn;
static S_APPLY_LEAGUE_RESULT_OUT: wire::Schema = wire::Schema::Dyn;

/// `applyLeagueResult` over the binary wire.
#[napi(js_name = "applyLeagueResultWire")]
pub fn apply_league_result_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let arg0: serde_json::Value = wire::read_value(r, &S_APPLY_LEAGUE_RESULT_0)?;
        let out = &port::apply_league_result(arg0)?;
        wire::write_value(w, out, &S_APPLY_LEAGUE_RESULT_OUT)?;
        Ok(())
    })
}

static S_APPLY_CUP_RESULT_0: wire::Schema = wire::Schema::Dyn;
static S_APPLY_CUP_RESULT_OUT: wire::Schema = wire::Schema::Dyn;

/// `applyCupResult` over the binary wire.
#[napi(js_name = "applyCupResultWire")]
pub fn apply_cup_result_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let arg0: serde_json::Value = wire::read_value(r, &S_APPLY_CUP_RESULT_0)?;
        let out = &port::apply_cup_result(arg0)?;
        wire::write_value(w, out, &S_APPLY_CUP_RESULT_OUT)?;
        Ok(())
    })
}

static S_GET_DUE_UNPLAYED_FIXTURE_0: wire::Schema = wire::Schema::Dyn;
static S_GET_DUE_UNPLAYED_FIXTURE_OUT: wire::Schema = wire::Schema::Dyn;

/// `getDueUnplayedFixture` over the binary wire.
#[napi(js_name = "getDueUnplayedFixtureWire")]
pub fn get_due_unplayed_fixture_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let arg0: serde_json::Value = wire::read_value(r, &S_GET_DUE_UNPLAYED_FIXTURE_0)?;
        let out = &port::get_due_unplayed_fixture(arg0)?;
        wire::write_value(w, out, &S_GET_DUE_UNPLAYED_FIXTURE_OUT)?;
        Ok(())
    })
}
