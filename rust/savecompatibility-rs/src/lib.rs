//! JS bindings for `src/logic/saveCompatibility.js`: generated from the signatures in `port.rs` by rust-anything.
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

/// `derivePlayerIdCounter`.
#[napi(js_name = "derivePlayerIdCounter")]
pub fn derive_player_id_counter(save_data: String) -> napi::Result<String> {
    run(move || {
        let save_data = crate::js::from_json(&save_data)?;
        let out = port::derive_player_id_counter(save_data)?;
        crate::js::to_json(&out)
    })
}

/// `migrateSaveData`.
#[napi(js_name = "migrateSaveData")]
pub fn migrate_save_data(raw_data: String) -> napi::Result<String> {
    run(move || {
        let raw_data = crate::js::from_json(&raw_data)?;
        let out = port::migrate_save_data(raw_data)?;
        crate::js::to_json(&out)
    })
}

/// `validateImportedSave`.
#[napi(js_name = "validateImportedSave")]
pub fn validate_imported_save(parsed: String) -> napi::Result<String> {
    run(move || {
        let parsed = crate::js::from_json(&parsed)?;
        let out = port::validate_imported_save(parsed)?;
        crate::js::to_json(&out)
    })
}

/// `renamePlayerClub`.
#[napi(js_name = "renamePlayerClub")]
pub fn rename_player_club(
    club: String,
    world: String,
    schedule: String,
    requested_name: String,
) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let world = crate::js::from_json(&world)?;
        let schedule = crate::js::from_json(&schedule)?;
        let requested_name = crate::js::from_json(&requested_name)?;
        let out = port::rename_player_club(club, world, schedule, requested_name)?;
        crate::js::to_json(&out)
    })
}

/// `isPlayerFixtureTeam`.
#[napi(js_name = "isPlayerFixtureTeam")]
pub fn is_player_fixture_team(r#match: String, side: String, club: String) -> napi::Result<String> {
    run(move || {
        let r#match = crate::js::from_json(&r#match)?;
        let side = crate::js::from_json(&side)?;
        let club = crate::js::from_json(&club)?;
        let out = port::is_player_fixture_team(r#match, side, club)?;
        crate::js::to_json(&out)
    })
}

/// `comparablePlayers`.
#[napi(js_name = "comparablePlayers")]
pub fn comparable_players(arg0: String) -> napi::Result<String> {
    run(move || {
        let arg0 = crate::js::from_json(&arg0)?;
        let out = port::comparable_players(arg0)?;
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

static S_DERIVE_PLAYER_ID_COUNTER_0: wire::Schema = wire::Schema::Dyn;
static S_DERIVE_PLAYER_ID_COUNTER_OUT: wire::Schema = wire::Schema::Dyn;

/// `derivePlayerIdCounter` over the binary wire.
#[napi(js_name = "derivePlayerIdCounterWire")]
pub fn derive_player_id_counter_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let save_data: serde_json::Value = wire::read_value(r, &S_DERIVE_PLAYER_ID_COUNTER_0)?;
        let out = &port::derive_player_id_counter(save_data)?;
        wire::write_value(w, out, &S_DERIVE_PLAYER_ID_COUNTER_OUT)?;
        Ok(())
    })
}

static S_MIGRATE_SAVE_DATA_0: wire::Schema = wire::Schema::Dyn;
static S_MIGRATE_SAVE_DATA_OUT: wire::Schema = wire::Schema::Dyn;

/// `migrateSaveData` over the binary wire.
#[napi(js_name = "migrateSaveDataWire")]
pub fn migrate_save_data_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let raw_data: serde_json::Value = wire::read_value(r, &S_MIGRATE_SAVE_DATA_0)?;
        let out = &port::migrate_save_data(raw_data)?;
        wire::write_value(w, out, &S_MIGRATE_SAVE_DATA_OUT)?;
        Ok(())
    })
}

static S_VALIDATE_IMPORTED_SAVE_0: wire::Schema = wire::Schema::Dyn;
static S_VALIDATE_IMPORTED_SAVE_OUT: wire::Schema = wire::Schema::Dyn;

/// `validateImportedSave` over the binary wire.
#[napi(js_name = "validateImportedSaveWire")]
pub fn validate_imported_save_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let parsed: serde_json::Value = wire::read_value(r, &S_VALIDATE_IMPORTED_SAVE_0)?;
        let out = &port::validate_imported_save(parsed)?;
        wire::write_value(w, out, &S_VALIDATE_IMPORTED_SAVE_OUT)?;
        Ok(())
    })
}

static S_RENAME_PLAYER_CLUB_0: wire::Schema = wire::Schema::Dyn;
static S_RENAME_PLAYER_CLUB_1: wire::Schema = wire::Schema::Dyn;
static S_RENAME_PLAYER_CLUB_2: wire::Schema = wire::Schema::Dyn;
static S_RENAME_PLAYER_CLUB_3: wire::Schema = wire::Schema::Dyn;
static S_RENAME_PLAYER_CLUB_OUT: wire::Schema = wire::Schema::Dyn;

/// `renamePlayerClub` over the binary wire.
#[napi(js_name = "renamePlayerClubWire")]
pub fn rename_player_club_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_RENAME_PLAYER_CLUB_0)?;
        let world: serde_json::Value = wire::read_value(r, &S_RENAME_PLAYER_CLUB_1)?;
        let schedule: serde_json::Value = wire::read_value(r, &S_RENAME_PLAYER_CLUB_2)?;
        let requested_name: serde_json::Value = wire::read_value(r, &S_RENAME_PLAYER_CLUB_3)?;
        let out = &port::rename_player_club(club, world, schedule, requested_name)?;
        wire::write_value(w, out, &S_RENAME_PLAYER_CLUB_OUT)?;
        Ok(())
    })
}

static S_IS_PLAYER_FIXTURE_TEAM_0: wire::Schema = wire::Schema::Dyn;
static S_IS_PLAYER_FIXTURE_TEAM_1: wire::Schema = wire::Schema::Dyn;
static S_IS_PLAYER_FIXTURE_TEAM_2: wire::Schema = wire::Schema::Dyn;
static S_IS_PLAYER_FIXTURE_TEAM_OUT: wire::Schema = wire::Schema::Dyn;

/// `isPlayerFixtureTeam` over the binary wire.
#[napi(js_name = "isPlayerFixtureTeamWire")]
pub fn is_player_fixture_team_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let r#match: serde_json::Value = wire::read_value(r, &S_IS_PLAYER_FIXTURE_TEAM_0)?;
        let side: serde_json::Value = wire::read_value(r, &S_IS_PLAYER_FIXTURE_TEAM_1)?;
        let club: serde_json::Value = wire::read_value(r, &S_IS_PLAYER_FIXTURE_TEAM_2)?;
        let out = &port::is_player_fixture_team(r#match, side, club)?;
        wire::write_value(w, out, &S_IS_PLAYER_FIXTURE_TEAM_OUT)?;
        Ok(())
    })
}

static S_COMPARABLE_PLAYERS_0: wire::Schema = wire::Schema::Dyn;
static S_COMPARABLE_PLAYERS_OUT: wire::Schema = wire::Schema::Dyn;

/// `comparablePlayers` over the binary wire.
#[napi(js_name = "comparablePlayersWire")]
pub fn comparable_players_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let arg0: serde_json::Value = wire::read_value(r, &S_COMPARABLE_PLAYERS_0)?;
        let out = &port::comparable_players(arg0)?;
        wire::write_value(w, out, &S_COMPARABLE_PLAYERS_OUT)?;
        Ok(())
    })
}
