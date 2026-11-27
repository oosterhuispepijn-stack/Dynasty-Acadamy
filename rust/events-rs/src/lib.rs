//! JS bindings for `src/logic/events.js`: generated from the signatures in `port.rs` by rust-anything.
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

/// `makeInboxItem`.
#[napi(js_name = "makeInboxItem")]
pub fn make_inbox_item(
    week: String,
    season: String,
    r#type: String,
    title: String,
    body: String,
    extra: String,
) -> napi::Result<String> {
    run(move || {
        let week = crate::js::from_json(&week)?;
        let season = crate::js::from_json(&season)?;
        let r#type = crate::js::from_json(&r#type)?;
        let title = crate::js::from_json(&title)?;
        let body = crate::js::from_json(&body)?;
        let extra = crate::js::from_json(&extra)?;
        let out = port::make_inbox_item(week, season, r#type, title, body, extra)?;
        crate::js::to_json(&out)
    })
}

/// `maybeGeneratePrivateLifeEvent`.
#[napi(js_name = "maybeGeneratePrivateLifeEvent")]
pub fn maybe_generate_private_life_event(
    academy: String,
    week: String,
    season: String,
) -> napi::Result<String> {
    run(move || {
        let academy = crate::js::from_json(&academy)?;
        let week = crate::js::from_json(&week)?;
        let season = crate::js::from_json(&season)?;
        let out = port::maybe_generate_private_life_event(academy, week, season)?;
        crate::js::to_json(&out)
    })
}

/// `resolvePrivateLifeAction`.
#[napi(js_name = "resolvePrivateLifeAction")]
pub fn resolve_private_life_action(item: String, action_id: String) -> napi::Result<String> {
    run(move || {
        let item = crate::js::from_json(&item)?;
        let action_id = crate::js::from_json(&action_id)?;
        let out = port::resolve_private_life_action(item, action_id)?;
        crate::js::to_json(&out)
    })
}

/// `maybeGenerateStoryEvent`.
#[napi(js_name = "maybeGenerateStoryEvent")]
pub fn maybe_generate_story_event(
    academy: String,
    week: String,
    season: String,
) -> napi::Result<String> {
    run(move || {
        let academy = crate::js::from_json(&academy)?;
        let week = crate::js::from_json(&week)?;
        let season = crate::js::from_json(&season)?;
        let out = port::maybe_generate_story_event(academy, week, season)?;
        crate::js::to_json(&out)
    })
}

/// `applyStoryEffect`.
#[napi(js_name = "applyStoryEffect")]
pub fn apply_story_effect(
    player: String,
    effect: String,
    story_text: Option<String>,
) -> napi::Result<String> {
    run(move || {
        let player = crate::js::from_json(&player)?;
        let effect = crate::js::from_json(&effect)?;
        let out = port::apply_story_effect(player, effect, story_text)?;
        crate::js::to_json(&out)
    })
}

/// `goldenGenerationNews`.
#[napi(js_name = "goldenGenerationNews")]
pub fn golden_generation_news(
    classification: String,
    season: String,
    week: String,
    intake_names: String,
    dna_types: String,
) -> napi::Result<String> {
    run(move || {
        let classification = crate::js::from_json(&classification)?;
        let season = crate::js::from_json(&season)?;
        let week = crate::js::from_json(&week)?;
        let intake_names = crate::js::from_json(&intake_names)?;
        let dna_types = crate::js::from_json(&dna_types)?;
        let out =
            port::golden_generation_news(classification, season, week, intake_names, dna_types)?;
        crate::js::to_json(&out)
    })
}

/// `generatePressConference`.
#[napi(js_name = "generatePressConference")]
pub fn generate_press_conference(week: String, season: String) -> napi::Result<String> {
    run(move || {
        let week = crate::js::from_json(&week)?;
        let season = crate::js::from_json(&season)?;
        let out = port::generate_press_conference(week, season)?;
        crate::js::to_json(&out)
    })
}

/// `resolvePressAction`.
#[napi(js_name = "resolvePressAction")]
pub fn resolve_press_action(item: String, action_id: String) -> napi::Result<String> {
    run(move || {
        let item = crate::js::from_json(&item)?;
        let action_id = crate::js::from_json(&action_id)?;
        let out = port::resolve_press_action(item, action_id)?;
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

static S_MAKE_INBOX_ITEM_0: wire::Schema = wire::Schema::Dyn;
static S_MAKE_INBOX_ITEM_1: wire::Schema = wire::Schema::Dyn;
static S_MAKE_INBOX_ITEM_2: wire::Schema = wire::Schema::Dyn;
static S_MAKE_INBOX_ITEM_3: wire::Schema = wire::Schema::Dyn;
static S_MAKE_INBOX_ITEM_4: wire::Schema = wire::Schema::Dyn;
static S_MAKE_INBOX_ITEM_OUT: wire::Schema = wire::Schema::Dyn;

/// `makeInboxItem` over the binary wire.
#[napi(js_name = "makeInboxItemWire")]
pub fn make_inbox_item_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let week: serde_json::Value = wire::read_value(r, &S_MAKE_INBOX_ITEM_0)?;
        let season: serde_json::Value = wire::read_value(r, &S_MAKE_INBOX_ITEM_1)?;
        let r#type: serde_json::Value = wire::read_value(r, &S_MAKE_INBOX_ITEM_2)?;
        let title: serde_json::Value = wire::read_value(r, &S_MAKE_INBOX_ITEM_3)?;
        let body: serde_json::Value = wire::read_value(r, &S_MAKE_INBOX_ITEM_4)?;
        let extra: Option<serde_json::Value> = wire::read_dyn_opt(r)?;
        let out = &port::make_inbox_item(week, season, r#type, title, body, extra)?;
        wire::write_value(w, out, &S_MAKE_INBOX_ITEM_OUT)?;
        Ok(())
    })
}

static S_MAYBE_GENERATE_PRIVATE_LIFE_EVENT_0: wire::Schema = wire::Schema::Dyn;
static S_MAYBE_GENERATE_PRIVATE_LIFE_EVENT_1: wire::Schema = wire::Schema::Dyn;
static S_MAYBE_GENERATE_PRIVATE_LIFE_EVENT_2: wire::Schema = wire::Schema::Dyn;
static S_MAYBE_GENERATE_PRIVATE_LIFE_EVENT_OUT: wire::Schema = wire::Schema::Dyn;

/// `maybeGeneratePrivateLifeEvent` over the binary wire.
#[napi(js_name = "maybeGeneratePrivateLifeEventWire")]
pub fn maybe_generate_private_life_event_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let academy: serde_json::Value =
            wire::read_value(r, &S_MAYBE_GENERATE_PRIVATE_LIFE_EVENT_0)?;
        let week: serde_json::Value = wire::read_value(r, &S_MAYBE_GENERATE_PRIVATE_LIFE_EVENT_1)?;
        let season: serde_json::Value =
            wire::read_value(r, &S_MAYBE_GENERATE_PRIVATE_LIFE_EVENT_2)?;
        let out = &port::maybe_generate_private_life_event(academy, week, season)?;
        wire::write_value(w, out, &S_MAYBE_GENERATE_PRIVATE_LIFE_EVENT_OUT)?;
        Ok(())
    })
}

static S_RESOLVE_PRIVATE_LIFE_ACTION_0: wire::Schema = wire::Schema::Dyn;
static S_RESOLVE_PRIVATE_LIFE_ACTION_1: wire::Schema = wire::Schema::Dyn;
static S_RESOLVE_PRIVATE_LIFE_ACTION_OUT: wire::Schema = wire::Schema::Dyn;

/// `resolvePrivateLifeAction` over the binary wire.
#[napi(js_name = "resolvePrivateLifeActionWire")]
pub fn resolve_private_life_action_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let item: serde_json::Value = wire::read_value(r, &S_RESOLVE_PRIVATE_LIFE_ACTION_0)?;
        let action_id: serde_json::Value = wire::read_value(r, &S_RESOLVE_PRIVATE_LIFE_ACTION_1)?;
        let out = &port::resolve_private_life_action(item, action_id)?;
        wire::write_value(w, out, &S_RESOLVE_PRIVATE_LIFE_ACTION_OUT)?;
        Ok(())
    })
}

static S_MAYBE_GENERATE_STORY_EVENT_0: wire::Schema = wire::Schema::Dyn;
static S_MAYBE_GENERATE_STORY_EVENT_1: wire::Schema = wire::Schema::Dyn;
static S_MAYBE_GENERATE_STORY_EVENT_2: wire::Schema = wire::Schema::Dyn;
static S_MAYBE_GENERATE_STORY_EVENT_OUT: wire::Schema = wire::Schema::Dyn;

/// `maybeGenerateStoryEvent` over the binary wire.
#[napi(js_name = "maybeGenerateStoryEventWire")]
pub fn maybe_generate_story_event_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let academy: serde_json::Value = wire::read_value(r, &S_MAYBE_GENERATE_STORY_EVENT_0)?;
        let week: serde_json::Value = wire::read_value(r, &S_MAYBE_GENERATE_STORY_EVENT_1)?;
        let season: serde_json::Value = wire::read_value(r, &S_MAYBE_GENERATE_STORY_EVENT_2)?;
        let out = &port::maybe_generate_story_event(academy, week, season)?;
        wire::write_value(w, out, &S_MAYBE_GENERATE_STORY_EVENT_OUT)?;
        Ok(())
    })
}

static S_APPLY_STORY_EFFECT_0: wire::Schema = wire::Schema::Dyn;
static S_APPLY_STORY_EFFECT_OUT: wire::Schema = wire::Schema::Dyn;

/// `applyStoryEffect` over the binary wire.
#[napi(js_name = "applyStoryEffectWire")]
pub fn apply_story_effect_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let player: serde_json::Value = wire::read_value(r, &S_APPLY_STORY_EFFECT_0)?;
        let effect: Option<serde_json::Value> = wire::read_dyn_opt(r)?;
        let story_text: Option<String> = r.opt_js(|r| r.string16())?;
        let out = &port::apply_story_effect(player, effect, story_text)?;
        wire::write_value(w, out, &S_APPLY_STORY_EFFECT_OUT)?;
        Ok(())
    })
}

static S_GOLDEN_GENERATION_NEWS_0: wire::Schema = wire::Schema::Dyn;
static S_GOLDEN_GENERATION_NEWS_1: wire::Schema = wire::Schema::Dyn;
static S_GOLDEN_GENERATION_NEWS_2: wire::Schema = wire::Schema::Dyn;
static S_GOLDEN_GENERATION_NEWS_3: wire::Schema = wire::Schema::Dyn;
static S_GOLDEN_GENERATION_NEWS_OUT: wire::Schema = wire::Schema::Dyn;

/// `goldenGenerationNews` over the binary wire.
#[napi(js_name = "goldenGenerationNewsWire")]
pub fn golden_generation_news_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let classification: serde_json::Value = wire::read_value(r, &S_GOLDEN_GENERATION_NEWS_0)?;
        let season: serde_json::Value = wire::read_value(r, &S_GOLDEN_GENERATION_NEWS_1)?;
        let week: serde_json::Value = wire::read_value(r, &S_GOLDEN_GENERATION_NEWS_2)?;
        let intake_names: serde_json::Value = wire::read_value(r, &S_GOLDEN_GENERATION_NEWS_3)?;
        let dna_types: Option<serde_json::Value> = wire::read_dyn_opt(r)?;
        let out =
            &port::golden_generation_news(classification, season, week, intake_names, dna_types)?;
        wire::write_value(w, out, &S_GOLDEN_GENERATION_NEWS_OUT)?;
        Ok(())
    })
}

static S_GENERATE_PRESS_CONFERENCE_0: wire::Schema = wire::Schema::Dyn;
static S_GENERATE_PRESS_CONFERENCE_1: wire::Schema = wire::Schema::Dyn;
static S_GENERATE_PRESS_CONFERENCE_OUT: wire::Schema = wire::Schema::Dyn;

/// `generatePressConference` over the binary wire.
#[napi(js_name = "generatePressConferenceWire")]
pub fn generate_press_conference_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let week: serde_json::Value = wire::read_value(r, &S_GENERATE_PRESS_CONFERENCE_0)?;
        let season: serde_json::Value = wire::read_value(r, &S_GENERATE_PRESS_CONFERENCE_1)?;
        let out = &port::generate_press_conference(week, season)?;
        wire::write_value(w, out, &S_GENERATE_PRESS_CONFERENCE_OUT)?;
        Ok(())
    })
}

static S_RESOLVE_PRESS_ACTION_0: wire::Schema = wire::Schema::Dyn;
static S_RESOLVE_PRESS_ACTION_1: wire::Schema = wire::Schema::Dyn;
static S_RESOLVE_PRESS_ACTION_OUT: wire::Schema = wire::Schema::Dyn;

/// `resolvePressAction` over the binary wire.
#[napi(js_name = "resolvePressActionWire")]
pub fn resolve_press_action_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let item: serde_json::Value = wire::read_value(r, &S_RESOLVE_PRESS_ACTION_0)?;
        let action_id: serde_json::Value = wire::read_value(r, &S_RESOLVE_PRESS_ACTION_1)?;
        let out = &port::resolve_press_action(item, action_id)?;
        wire::write_value(w, out, &S_RESOLVE_PRESS_ACTION_OUT)?;
        Ok(())
    })
}
