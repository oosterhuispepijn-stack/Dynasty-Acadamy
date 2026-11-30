//! JS bindings for `src/logic/staff.js`: generated from the signatures in `port.rs` by rust-anything.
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

/// `calculateStaffRating`.
#[napi(js_name = "calculateStaffRating")]
pub fn calculate_staff_rating(staff: String) -> napi::Result<String> {
    run(move || {
        let staff = crate::js::from_json(&staff)?;
        let out = port::calculate_staff_rating(staff)?;
        crate::js::to_json(&out)
    })
}

/// `staffFitForClub`.
#[napi(js_name = "staffFitForClub")]
pub fn staff_fit_for_club(staff: String, club: String) -> napi::Result<String> {
    run(move || {
        let staff = crate::js::from_json(&staff)?;
        let club = crate::js::from_json(&club)?;
        let out = port::staff_fit_for_club(staff, club)?;
        crate::js::to_json(&out)
    })
}

/// `createStaffMember`.
#[napi(js_name = "createStaffMember")]
pub fn create_staff_member(
    role: String,
    quality_min: Option<f64>,
    quality_max: Option<f64>,
) -> napi::Result<String> {
    run(move || {
        let role = crate::js::from_json(&role)?;
        let out = port::create_staff_member(role, quality_min, quality_max)?;
        crate::js::to_json(&out)
    })
}

/// `generateStaffMarket`.
#[napi(js_name = "generateStaffMarket")]
pub fn generate_staff_market(count: Option<f64>) -> napi::Result<String> {
    run(move || {
        let out = port::generate_staff_market(count)?;
        crate::js::to_json(&out)
    })
}

/// `staffSystemAbility`.
#[napi(js_name = "staffSystemAbility")]
pub fn staff_system_ability(
    club: String,
    role: String,
    attributes: String,
) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let role = crate::js::from_json(&role)?;
        let attributes = crate::js::from_json(&attributes)?;
        let out = port::staff_system_ability(club, role, attributes)?;
        crate::js::to_json(&out)
    })
}

/// `staffTraitBonus`.
#[napi(js_name = "staffTraitBonus")]
pub fn staff_trait_bonus(club: String, roles: String, tag: String) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let roles = crate::js::from_json(&roles)?;
        let tag = crate::js::from_json(&tag)?;
        let out = port::staff_trait_bonus(club, roles, tag)?;
        crate::js::to_json(&out)
    })
}

/// `staffSkill`.
#[napi(js_name = "staffSkill")]
pub fn staff_skill(club: String, role: String) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let role = crate::js::from_json(&role)?;
        let out = port::staff_skill(club, role)?;
        crate::js::to_json(&out)
    })
}

/// `hasStaff`.
#[napi(js_name = "hasStaff")]
pub fn has_staff(club: String, role: String) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let role = crate::js::from_json(&role)?;
        let out = port::has_staff(club, role)?;
        crate::js::to_json(&out)
    })
}

/// `developStaff`.
#[napi(js_name = "developStaff")]
pub fn develop_staff(staff_list: String) -> napi::Result<String> {
    run(move || {
        let staff_list = crate::js::from_json(&staff_list)?;
        let out = port::develop_staff(staff_list)?;
        crate::js::to_json(&out)
    })
}

/// `migrateStaffMember`.
#[napi(js_name = "migrateStaffMember")]
pub fn migrate_staff_member(staff: String) -> napi::Result<String> {
    run(move || {
        let staff = crate::js::from_json(&staff)?;
        let out = port::migrate_staff_member(staff)?;
        crate::js::to_json(&out)
    })
}

/// `scoutRevealLevel`.
#[napi(js_name = "scoutRevealLevel")]
pub fn scout_reveal_level(club: String) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let out = port::scout_reveal_level(club)?;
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

static S_CALCULATE_STAFF_RATING_0: wire::Schema = wire::Schema::Dyn;
static S_CALCULATE_STAFF_RATING_OUT: wire::Schema = wire::Schema::Dyn;

/// `calculateStaffRating` over the binary wire.
#[napi(js_name = "calculateStaffRatingWire")]
pub fn calculate_staff_rating_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let staff: serde_json::Value = wire::read_value(r, &S_CALCULATE_STAFF_RATING_0)?;
        let out = &port::calculate_staff_rating(staff)?;
        wire::write_value(w, out, &S_CALCULATE_STAFF_RATING_OUT)?;
        Ok(())
    })
}

static S_STAFF_FIT_FOR_CLUB_0: wire::Schema = wire::Schema::Dyn;
static S_STAFF_FIT_FOR_CLUB_1: wire::Schema = wire::Schema::Dyn;
static S_STAFF_FIT_FOR_CLUB_OUT: wire::Schema = wire::Schema::Dyn;

/// `staffFitForClub` over the binary wire.
#[napi(js_name = "staffFitForClubWire")]
pub fn staff_fit_for_club_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let staff: serde_json::Value = wire::read_value(r, &S_STAFF_FIT_FOR_CLUB_0)?;
        let club: serde_json::Value = wire::read_value(r, &S_STAFF_FIT_FOR_CLUB_1)?;
        let out = &port::staff_fit_for_club(staff, club)?;
        wire::write_value(w, out, &S_STAFF_FIT_FOR_CLUB_OUT)?;
        Ok(())
    })
}

static S_CREATE_STAFF_MEMBER_0: wire::Schema = wire::Schema::Dyn;
static S_CREATE_STAFF_MEMBER_OUT: wire::Schema = wire::Schema::Dyn;

/// `createStaffMember` over the binary wire.
#[napi(js_name = "createStaffMemberWire")]
pub fn create_staff_member_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let role: serde_json::Value = wire::read_value(r, &S_CREATE_STAFF_MEMBER_0)?;
        let quality_min: Option<f64> = r.opt_js(|r| r.f64())?;
        let quality_max: Option<f64> = r.opt_js(|r| r.f64())?;
        let out = &port::create_staff_member(role, quality_min, quality_max)?;
        wire::write_value(w, out, &S_CREATE_STAFF_MEMBER_OUT)?;
        Ok(())
    })
}

static S_GENERATE_STAFF_MARKET_OUT: wire::Schema = wire::Schema::Dyn;

/// `generateStaffMarket` over the binary wire.
#[napi(js_name = "generateStaffMarketWire")]
pub fn generate_staff_market_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let count: Option<f64> = r.opt_js(|r| r.f64())?;
        let out = &port::generate_staff_market(count)?;
        wire::write_value(w, out, &S_GENERATE_STAFF_MARKET_OUT)?;
        Ok(())
    })
}

static S_STAFF_SYSTEM_ABILITY_0: wire::Schema = wire::Schema::Dyn;
static S_STAFF_SYSTEM_ABILITY_1: wire::Schema = wire::Schema::Dyn;
static S_STAFF_SYSTEM_ABILITY_OUT: wire::Schema = wire::Schema::Dyn;

/// `staffSystemAbility` over the binary wire.
#[napi(js_name = "staffSystemAbilityWire")]
pub fn staff_system_ability_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_STAFF_SYSTEM_ABILITY_0)?;
        let role: serde_json::Value = wire::read_value(r, &S_STAFF_SYSTEM_ABILITY_1)?;
        let attributes: Option<serde_json::Value> = wire::read_dyn_opt(r)?;
        let out = &port::staff_system_ability(club, role, attributes)?;
        wire::write_value(w, out, &S_STAFF_SYSTEM_ABILITY_OUT)?;
        Ok(())
    })
}

static S_STAFF_TRAIT_BONUS_0: wire::Schema = wire::Schema::Dyn;
static S_STAFF_TRAIT_BONUS_1: wire::Schema = wire::Schema::Dyn;
static S_STAFF_TRAIT_BONUS_2: wire::Schema = wire::Schema::Dyn;
static S_STAFF_TRAIT_BONUS_OUT: wire::Schema = wire::Schema::Dyn;

/// `staffTraitBonus` over the binary wire.
#[napi(js_name = "staffTraitBonusWire")]
pub fn staff_trait_bonus_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_STAFF_TRAIT_BONUS_0)?;
        let roles: serde_json::Value = wire::read_value(r, &S_STAFF_TRAIT_BONUS_1)?;
        let tag: serde_json::Value = wire::read_value(r, &S_STAFF_TRAIT_BONUS_2)?;
        let out = &port::staff_trait_bonus(club, roles, tag)?;
        wire::write_value(w, out, &S_STAFF_TRAIT_BONUS_OUT)?;
        Ok(())
    })
}

static S_STAFF_SKILL_0: wire::Schema = wire::Schema::Dyn;
static S_STAFF_SKILL_1: wire::Schema = wire::Schema::Dyn;
static S_STAFF_SKILL_OUT: wire::Schema = wire::Schema::Dyn;

/// `staffSkill` over the binary wire.
#[napi(js_name = "staffSkillWire")]
pub fn staff_skill_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_STAFF_SKILL_0)?;
        let role: serde_json::Value = wire::read_value(r, &S_STAFF_SKILL_1)?;
        let out = &port::staff_skill(club, role)?;
        wire::write_value(w, out, &S_STAFF_SKILL_OUT)?;
        Ok(())
    })
}

static S_HAS_STAFF_0: wire::Schema = wire::Schema::Dyn;
static S_HAS_STAFF_1: wire::Schema = wire::Schema::Dyn;
static S_HAS_STAFF_OUT: wire::Schema = wire::Schema::Dyn;

/// `hasStaff` over the binary wire.
#[napi(js_name = "hasStaffWire")]
pub fn has_staff_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_HAS_STAFF_0)?;
        let role: serde_json::Value = wire::read_value(r, &S_HAS_STAFF_1)?;
        let out = &port::has_staff(club, role)?;
        wire::write_value(w, out, &S_HAS_STAFF_OUT)?;
        Ok(())
    })
}

static S_DEVELOP_STAFF_0: wire::Schema = wire::Schema::Dyn;
static S_DEVELOP_STAFF_OUT: wire::Schema = wire::Schema::Dyn;

/// `developStaff` over the binary wire.
#[napi(js_name = "developStaffWire")]
pub fn develop_staff_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let staff_list: serde_json::Value = wire::read_value(r, &S_DEVELOP_STAFF_0)?;
        let out = &port::develop_staff(staff_list)?;
        wire::write_value(w, out, &S_DEVELOP_STAFF_OUT)?;
        Ok(())
    })
}

static S_MIGRATE_STAFF_MEMBER_0: wire::Schema = wire::Schema::Dyn;
static S_MIGRATE_STAFF_MEMBER_OUT: wire::Schema = wire::Schema::Dyn;

/// `migrateStaffMember` over the binary wire.
#[napi(js_name = "migrateStaffMemberWire")]
pub fn migrate_staff_member_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let staff: serde_json::Value = wire::read_value(r, &S_MIGRATE_STAFF_MEMBER_0)?;
        let out = &port::migrate_staff_member(staff)?;
        wire::write_value(w, out, &S_MIGRATE_STAFF_MEMBER_OUT)?;
        Ok(())
    })
}

static S_SCOUT_REVEAL_LEVEL_0: wire::Schema = wire::Schema::Dyn;
static S_SCOUT_REVEAL_LEVEL_OUT: wire::Schema = wire::Schema::Dyn;

/// `scoutRevealLevel` over the binary wire.
#[napi(js_name = "scoutRevealLevelWire")]
pub fn scout_reveal_level_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_SCOUT_REVEAL_LEVEL_0)?;
        let out = &port::scout_reveal_level(club)?;
        wire::write_value(w, out, &S_SCOUT_REVEAL_LEVEL_OUT)?;
        Ok(())
    })
}
