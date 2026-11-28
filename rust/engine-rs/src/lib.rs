//! JS bindings for `src/logic/engine.js`: generated from the signatures in `port.rs` by rust-anything.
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

/// `difficultyConfig`.
#[napi(js_name = "difficultyConfig")]
pub fn difficulty_config(world: String) -> napi::Result<String> {
    run(move || {
        let world = crate::js::from_json(&world)?;
        let out = port::difficulty_config(world)?;
        crate::js::to_json(&out)
    })
}

/// `createWorld`.
#[napi(js_name = "createWorld")]
pub fn create_world(club_name: String, arg1: String) -> napi::Result<String> {
    run(move || {
        let club_name = crate::js::from_json(&club_name)?;
        let arg1 = crate::js::from_json(&arg1)?;
        let out = port::create_world(club_name, arg1)?;
        crate::js::to_json(&out)
    })
}

/// `migrateGameState`.
#[napi(js_name = "migrateGameState")]
pub fn migrate_game_state(club: String, world: String, save_data: String) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let world = crate::js::from_json(&world)?;
        let save_data = crate::js::from_json(&save_data)?;
        let out = port::migrate_game_state(club, world, save_data)?;
        crate::js::to_json(&out)
    })
}

/// `resolveRestrictedModeDecisions`.
#[napi(js_name = "resolveRestrictedModeDecisions")]
pub fn resolve_restricted_mode_decisions(
    club: String,
    world: String,
    season: String,
) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let world = crate::js::from_json(&world)?;
        let season = crate::js::from_json(&season)?;
        let out = port::resolve_restricted_mode_decisions(club, world, season)?;
        crate::js::to_json(&out)
    })
}

/// `processWeeklyTick`.
#[napi(js_name = "processWeeklyTick")]
pub fn process_weekly_tick(arg0: String) -> napi::Result<String> {
    run(move || {
        let arg0 = crate::js::from_json(&arg0)?;
        let out = port::process_weekly_tick(arg0)?;
        crate::js::to_json(&out)
    })
}

/// `processSeasonEnd`.
#[napi(js_name = "processSeasonEnd")]
pub fn process_season_end(arg0: String) -> napi::Result<String> {
    run(move || {
        let arg0 = crate::js::from_json(&arg0)?;
        let out = port::process_season_end(arg0)?;
        crate::js::to_json(&out)
    })
}

/// `applyInboxAction`.
#[napi(js_name = "applyInboxAction")]
pub fn apply_inbox_action(
    club: String,
    world: String,
    item: String,
    action_id: String,
) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let world = crate::js::from_json(&world)?;
        let item = crate::js::from_json(&item)?;
        let action_id = crate::js::from_json(&action_id)?;
        let out = port::apply_inbox_action(club, world, item, action_id)?;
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

static S_DIFFICULTY_CONFIG_0: wire::Schema = wire::Schema::Dyn;
static S_DIFFICULTY_CONFIG_OUT: wire::Schema = wire::Schema::Dyn;

/// `difficultyConfig` over the binary wire.
#[napi(js_name = "difficultyConfigWire")]
pub fn difficulty_config_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let world: serde_json::Value = wire::read_value(r, &S_DIFFICULTY_CONFIG_0)?;
        let out = &port::difficulty_config(world)?;
        wire::write_value(w, out, &S_DIFFICULTY_CONFIG_OUT)?;
        Ok(())
    })
}

static S_CREATE_WORLD_0: wire::Schema = wire::Schema::Dyn;
static S_CREATE_WORLD_OUT: wire::Schema = wire::Schema::Dyn;

/// `createWorld` over the binary wire.
#[napi(js_name = "createWorldWire")]
pub fn create_world_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club_name: serde_json::Value = wire::read_value(r, &S_CREATE_WORLD_0)?;
        let arg1: Option<serde_json::Value> = wire::read_dyn_opt(r)?;
        let out = &port::create_world(club_name, arg1)?;
        wire::write_value(w, out, &S_CREATE_WORLD_OUT)?;
        Ok(())
    })
}

static S_MIGRATE_GAME_STATE_0: wire::Schema = wire::Schema::Dyn;
static S_MIGRATE_GAME_STATE_1: wire::Schema = wire::Schema::Dyn;
static S_MIGRATE_GAME_STATE_OUT: wire::Schema = wire::Schema::Dyn;

/// `migrateGameState` over the binary wire.
#[napi(js_name = "migrateGameStateWire")]
pub fn migrate_game_state_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_MIGRATE_GAME_STATE_0)?;
        let world: serde_json::Value = wire::read_value(r, &S_MIGRATE_GAME_STATE_1)?;
        let save_data: Option<serde_json::Value> = wire::read_dyn_opt(r)?;
        let out = &port::migrate_game_state(club, world, save_data)?;
        wire::write_value(w, out, &S_MIGRATE_GAME_STATE_OUT)?;
        Ok(())
    })
}

static S_RESOLVE_RESTRICTED_MODE_DECISIONS_0: wire::Schema = wire::Schema::Dyn;
static S_RESOLVE_RESTRICTED_MODE_DECISIONS_1: wire::Schema = wire::Schema::Dyn;
static S_RESOLVE_RESTRICTED_MODE_DECISIONS_2: wire::Schema = wire::Schema::Dyn;
static S_RESOLVE_RESTRICTED_MODE_DECISIONS_OUT: wire::Schema = wire::Schema::Dyn;

/// `resolveRestrictedModeDecisions` over the binary wire.
#[napi(js_name = "resolveRestrictedModeDecisionsWire")]
pub fn resolve_restricted_mode_decisions_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_RESOLVE_RESTRICTED_MODE_DECISIONS_0)?;
        let world: serde_json::Value = wire::read_value(r, &S_RESOLVE_RESTRICTED_MODE_DECISIONS_1)?;
        let season: serde_json::Value =
            wire::read_value(r, &S_RESOLVE_RESTRICTED_MODE_DECISIONS_2)?;
        let out = &port::resolve_restricted_mode_decisions(club, world, season)?;
        wire::write_value(w, out, &S_RESOLVE_RESTRICTED_MODE_DECISIONS_OUT)?;
        Ok(())
    })
}

static S_PROCESS_WEEKLY_TICK_0: wire::Schema = wire::Schema::Dyn;
static S_PROCESS_WEEKLY_TICK_OUT: wire::Schema = wire::Schema::Dyn;

/// `processWeeklyTick` over the binary wire.
#[napi(js_name = "processWeeklyTickWire")]
pub fn process_weekly_tick_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let arg0: serde_json::Value = wire::read_value(r, &S_PROCESS_WEEKLY_TICK_0)?;
        let out = &port::process_weekly_tick(arg0)?;
        wire::write_value(w, out, &S_PROCESS_WEEKLY_TICK_OUT)?;
        Ok(())
    })
}

static S_PROCESS_SEASON_END_0: wire::Schema = wire::Schema::Dyn;
static S_PROCESS_SEASON_END_OUT: wire::Schema = wire::Schema::Dyn;

/// `processSeasonEnd` over the binary wire.
#[napi(js_name = "processSeasonEndWire")]
pub fn process_season_end_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let arg0: serde_json::Value = wire::read_value(r, &S_PROCESS_SEASON_END_0)?;
        let out = &port::process_season_end(arg0)?;
        wire::write_value(w, out, &S_PROCESS_SEASON_END_OUT)?;
        Ok(())
    })
}

static S_APPLY_INBOX_ACTION_0: wire::Schema = wire::Schema::Dyn;
static S_APPLY_INBOX_ACTION_1: wire::Schema = wire::Schema::Dyn;
static S_APPLY_INBOX_ACTION_2: wire::Schema = wire::Schema::Dyn;
static S_APPLY_INBOX_ACTION_3: wire::Schema = wire::Schema::Dyn;
static S_APPLY_INBOX_ACTION_OUT: wire::Schema = wire::Schema::Dyn;

/// `applyInboxAction` over the binary wire.
#[napi(js_name = "applyInboxActionWire")]
pub fn apply_inbox_action_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_APPLY_INBOX_ACTION_0)?;
        let world: serde_json::Value = wire::read_value(r, &S_APPLY_INBOX_ACTION_1)?;
        let item: serde_json::Value = wire::read_value(r, &S_APPLY_INBOX_ACTION_2)?;
        let action_id: serde_json::Value = wire::read_value(r, &S_APPLY_INBOX_ACTION_3)?;
        let out = &port::apply_inbox_action(club, world, item, action_id)?;
        wire::write_value(w, out, &S_APPLY_INBOX_ACTION_OUT)?;
        Ok(())
    })
}
