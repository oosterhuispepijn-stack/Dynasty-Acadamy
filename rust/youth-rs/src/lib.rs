//! JS bindings for `src/logic/youth.js`: generated from the signatures in `port.rs` by rust-anything.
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

/// `seasonRounds`.
#[napi(js_name = "seasonRounds")]
pub fn season_rounds(team_count: f64) -> napi::Result<f64> {
    run(move || {
        let out = port::season_rounds(team_count);
        Ok(out)
    })
}

/// `youthSeasonRounds`.
#[napi(js_name = "youthSeasonRounds")]
pub fn youth_season_rounds(team_count: String) -> napi::Result<String> {
    run(move || {
        let team_count = crate::js::from_json(&team_count)?;
        let out = port::youth_season_rounds(team_count)?;
        crate::js::to_json(&out)
    })
}

/// `splitAcademyByAgeGroup`.
#[napi(js_name = "splitAcademyByAgeGroup")]
pub fn split_academy_by_age_group(academy: String) -> napi::Result<String> {
    run(move || {
        let academy = crate::js::from_json(&academy)?;
        let out = port::split_academy_by_age_group(academy)?;
        crate::js::to_json(&out)
    })
}

/// `competitionForGroup`.
#[napi(js_name = "competitionForGroup")]
pub fn competition_for_group(group_id: String) -> napi::Result<String> {
    run(move || {
        let group_id = crate::js::from_json(&group_id)?;
        let out = port::competition_for_group(group_id)?;
        crate::js::to_json(&out)
    })
}

/// `createYouthSeason`.
#[napi(js_name = "createYouthSeason")]
pub fn create_youth_season(
    club_name: String,
    region: String,
    player_club_id: Option<String>,
) -> napi::Result<String> {
    run(move || {
        let club_name = crate::js::from_json(&club_name)?;
        let region = crate::js::from_json(&region)?;
        let out = port::create_youth_season(club_name, region, player_club_id)?;
        crate::js::to_json(&out)
    })
}

/// `playYouthRound`.
#[napi(js_name = "playYouthRound")]
pub fn play_youth_round(
    academy: String,
    youth: String,
    week: String,
    club_name: String,
    youth_tactics: String,
    ai_strength_modifier: Option<f64>,
) -> napi::Result<String> {
    run(move || {
        let academy = crate::js::from_json(&academy)?;
        let youth = crate::js::from_json(&youth)?;
        let week = crate::js::from_json(&week)?;
        let club_name = crate::js::from_json(&club_name)?;
        let youth_tactics = crate::js::from_json(&youth_tactics)?;
        let out = port::play_youth_round(
            academy,
            youth,
            week,
            club_name,
            youth_tactics,
            ai_strength_modifier,
        )?;
        crate::js::to_json(&out)
    })
}

/// `previewYouthFixture`.
#[napi(js_name = "previewYouthFixture")]
pub fn preview_youth_fixture(
    group_id: String,
    academy: String,
    youth: String,
    week: String,
    youth_tactics: String,
    ai_strength_modifier: Option<f64>,
) -> napi::Result<String> {
    run(move || {
        let group_id = crate::js::from_json(&group_id)?;
        let academy = crate::js::from_json(&academy)?;
        let youth = crate::js::from_json(&youth)?;
        let week = crate::js::from_json(&week)?;
        let youth_tactics = crate::js::from_json(&youth_tactics)?;
        let out = port::preview_youth_fixture(
            group_id,
            academy,
            youth,
            week,
            youth_tactics,
            ai_strength_modifier,
        )?;
        crate::js::to_json(&out)
    })
}

/// `playYouthCups`.
#[napi(js_name = "playYouthCups")]
pub fn play_youth_cups(
    academy: String,
    youth: String,
    week: String,
    club: String,
    ai_strength_modifier: Option<f64>,
) -> napi::Result<String> {
    run(move || {
        let academy = crate::js::from_json(&academy)?;
        let youth = crate::js::from_json(&youth)?;
        let week = crate::js::from_json(&week)?;
        let club = crate::js::from_json(&club)?;
        let out = port::play_youth_cups(academy, youth, week, club, ai_strength_modifier)?;
        crate::js::to_json(&out)
    })
}

/// `computeYouthAwards`.
#[napi(js_name = "computeYouthAwards")]
pub fn compute_youth_awards(academy: String) -> napi::Result<String> {
    run(move || {
        let academy = crate::js::from_json(&academy)?;
        let out = port::compute_youth_awards(academy)?;
        crate::js::to_json(&out)
    })
}

/// `promotionCheck`.
#[napi(js_name = "promotionCheck")]
pub fn promotion_check(player: String) -> napi::Result<String> {
    run(move || {
        let player = crate::js::from_json(&player)?;
        let out = port::promotion_check(player)?;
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

static S_YOUTH_SEASON_ROUNDS_0: wire::Schema = wire::Schema::Dyn;
static S_YOUTH_SEASON_ROUNDS_OUT: wire::Schema = wire::Schema::Dyn;

/// `youthSeasonRounds` over the binary wire.
#[napi(js_name = "youthSeasonRoundsWire")]
pub fn youth_season_rounds_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let team_count: serde_json::Value = wire::read_value(r, &S_YOUTH_SEASON_ROUNDS_0)?;
        let out = &port::youth_season_rounds(team_count)?;
        wire::write_value(w, out, &S_YOUTH_SEASON_ROUNDS_OUT)?;
        Ok(())
    })
}

static S_SPLIT_ACADEMY_BY_AGE_GROUP_0: wire::Schema = wire::Schema::Dyn;
static S_SPLIT_ACADEMY_BY_AGE_GROUP_OUT: wire::Schema = wire::Schema::Dyn;

/// `splitAcademyByAgeGroup` over the binary wire.
#[napi(js_name = "splitAcademyByAgeGroupWire")]
pub fn split_academy_by_age_group_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let academy: serde_json::Value = wire::read_value(r, &S_SPLIT_ACADEMY_BY_AGE_GROUP_0)?;
        let out = &port::split_academy_by_age_group(academy)?;
        wire::write_value(w, out, &S_SPLIT_ACADEMY_BY_AGE_GROUP_OUT)?;
        Ok(())
    })
}

static S_COMPETITION_FOR_GROUP_0: wire::Schema = wire::Schema::Dyn;
static S_COMPETITION_FOR_GROUP_OUT: wire::Schema = wire::Schema::Dyn;

/// `competitionForGroup` over the binary wire.
#[napi(js_name = "competitionForGroupWire")]
pub fn competition_for_group_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let group_id: serde_json::Value = wire::read_value(r, &S_COMPETITION_FOR_GROUP_0)?;
        let out = &port::competition_for_group(group_id)?;
        wire::write_value(w, out, &S_COMPETITION_FOR_GROUP_OUT)?;
        Ok(())
    })
}

static S_CREATE_YOUTH_SEASON_0: wire::Schema = wire::Schema::Dyn;
static S_CREATE_YOUTH_SEASON_1: wire::Schema = wire::Schema::Dyn;
static S_CREATE_YOUTH_SEASON_OUT: wire::Schema = wire::Schema::Dyn;

/// `createYouthSeason` over the binary wire.
#[napi(js_name = "createYouthSeasonWire")]
pub fn create_youth_season_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club_name: serde_json::Value = wire::read_value(r, &S_CREATE_YOUTH_SEASON_0)?;
        let region: serde_json::Value = wire::read_value(r, &S_CREATE_YOUTH_SEASON_1)?;
        let player_club_id: Option<String> = r.opt_js(|r| r.string16())?;
        let out = &port::create_youth_season(club_name, region, player_club_id)?;
        wire::write_value(w, out, &S_CREATE_YOUTH_SEASON_OUT)?;
        Ok(())
    })
}

static S_PLAY_YOUTH_ROUND_0: wire::Schema = wire::Schema::Dyn;
static S_PLAY_YOUTH_ROUND_1: wire::Schema = wire::Schema::Dyn;
static S_PLAY_YOUTH_ROUND_2: wire::Schema = wire::Schema::Dyn;
static S_PLAY_YOUTH_ROUND_3: wire::Schema = wire::Schema::Dyn;
static S_PLAY_YOUTH_ROUND_OUT: wire::Schema = wire::Schema::Dyn;

/// `playYouthRound` over the binary wire.
#[napi(js_name = "playYouthRoundWire")]
pub fn play_youth_round_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let academy: serde_json::Value = wire::read_value(r, &S_PLAY_YOUTH_ROUND_0)?;
        let youth: serde_json::Value = wire::read_value(r, &S_PLAY_YOUTH_ROUND_1)?;
        let week: serde_json::Value = wire::read_value(r, &S_PLAY_YOUTH_ROUND_2)?;
        let club_name: serde_json::Value = wire::read_value(r, &S_PLAY_YOUTH_ROUND_3)?;
        let youth_tactics: Option<serde_json::Value> = wire::read_dyn_opt(r)?;
        let ai_strength_modifier: Option<f64> = r.opt_js(|r| r.f64())?;
        let out = &port::play_youth_round(
            academy,
            youth,
            week,
            club_name,
            youth_tactics,
            ai_strength_modifier,
        )?;
        wire::write_value(w, out, &S_PLAY_YOUTH_ROUND_OUT)?;
        Ok(())
    })
}

static S_PREVIEW_YOUTH_FIXTURE_0: wire::Schema = wire::Schema::Dyn;
static S_PREVIEW_YOUTH_FIXTURE_1: wire::Schema = wire::Schema::Dyn;
static S_PREVIEW_YOUTH_FIXTURE_2: wire::Schema = wire::Schema::Dyn;
static S_PREVIEW_YOUTH_FIXTURE_3: wire::Schema = wire::Schema::Dyn;
static S_PREVIEW_YOUTH_FIXTURE_OUT: wire::Schema = wire::Schema::Dyn;

/// `previewYouthFixture` over the binary wire.
#[napi(js_name = "previewYouthFixtureWire")]
pub fn preview_youth_fixture_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let group_id: serde_json::Value = wire::read_value(r, &S_PREVIEW_YOUTH_FIXTURE_0)?;
        let academy: serde_json::Value = wire::read_value(r, &S_PREVIEW_YOUTH_FIXTURE_1)?;
        let youth: serde_json::Value = wire::read_value(r, &S_PREVIEW_YOUTH_FIXTURE_2)?;
        let week: serde_json::Value = wire::read_value(r, &S_PREVIEW_YOUTH_FIXTURE_3)?;
        let youth_tactics: Option<serde_json::Value> = wire::read_dyn_opt(r)?;
        let ai_strength_modifier: Option<f64> = r.opt_js(|r| r.f64())?;
        let out = &port::preview_youth_fixture(
            group_id,
            academy,
            youth,
            week,
            youth_tactics,
            ai_strength_modifier,
        )?;
        wire::write_value(w, out, &S_PREVIEW_YOUTH_FIXTURE_OUT)?;
        Ok(())
    })
}

static S_PLAY_YOUTH_CUPS_0: wire::Schema = wire::Schema::Dyn;
static S_PLAY_YOUTH_CUPS_1: wire::Schema = wire::Schema::Dyn;
static S_PLAY_YOUTH_CUPS_2: wire::Schema = wire::Schema::Dyn;
static S_PLAY_YOUTH_CUPS_3: wire::Schema = wire::Schema::Dyn;
static S_PLAY_YOUTH_CUPS_OUT: wire::Schema = wire::Schema::Dyn;

/// `playYouthCups` over the binary wire.
#[napi(js_name = "playYouthCupsWire")]
pub fn play_youth_cups_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let academy: serde_json::Value = wire::read_value(r, &S_PLAY_YOUTH_CUPS_0)?;
        let youth: serde_json::Value = wire::read_value(r, &S_PLAY_YOUTH_CUPS_1)?;
        let week: serde_json::Value = wire::read_value(r, &S_PLAY_YOUTH_CUPS_2)?;
        let club: serde_json::Value = wire::read_value(r, &S_PLAY_YOUTH_CUPS_3)?;
        let ai_strength_modifier: Option<f64> = r.opt_js(|r| r.f64())?;
        let out = &port::play_youth_cups(academy, youth, week, club, ai_strength_modifier)?;
        wire::write_value(w, out, &S_PLAY_YOUTH_CUPS_OUT)?;
        Ok(())
    })
}

static S_COMPUTE_YOUTH_AWARDS_0: wire::Schema = wire::Schema::Dyn;
static S_COMPUTE_YOUTH_AWARDS_OUT: wire::Schema = wire::Schema::Dyn;

/// `computeYouthAwards` over the binary wire.
#[napi(js_name = "computeYouthAwardsWire")]
pub fn compute_youth_awards_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let academy: serde_json::Value = wire::read_value(r, &S_COMPUTE_YOUTH_AWARDS_0)?;
        let out = &port::compute_youth_awards(academy)?;
        wire::write_value(w, out, &S_COMPUTE_YOUTH_AWARDS_OUT)?;
        Ok(())
    })
}

static S_PROMOTION_CHECK_0: wire::Schema = wire::Schema::Dyn;
static S_PROMOTION_CHECK_OUT: wire::Schema = wire::Schema::Dyn;

/// `promotionCheck` over the binary wire.
#[napi(js_name = "promotionCheckWire")]
pub fn promotion_check_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let player: serde_json::Value = wire::read_value(r, &S_PROMOTION_CHECK_0)?;
        let out = &port::promotion_check(player)?;
        wire::write_value(w, out, &S_PROMOTION_CHECK_OUT)?;
        Ok(())
    })
}
