//! JS bindings for `src/logic/recruitment.js`: generated from the signatures in `port.rs` by rust-anything.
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

/// `eliteStatus`.
#[napi(js_name = "eliteStatus")]
pub fn elite_status(club: String) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let out = port::elite_status(club)?;
        crate::js::to_json(&out)
    })
}

/// `canRecruitExternally`.
#[napi(js_name = "canRecruitExternally")]
pub fn can_recruit_externally(club: String) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let out = port::can_recruit_externally(club)?;
        crate::js::to_json(&out)
    })
}

/// `createRecruitmentTarget`.
#[napi(js_name = "createRecruitmentTarget")]
pub fn create_recruitment_target(
    id: String,
    club: String,
    options: String,
) -> napi::Result<String> {
    run(move || {
        let id = crate::js::from_json(&id)?;
        let club = crate::js::from_json(&club)?;
        let options = crate::js::from_json(&options)?;
        let out = port::create_recruitment_target(id, club, options)?;
        crate::js::to_json(&out)
    })
}

/// `applyRecruitAction`.
#[napi(js_name = "applyRecruitAction")]
pub fn apply_recruit_action(
    target: String,
    action_id: String,
    club: String,
) -> napi::Result<String> {
    run(move || {
        let target = crate::js::from_json(&target)?;
        let action_id = crate::js::from_json(&action_id)?;
        let club = crate::js::from_json(&club)?;
        let out = port::apply_recruit_action(target, action_id, club)?;
        crate::js::to_json(&out)
    })
}

/// `progressRecruitmentBattles`.
#[napi(js_name = "progressRecruitmentBattles")]
pub fn progress_recruitment_battles(targets: String, club: String) -> napi::Result<String> {
    run(move || {
        let targets = crate::js::from_json(&targets)?;
        let club = crate::js::from_json(&club)?;
        let out = port::progress_recruitment_battles(targets, club)?;
        crate::js::to_json(&out)
    })
}

/// `wonderkidSlots`.
#[napi(js_name = "wonderkidSlots")]
pub fn wonderkid_slots(club: String) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let out = port::wonderkid_slots(club)?;
        crate::js::to_json(&out)
    })
}

/// `wonderkidCount`.
#[napi(js_name = "wonderkidCount")]
pub fn wonderkid_count(academy: String) -> napi::Result<String> {
    run(move || {
        let academy = crate::js::from_json(&academy)?;
        let out = port::wonderkid_count(academy)?;
        crate::js::to_json(&out)
    })
}

/// `applyProtectionAction`.
#[napi(js_name = "applyProtectionAction")]
pub fn apply_protection_action(
    player: String,
    action_id: String,
    context: String,
) -> napi::Result<String> {
    run(move || {
        let player = crate::js::from_json(&player)?;
        let action_id = crate::js::from_json(&action_id)?;
        let context = crate::js::from_json(&context)?;
        let out = port::apply_protection_action(player, action_id, context)?;
        crate::js::to_json(&out)
    })
}

/// `accrueHomegrownAttachment`.
#[napi(js_name = "accrueHomegrownAttachment")]
pub fn accrue_homegrown_attachment(academy: String) -> napi::Result<String> {
    run(move || {
        let academy = crate::js::from_json(&academy)?;
        let out = port::accrue_homegrown_attachment(academy)?;
        crate::js::to_json(&out)
    })
}

/// `processPoachingThreats`.
#[napi(js_name = "processPoachingThreats")]
pub fn process_poaching_threats(
    academy: String,
    club: String,
    options: String,
) -> napi::Result<String> {
    run(move || {
        let academy = crate::js::from_json(&academy)?;
        let club = crate::js::from_json(&club)?;
        let options = crate::js::from_json(&options)?;
        let out = port::process_poaching_threats(academy, club, options)?;
        crate::js::to_json(&out)
    })
}

/// `maybeSelfApplication`.
#[napi(js_name = "maybeSelfApplication")]
pub fn maybe_self_application(club: String, player_id_counter: String) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let player_id_counter = crate::js::from_json(&player_id_counter)?;
        let out = port::maybe_self_application(club, player_id_counter)?;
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

static S_ELITE_STATUS_0: wire::Schema = wire::Schema::Dyn;
static S_ELITE_STATUS_OUT: wire::Schema = wire::Schema::Dyn;

/// `eliteStatus` over the binary wire.
#[napi(js_name = "eliteStatusWire")]
pub fn elite_status_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_ELITE_STATUS_0)?;
        let out = &port::elite_status(club)?;
        wire::write_value(w, out, &S_ELITE_STATUS_OUT)?;
        Ok(())
    })
}

static S_CAN_RECRUIT_EXTERNALLY_0: wire::Schema = wire::Schema::Dyn;
static S_CAN_RECRUIT_EXTERNALLY_OUT: wire::Schema = wire::Schema::Dyn;

/// `canRecruitExternally` over the binary wire.
#[napi(js_name = "canRecruitExternallyWire")]
pub fn can_recruit_externally_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_CAN_RECRUIT_EXTERNALLY_0)?;
        let out = &port::can_recruit_externally(club)?;
        wire::write_value(w, out, &S_CAN_RECRUIT_EXTERNALLY_OUT)?;
        Ok(())
    })
}

static S_CREATE_RECRUITMENT_TARGET_0: wire::Schema = wire::Schema::Dyn;
static S_CREATE_RECRUITMENT_TARGET_1: wire::Schema = wire::Schema::Dyn;
static S_CREATE_RECRUITMENT_TARGET_OUT: wire::Schema = wire::Schema::Dyn;

/// `createRecruitmentTarget` over the binary wire.
#[napi(js_name = "createRecruitmentTargetWire")]
pub fn create_recruitment_target_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let id: serde_json::Value = wire::read_value(r, &S_CREATE_RECRUITMENT_TARGET_0)?;
        let club: serde_json::Value = wire::read_value(r, &S_CREATE_RECRUITMENT_TARGET_1)?;
        let options: Option<serde_json::Value> = wire::read_dyn_opt(r)?;
        let out = &port::create_recruitment_target(id, club, options)?;
        wire::write_value(w, out, &S_CREATE_RECRUITMENT_TARGET_OUT)?;
        Ok(())
    })
}

static S_APPLY_RECRUIT_ACTION_0: wire::Schema = wire::Schema::Dyn;
static S_APPLY_RECRUIT_ACTION_1: wire::Schema = wire::Schema::Dyn;
static S_APPLY_RECRUIT_ACTION_2: wire::Schema = wire::Schema::Dyn;
static S_APPLY_RECRUIT_ACTION_OUT: wire::Schema = wire::Schema::Dyn;

/// `applyRecruitAction` over the binary wire.
#[napi(js_name = "applyRecruitActionWire")]
pub fn apply_recruit_action_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let target: serde_json::Value = wire::read_value(r, &S_APPLY_RECRUIT_ACTION_0)?;
        let action_id: serde_json::Value = wire::read_value(r, &S_APPLY_RECRUIT_ACTION_1)?;
        let club: serde_json::Value = wire::read_value(r, &S_APPLY_RECRUIT_ACTION_2)?;
        let out = &port::apply_recruit_action(target, action_id, club)?;
        wire::write_value(w, out, &S_APPLY_RECRUIT_ACTION_OUT)?;
        Ok(())
    })
}

static S_PROGRESS_RECRUITMENT_BATTLES_0: wire::Schema = wire::Schema::Dyn;
static S_PROGRESS_RECRUITMENT_BATTLES_1: wire::Schema = wire::Schema::Dyn;
static S_PROGRESS_RECRUITMENT_BATTLES_OUT: wire::Schema = wire::Schema::Dyn;

/// `progressRecruitmentBattles` over the binary wire.
#[napi(js_name = "progressRecruitmentBattlesWire")]
pub fn progress_recruitment_battles_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let targets: serde_json::Value = wire::read_value(r, &S_PROGRESS_RECRUITMENT_BATTLES_0)?;
        let club: serde_json::Value = wire::read_value(r, &S_PROGRESS_RECRUITMENT_BATTLES_1)?;
        let out = &port::progress_recruitment_battles(targets, club)?;
        wire::write_value(w, out, &S_PROGRESS_RECRUITMENT_BATTLES_OUT)?;
        Ok(())
    })
}

static S_WONDERKID_SLOTS_0: wire::Schema = wire::Schema::Dyn;
static S_WONDERKID_SLOTS_OUT: wire::Schema = wire::Schema::Dyn;

/// `wonderkidSlots` over the binary wire.
#[napi(js_name = "wonderkidSlotsWire")]
pub fn wonderkid_slots_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_WONDERKID_SLOTS_0)?;
        let out = &port::wonderkid_slots(club)?;
        wire::write_value(w, out, &S_WONDERKID_SLOTS_OUT)?;
        Ok(())
    })
}

static S_WONDERKID_COUNT_0: wire::Schema = wire::Schema::Dyn;
static S_WONDERKID_COUNT_OUT: wire::Schema = wire::Schema::Dyn;

/// `wonderkidCount` over the binary wire.
#[napi(js_name = "wonderkidCountWire")]
pub fn wonderkid_count_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let academy: serde_json::Value = wire::read_value(r, &S_WONDERKID_COUNT_0)?;
        let out = &port::wonderkid_count(academy)?;
        wire::write_value(w, out, &S_WONDERKID_COUNT_OUT)?;
        Ok(())
    })
}

static S_APPLY_PROTECTION_ACTION_0: wire::Schema = wire::Schema::Dyn;
static S_APPLY_PROTECTION_ACTION_1: wire::Schema = wire::Schema::Dyn;
static S_APPLY_PROTECTION_ACTION_OUT: wire::Schema = wire::Schema::Dyn;

/// `applyProtectionAction` over the binary wire.
#[napi(js_name = "applyProtectionActionWire")]
pub fn apply_protection_action_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let player: serde_json::Value = wire::read_value(r, &S_APPLY_PROTECTION_ACTION_0)?;
        let action_id: serde_json::Value = wire::read_value(r, &S_APPLY_PROTECTION_ACTION_1)?;
        let context: Option<serde_json::Value> = wire::read_dyn_opt(r)?;
        let out = &port::apply_protection_action(player, action_id, context)?;
        wire::write_value(w, out, &S_APPLY_PROTECTION_ACTION_OUT)?;
        Ok(())
    })
}

static S_ACCRUE_HOMEGROWN_ATTACHMENT_0: wire::Schema = wire::Schema::Dyn;
static S_ACCRUE_HOMEGROWN_ATTACHMENT_OUT: wire::Schema = wire::Schema::Dyn;

/// `accrueHomegrownAttachment` over the binary wire.
#[napi(js_name = "accrueHomegrownAttachmentWire")]
pub fn accrue_homegrown_attachment_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let academy: serde_json::Value = wire::read_value(r, &S_ACCRUE_HOMEGROWN_ATTACHMENT_0)?;
        let out = &port::accrue_homegrown_attachment(academy)?;
        wire::write_value(w, out, &S_ACCRUE_HOMEGROWN_ATTACHMENT_OUT)?;
        Ok(())
    })
}

static S_PROCESS_POACHING_THREATS_0: wire::Schema = wire::Schema::Dyn;
static S_PROCESS_POACHING_THREATS_1: wire::Schema = wire::Schema::Dyn;
static S_PROCESS_POACHING_THREATS_OUT: wire::Schema = wire::Schema::Dyn;

/// `processPoachingThreats` over the binary wire.
#[napi(js_name = "processPoachingThreatsWire")]
pub fn process_poaching_threats_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let academy: serde_json::Value = wire::read_value(r, &S_PROCESS_POACHING_THREATS_0)?;
        let club: serde_json::Value = wire::read_value(r, &S_PROCESS_POACHING_THREATS_1)?;
        let options: Option<serde_json::Value> = wire::read_dyn_opt(r)?;
        let out = &port::process_poaching_threats(academy, club, options)?;
        wire::write_value(w, out, &S_PROCESS_POACHING_THREATS_OUT)?;
        Ok(())
    })
}

static S_MAYBE_SELF_APPLICATION_0: wire::Schema = wire::Schema::Dyn;
static S_MAYBE_SELF_APPLICATION_1: wire::Schema = wire::Schema::Dyn;
static S_MAYBE_SELF_APPLICATION_OUT: wire::Schema = wire::Schema::Dyn;

/// `maybeSelfApplication` over the binary wire.
#[napi(js_name = "maybeSelfApplicationWire")]
pub fn maybe_self_application_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_MAYBE_SELF_APPLICATION_0)?;
        let player_id_counter: serde_json::Value =
            wire::read_value(r, &S_MAYBE_SELF_APPLICATION_1)?;
        let out = &port::maybe_self_application(club, player_id_counter)?;
        wire::write_value(w, out, &S_MAYBE_SELF_APPLICATION_OUT)?;
        Ok(())
    })
}
