//! JS bindings for `src/logic/rng.js`: generated from the signatures in `port.rs` by rust-anything.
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

/// `setSeed`.
#[napi(js_name = "setSeed")]
pub fn set_seed(seed: String) -> napi::Result<()> {
    run(move || {
        let seed = crate::js::from_json(&seed)?;
        port::set_seed(seed)?;
        Ok(())
    })
}

/// `rand`.
#[napi(js_name = "rand")]
pub fn rand() -> napi::Result<f64> {
    run(move || {
        let out = port::rand()?;
        Ok(out)
    })
}

/// `randInt`.
#[napi(js_name = "randInt")]
pub fn rand_int(min: f64, max: f64) -> napi::Result<f64> {
    run(move || {
        let out = port::rand_int(min, max)?;
        Ok(out)
    })
}

/// `chance`.
#[napi(js_name = "chance")]
pub fn chance(probability: f64) -> napi::Result<bool> {
    run(move || {
        let out = port::chance(probability)?;
        Ok(out)
    })
}

/// `pick`.
#[napi(js_name = "pick")]
pub fn pick(list: String) -> napi::Result<String> {
    run(move || {
        let list = crate::js::from_json(&list)?;
        let out = port::pick(list)?;
        crate::js::to_json(&out)
    })
}

/// `pickWeighted`.
#[napi(js_name = "pickWeighted")]
pub fn pick_weighted(entries: String) -> napi::Result<String> {
    run(move || {
        let entries = crate::js::from_json(&entries)?;
        let out = port::pick_weighted(entries)?;
        crate::js::to_json(&out)
    })
}

/// `shuffle`.
#[napi(js_name = "shuffle")]
pub fn shuffle(list: String) -> napi::Result<String> {
    run(move || {
        let list = crate::js::from_json(&list)?;
        let out = port::shuffle(list)?;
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

static S_SET_SEED_0: wire::Schema = wire::Schema::Dyn;

/// `setSeed` over the binary wire.
#[napi(js_name = "setSeedWire")]
pub fn set_seed_wire() -> napi::Result<f64> {
    wire_io(|r, _w| {
        let seed: serde_json::Value = wire::read_value(r, &S_SET_SEED_0)?;
        let () = port::set_seed(seed)?;
        Ok(())
    })
}

/// `rand` over the binary wire.
#[napi(js_name = "randWire")]
pub fn rand_wire() -> napi::Result<f64> {
    wire_io(|_r, w| {
        let out = &port::rand()?;
        w.tag(4);
        w.f64(f64::from(*out));
        Ok(())
    })
}

/// `randInt` over the binary wire.
#[napi(js_name = "randIntWire")]
pub fn rand_int_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let min: f64 =
            serde_json::from_value(wire::read_dyn(r)?).map_err(|e| format!("TypeError: {e}"))?;
        let max: f64 =
            serde_json::from_value(wire::read_dyn(r)?).map_err(|e| format!("TypeError: {e}"))?;
        let out = &port::rand_int(min, max)?;
        w.tag(4);
        w.f64(f64::from(*out));
        Ok(())
    })
}

/// `chance` over the binary wire.
#[napi(js_name = "chanceWire")]
pub fn chance_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let probability: f64 =
            serde_json::from_value(wire::read_dyn(r)?).map_err(|e| format!("TypeError: {e}"))?;
        let out = &port::chance(probability)?;
        wire::write_dyn(w, &serde_json::to_value(out).map_err(|e| e.to_string())?);
        Ok(())
    })
}

static S_PICK_OUT: wire::Schema = wire::Schema::Dyn;

/// `pick` over the binary wire.
#[napi(js_name = "pickWire")]
pub fn pick_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let list: Vec<serde_json::Value> =
            serde_json::from_value(wire::read_dyn(r)?).map_err(|e| format!("TypeError: {e}"))?;
        let out = &port::pick(list)?;
        wire::write_value(w, out, &S_PICK_OUT)?;
        Ok(())
    })
}

static S_PICK_WEIGHTED_OUT: wire::Schema = wire::Schema::Dyn;

/// `pickWeighted` over the binary wire.
#[napi(js_name = "pickWeightedWire")]
pub fn pick_weighted_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let entries: Vec<serde_json::Value> =
            serde_json::from_value(wire::read_dyn(r)?).map_err(|e| format!("TypeError: {e}"))?;
        let out = &port::pick_weighted(entries)?;
        wire::write_value(w, out, &S_PICK_WEIGHTED_OUT)?;
        Ok(())
    })
}

/// `shuffle` over the binary wire.
#[napi(js_name = "shuffleWire")]
pub fn shuffle_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let list: Vec<serde_json::Value> =
            serde_json::from_value(wire::read_dyn(r)?).map_err(|e| format!("TypeError: {e}"))?;
        let out = &port::shuffle(list)?;
        wire::write_dyn(w, &serde_json::to_value(out).map_err(|e| e.to_string())?);
        Ok(())
    })
}
