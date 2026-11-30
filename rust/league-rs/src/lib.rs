//! JS bindings for `src/logic/league.js`: generated from the signatures in `port.rs` by rust-anything.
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

/// `createAiSquad`.
#[napi(js_name = "createAiSquad")]
pub fn create_ai_squad(club_name: String, strength: String) -> napi::Result<String> {
    run(move || {
        let club_name = crate::js::from_json(&club_name)?;
        let strength = crate::js::from_json(&strength)?;
        let out = port::create_ai_squad(club_name, strength)?;
        crate::js::to_json(&out)
    })
}

/// `aiSquadStrength`.
#[napi(js_name = "aiSquadStrength")]
pub fn ai_squad_strength(squad: String) -> napi::Result<String> {
    run(move || {
        let squad = crate::js::from_json(&squad)?;
        let out = port::ai_squad_strength(squad)?;
        crate::js::to_json(&out)
    })
}

/// `ensureAiSquads`.
#[napi(js_name = "ensureAiSquads")]
pub fn ensure_ai_squads(ai_clubs: String) -> napi::Result<String> {
    run(move || {
        let ai_clubs = crate::js::from_json(&ai_clubs)?;
        let out = port::ensure_ai_squads(ai_clubs)?;
        crate::js::to_json(&out)
    })
}

/// `progressAiClubs`.
#[napi(js_name = "progressAiClubs")]
pub fn progress_ai_clubs(ai_clubs: String) -> napi::Result<String> {
    run(move || {
        let ai_clubs = crate::js::from_json(&ai_clubs)?;
        let out = port::progress_ai_clubs(ai_clubs)?;
        crate::js::to_json(&out)
    })
}

/// `createPyramid`.
#[napi(js_name = "createPyramid")]
pub fn create_pyramid(player_club_name: String, player_tier: String) -> napi::Result<String> {
    run(move || {
        let player_club_name = crate::js::from_json(&player_club_name)?;
        let player_tier = crate::js::from_json(&player_tier)?;
        let out = port::create_pyramid(player_club_name, player_tier)?;
        crate::js::to_json(&out)
    })
}

/// `teamsForTier`.
#[napi(js_name = "teamsForTier")]
pub fn teams_for_tier(
    ai_clubs: String,
    tier: String,
    player_club_name: String,
    player_tier: String,
) -> napi::Result<String> {
    run(move || {
        let ai_clubs = crate::js::from_json(&ai_clubs)?;
        let tier = crate::js::from_json(&tier)?;
        let player_club_name = crate::js::from_json(&player_club_name)?;
        let player_tier = crate::js::from_json(&player_tier)?;
        let out = port::teams_for_tier(ai_clubs, tier, player_club_name, player_tier)?;
        crate::js::to_json(&out)
    })
}

/// `clubStrength`.
#[napi(js_name = "clubStrength")]
pub fn club_strength(
    ai_clubs: String,
    name: String,
    fallback: Option<f64>,
) -> napi::Result<String> {
    run(move || {
        let ai_clubs = crate::js::from_json(&ai_clubs)?;
        let name = crate::js::from_json(&name)?;
        let out = port::club_strength(ai_clubs, name, fallback)?;
        crate::js::to_json(&out)
    })
}

/// `pairingsForRound`.
#[napi(js_name = "pairingsForRound")]
pub fn pairings_for_round(teams: String, round: String) -> napi::Result<String> {
    run(move || {
        let teams = crate::js::from_json(&teams)?;
        let round = crate::js::from_json(&round)?;
        let out = port::pairings_for_round(teams, round)?;
        crate::js::to_json(&out)
    })
}

/// `emptyTable`.
#[napi(js_name = "emptyTable")]
pub fn empty_table(teams: String) -> napi::Result<String> {
    run(move || {
        let teams = crate::js::from_json(&teams)?;
        let out = port::empty_table(teams)?;
        crate::js::to_json(&out)
    })
}

/// `applyResult`.
#[napi(js_name = "applyResult")]
pub fn apply_result(
    table: String,
    home: String,
    away: String,
    home_goals: String,
    away_goals: String,
) -> napi::Result<String> {
    run(move || {
        let table = crate::js::from_json(&table)?;
        let home = crate::js::from_json(&home)?;
        let away = crate::js::from_json(&away)?;
        let home_goals = crate::js::from_json(&home_goals)?;
        let away_goals = crate::js::from_json(&away_goals)?;
        let out = port::apply_result(table, home, away, home_goals, away_goals)?;
        crate::js::to_json(&out)
    })
}

/// `sortTable`.
#[napi(js_name = "sortTable")]
pub fn sort_table(table: String) -> napi::Result<String> {
    run(move || {
        let table = crate::js::from_json(&table)?;
        let out = port::sort_table(table)?;
        crate::js::to_json(&out)
    })
}

/// `simulateOtherTiers`.
#[napi(js_name = "simulateOtherTiers")]
pub fn simulate_other_tiers(world: String, week: String) -> napi::Result<String> {
    run(move || {
        let world = crate::js::from_json(&world)?;
        let week = crate::js::from_json(&week)?;
        let out = port::simulate_other_tiers(world, week)?;
        crate::js::to_json(&out)
    })
}

/// `tableFromSchedule`.
#[napi(js_name = "tableFromSchedule")]
pub fn table_from_schedule(schedule: String, teams: String) -> napi::Result<String> {
    run(move || {
        let schedule = crate::js::from_json(&schedule)?;
        let teams = crate::js::from_json(&teams)?;
        let out = port::table_from_schedule(schedule, teams)?;
        crate::js::to_json(&out)
    })
}

/// `leaguePrizeMoney`.
#[napi(js_name = "leaguePrizeMoney")]
pub fn league_prize_money(tier: String, position: String) -> napi::Result<String> {
    run(move || {
        let tier = crate::js::from_json(&tier)?;
        let position = crate::js::from_json(&position)?;
        let out = port::league_prize_money(tier, position)?;
        crate::js::to_json(&out)
    })
}

/// `processPromotionRelegation`.
#[napi(js_name = "processPromotionRelegation")]
pub fn process_promotion_relegation(
    world: String,
    player_table: String,
    player_club_name: String,
) -> napi::Result<String> {
    run(move || {
        let world = crate::js::from_json(&world)?;
        let player_table = crate::js::from_json(&player_table)?;
        let player_club_name = crate::js::from_json(&player_club_name)?;
        let out = port::process_promotion_relegation(world, player_table, player_club_name)?;
        crate::js::to_json(&out)
    })
}

/// `createCup`.
#[napi(js_name = "createCup")]
pub fn create_cup(
    cup_id: String,
    world: String,
    player_club_name: String,
    player_club_id: Option<String>,
) -> napi::Result<String> {
    run(move || {
        let cup_id = crate::js::from_json(&cup_id)?;
        let world = crate::js::from_json(&world)?;
        let player_club_name = crate::js::from_json(&player_club_name)?;
        let out = port::create_cup(cup_id, world, player_club_name, player_club_id)?;
        crate::js::to_json(&out)
    })
}

/// `createSuperCup`.
#[napi(js_name = "createSuperCup")]
pub fn create_super_cup(
    league_winner: String,
    cup_winner: String,
    world: String,
    player_club_name: String,
    player_club_id: Option<String>,
) -> napi::Result<String> {
    run(move || {
        let league_winner = crate::js::from_json(&league_winner)?;
        let cup_winner = crate::js::from_json(&cup_winner)?;
        let world = crate::js::from_json(&world)?;
        let player_club_name = crate::js::from_json(&player_club_name)?;
        let out = port::create_super_cup(
            league_winner,
            cup_winner,
            world,
            player_club_name,
            player_club_id,
        )?;
        crate::js::to_json(&out)
    })
}

/// `playerCupTie`.
#[napi(js_name = "playerCupTie")]
pub fn player_cup_tie(
    cup: String,
    player_club_name: String,
    player_club_id: Option<String>,
) -> napi::Result<String> {
    run(move || {
        let cup = crate::js::from_json(&cup)?;
        let player_club_name = crate::js::from_json(&player_club_name)?;
        let out = port::player_cup_tie(cup, player_club_name, player_club_id)?;
        crate::js::to_json(&out)
    })
}

/// `cupRoundThisWeek`.
#[napi(js_name = "cupRoundThisWeek")]
pub fn cup_round_this_week(week: String) -> napi::Result<String> {
    run(move || {
        let week = crate::js::from_json(&week)?;
        let out = port::cup_round_this_week(week)?;
        crate::js::to_json(&out)
    })
}

/// `simulateCupRound`.
#[napi(js_name = "simulateCupRound")]
pub fn simulate_cup_round(
    cup: String,
    world: String,
    player_club: String,
    build_opponent: String,
    simulate_player_tie: String,
) -> napi::Result<String> {
    run(move || {
        let cup = crate::js::from_json(&cup)?;
        let world = crate::js::from_json(&world)?;
        let player_club = crate::js::from_json(&player_club)?;
        let build_opponent = crate::js::from_json(&build_opponent)?;
        let simulate_player_tie = crate::js::from_json(&simulate_player_tie)?;
        let out =
            port::simulate_cup_round(cup, world, player_club, build_opponent, simulate_player_tie)?;
        crate::js::to_json(&out)
    })
}

/// `continentalQualification`.
#[napi(js_name = "continentalQualification")]
pub fn continental_qualification(position: String) -> napi::Result<String> {
    run(move || {
        let position = crate::js::from_json(&position)?;
        let out = port::continental_qualification(position)?;
        crate::js::to_json(&out)
    })
}

/// `createContinentalCampaign`.
#[napi(js_name = "createContinentalCampaign")]
pub fn create_continental_campaign(competition_id: String) -> napi::Result<String> {
    run(move || {
        let competition_id = crate::js::from_json(&competition_id)?;
        let out = port::create_continental_campaign(competition_id)?;
        crate::js::to_json(&out)
    })
}

/// `simulateContinentalWeek`.
#[napi(js_name = "simulateContinentalWeek")]
pub fn simulate_continental_week(
    campaign: String,
    week: String,
    player_strength: String,
    ai_strength_modifier: Option<f64>,
) -> napi::Result<String> {
    run(move || {
        let campaign = crate::js::from_json(&campaign)?;
        let week = crate::js::from_json(&week)?;
        let player_strength = crate::js::from_json(&player_strength)?;
        let out =
            port::simulate_continental_week(campaign, week, player_strength, ai_strength_modifier)?;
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

static S_CREATE_AI_SQUAD_0: wire::Schema = wire::Schema::Dyn;
static S_CREATE_AI_SQUAD_1: wire::Schema = wire::Schema::Dyn;
static S_CREATE_AI_SQUAD_OUT: wire::Schema = wire::Schema::Dyn;

/// `createAiSquad` over the binary wire.
#[napi(js_name = "createAiSquadWire")]
pub fn create_ai_squad_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club_name: serde_json::Value = wire::read_value(r, &S_CREATE_AI_SQUAD_0)?;
        let strength: serde_json::Value = wire::read_value(r, &S_CREATE_AI_SQUAD_1)?;
        let out = &port::create_ai_squad(club_name, strength)?;
        wire::write_value(w, out, &S_CREATE_AI_SQUAD_OUT)?;
        Ok(())
    })
}

static S_AI_SQUAD_STRENGTH_0: wire::Schema = wire::Schema::Dyn;
static S_AI_SQUAD_STRENGTH_OUT: wire::Schema = wire::Schema::Dyn;

/// `aiSquadStrength` over the binary wire.
#[napi(js_name = "aiSquadStrengthWire")]
pub fn ai_squad_strength_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let squad: serde_json::Value = wire::read_value(r, &S_AI_SQUAD_STRENGTH_0)?;
        let out = &port::ai_squad_strength(squad)?;
        wire::write_value(w, out, &S_AI_SQUAD_STRENGTH_OUT)?;
        Ok(())
    })
}

static S_ENSURE_AI_SQUADS_0: wire::Schema = wire::Schema::Dyn;
static S_ENSURE_AI_SQUADS_OUT: wire::Schema = wire::Schema::Dyn;

/// `ensureAiSquads` over the binary wire.
#[napi(js_name = "ensureAiSquadsWire")]
pub fn ensure_ai_squads_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let ai_clubs: serde_json::Value = wire::read_value(r, &S_ENSURE_AI_SQUADS_0)?;
        let out = &port::ensure_ai_squads(ai_clubs)?;
        wire::write_value(w, out, &S_ENSURE_AI_SQUADS_OUT)?;
        Ok(())
    })
}

static S_PROGRESS_AI_CLUBS_0: wire::Schema = wire::Schema::Dyn;
static S_PROGRESS_AI_CLUBS_OUT: wire::Schema = wire::Schema::Dyn;

/// `progressAiClubs` over the binary wire.
#[napi(js_name = "progressAiClubsWire")]
pub fn progress_ai_clubs_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let ai_clubs: serde_json::Value = wire::read_value(r, &S_PROGRESS_AI_CLUBS_0)?;
        let out = &port::progress_ai_clubs(ai_clubs)?;
        wire::write_value(w, out, &S_PROGRESS_AI_CLUBS_OUT)?;
        Ok(())
    })
}

static S_CREATE_PYRAMID_0: wire::Schema = wire::Schema::Dyn;
static S_CREATE_PYRAMID_1: wire::Schema = wire::Schema::Dyn;
static S_CREATE_PYRAMID_OUT: wire::Schema = wire::Schema::Dyn;

/// `createPyramid` over the binary wire.
#[napi(js_name = "createPyramidWire")]
pub fn create_pyramid_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let player_club_name: serde_json::Value = wire::read_value(r, &S_CREATE_PYRAMID_0)?;
        let player_tier: serde_json::Value = wire::read_value(r, &S_CREATE_PYRAMID_1)?;
        let out = &port::create_pyramid(player_club_name, player_tier)?;
        wire::write_value(w, out, &S_CREATE_PYRAMID_OUT)?;
        Ok(())
    })
}

static S_TEAMS_FOR_TIER_0: wire::Schema = wire::Schema::Dyn;
static S_TEAMS_FOR_TIER_1: wire::Schema = wire::Schema::Dyn;
static S_TEAMS_FOR_TIER_2: wire::Schema = wire::Schema::Dyn;
static S_TEAMS_FOR_TIER_3: wire::Schema = wire::Schema::Dyn;
static S_TEAMS_FOR_TIER_OUT: wire::Schema = wire::Schema::Dyn;

/// `teamsForTier` over the binary wire.
#[napi(js_name = "teamsForTierWire")]
pub fn teams_for_tier_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let ai_clubs: serde_json::Value = wire::read_value(r, &S_TEAMS_FOR_TIER_0)?;
        let tier: serde_json::Value = wire::read_value(r, &S_TEAMS_FOR_TIER_1)?;
        let player_club_name: serde_json::Value = wire::read_value(r, &S_TEAMS_FOR_TIER_2)?;
        let player_tier: serde_json::Value = wire::read_value(r, &S_TEAMS_FOR_TIER_3)?;
        let out = &port::teams_for_tier(ai_clubs, tier, player_club_name, player_tier)?;
        wire::write_value(w, out, &S_TEAMS_FOR_TIER_OUT)?;
        Ok(())
    })
}

static S_CLUB_STRENGTH_0: wire::Schema = wire::Schema::Dyn;
static S_CLUB_STRENGTH_1: wire::Schema = wire::Schema::Dyn;
static S_CLUB_STRENGTH_OUT: wire::Schema = wire::Schema::Dyn;

/// `clubStrength` over the binary wire.
#[napi(js_name = "clubStrengthWire")]
pub fn club_strength_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let ai_clubs: serde_json::Value = wire::read_value(r, &S_CLUB_STRENGTH_0)?;
        let name: serde_json::Value = wire::read_value(r, &S_CLUB_STRENGTH_1)?;
        let fallback: Option<f64> = r.opt_js(|r| r.f64())?;
        let out = &port::club_strength(ai_clubs, name, fallback)?;
        wire::write_value(w, out, &S_CLUB_STRENGTH_OUT)?;
        Ok(())
    })
}

static S_PAIRINGS_FOR_ROUND_0: wire::Schema = wire::Schema::Dyn;
static S_PAIRINGS_FOR_ROUND_1: wire::Schema = wire::Schema::Dyn;
static S_PAIRINGS_FOR_ROUND_OUT: wire::Schema = wire::Schema::Dyn;

/// `pairingsForRound` over the binary wire.
#[napi(js_name = "pairingsForRoundWire")]
pub fn pairings_for_round_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let teams: serde_json::Value = wire::read_value(r, &S_PAIRINGS_FOR_ROUND_0)?;
        let round: serde_json::Value = wire::read_value(r, &S_PAIRINGS_FOR_ROUND_1)?;
        let out = &port::pairings_for_round(teams, round)?;
        wire::write_value(w, out, &S_PAIRINGS_FOR_ROUND_OUT)?;
        Ok(())
    })
}

static S_EMPTY_TABLE_0: wire::Schema = wire::Schema::Dyn;
static S_EMPTY_TABLE_OUT: wire::Schema = wire::Schema::Dyn;

/// `emptyTable` over the binary wire.
#[napi(js_name = "emptyTableWire")]
pub fn empty_table_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let teams: serde_json::Value = wire::read_value(r, &S_EMPTY_TABLE_0)?;
        let out = &port::empty_table(teams)?;
        wire::write_value(w, out, &S_EMPTY_TABLE_OUT)?;
        Ok(())
    })
}

static S_APPLY_RESULT_0: wire::Schema = wire::Schema::Dyn;
static S_APPLY_RESULT_1: wire::Schema = wire::Schema::Dyn;
static S_APPLY_RESULT_2: wire::Schema = wire::Schema::Dyn;
static S_APPLY_RESULT_3: wire::Schema = wire::Schema::Dyn;
static S_APPLY_RESULT_4: wire::Schema = wire::Schema::Dyn;
static S_APPLY_RESULT_OUT: wire::Schema = wire::Schema::Dyn;

/// `applyResult` over the binary wire.
#[napi(js_name = "applyResultWire")]
pub fn apply_result_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let table: serde_json::Value = wire::read_value(r, &S_APPLY_RESULT_0)?;
        let home: serde_json::Value = wire::read_value(r, &S_APPLY_RESULT_1)?;
        let away: serde_json::Value = wire::read_value(r, &S_APPLY_RESULT_2)?;
        let home_goals: serde_json::Value = wire::read_value(r, &S_APPLY_RESULT_3)?;
        let away_goals: serde_json::Value = wire::read_value(r, &S_APPLY_RESULT_4)?;
        let out = &port::apply_result(table, home, away, home_goals, away_goals)?;
        wire::write_value(w, out, &S_APPLY_RESULT_OUT)?;
        Ok(())
    })
}

static S_SORT_TABLE_0: wire::Schema = wire::Schema::Dyn;
static S_SORT_TABLE_OUT: wire::Schema = wire::Schema::Dyn;

/// `sortTable` over the binary wire.
#[napi(js_name = "sortTableWire")]
pub fn sort_table_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let table: serde_json::Value = wire::read_value(r, &S_SORT_TABLE_0)?;
        let out = &port::sort_table(table)?;
        wire::write_value(w, out, &S_SORT_TABLE_OUT)?;
        Ok(())
    })
}

static S_SIMULATE_OTHER_TIERS_0: wire::Schema = wire::Schema::Dyn;
static S_SIMULATE_OTHER_TIERS_1: wire::Schema = wire::Schema::Dyn;
static S_SIMULATE_OTHER_TIERS_OUT: wire::Schema = wire::Schema::Dyn;

/// `simulateOtherTiers` over the binary wire.
#[napi(js_name = "simulateOtherTiersWire")]
pub fn simulate_other_tiers_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let world: serde_json::Value = wire::read_value(r, &S_SIMULATE_OTHER_TIERS_0)?;
        let week: serde_json::Value = wire::read_value(r, &S_SIMULATE_OTHER_TIERS_1)?;
        let out = &port::simulate_other_tiers(world, week)?;
        wire::write_value(w, out, &S_SIMULATE_OTHER_TIERS_OUT)?;
        Ok(())
    })
}

static S_TABLE_FROM_SCHEDULE_0: wire::Schema = wire::Schema::Dyn;
static S_TABLE_FROM_SCHEDULE_1: wire::Schema = wire::Schema::Dyn;
static S_TABLE_FROM_SCHEDULE_OUT: wire::Schema = wire::Schema::Dyn;

/// `tableFromSchedule` over the binary wire.
#[napi(js_name = "tableFromScheduleWire")]
pub fn table_from_schedule_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let schedule: serde_json::Value = wire::read_value(r, &S_TABLE_FROM_SCHEDULE_0)?;
        let teams: serde_json::Value = wire::read_value(r, &S_TABLE_FROM_SCHEDULE_1)?;
        let out = &port::table_from_schedule(schedule, teams)?;
        wire::write_value(w, out, &S_TABLE_FROM_SCHEDULE_OUT)?;
        Ok(())
    })
}

static S_LEAGUE_PRIZE_MONEY_0: wire::Schema = wire::Schema::Dyn;
static S_LEAGUE_PRIZE_MONEY_1: wire::Schema = wire::Schema::Dyn;
static S_LEAGUE_PRIZE_MONEY_OUT: wire::Schema = wire::Schema::Dyn;

/// `leaguePrizeMoney` over the binary wire.
#[napi(js_name = "leaguePrizeMoneyWire")]
pub fn league_prize_money_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let tier: serde_json::Value = wire::read_value(r, &S_LEAGUE_PRIZE_MONEY_0)?;
        let position: serde_json::Value = wire::read_value(r, &S_LEAGUE_PRIZE_MONEY_1)?;
        let out = &port::league_prize_money(tier, position)?;
        wire::write_value(w, out, &S_LEAGUE_PRIZE_MONEY_OUT)?;
        Ok(())
    })
}

static S_PROCESS_PROMOTION_RELEGATION_0: wire::Schema = wire::Schema::Dyn;
static S_PROCESS_PROMOTION_RELEGATION_1: wire::Schema = wire::Schema::Dyn;
static S_PROCESS_PROMOTION_RELEGATION_2: wire::Schema = wire::Schema::Dyn;
static S_PROCESS_PROMOTION_RELEGATION_OUT: wire::Schema = wire::Schema::Dyn;

/// `processPromotionRelegation` over the binary wire.
#[napi(js_name = "processPromotionRelegationWire")]
pub fn process_promotion_relegation_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let world: serde_json::Value = wire::read_value(r, &S_PROCESS_PROMOTION_RELEGATION_0)?;
        let player_table: serde_json::Value =
            wire::read_value(r, &S_PROCESS_PROMOTION_RELEGATION_1)?;
        let player_club_name: serde_json::Value =
            wire::read_value(r, &S_PROCESS_PROMOTION_RELEGATION_2)?;
        let out = &port::process_promotion_relegation(world, player_table, player_club_name)?;
        wire::write_value(w, out, &S_PROCESS_PROMOTION_RELEGATION_OUT)?;
        Ok(())
    })
}

static S_CREATE_CUP_0: wire::Schema = wire::Schema::Dyn;
static S_CREATE_CUP_1: wire::Schema = wire::Schema::Dyn;
static S_CREATE_CUP_2: wire::Schema = wire::Schema::Dyn;
static S_CREATE_CUP_OUT: wire::Schema = wire::Schema::Dyn;

/// `createCup` over the binary wire.
#[napi(js_name = "createCupWire")]
pub fn create_cup_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let cup_id: serde_json::Value = wire::read_value(r, &S_CREATE_CUP_0)?;
        let world: serde_json::Value = wire::read_value(r, &S_CREATE_CUP_1)?;
        let player_club_name: serde_json::Value = wire::read_value(r, &S_CREATE_CUP_2)?;
        let player_club_id: Option<String> = r.opt_js(|r| r.string16())?;
        let out = &port::create_cup(cup_id, world, player_club_name, player_club_id)?;
        wire::write_value(w, out, &S_CREATE_CUP_OUT)?;
        Ok(())
    })
}

static S_CREATE_SUPER_CUP_0: wire::Schema = wire::Schema::Dyn;
static S_CREATE_SUPER_CUP_1: wire::Schema = wire::Schema::Dyn;
static S_CREATE_SUPER_CUP_2: wire::Schema = wire::Schema::Dyn;
static S_CREATE_SUPER_CUP_3: wire::Schema = wire::Schema::Dyn;
static S_CREATE_SUPER_CUP_OUT: wire::Schema = wire::Schema::Dyn;

/// `createSuperCup` over the binary wire.
#[napi(js_name = "createSuperCupWire")]
pub fn create_super_cup_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let league_winner: serde_json::Value = wire::read_value(r, &S_CREATE_SUPER_CUP_0)?;
        let cup_winner: serde_json::Value = wire::read_value(r, &S_CREATE_SUPER_CUP_1)?;
        let world: serde_json::Value = wire::read_value(r, &S_CREATE_SUPER_CUP_2)?;
        let player_club_name: serde_json::Value = wire::read_value(r, &S_CREATE_SUPER_CUP_3)?;
        let player_club_id: Option<String> = r.opt_js(|r| r.string16())?;
        let out = &port::create_super_cup(
            league_winner,
            cup_winner,
            world,
            player_club_name,
            player_club_id,
        )?;
        wire::write_value(w, out, &S_CREATE_SUPER_CUP_OUT)?;
        Ok(())
    })
}

static S_PLAYER_CUP_TIE_0: wire::Schema = wire::Schema::Dyn;
static S_PLAYER_CUP_TIE_1: wire::Schema = wire::Schema::Dyn;
static S_PLAYER_CUP_TIE_OUT: wire::Schema = wire::Schema::Dyn;

/// `playerCupTie` over the binary wire.
#[napi(js_name = "playerCupTieWire")]
pub fn player_cup_tie_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let cup: serde_json::Value = wire::read_value(r, &S_PLAYER_CUP_TIE_0)?;
        let player_club_name: serde_json::Value = wire::read_value(r, &S_PLAYER_CUP_TIE_1)?;
        let player_club_id: Option<String> = r.opt_js(|r| r.string16())?;
        let out = &port::player_cup_tie(cup, player_club_name, player_club_id)?;
        wire::write_value(w, out, &S_PLAYER_CUP_TIE_OUT)?;
        Ok(())
    })
}

static S_CUP_ROUND_THIS_WEEK_0: wire::Schema = wire::Schema::Dyn;
static S_CUP_ROUND_THIS_WEEK_OUT: wire::Schema = wire::Schema::Dyn;

/// `cupRoundThisWeek` over the binary wire.
#[napi(js_name = "cupRoundThisWeekWire")]
pub fn cup_round_this_week_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let week: serde_json::Value = wire::read_value(r, &S_CUP_ROUND_THIS_WEEK_0)?;
        let out = &port::cup_round_this_week(week)?;
        wire::write_value(w, out, &S_CUP_ROUND_THIS_WEEK_OUT)?;
        Ok(())
    })
}

static S_SIMULATE_CUP_ROUND_0: wire::Schema = wire::Schema::Dyn;
static S_SIMULATE_CUP_ROUND_1: wire::Schema = wire::Schema::Dyn;
static S_SIMULATE_CUP_ROUND_2: wire::Schema = wire::Schema::Dyn;
static S_SIMULATE_CUP_ROUND_3: wire::Schema = wire::Schema::Dyn;
static S_SIMULATE_CUP_ROUND_4: wire::Schema = wire::Schema::Dyn;
static S_SIMULATE_CUP_ROUND_OUT: wire::Schema = wire::Schema::Dyn;

/// `simulateCupRound` over the binary wire.
#[napi(js_name = "simulateCupRoundWire")]
pub fn simulate_cup_round_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let cup: serde_json::Value = wire::read_value(r, &S_SIMULATE_CUP_ROUND_0)?;
        let world: serde_json::Value = wire::read_value(r, &S_SIMULATE_CUP_ROUND_1)?;
        let player_club: serde_json::Value = wire::read_value(r, &S_SIMULATE_CUP_ROUND_2)?;
        let build_opponent: serde_json::Value = wire::read_value(r, &S_SIMULATE_CUP_ROUND_3)?;
        let simulate_player_tie: serde_json::Value = wire::read_value(r, &S_SIMULATE_CUP_ROUND_4)?;
        let out = &port::simulate_cup_round(
            cup,
            world,
            player_club,
            build_opponent,
            simulate_player_tie,
        )?;
        wire::write_value(w, out, &S_SIMULATE_CUP_ROUND_OUT)?;
        Ok(())
    })
}

static S_CONTINENTAL_QUALIFICATION_0: wire::Schema = wire::Schema::Dyn;
static S_CONTINENTAL_QUALIFICATION_OUT: wire::Schema = wire::Schema::Dyn;

/// `continentalQualification` over the binary wire.
#[napi(js_name = "continentalQualificationWire")]
pub fn continental_qualification_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let position: serde_json::Value = wire::read_value(r, &S_CONTINENTAL_QUALIFICATION_0)?;
        let out = &port::continental_qualification(position)?;
        wire::write_value(w, out, &S_CONTINENTAL_QUALIFICATION_OUT)?;
        Ok(())
    })
}

static S_CREATE_CONTINENTAL_CAMPAIGN_0: wire::Schema = wire::Schema::Dyn;
static S_CREATE_CONTINENTAL_CAMPAIGN_OUT: wire::Schema = wire::Schema::Dyn;

/// `createContinentalCampaign` over the binary wire.
#[napi(js_name = "createContinentalCampaignWire")]
pub fn create_continental_campaign_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let competition_id: serde_json::Value =
            wire::read_value(r, &S_CREATE_CONTINENTAL_CAMPAIGN_0)?;
        let out = &port::create_continental_campaign(competition_id)?;
        wire::write_value(w, out, &S_CREATE_CONTINENTAL_CAMPAIGN_OUT)?;
        Ok(())
    })
}

static S_SIMULATE_CONTINENTAL_WEEK_0: wire::Schema = wire::Schema::Dyn;
static S_SIMULATE_CONTINENTAL_WEEK_1: wire::Schema = wire::Schema::Dyn;
static S_SIMULATE_CONTINENTAL_WEEK_2: wire::Schema = wire::Schema::Dyn;
static S_SIMULATE_CONTINENTAL_WEEK_OUT: wire::Schema = wire::Schema::Dyn;

/// `simulateContinentalWeek` over the binary wire.
#[napi(js_name = "simulateContinentalWeekWire")]
pub fn simulate_continental_week_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let campaign: serde_json::Value = wire::read_value(r, &S_SIMULATE_CONTINENTAL_WEEK_0)?;
        let week: serde_json::Value = wire::read_value(r, &S_SIMULATE_CONTINENTAL_WEEK_1)?;
        let player_strength: serde_json::Value =
            wire::read_value(r, &S_SIMULATE_CONTINENTAL_WEEK_2)?;
        let ai_strength_modifier: Option<f64> = r.opt_js(|r| r.f64())?;
        let out = &port::simulate_continental_week(
            campaign,
            week,
            player_strength,
            ai_strength_modifier,
        )?;
        wire::write_value(w, out, &S_SIMULATE_CONTINENTAL_WEEK_OUT)?;
        Ok(())
    })
}
