//! JS bindings for `src/logic/promises.js`: generated from the signatures in `port.rs` by rust-anything.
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

/// `promiseLabel`.
#[napi(js_name = "promiseLabel")]
pub fn promise_label(r#type: String) -> napi::Result<String> {
    run(move || {
        let r#type = crate::js::from_json(&r#type)?;
        let out = port::promise_label(r#type)?;
        crate::js::to_json(&out)
    })
}

/// `normalizePromise`.
#[napi(js_name = "normalizePromise")]
pub fn normalize_promise(promise: String, arg1: String) -> napi::Result<String> {
    run(move || {
        let promise = crate::js::from_json(&promise)?;
        let arg1 = crate::js::from_json(&arg1)?;
        let out = port::normalize_promise(promise, arg1)?;
        crate::js::to_json(&out)
    })
}

/// `createPromise`.
#[napi(js_name = "createPromise")]
pub fn create_promise(r#type: String, arg1: String) -> napi::Result<String> {
    run(move || {
        let r#type = crate::js::from_json(&r#type)?;
        let arg1 = crate::js::from_json(&arg1)?;
        let out = port::create_promise(r#type, arg1)?;
        crate::js::to_json(&out)
    })
}

/// `resolvePromises`.
#[napi(js_name = "resolvePromises")]
pub fn resolve_promises(arg0: String) -> napi::Result<String> {
    run(move || {
        let arg0 = crate::js::from_json(&arg0)?;
        let out = port::resolve_promises(arg0)?;
        crate::js::to_json(&out)
    })
}

/// `activePromises`.
#[napi(js_name = "activePromises")]
pub fn active_promises(player: String) -> napi::Result<String> {
    run(move || {
        let player = crate::js::from_json(&player)?;
        let out = port::active_promises(player)?;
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

static S_PROMISE_LABEL_0: wire::Schema = wire::Schema::Dyn;
static S_PROMISE_LABEL_OUT: wire::Schema = wire::Schema::Dyn;

/// `promiseLabel` over the binary wire.
#[napi(js_name = "promiseLabelWire")]
pub fn promise_label_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let r#type: serde_json::Value = wire::read_value(r, &S_PROMISE_LABEL_0)?;
        let out = &port::promise_label(r#type)?;
        wire::write_value(w, out, &S_PROMISE_LABEL_OUT)?;
        Ok(())
    })
}

static S_NORMALIZE_PROMISE_0: wire::Schema = wire::Schema::Dyn;
static S_NORMALIZE_PROMISE_OUT: wire::Schema = wire::Schema::Dyn;

/// `normalizePromise` over the binary wire.
#[napi(js_name = "normalizePromiseWire")]
pub fn normalize_promise_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let promise: serde_json::Value = wire::read_value(r, &S_NORMALIZE_PROMISE_0)?;
        let arg1: Option<serde_json::Value> = wire::read_dyn_opt(r)?;
        let out = &port::normalize_promise(promise, arg1)?;
        wire::write_value(w, out, &S_NORMALIZE_PROMISE_OUT)?;
        Ok(())
    })
}

static S_CREATE_PROMISE_0: wire::Schema = wire::Schema::Dyn;
static S_CREATE_PROMISE_OUT: wire::Schema = wire::Schema::Dyn;

/// `createPromise` over the binary wire.
#[napi(js_name = "createPromiseWire")]
pub fn create_promise_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let r#type: serde_json::Value = wire::read_value(r, &S_CREATE_PROMISE_0)?;
        let arg1: Option<serde_json::Value> = wire::read_dyn_opt(r)?;
        let out = &port::create_promise(r#type, arg1)?;
        wire::write_value(w, out, &S_CREATE_PROMISE_OUT)?;
        Ok(())
    })
}

static S_RESOLVE_PROMISES_0: wire::Schema = wire::Schema::Dyn;
static S_RESOLVE_PROMISES_OUT: wire::Schema = wire::Schema::Dyn;

/// `resolvePromises` over the binary wire.
#[napi(js_name = "resolvePromisesWire")]
pub fn resolve_promises_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let arg0: serde_json::Value = wire::read_value(r, &S_RESOLVE_PROMISES_0)?;
        let out = &port::resolve_promises(arg0)?;
        wire::write_value(w, out, &S_RESOLVE_PROMISES_OUT)?;
        Ok(())
    })
}

static S_ACTIVE_PROMISES_0: wire::Schema = wire::Schema::Dyn;
static S_ACTIVE_PROMISES_OUT: wire::Schema = wire::Schema::Dyn;

/// `activePromises` over the binary wire.
#[napi(js_name = "activePromisesWire")]
pub fn active_promises_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let player: serde_json::Value = wire::read_value(r, &S_ACTIVE_PROMISES_0)?;
        let out = &port::active_promises(player)?;
        wire::write_value(w, out, &S_ACTIVE_PROMISES_OUT)?;
        Ok(())
    })
}
