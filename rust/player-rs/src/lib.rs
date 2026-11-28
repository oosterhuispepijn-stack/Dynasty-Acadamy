//! JS bindings for `src/logic/player.js`: generated from the signatures in `port.rs` by rust-anything.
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

/// `positionGroup`.
#[napi(js_name = "positionGroup")]
pub fn position_group(position: String) -> napi::Result<String> {
    run(move || {
        let position = crate::js::from_json(&position)?;
        let out = port::position_group(position)?;
        crate::js::to_json(&out)
    })
}

/// `isGoalkeeper`.
#[napi(js_name = "isGoalkeeper")]
pub fn is_goalkeeper(position: String) -> napi::Result<String> {
    run(move || {
        let position = crate::js::from_json(&position)?;
        let out = port::is_goalkeeper(position)?;
        crate::js::to_json(&out)
    })
}

/// `isDefender`.
#[napi(js_name = "isDefender")]
pub fn is_defender(position: String) -> napi::Result<String> {
    run(move || {
        let position = crate::js::from_json(&position)?;
        let out = port::is_defender(position)?;
        crate::js::to_json(&out)
    })
}

/// `positionFitsSlot`.
#[napi(js_name = "positionFitsSlot")]
pub fn position_fits_slot(player_position: String, slot_position: String) -> napi::Result<String> {
    run(move || {
        let player_position = crate::js::from_json(&player_position)?;
        let slot_position = crate::js::from_json(&slot_position)?;
        let out = port::position_fits_slot(player_position, slot_position)?;
        crate::js::to_json(&out)
    })
}

/// `positionFitScore`.
#[napi(js_name = "positionFitScore")]
pub fn position_fit_score(player_position: String, slot_position: String) -> napi::Result<String> {
    run(move || {
        let player_position = crate::js::from_json(&player_position)?;
        let slot_position = crate::js::from_json(&slot_position)?;
        let out = port::position_fit_score(player_position, slot_position)?;
        crate::js::to_json(&out)
    })
}

/// `displayPositionForAge`.
#[napi(js_name = "displayPositionForAge")]
pub fn display_position_for_age(position: String, age: String) -> napi::Result<String> {
    run(move || {
        let position = crate::js::from_json(&position)?;
        let age = crate::js::from_json(&age)?;
        let out = port::display_position_for_age(position, age)?;
        crate::js::to_json(&out)
    })
}

/// `normalizeDetailedPosition`.
#[napi(js_name = "normalizeDetailedPosition")]
pub fn normalize_detailed_position(position: String) -> napi::Result<String> {
    run(move || {
        let position = crate::js::from_json(&position)?;
        let out = port::normalize_detailed_position(position)?;
        crate::js::to_json(&out)
    })
}

/// `randomName`.
#[napi(js_name = "randomName")]
pub fn random_name() -> napi::Result<String> {
    run(move || {
        let out = port::random_name()?;
        crate::js::to_json(&out)
    })
}

/// `calculatePlayerRating`.
#[napi(js_name = "calculatePlayerRating")]
pub fn calculate_player_rating(position: String, attributes: String) -> napi::Result<String> {
    run(move || {
        let position = crate::js::from_json(&position)?;
        let attributes = crate::js::from_json(&attributes)?;
        let out = port::calculate_player_rating(position, attributes)?;
        crate::js::to_json(&out)
    })
}

/// `generateAttributes`.
#[napi(js_name = "generateAttributes")]
pub fn generate_attributes(position: String, base_rating: String) -> napi::Result<String> {
    run(move || {
        let position = crate::js::from_json(&position)?;
        let base_rating = crate::js::from_json(&base_rating)?;
        let out = port::generate_attributes(position, base_rating)?;
        crate::js::to_json(&out)
    })
}

/// `withExtendedAttributes`.
#[napi(js_name = "withExtendedAttributes")]
pub fn with_extended_attributes(attributes: String) -> napi::Result<String> {
    run(move || {
        let attributes = crate::js::from_json(&attributes)?;
        let out = port::with_extended_attributes(attributes)?;
        crate::js::to_json(&out)
    })
}

/// `generatePersonality`.
#[napi(js_name = "generatePersonality")]
pub fn generate_personality(archetype_id: String) -> napi::Result<String> {
    run(move || {
        let archetype_id = crate::js::from_json(&archetype_id)?;
        let out = port::generate_personality(archetype_id)?;
        crate::js::to_json(&out)
    })
}

/// `generateHiddenAttributes`.
#[napi(js_name = "generateHiddenAttributes")]
pub fn generate_hidden_attributes(archetype_id: String) -> napi::Result<String> {
    run(move || {
        let archetype_id = crate::js::from_json(&archetype_id)?;
        let out = port::generate_hidden_attributes(archetype_id)?;
        crate::js::to_json(&out)
    })
}

/// `generateAgent`.
#[napi(js_name = "generateAgent")]
pub fn generate_agent(skill: String) -> napi::Result<String> {
    run(move || {
        let skill = crate::js::from_json(&skill)?;
        let out = port::generate_agent(skill)?;
        crate::js::to_json(&out)
    })
}

/// `rollArchetype`.
#[napi(js_name = "rollArchetype")]
pub fn roll_archetype() -> napi::Result<String> {
    run(move || {
        let out = port::roll_archetype()?;
        crate::js::to_json(&out)
    })
}

/// `migratePlayer`.
#[napi(js_name = "migratePlayer")]
pub fn migrate_player(player: String) -> napi::Result<String> {
    run(move || {
        let player = crate::js::from_json(&player)?;
        let out = port::migrate_player(player)?;
        crate::js::to_json(&out)
    })
}

/// `developPlayerAttributes`.
#[napi(js_name = "developPlayerAttributes")]
pub fn develop_player_attributes(
    player: String,
    growth_chance: String,
    options: String,
) -> napi::Result<String> {
    run(move || {
        let player = crate::js::from_json(&player)?;
        let growth_chance = crate::js::from_json(&growth_chance)?;
        let options = crate::js::from_json(&options)?;
        let out = port::develop_player_attributes(player, growth_chance, options)?;
        crate::js::to_json(&out)
    })
}

/// `evolvePotential`.
#[napi(js_name = "evolvePotential")]
pub fn evolve_potential(player: String, context: String) -> napi::Result<String> {
    run(move || {
        let player = crate::js::from_json(&player)?;
        let context = crate::js::from_json(&context)?;
        let out = port::evolve_potential(player, context)?;
        crate::js::to_json(&out)
    })
}

/// `potentialTier`.
#[napi(js_name = "potentialTier")]
pub fn potential_tier(player: String) -> napi::Result<String> {
    run(move || {
        let player = crate::js::from_json(&player)?;
        let out = port::potential_tier(player)?;
        crate::js::to_json(&out)
    })
}

/// `marketValue`.
#[napi(js_name = "marketValue")]
pub fn market_value(player: String) -> napi::Result<String> {
    run(move || {
        let player = crate::js::from_json(&player)?;
        let out = port::market_value(player)?;
        crate::js::to_json(&out)
    })
}

/// `wageDemand`.
#[napi(js_name = "wageDemand")]
pub fn wage_demand(player: String, club_prestige: Option<f64>) -> napi::Result<String> {
    run(move || {
        let player = crate::js::from_json(&player)?;
        let out = port::wage_demand(player, club_prestige)?;
        crate::js::to_json(&out)
    })
}

/// `visibilityForAge`.
#[napi(js_name = "visibilityForAge")]
pub fn visibility_for_age(age: String) -> napi::Result<String> {
    run(move || {
        let age = crate::js::from_json(&age)?;
        let out = port::visibility_for_age(age)?;
        crate::js::to_json(&out)
    })
}

/// `generateRandomPlayer`.
#[napi(js_name = "generateRandomPlayer")]
pub fn generate_random_player(
    id: String,
    min_age: Option<f64>,
    max_age: Option<f64>,
    is_academy: Option<bool>,
    options: String,
) -> napi::Result<String> {
    run(move || {
        let id = crate::js::from_json(&id)?;
        let options = crate::js::from_json(&options)?;
        let out = port::generate_random_player(id, min_age, max_age, is_academy, options)?;
        crate::js::to_json(&out)
    })
}

/// `generateAcademyIntake`.
#[napi(js_name = "generateAcademyIntake")]
pub fn generate_academy_intake(
    start_index: String,
    count: Option<f64>,
    options: String,
) -> napi::Result<String> {
    run(move || {
        let start_index = crate::js::from_json(&start_index)?;
        let options = crate::js::from_json(&options)?;
        let out = port::generate_academy_intake(start_index, count, options)?;
        crate::js::to_json(&out)
    })
}

/// `generateStartingAcademy`.
#[napi(js_name = "generateStartingAcademy")]
pub fn generate_starting_academy(
    start_index: String,
    count: String,
    dna_type: Option<String>,
) -> napi::Result<String> {
    run(move || {
        let start_index = crate::js::from_json(&start_index)?;
        let count = crate::js::from_json(&count)?;
        let out = port::generate_starting_academy(start_index, count, dna_type)?;
        crate::js::to_json(&out)
    })
}

/// `classifyIntake`.
#[napi(js_name = "classifyIntake")]
pub fn classify_intake(intake: String) -> napi::Result<String> {
    run(move || {
        let intake = crate::js::from_json(&intake)?;
        let out = port::classify_intake(intake)?;
        crate::js::to_json(&out)
    })
}

/// Class `Player`.
#[napi(js_name = "Player")]
pub struct Player {
    inner: port::Player,
}

#[napi]
impl Player {
    #[napi(constructor)]
    pub fn new(
        id: String,
        name: String,
        age: String,
        position: String,
        attributes: String,
        potential: String,
    ) -> napi::Result<Self> {
        run(move || {
            let id = crate::js::from_json(&id)?;
            let name = crate::js::from_json(&name)?;
            let age = crate::js::from_json(&age)?;
            let position = crate::js::from_json(&position)?;
            let attributes = crate::js::from_json(&attributes)?;
            let potential = crate::js::from_json(&potential)?;
            let out = port::Player::new(id, name, age, position, attributes, potential)?;
            Ok(Self { inner: out })
        })
    }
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

static S_POSITION_GROUP_0: wire::Schema = wire::Schema::Dyn;
static S_POSITION_GROUP_OUT: wire::Schema = wire::Schema::Dyn;

/// `positionGroup` over the binary wire.
#[napi(js_name = "positionGroupWire")]
pub fn position_group_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let position: serde_json::Value = wire::read_value(r, &S_POSITION_GROUP_0)?;
        let out = &port::position_group(position)?;
        wire::write_value(w, out, &S_POSITION_GROUP_OUT)?;
        Ok(())
    })
}

static S_IS_GOALKEEPER_0: wire::Schema = wire::Schema::Dyn;
static S_IS_GOALKEEPER_OUT: wire::Schema = wire::Schema::Dyn;

/// `isGoalkeeper` over the binary wire.
#[napi(js_name = "isGoalkeeperWire")]
pub fn is_goalkeeper_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let position: serde_json::Value = wire::read_value(r, &S_IS_GOALKEEPER_0)?;
        let out = &port::is_goalkeeper(position)?;
        wire::write_value(w, out, &S_IS_GOALKEEPER_OUT)?;
        Ok(())
    })
}

static S_IS_DEFENDER_0: wire::Schema = wire::Schema::Dyn;
static S_IS_DEFENDER_OUT: wire::Schema = wire::Schema::Dyn;

/// `isDefender` over the binary wire.
#[napi(js_name = "isDefenderWire")]
pub fn is_defender_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let position: serde_json::Value = wire::read_value(r, &S_IS_DEFENDER_0)?;
        let out = &port::is_defender(position)?;
        wire::write_value(w, out, &S_IS_DEFENDER_OUT)?;
        Ok(())
    })
}

static S_POSITION_FITS_SLOT_0: wire::Schema = wire::Schema::Dyn;
static S_POSITION_FITS_SLOT_1: wire::Schema = wire::Schema::Dyn;
static S_POSITION_FITS_SLOT_OUT: wire::Schema = wire::Schema::Dyn;

/// `positionFitsSlot` over the binary wire.
#[napi(js_name = "positionFitsSlotWire")]
pub fn position_fits_slot_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let player_position: serde_json::Value = wire::read_value(r, &S_POSITION_FITS_SLOT_0)?;
        let slot_position: serde_json::Value = wire::read_value(r, &S_POSITION_FITS_SLOT_1)?;
        let out = &port::position_fits_slot(player_position, slot_position)?;
        wire::write_value(w, out, &S_POSITION_FITS_SLOT_OUT)?;
        Ok(())
    })
}

static S_POSITION_FIT_SCORE_0: wire::Schema = wire::Schema::Dyn;
static S_POSITION_FIT_SCORE_1: wire::Schema = wire::Schema::Dyn;
static S_POSITION_FIT_SCORE_OUT: wire::Schema = wire::Schema::Dyn;

/// `positionFitScore` over the binary wire.
#[napi(js_name = "positionFitScoreWire")]
pub fn position_fit_score_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let player_position: serde_json::Value = wire::read_value(r, &S_POSITION_FIT_SCORE_0)?;
        let slot_position: serde_json::Value = wire::read_value(r, &S_POSITION_FIT_SCORE_1)?;
        let out = &port::position_fit_score(player_position, slot_position)?;
        wire::write_value(w, out, &S_POSITION_FIT_SCORE_OUT)?;
        Ok(())
    })
}

static S_DISPLAY_POSITION_FOR_AGE_0: wire::Schema = wire::Schema::Dyn;
static S_DISPLAY_POSITION_FOR_AGE_1: wire::Schema = wire::Schema::Dyn;
static S_DISPLAY_POSITION_FOR_AGE_OUT: wire::Schema = wire::Schema::Dyn;

/// `displayPositionForAge` over the binary wire.
#[napi(js_name = "displayPositionForAgeWire")]
pub fn display_position_for_age_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let position: serde_json::Value = wire::read_value(r, &S_DISPLAY_POSITION_FOR_AGE_0)?;
        let age: serde_json::Value = wire::read_value(r, &S_DISPLAY_POSITION_FOR_AGE_1)?;
        let out = &port::display_position_for_age(position, age)?;
        wire::write_value(w, out, &S_DISPLAY_POSITION_FOR_AGE_OUT)?;
        Ok(())
    })
}

static S_NORMALIZE_DETAILED_POSITION_0: wire::Schema = wire::Schema::Dyn;
static S_NORMALIZE_DETAILED_POSITION_OUT: wire::Schema = wire::Schema::Dyn;

/// `normalizeDetailedPosition` over the binary wire.
#[napi(js_name = "normalizeDetailedPositionWire")]
pub fn normalize_detailed_position_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let position: serde_json::Value = wire::read_value(r, &S_NORMALIZE_DETAILED_POSITION_0)?;
        let out = &port::normalize_detailed_position(position)?;
        wire::write_value(w, out, &S_NORMALIZE_DETAILED_POSITION_OUT)?;
        Ok(())
    })
}

static S_RANDOM_NAME_OUT: wire::Schema = wire::Schema::Dyn;

/// `randomName` over the binary wire.
#[napi(js_name = "randomNameWire")]
pub fn random_name_wire() -> napi::Result<f64> {
    wire_io(|_r, w| {
        let out = &port::random_name()?;
        wire::write_value(w, out, &S_RANDOM_NAME_OUT)?;
        Ok(())
    })
}

static S_CALCULATE_PLAYER_RATING_0: wire::Schema = wire::Schema::Dyn;
static S_CALCULATE_PLAYER_RATING_1: wire::Schema = wire::Schema::Dyn;
static S_CALCULATE_PLAYER_RATING_OUT: wire::Schema = wire::Schema::Dyn;

/// `calculatePlayerRating` over the binary wire.
#[napi(js_name = "calculatePlayerRatingWire")]
pub fn calculate_player_rating_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let position: serde_json::Value = wire::read_value(r, &S_CALCULATE_PLAYER_RATING_0)?;
        let attributes: serde_json::Value = wire::read_value(r, &S_CALCULATE_PLAYER_RATING_1)?;
        let out = &port::calculate_player_rating(position, attributes)?;
        wire::write_value(w, out, &S_CALCULATE_PLAYER_RATING_OUT)?;
        Ok(())
    })
}

static S_GENERATE_ATTRIBUTES_0: wire::Schema = wire::Schema::Dyn;
static S_GENERATE_ATTRIBUTES_1: wire::Schema = wire::Schema::Dyn;
static S_GENERATE_ATTRIBUTES_OUT: wire::Schema = wire::Schema::Dyn;

/// `generateAttributes` over the binary wire.
#[napi(js_name = "generateAttributesWire")]
pub fn generate_attributes_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let position: serde_json::Value = wire::read_value(r, &S_GENERATE_ATTRIBUTES_0)?;
        let base_rating: serde_json::Value = wire::read_value(r, &S_GENERATE_ATTRIBUTES_1)?;
        let out = &port::generate_attributes(position, base_rating)?;
        wire::write_value(w, out, &S_GENERATE_ATTRIBUTES_OUT)?;
        Ok(())
    })
}

static S_WITH_EXTENDED_ATTRIBUTES_0: wire::Schema = wire::Schema::Dyn;
static S_WITH_EXTENDED_ATTRIBUTES_OUT: wire::Schema = wire::Schema::Dyn;

/// `withExtendedAttributes` over the binary wire.
#[napi(js_name = "withExtendedAttributesWire")]
pub fn with_extended_attributes_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let attributes: serde_json::Value = wire::read_value(r, &S_WITH_EXTENDED_ATTRIBUTES_0)?;
        let out = &port::with_extended_attributes(attributes)?;
        wire::write_value(w, out, &S_WITH_EXTENDED_ATTRIBUTES_OUT)?;
        Ok(())
    })
}

static S_GENERATE_PERSONALITY_0: wire::Schema = wire::Schema::Dyn;
static S_GENERATE_PERSONALITY_OUT: wire::Schema = wire::Schema::Dyn;

/// `generatePersonality` over the binary wire.
#[napi(js_name = "generatePersonalityWire")]
pub fn generate_personality_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let archetype_id: serde_json::Value = wire::read_value(r, &S_GENERATE_PERSONALITY_0)?;
        let out = &port::generate_personality(archetype_id)?;
        wire::write_value(w, out, &S_GENERATE_PERSONALITY_OUT)?;
        Ok(())
    })
}

static S_GENERATE_HIDDEN_ATTRIBUTES_0: wire::Schema = wire::Schema::Dyn;
static S_GENERATE_HIDDEN_ATTRIBUTES_OUT: wire::Schema = wire::Schema::Dyn;

/// `generateHiddenAttributes` over the binary wire.
#[napi(js_name = "generateHiddenAttributesWire")]
pub fn generate_hidden_attributes_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let archetype_id: serde_json::Value = wire::read_value(r, &S_GENERATE_HIDDEN_ATTRIBUTES_0)?;
        let out = &port::generate_hidden_attributes(archetype_id)?;
        wire::write_value(w, out, &S_GENERATE_HIDDEN_ATTRIBUTES_OUT)?;
        Ok(())
    })
}

static S_GENERATE_AGENT_0: wire::Schema = wire::Schema::Dyn;
static S_GENERATE_AGENT_OUT: wire::Schema = wire::Schema::Dyn;

/// `generateAgent` over the binary wire.
#[napi(js_name = "generateAgentWire")]
pub fn generate_agent_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let skill: serde_json::Value = wire::read_value(r, &S_GENERATE_AGENT_0)?;
        let out = &port::generate_agent(skill)?;
        wire::write_value(w, out, &S_GENERATE_AGENT_OUT)?;
        Ok(())
    })
}

static S_ROLL_ARCHETYPE_OUT: wire::Schema = wire::Schema::Dyn;

/// `rollArchetype` over the binary wire.
#[napi(js_name = "rollArchetypeWire")]
pub fn roll_archetype_wire() -> napi::Result<f64> {
    wire_io(|_r, w| {
        let out = &port::roll_archetype()?;
        wire::write_value(w, out, &S_ROLL_ARCHETYPE_OUT)?;
        Ok(())
    })
}

static S_MIGRATE_PLAYER_0: wire::Schema = wire::Schema::Dyn;
static S_MIGRATE_PLAYER_OUT: wire::Schema = wire::Schema::Dyn;

/// `migratePlayer` over the binary wire.
#[napi(js_name = "migratePlayerWire")]
pub fn migrate_player_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let player: serde_json::Value = wire::read_value(r, &S_MIGRATE_PLAYER_0)?;
        let out = &port::migrate_player(player)?;
        wire::write_value(w, out, &S_MIGRATE_PLAYER_OUT)?;
        Ok(())
    })
}

static S_DEVELOP_PLAYER_ATTRIBUTES_0: wire::Schema = wire::Schema::Dyn;
static S_DEVELOP_PLAYER_ATTRIBUTES_1: wire::Schema = wire::Schema::Dyn;
static S_DEVELOP_PLAYER_ATTRIBUTES_OUT: wire::Schema = wire::Schema::Dyn;

/// `developPlayerAttributes` over the binary wire.
#[napi(js_name = "developPlayerAttributesWire")]
pub fn develop_player_attributes_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let player: serde_json::Value = wire::read_value(r, &S_DEVELOP_PLAYER_ATTRIBUTES_0)?;
        let growth_chance: serde_json::Value = wire::read_value(r, &S_DEVELOP_PLAYER_ATTRIBUTES_1)?;
        let options: Option<serde_json::Value> = wire::read_dyn_opt(r)?;
        let out = &port::develop_player_attributes(player, growth_chance, options)?;
        wire::write_value(w, out, &S_DEVELOP_PLAYER_ATTRIBUTES_OUT)?;
        Ok(())
    })
}

static S_EVOLVE_POTENTIAL_0: wire::Schema = wire::Schema::Dyn;
static S_EVOLVE_POTENTIAL_OUT: wire::Schema = wire::Schema::Dyn;

/// `evolvePotential` over the binary wire.
#[napi(js_name = "evolvePotentialWire")]
pub fn evolve_potential_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let player: serde_json::Value = wire::read_value(r, &S_EVOLVE_POTENTIAL_0)?;
        let context: Option<serde_json::Value> = wire::read_dyn_opt(r)?;
        let out = &port::evolve_potential(player, context)?;
        wire::write_value(w, out, &S_EVOLVE_POTENTIAL_OUT)?;
        Ok(())
    })
}

static S_POTENTIAL_TIER_0: wire::Schema = wire::Schema::Dyn;
static S_POTENTIAL_TIER_OUT: wire::Schema = wire::Schema::Dyn;

/// `potentialTier` over the binary wire.
#[napi(js_name = "potentialTierWire")]
pub fn potential_tier_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let player: serde_json::Value = wire::read_value(r, &S_POTENTIAL_TIER_0)?;
        let out = &port::potential_tier(player)?;
        wire::write_value(w, out, &S_POTENTIAL_TIER_OUT)?;
        Ok(())
    })
}

static S_MARKET_VALUE_0: wire::Schema = wire::Schema::Dyn;
static S_MARKET_VALUE_OUT: wire::Schema = wire::Schema::Dyn;

/// `marketValue` over the binary wire.
#[napi(js_name = "marketValueWire")]
pub fn market_value_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let player: serde_json::Value = wire::read_value(r, &S_MARKET_VALUE_0)?;
        let out = &port::market_value(player)?;
        wire::write_value(w, out, &S_MARKET_VALUE_OUT)?;
        Ok(())
    })
}

static S_WAGE_DEMAND_0: wire::Schema = wire::Schema::Dyn;
static S_WAGE_DEMAND_OUT: wire::Schema = wire::Schema::Dyn;

/// `wageDemand` over the binary wire.
#[napi(js_name = "wageDemandWire")]
pub fn wage_demand_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let player: serde_json::Value = wire::read_value(r, &S_WAGE_DEMAND_0)?;
        let club_prestige: Option<f64> = r.opt_js(|r| r.f64())?;
        let out = &port::wage_demand(player, club_prestige)?;
        wire::write_value(w, out, &S_WAGE_DEMAND_OUT)?;
        Ok(())
    })
}

static S_VISIBILITY_FOR_AGE_0: wire::Schema = wire::Schema::Dyn;
static S_VISIBILITY_FOR_AGE_OUT: wire::Schema = wire::Schema::Dyn;

/// `visibilityForAge` over the binary wire.
#[napi(js_name = "visibilityForAgeWire")]
pub fn visibility_for_age_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let age: serde_json::Value = wire::read_value(r, &S_VISIBILITY_FOR_AGE_0)?;
        let out = &port::visibility_for_age(age)?;
        wire::write_value(w, out, &S_VISIBILITY_FOR_AGE_OUT)?;
        Ok(())
    })
}

static S_GENERATE_RANDOM_PLAYER_0: wire::Schema = wire::Schema::Dyn;
static S_GENERATE_RANDOM_PLAYER_OUT: wire::Schema = wire::Schema::Dyn;

/// `generateRandomPlayer` over the binary wire.
#[napi(js_name = "generateRandomPlayerWire")]
pub fn generate_random_player_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let id: serde_json::Value = wire::read_value(r, &S_GENERATE_RANDOM_PLAYER_0)?;
        let min_age: Option<f64> = r.opt_js(|r| r.f64())?;
        let max_age: Option<f64> = r.opt_js(|r| r.f64())?;
        let is_academy: Option<bool> = r.opt_js(|r| r.bool())?;
        let options: Option<serde_json::Value> = wire::read_dyn_opt(r)?;
        let out = &port::generate_random_player(id, min_age, max_age, is_academy, options)?;
        wire::write_value(w, out, &S_GENERATE_RANDOM_PLAYER_OUT)?;
        Ok(())
    })
}

static S_GENERATE_ACADEMY_INTAKE_0: wire::Schema = wire::Schema::Dyn;
static S_GENERATE_ACADEMY_INTAKE_OUT: wire::Schema = wire::Schema::Dyn;

/// `generateAcademyIntake` over the binary wire.
#[napi(js_name = "generateAcademyIntakeWire")]
pub fn generate_academy_intake_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let start_index: serde_json::Value = wire::read_value(r, &S_GENERATE_ACADEMY_INTAKE_0)?;
        let count: Option<f64> = r.opt_js(|r| r.f64())?;
        let options: Option<serde_json::Value> = wire::read_dyn_opt(r)?;
        let out = &port::generate_academy_intake(start_index, count, options)?;
        wire::write_value(w, out, &S_GENERATE_ACADEMY_INTAKE_OUT)?;
        Ok(())
    })
}

static S_GENERATE_STARTING_ACADEMY_0: wire::Schema = wire::Schema::Dyn;
static S_GENERATE_STARTING_ACADEMY_1: wire::Schema = wire::Schema::Dyn;
static S_GENERATE_STARTING_ACADEMY_OUT: wire::Schema = wire::Schema::Dyn;

/// `generateStartingAcademy` over the binary wire.
#[napi(js_name = "generateStartingAcademyWire")]
pub fn generate_starting_academy_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let start_index: serde_json::Value = wire::read_value(r, &S_GENERATE_STARTING_ACADEMY_0)?;
        let count: serde_json::Value = wire::read_value(r, &S_GENERATE_STARTING_ACADEMY_1)?;
        let dna_type: Option<String> = r.opt_js(|r| r.string16())?;
        let out = &port::generate_starting_academy(start_index, count, dna_type)?;
        wire::write_value(w, out, &S_GENERATE_STARTING_ACADEMY_OUT)?;
        Ok(())
    })
}

static S_CLASSIFY_INTAKE_0: wire::Schema = wire::Schema::Dyn;
static S_CLASSIFY_INTAKE_OUT: wire::Schema = wire::Schema::Dyn;

/// `classifyIntake` over the binary wire.
#[napi(js_name = "classifyIntakeWire")]
pub fn classify_intake_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let intake: serde_json::Value = wire::read_value(r, &S_CLASSIFY_INTAKE_0)?;
        let out = &port::classify_intake(intake)?;
        wire::write_value(w, out, &S_CLASSIFY_INTAKE_OUT)?;
        Ok(())
    })
}
