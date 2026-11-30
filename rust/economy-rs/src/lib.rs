//! JS bindings for `src/logic/economy.js`: generated from the signatures in `port.rs` by rust-anything.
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

/// `computeWeeklyFinances`.
#[napi(js_name = "computeWeeklyFinances")]
pub fn compute_weekly_finances(
    club: String,
    world: String,
    options: String,
) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let world = crate::js::from_json(&world)?;
        let options = crate::js::from_json(&options)?;
        let out = port::compute_weekly_finances(club, world, options)?;
        crate::js::to_json(&out)
    })
}

/// `settleBalance`.
#[napi(js_name = "settleBalance")]
pub fn settle_balance(club: String, net: String) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let net = crate::js::from_json(&net)?;
        let out = port::settle_balance(club, net)?;
        crate::js::to_json(&out)
    })
}

/// `generateSponsorOffers`.
#[napi(js_name = "generateSponsorOffers")]
pub fn generate_sponsor_offers(club: String) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let out = port::generate_sponsor_offers(club)?;
        crate::js::to_json(&out)
    })
}

/// `stadiumExpansionCost`.
#[napi(js_name = "stadiumExpansionCost")]
pub fn stadium_expansion_cost(capacity: String) -> napi::Result<String> {
    run(move || {
        let capacity = crate::js::from_json(&capacity)?;
        let out = port::stadium_expansion_cost(capacity)?;
        crate::js::to_json(&out)
    })
}

/// `stadiumExpansionSeats`.
#[napi(js_name = "stadiumExpansionSeats")]
pub fn stadium_expansion_seats(capacity: String) -> napi::Result<String> {
    run(move || {
        let capacity = crate::js::from_json(&capacity)?;
        let out = port::stadium_expansion_seats(capacity)?;
        crate::js::to_json(&out)
    })
}

/// `boardConfidenceDelta`.
#[napi(js_name = "boardConfidenceDelta")]
pub fn board_confidence_delta(
    result: String,
    position: String,
    tier: String,
) -> napi::Result<String> {
    run(move || {
        let result = crate::js::from_json(&result)?;
        let position = crate::js::from_json(&position)?;
        let tier = crate::js::from_json(&tier)?;
        let out = port::board_confidence_delta(result, position, tier)?;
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

static S_COMPUTE_WEEKLY_FINANCES_0: wire::Schema = wire::Schema::Dyn;
static S_COMPUTE_WEEKLY_FINANCES_1: wire::Schema = wire::Schema::Dyn;
static S_COMPUTE_WEEKLY_FINANCES_OUT: wire::Schema = wire::Schema::Dyn;

/// `computeWeeklyFinances` over the binary wire.
#[napi(js_name = "computeWeeklyFinancesWire")]
pub fn compute_weekly_finances_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_COMPUTE_WEEKLY_FINANCES_0)?;
        let world: serde_json::Value = wire::read_value(r, &S_COMPUTE_WEEKLY_FINANCES_1)?;
        let options: Option<serde_json::Value> = wire::read_dyn_opt(r)?;
        let out = &port::compute_weekly_finances(club, world, options)?;
        wire::write_value(w, out, &S_COMPUTE_WEEKLY_FINANCES_OUT)?;
        Ok(())
    })
}

static S_SETTLE_BALANCE_0: wire::Schema = wire::Schema::Dyn;
static S_SETTLE_BALANCE_1: wire::Schema = wire::Schema::Dyn;
static S_SETTLE_BALANCE_OUT: wire::Schema = wire::Schema::Dyn;

/// `settleBalance` over the binary wire.
#[napi(js_name = "settleBalanceWire")]
pub fn settle_balance_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_SETTLE_BALANCE_0)?;
        let net: serde_json::Value = wire::read_value(r, &S_SETTLE_BALANCE_1)?;
        let out = &port::settle_balance(club, net)?;
        wire::write_value(w, out, &S_SETTLE_BALANCE_OUT)?;
        Ok(())
    })
}

static S_GENERATE_SPONSOR_OFFERS_0: wire::Schema = wire::Schema::Dyn;
static S_GENERATE_SPONSOR_OFFERS_OUT: wire::Schema = wire::Schema::Dyn;

/// `generateSponsorOffers` over the binary wire.
#[napi(js_name = "generateSponsorOffersWire")]
pub fn generate_sponsor_offers_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_GENERATE_SPONSOR_OFFERS_0)?;
        let out = &port::generate_sponsor_offers(club)?;
        wire::write_value(w, out, &S_GENERATE_SPONSOR_OFFERS_OUT)?;
        Ok(())
    })
}

static S_STADIUM_EXPANSION_COST_0: wire::Schema = wire::Schema::Dyn;
static S_STADIUM_EXPANSION_COST_OUT: wire::Schema = wire::Schema::Dyn;

/// `stadiumExpansionCost` over the binary wire.
#[napi(js_name = "stadiumExpansionCostWire")]
pub fn stadium_expansion_cost_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let capacity: serde_json::Value = wire::read_value(r, &S_STADIUM_EXPANSION_COST_0)?;
        let out = &port::stadium_expansion_cost(capacity)?;
        wire::write_value(w, out, &S_STADIUM_EXPANSION_COST_OUT)?;
        Ok(())
    })
}

static S_STADIUM_EXPANSION_SEATS_0: wire::Schema = wire::Schema::Dyn;
static S_STADIUM_EXPANSION_SEATS_OUT: wire::Schema = wire::Schema::Dyn;

/// `stadiumExpansionSeats` over the binary wire.
#[napi(js_name = "stadiumExpansionSeatsWire")]
pub fn stadium_expansion_seats_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let capacity: serde_json::Value = wire::read_value(r, &S_STADIUM_EXPANSION_SEATS_0)?;
        let out = &port::stadium_expansion_seats(capacity)?;
        wire::write_value(w, out, &S_STADIUM_EXPANSION_SEATS_OUT)?;
        Ok(())
    })
}

static S_BOARD_CONFIDENCE_DELTA_0: wire::Schema = wire::Schema::Dyn;
static S_BOARD_CONFIDENCE_DELTA_1: wire::Schema = wire::Schema::Dyn;
static S_BOARD_CONFIDENCE_DELTA_2: wire::Schema = wire::Schema::Dyn;
static S_BOARD_CONFIDENCE_DELTA_OUT: wire::Schema = wire::Schema::Dyn;

/// `boardConfidenceDelta` over the binary wire.
#[napi(js_name = "boardConfidenceDeltaWire")]
pub fn board_confidence_delta_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let result: serde_json::Value = wire::read_value(r, &S_BOARD_CONFIDENCE_DELTA_0)?;
        let position: serde_json::Value = wire::read_value(r, &S_BOARD_CONFIDENCE_DELTA_1)?;
        let tier: serde_json::Value = wire::read_value(r, &S_BOARD_CONFIDENCE_DELTA_2)?;
        let out = &port::board_confidence_delta(result, position, tier)?;
        wire::write_value(w, out, &S_BOARD_CONFIDENCE_DELTA_OUT)?;
        Ok(())
    })
}
