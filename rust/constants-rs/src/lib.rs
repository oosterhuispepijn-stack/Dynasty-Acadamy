//! JS bindings for `src/logic/constants.js`: generated from the signatures in `port.rs` by rust-anything.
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

/// `gameDayFromDate`.
#[napi(js_name = "gameDayFromDate")]
pub fn game_day_from_date(date: String) -> napi::Result<String> {
    run(move || {
        let date = crate::js::from_json(&date)?;
        let out = port::game_day_from_date(date)?;
        crate::js::to_json(&out)
    })
}

/// `focusForDay`.
#[napi(js_name = "focusForDay")]
pub fn focus_for_day(day: String) -> napi::Result<String> {
    run(move || {
        let day = crate::js::from_json(&day)?;
        let out = port::focus_for_day(day)?;
        crate::js::to_json(&out)
    })
}

/// `maxDnaStrands`.
#[napi(js_name = "maxDnaStrands")]
pub fn max_dna_strands(academy_level: Option<f64>) -> napi::Result<String> {
    run(move || {
        let out = port::max_dna_strands(academy_level)?;
        crate::js::to_json(&out)
    })
}

/// `activeDnaTypes`.
#[napi(js_name = "activeDnaTypes")]
pub fn active_dna_types(dna: String, academy_level: Option<f64>) -> napi::Result<String> {
    run(move || {
        let dna = crate::js::from_json(&dna)?;
        let out = port::active_dna_types(dna, academy_level)?;
        crate::js::to_json(&out)
    })
}

/// `dnaDisplayName`.
#[napi(js_name = "dnaDisplayName")]
pub fn dna_display_name(dna: String, academy_level: Option<f64>) -> napi::Result<String> {
    run(move || {
        let dna = crate::js::from_json(&dna)?;
        let out = port::dna_display_name(dna, academy_level)?;
        crate::js::to_json(&out)
    })
}

/// `getAgeGroup`.
#[napi(js_name = "getAgeGroup")]
pub fn get_age_group(age: String) -> napi::Result<String> {
    run(move || {
        let age = crate::js::from_json(&age)?;
        let out = port::get_age_group(age)?;
        crate::js::to_json(&out)
    })
}

/// `ageGroupMinAge`.
#[napi(js_name = "ageGroupMinAge")]
pub fn age_group_min_age(group_id: String) -> napi::Result<String> {
    run(move || {
        let group_id = crate::js::from_json(&group_id)?;
        let out = port::age_group_min_age(group_id)?;
        crate::js::to_json(&out)
    })
}

/// `ageGroupMaxAge`.
#[napi(js_name = "ageGroupMaxAge")]
pub fn age_group_max_age(group_id: String) -> napi::Result<String> {
    run(move || {
        let group_id = crate::js::from_json(&group_id)?;
        let out = port::age_group_max_age(group_id)?;
        crate::js::to_json(&out)
    })
}

/// `defaultYouthTactics`.
#[napi(js_name = "defaultYouthTactics")]
pub fn default_youth_tactics() -> napi::Result<String> {
    run(move || {
        let out = port::default_youth_tactics()?;
        crate::js::to_json(&out)
    })
}

/// `defaultFacilities`.
#[napi(js_name = "defaultFacilities")]
pub fn default_facilities() -> napi::Result<String> {
    run(move || {
        let out = port::default_facilities()?;
        crate::js::to_json(&out)
    })
}

/// `defaultStadium`.
#[napi(js_name = "defaultStadium")]
pub fn default_stadium() -> napi::Result<String> {
    run(move || {
        let out = port::default_stadium()?;
        crate::js::to_json(&out)
    })
}

/// `isTransferWindowOpen`.
#[napi(js_name = "isTransferWindowOpen")]
pub fn is_transfer_window_open(week: String) -> napi::Result<String> {
    run(move || {
        let week = crate::js::from_json(&week)?;
        let out = port::is_transfer_window_open(week)?;
        crate::js::to_json(&out)
    })
}

/// `toTwentyScale`.
#[napi(js_name = "toTwentyScale")]
pub fn to_twenty_scale(value: String) -> napi::Result<String> {
    run(move || {
        let value = crate::js::from_json(&value)?;
        let out = port::to_twenty_scale(value)?;
        crate::js::to_json(&out)
    })
}

/// `toGrade`.
#[napi(js_name = "toGrade")]
pub fn to_grade(value: String) -> napi::Result<String> {
    run(move || {
        let value = crate::js::from_json(&value)?;
        let out = port::to_grade(value)?;
        crate::js::to_json(&out)
    })
}

/// `money`.
#[napi(js_name = "money")]
pub fn money(value: String) -> napi::Result<String> {
    run(move || {
        let value = crate::js::from_json(&value)?;
        let out = port::money(value)?;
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

static S_GAME_DAY_FROM_DATE_0: wire::Schema = wire::Schema::Dyn;
static S_GAME_DAY_FROM_DATE_OUT: wire::Schema = wire::Schema::Dyn;

/// `gameDayFromDate` over the binary wire.
#[napi(js_name = "gameDayFromDateWire")]
pub fn game_day_from_date_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let date: serde_json::Value = wire::read_value(r, &S_GAME_DAY_FROM_DATE_0)?;
        let out = &port::game_day_from_date(date)?;
        wire::write_value(w, out, &S_GAME_DAY_FROM_DATE_OUT)?;
        Ok(())
    })
}

static S_FOCUS_FOR_DAY_0: wire::Schema = wire::Schema::Dyn;
static S_FOCUS_FOR_DAY_OUT: wire::Schema = wire::Schema::Dyn;

/// `focusForDay` over the binary wire.
#[napi(js_name = "focusForDayWire")]
pub fn focus_for_day_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let day: serde_json::Value = wire::read_value(r, &S_FOCUS_FOR_DAY_0)?;
        let out = &port::focus_for_day(day)?;
        wire::write_value(w, out, &S_FOCUS_FOR_DAY_OUT)?;
        Ok(())
    })
}

static S_MAX_DNA_STRANDS_OUT: wire::Schema = wire::Schema::Dyn;

/// `maxDnaStrands` over the binary wire.
#[napi(js_name = "maxDnaStrandsWire")]
pub fn max_dna_strands_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let academy_level: Option<f64> = r.opt_js(|r| r.f64())?;
        let out = &port::max_dna_strands(academy_level)?;
        wire::write_value(w, out, &S_MAX_DNA_STRANDS_OUT)?;
        Ok(())
    })
}

static S_ACTIVE_DNA_TYPES_OUT: wire::Schema = wire::Schema::Dyn;

/// `activeDnaTypes` over the binary wire.
#[napi(js_name = "activeDnaTypesWire")]
pub fn active_dna_types_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let dna: Option<serde_json::Value> = wire::read_dyn_opt(r)?;
        let academy_level: Option<f64> = r.opt_js(|r| r.f64())?;
        let out = &port::active_dna_types(dna, academy_level)?;
        wire::write_value(w, out, &S_ACTIVE_DNA_TYPES_OUT)?;
        Ok(())
    })
}

static S_DNA_DISPLAY_NAME_OUT: wire::Schema = wire::Schema::Dyn;

/// `dnaDisplayName` over the binary wire.
#[napi(js_name = "dnaDisplayNameWire")]
pub fn dna_display_name_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let dna: Option<serde_json::Value> = wire::read_dyn_opt(r)?;
        let academy_level: Option<f64> = r.opt_js(|r| r.f64())?;
        let out = &port::dna_display_name(dna, academy_level)?;
        wire::write_value(w, out, &S_DNA_DISPLAY_NAME_OUT)?;
        Ok(())
    })
}

static S_GET_AGE_GROUP_0: wire::Schema = wire::Schema::Dyn;
static S_GET_AGE_GROUP_OUT: wire::Schema = wire::Schema::Dyn;

/// `getAgeGroup` over the binary wire.
#[napi(js_name = "getAgeGroupWire")]
pub fn get_age_group_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let age: serde_json::Value = wire::read_value(r, &S_GET_AGE_GROUP_0)?;
        let out = &port::get_age_group(age)?;
        wire::write_value(w, out, &S_GET_AGE_GROUP_OUT)?;
        Ok(())
    })
}

static S_AGE_GROUP_MIN_AGE_0: wire::Schema = wire::Schema::Dyn;
static S_AGE_GROUP_MIN_AGE_OUT: wire::Schema = wire::Schema::Dyn;

/// `ageGroupMinAge` over the binary wire.
#[napi(js_name = "ageGroupMinAgeWire")]
pub fn age_group_min_age_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let group_id: serde_json::Value = wire::read_value(r, &S_AGE_GROUP_MIN_AGE_0)?;
        let out = &port::age_group_min_age(group_id)?;
        wire::write_value(w, out, &S_AGE_GROUP_MIN_AGE_OUT)?;
        Ok(())
    })
}

static S_AGE_GROUP_MAX_AGE_0: wire::Schema = wire::Schema::Dyn;
static S_AGE_GROUP_MAX_AGE_OUT: wire::Schema = wire::Schema::Dyn;

/// `ageGroupMaxAge` over the binary wire.
#[napi(js_name = "ageGroupMaxAgeWire")]
pub fn age_group_max_age_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let group_id: serde_json::Value = wire::read_value(r, &S_AGE_GROUP_MAX_AGE_0)?;
        let out = &port::age_group_max_age(group_id)?;
        wire::write_value(w, out, &S_AGE_GROUP_MAX_AGE_OUT)?;
        Ok(())
    })
}

static S_DEFAULT_YOUTH_TACTICS_OUT: wire::Schema = wire::Schema::Dyn;

/// `defaultYouthTactics` over the binary wire.
#[napi(js_name = "defaultYouthTacticsWire")]
pub fn default_youth_tactics_wire() -> napi::Result<f64> {
    wire_io(|_r, w| {
        let out = &port::default_youth_tactics()?;
        wire::write_value(w, out, &S_DEFAULT_YOUTH_TACTICS_OUT)?;
        Ok(())
    })
}

static S_DEFAULT_FACILITIES_OUT: wire::Schema = wire::Schema::Dyn;

/// `defaultFacilities` over the binary wire.
#[napi(js_name = "defaultFacilitiesWire")]
pub fn default_facilities_wire() -> napi::Result<f64> {
    wire_io(|_r, w| {
        let out = &port::default_facilities()?;
        wire::write_value(w, out, &S_DEFAULT_FACILITIES_OUT)?;
        Ok(())
    })
}

static S_DEFAULT_STADIUM_OUT: wire::Schema = wire::Schema::Dyn;

/// `defaultStadium` over the binary wire.
#[napi(js_name = "defaultStadiumWire")]
pub fn default_stadium_wire() -> napi::Result<f64> {
    wire_io(|_r, w| {
        let out = &port::default_stadium()?;
        wire::write_value(w, out, &S_DEFAULT_STADIUM_OUT)?;
        Ok(())
    })
}

static S_IS_TRANSFER_WINDOW_OPEN_0: wire::Schema = wire::Schema::Dyn;
static S_IS_TRANSFER_WINDOW_OPEN_OUT: wire::Schema = wire::Schema::Dyn;

/// `isTransferWindowOpen` over the binary wire.
#[napi(js_name = "isTransferWindowOpenWire")]
pub fn is_transfer_window_open_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let week: serde_json::Value = wire::read_value(r, &S_IS_TRANSFER_WINDOW_OPEN_0)?;
        let out = &port::is_transfer_window_open(week)?;
        wire::write_value(w, out, &S_IS_TRANSFER_WINDOW_OPEN_OUT)?;
        Ok(())
    })
}

static S_TO_TWENTY_SCALE_0: wire::Schema = wire::Schema::Dyn;
static S_TO_TWENTY_SCALE_OUT: wire::Schema = wire::Schema::Dyn;

/// `toTwentyScale` over the binary wire.
#[napi(js_name = "toTwentyScaleWire")]
pub fn to_twenty_scale_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let value: serde_json::Value = wire::read_value(r, &S_TO_TWENTY_SCALE_0)?;
        let out = &port::to_twenty_scale(value)?;
        wire::write_value(w, out, &S_TO_TWENTY_SCALE_OUT)?;
        Ok(())
    })
}

static S_TO_GRADE_0: wire::Schema = wire::Schema::Dyn;
static S_TO_GRADE_OUT: wire::Schema = wire::Schema::Dyn;

/// `toGrade` over the binary wire.
#[napi(js_name = "toGradeWire")]
pub fn to_grade_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let value: serde_json::Value = wire::read_value(r, &S_TO_GRADE_0)?;
        let out = &port::to_grade(value)?;
        wire::write_value(w, out, &S_TO_GRADE_OUT)?;
        Ok(())
    })
}

static S_MONEY_0: wire::Schema = wire::Schema::Dyn;
static S_MONEY_OUT: wire::Schema = wire::Schema::Dyn;

/// `money` over the binary wire.
#[napi(js_name = "moneyWire")]
pub fn money_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let value: serde_json::Value = wire::read_value(r, &S_MONEY_0)?;
        let out = &port::money(value)?;
        wire::write_value(w, out, &S_MONEY_OUT)?;
        Ok(())
    })
}
