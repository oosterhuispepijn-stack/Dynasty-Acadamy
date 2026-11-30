//! JS bindings for `src/logic/lineup.js`: generated from the signatures in `port.rs` by rust-anything.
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

/// `lineupSize`.
#[napi(js_name = "lineupSize")]
pub fn lineup_size(formation_id: String) -> napi::Result<String> {
    run(move || {
        let formation_id = crate::js::from_json(&formation_id)?;
        let out = port::lineup_size(formation_id)?;
        crate::js::to_json(&out)
    })
}

/// `roleForSlotIndex`.
#[napi(js_name = "roleForSlotIndex")]
pub fn role_for_slot_index(formation_id: String, index: String) -> napi::Result<String> {
    run(move || {
        let formation_id = crate::js::from_json(&formation_id)?;
        let index = crate::js::from_json(&index)?;
        let out = port::role_for_slot_index(formation_id, index)?;
        crate::js::to_json(&out)
    })
}

/// `buildAutoLineup`.
#[napi(js_name = "buildAutoLineup")]
pub fn build_auto_lineup(squad: String, formation_id: String) -> napi::Result<String> {
    run(move || {
        let squad = crate::js::from_json(&squad)?;
        let formation_id = crate::js::from_json(&formation_id)?;
        let out = port::build_auto_lineup(squad, formation_id)?;
        crate::js::to_json(&out)
    })
}

/// `remapLineupForFormation`.
#[napi(js_name = "remapLineupForFormation")]
pub fn remap_lineup_for_formation(
    prev_lineup_ids: String,
    prev_formation_id: String,
    new_formation_id: String,
    squad: String,
) -> napi::Result<String> {
    run(move || {
        let prev_lineup_ids = crate::js::from_json(&prev_lineup_ids)?;
        let prev_formation_id = crate::js::from_json(&prev_formation_id)?;
        let new_formation_id = crate::js::from_json(&new_formation_id)?;
        let squad = crate::js::from_json(&squad)?;
        let out = port::remap_lineup_for_formation(
            prev_lineup_ids,
            prev_formation_id,
            new_formation_id,
            squad,
        )?;
        crate::js::to_json(&out)
    })
}

/// `assignSlot`.
#[napi(js_name = "assignSlot")]
pub fn assign_slot(
    lineup_ids: String,
    slot_index: String,
    player_id: String,
) -> napi::Result<String> {
    run(move || {
        let lineup_ids = crate::js::from_json(&lineup_ids)?;
        let slot_index = crate::js::from_json(&slot_index)?;
        let player_id = crate::js::from_json(&player_id)?;
        let out = port::assign_slot(lineup_ids, slot_index, player_id)?;
        crate::js::to_json(&out)
    })
}

/// `clearSlot`.
#[napi(js_name = "clearSlot")]
pub fn clear_slot(lineup_ids: String, slot_index: String) -> napi::Result<String> {
    run(move || {
        let lineup_ids = crate::js::from_json(&lineup_ids)?;
        let slot_index = crate::js::from_json(&slot_index)?;
        let out = port::clear_slot(lineup_ids, slot_index)?;
        crate::js::to_json(&out)
    })
}

/// `resolveLineupEntries`.
#[napi(js_name = "resolveLineupEntries")]
pub fn resolve_lineup_entries(
    squad: String,
    formation_id: String,
    lineup_ids: String,
) -> napi::Result<String> {
    run(move || {
        let squad = crate::js::from_json(&squad)?;
        let formation_id = crate::js::from_json(&formation_id)?;
        let lineup_ids = crate::js::from_json(&lineup_ids)?;
        let out = port::resolve_lineup_entries(squad, formation_id, lineup_ids)?;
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

static S_LINEUP_SIZE_0: wire::Schema = wire::Schema::Dyn;
static S_LINEUP_SIZE_OUT: wire::Schema = wire::Schema::Dyn;

/// `lineupSize` over the binary wire.
#[napi(js_name = "lineupSizeWire")]
pub fn lineup_size_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let formation_id: serde_json::Value = wire::read_value(r, &S_LINEUP_SIZE_0)?;
        let out = &port::lineup_size(formation_id)?;
        wire::write_value(w, out, &S_LINEUP_SIZE_OUT)?;
        Ok(())
    })
}

static S_ROLE_FOR_SLOT_INDEX_0: wire::Schema = wire::Schema::Dyn;
static S_ROLE_FOR_SLOT_INDEX_1: wire::Schema = wire::Schema::Dyn;
static S_ROLE_FOR_SLOT_INDEX_OUT: wire::Schema = wire::Schema::Dyn;

/// `roleForSlotIndex` over the binary wire.
#[napi(js_name = "roleForSlotIndexWire")]
pub fn role_for_slot_index_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let formation_id: serde_json::Value = wire::read_value(r, &S_ROLE_FOR_SLOT_INDEX_0)?;
        let index: serde_json::Value = wire::read_value(r, &S_ROLE_FOR_SLOT_INDEX_1)?;
        let out = &port::role_for_slot_index(formation_id, index)?;
        wire::write_value(w, out, &S_ROLE_FOR_SLOT_INDEX_OUT)?;
        Ok(())
    })
}

static S_BUILD_AUTO_LINEUP_0: wire::Schema = wire::Schema::Dyn;
static S_BUILD_AUTO_LINEUP_1: wire::Schema = wire::Schema::Dyn;
static S_BUILD_AUTO_LINEUP_OUT: wire::Schema = wire::Schema::Dyn;

/// `buildAutoLineup` over the binary wire.
#[napi(js_name = "buildAutoLineupWire")]
pub fn build_auto_lineup_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let squad: serde_json::Value = wire::read_value(r, &S_BUILD_AUTO_LINEUP_0)?;
        let formation_id: serde_json::Value = wire::read_value(r, &S_BUILD_AUTO_LINEUP_1)?;
        let out = &port::build_auto_lineup(squad, formation_id)?;
        wire::write_value(w, out, &S_BUILD_AUTO_LINEUP_OUT)?;
        Ok(())
    })
}

static S_REMAP_LINEUP_FOR_FORMATION_0: wire::Schema = wire::Schema::Dyn;
static S_REMAP_LINEUP_FOR_FORMATION_1: wire::Schema = wire::Schema::Dyn;
static S_REMAP_LINEUP_FOR_FORMATION_2: wire::Schema = wire::Schema::Dyn;
static S_REMAP_LINEUP_FOR_FORMATION_3: wire::Schema = wire::Schema::Dyn;
static S_REMAP_LINEUP_FOR_FORMATION_OUT: wire::Schema = wire::Schema::Dyn;

/// `remapLineupForFormation` over the binary wire.
#[napi(js_name = "remapLineupForFormationWire")]
pub fn remap_lineup_for_formation_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let prev_lineup_ids: serde_json::Value =
            wire::read_value(r, &S_REMAP_LINEUP_FOR_FORMATION_0)?;
        let prev_formation_id: serde_json::Value =
            wire::read_value(r, &S_REMAP_LINEUP_FOR_FORMATION_1)?;
        let new_formation_id: serde_json::Value =
            wire::read_value(r, &S_REMAP_LINEUP_FOR_FORMATION_2)?;
        let squad: serde_json::Value = wire::read_value(r, &S_REMAP_LINEUP_FOR_FORMATION_3)?;
        let out = &port::remap_lineup_for_formation(
            prev_lineup_ids,
            prev_formation_id,
            new_formation_id,
            squad,
        )?;
        wire::write_value(w, out, &S_REMAP_LINEUP_FOR_FORMATION_OUT)?;
        Ok(())
    })
}

static S_ASSIGN_SLOT_0: wire::Schema = wire::Schema::Dyn;
static S_ASSIGN_SLOT_1: wire::Schema = wire::Schema::Dyn;
static S_ASSIGN_SLOT_2: wire::Schema = wire::Schema::Dyn;
static S_ASSIGN_SLOT_OUT: wire::Schema = wire::Schema::Dyn;

/// `assignSlot` over the binary wire.
#[napi(js_name = "assignSlotWire")]
pub fn assign_slot_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let lineup_ids: serde_json::Value = wire::read_value(r, &S_ASSIGN_SLOT_0)?;
        let slot_index: serde_json::Value = wire::read_value(r, &S_ASSIGN_SLOT_1)?;
        let player_id: serde_json::Value = wire::read_value(r, &S_ASSIGN_SLOT_2)?;
        let out = &port::assign_slot(lineup_ids, slot_index, player_id)?;
        wire::write_value(w, out, &S_ASSIGN_SLOT_OUT)?;
        Ok(())
    })
}

static S_CLEAR_SLOT_0: wire::Schema = wire::Schema::Dyn;
static S_CLEAR_SLOT_1: wire::Schema = wire::Schema::Dyn;
static S_CLEAR_SLOT_OUT: wire::Schema = wire::Schema::Dyn;

/// `clearSlot` over the binary wire.
#[napi(js_name = "clearSlotWire")]
pub fn clear_slot_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let lineup_ids: serde_json::Value = wire::read_value(r, &S_CLEAR_SLOT_0)?;
        let slot_index: serde_json::Value = wire::read_value(r, &S_CLEAR_SLOT_1)?;
        let out = &port::clear_slot(lineup_ids, slot_index)?;
        wire::write_value(w, out, &S_CLEAR_SLOT_OUT)?;
        Ok(())
    })
}

static S_RESOLVE_LINEUP_ENTRIES_0: wire::Schema = wire::Schema::Dyn;
static S_RESOLVE_LINEUP_ENTRIES_1: wire::Schema = wire::Schema::Dyn;
static S_RESOLVE_LINEUP_ENTRIES_2: wire::Schema = wire::Schema::Dyn;
static S_RESOLVE_LINEUP_ENTRIES_OUT: wire::Schema = wire::Schema::Dyn;

/// `resolveLineupEntries` over the binary wire.
#[napi(js_name = "resolveLineupEntriesWire")]
pub fn resolve_lineup_entries_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let squad: serde_json::Value = wire::read_value(r, &S_RESOLVE_LINEUP_ENTRIES_0)?;
        let formation_id: serde_json::Value = wire::read_value(r, &S_RESOLVE_LINEUP_ENTRIES_1)?;
        let lineup_ids: serde_json::Value = wire::read_value(r, &S_RESOLVE_LINEUP_ENTRIES_2)?;
        let out = &port::resolve_lineup_entries(squad, formation_id, lineup_ids)?;
        wire::write_value(w, out, &S_RESOLVE_LINEUP_ENTRIES_OUT)?;
        Ok(())
    })
}
