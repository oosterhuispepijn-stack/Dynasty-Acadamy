//! JS bindings for `src/logic/transfers.js`: generated from the signatures in `port.rs` by rust-anything.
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

/// `pickSaleBuyer`.
#[napi(js_name = "pickSaleBuyer")]
pub fn pick_sale_buyer(world: String, player: String) -> napi::Result<String> {
    run(move || {
        let world = crate::js::from_json(&world)?;
        let player = crate::js::from_json(&player)?;
        let out = port::pick_sale_buyer(world, player)?;
        crate::js::to_json(&out)
    })
}

/// `computeSaleValuation`.
#[napi(js_name = "computeSaleValuation")]
pub fn compute_sale_valuation(
    player: String,
    sell_on_pct: Option<f64>,
    world: String,
) -> napi::Result<String> {
    run(move || {
        let player = crate::js::from_json(&player)?;
        let world = crate::js::from_json(&world)?;
        let out = port::compute_sale_valuation(player, sell_on_pct, world)?;
        crate::js::to_json(&out)
    })
}

/// `createSellOnClause`.
#[napi(js_name = "createSellOnClause")]
pub fn create_sell_on_clause(arg0: String) -> napi::Result<String> {
    run(move || {
        let arg0 = crate::js::from_json(&arg0)?;
        let out = port::create_sell_on_clause(arg0)?;
        crate::js::to_json(&out)
    })
}

/// `processSellOnClauses`.
#[napi(js_name = "processSellOnClauses")]
pub fn process_sell_on_clauses(
    clauses: String,
    season: String,
    arg2: String,
) -> napi::Result<String> {
    run(move || {
        let clauses = crate::js::from_json(&clauses)?;
        let season = crate::js::from_json(&season)?;
        let arg2 = crate::js::from_json(&arg2)?;
        let out = port::process_sell_on_clauses(clauses, season, arg2)?;
        crate::js::to_json(&out)
    })
}

/// `playerAcceptsMove`.
#[napi(js_name = "playerAcceptsMove")]
pub fn player_accepts_move(player: String, club: String, context: String) -> napi::Result<String> {
    run(move || {
        let player = crate::js::from_json(&player)?;
        let club = crate::js::from_json(&club)?;
        let context = crate::js::from_json(&context)?;
        let out = port::player_accepts_move(player, club, context)?;
        crate::js::to_json(&out)
    })
}

/// `settlingInMorale`.
#[napi(js_name = "settlingInMorale")]
pub fn settling_in_morale(player: String) -> napi::Result<String> {
    run(move || {
        let player = crate::js::from_json(&player)?;
        let out = port::settling_in_morale(player)?;
        crate::js::to_json(&out)
    })
}

/// `evaluateBid`.
#[napi(js_name = "evaluateBid")]
pub fn evaluate_bid(player: String, bid_amount: String) -> napi::Result<String> {
    run(move || {
        let player = crate::js::from_json(&player)?;
        let bid_amount = crate::js::from_json(&bid_amount)?;
        let out = port::evaluate_bid(player, bid_amount)?;
        crate::js::to_json(&out)
    })
}

/// `evaluateContractOffer`.
#[napi(js_name = "evaluateContractOffer")]
pub fn evaluate_contract_offer(
    player: String,
    club: String,
    wage_offer: String,
    years: String,
) -> napi::Result<String> {
    run(move || {
        let player = crate::js::from_json(&player)?;
        let club = crate::js::from_json(&club)?;
        let wage_offer = crate::js::from_json(&wage_offer)?;
        let years = crate::js::from_json(&years)?;
        let out = port::evaluate_contract_offer(player, club, wage_offer, years)?;
        crate::js::to_json(&out)
    })
}

/// `generateIncomingOffers`.
#[napi(js_name = "generateIncomingOffers")]
pub fn generate_incoming_offers(club: String, world: String, week: String) -> napi::Result<String> {
    run(move || {
        let club = crate::js::from_json(&club)?;
        let world = crate::js::from_json(&world)?;
        let week = crate::js::from_json(&week)?;
        let out = port::generate_incoming_offers(club, world, week)?;
        crate::js::to_json(&out)
    })
}

/// `generateAgentOffer`.
#[napi(js_name = "generateAgentOffer")]
pub fn generate_agent_offer(player_id_counter: String, week: String) -> napi::Result<String> {
    run(move || {
        let player_id_counter = crate::js::from_json(&player_id_counter)?;
        let week = crate::js::from_json(&week)?;
        let out = port::generate_agent_offer(player_id_counter, week)?;
        crate::js::to_json(&out)
    })
}

/// `canLoanOut`.
#[napi(js_name = "canLoanOut")]
pub fn can_loan_out(player: String) -> napi::Result<String> {
    run(move || {
        let player = crate::js::from_json(&player)?;
        let out = port::can_loan_out(player)?;
        crate::js::to_json(&out)
    })
}

/// `loanDestination`.
#[napi(js_name = "loanDestination")]
pub fn loan_destination(world: String) -> napi::Result<String> {
    run(move || {
        let world = crate::js::from_json(&world)?;
        let out = port::loan_destination(world)?;
        crate::js::to_json(&out)
    })
}

/// `poachingCompensation`.
#[napi(js_name = "poachingCompensation")]
pub fn poaching_compensation(player: String) -> napi::Result<String> {
    run(move || {
        let player = crate::js::from_json(&player)?;
        let out = port::poaching_compensation(player)?;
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

static S_PICK_SALE_BUYER_0: wire::Schema = wire::Schema::Dyn;
static S_PICK_SALE_BUYER_1: wire::Schema = wire::Schema::Dyn;
static S_PICK_SALE_BUYER_OUT: wire::Schema = wire::Schema::Dyn;

/// `pickSaleBuyer` over the binary wire.
#[napi(js_name = "pickSaleBuyerWire")]
pub fn pick_sale_buyer_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let world: serde_json::Value = wire::read_value(r, &S_PICK_SALE_BUYER_0)?;
        let player: serde_json::Value = wire::read_value(r, &S_PICK_SALE_BUYER_1)?;
        let out = &port::pick_sale_buyer(world, player)?;
        wire::write_value(w, out, &S_PICK_SALE_BUYER_OUT)?;
        Ok(())
    })
}

static S_COMPUTE_SALE_VALUATION_0: wire::Schema = wire::Schema::Dyn;
static S_COMPUTE_SALE_VALUATION_OUT: wire::Schema = wire::Schema::Dyn;

/// `computeSaleValuation` over the binary wire.
#[napi(js_name = "computeSaleValuationWire")]
pub fn compute_sale_valuation_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let player: serde_json::Value = wire::read_value(r, &S_COMPUTE_SALE_VALUATION_0)?;
        let sell_on_pct: Option<f64> = r.opt_js(|r| r.f64())?;
        let world: Option<serde_json::Value> = wire::read_dyn_opt(r)?;
        let out = &port::compute_sale_valuation(player, sell_on_pct, world)?;
        wire::write_value(w, out, &S_COMPUTE_SALE_VALUATION_OUT)?;
        Ok(())
    })
}

static S_CREATE_SELL_ON_CLAUSE_0: wire::Schema = wire::Schema::Dyn;
static S_CREATE_SELL_ON_CLAUSE_OUT: wire::Schema = wire::Schema::Dyn;

/// `createSellOnClause` over the binary wire.
#[napi(js_name = "createSellOnClauseWire")]
pub fn create_sell_on_clause_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let arg0: serde_json::Value = wire::read_value(r, &S_CREATE_SELL_ON_CLAUSE_0)?;
        let out = &port::create_sell_on_clause(arg0)?;
        wire::write_value(w, out, &S_CREATE_SELL_ON_CLAUSE_OUT)?;
        Ok(())
    })
}

static S_PROCESS_SELL_ON_CLAUSES_0: wire::Schema = wire::Schema::Dyn;
static S_PROCESS_SELL_ON_CLAUSES_1: wire::Schema = wire::Schema::Dyn;
static S_PROCESS_SELL_ON_CLAUSES_OUT: wire::Schema = wire::Schema::Dyn;

/// `processSellOnClauses` over the binary wire.
#[napi(js_name = "processSellOnClausesWire")]
pub fn process_sell_on_clauses_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let clauses: serde_json::Value = wire::read_value(r, &S_PROCESS_SELL_ON_CLAUSES_0)?;
        let season: serde_json::Value = wire::read_value(r, &S_PROCESS_SELL_ON_CLAUSES_1)?;
        let arg2: Option<serde_json::Value> = wire::read_dyn_opt(r)?;
        let out = &port::process_sell_on_clauses(clauses, season, arg2)?;
        wire::write_value(w, out, &S_PROCESS_SELL_ON_CLAUSES_OUT)?;
        Ok(())
    })
}

static S_PLAYER_ACCEPTS_MOVE_0: wire::Schema = wire::Schema::Dyn;
static S_PLAYER_ACCEPTS_MOVE_1: wire::Schema = wire::Schema::Dyn;
static S_PLAYER_ACCEPTS_MOVE_OUT: wire::Schema = wire::Schema::Dyn;

/// `playerAcceptsMove` over the binary wire.
#[napi(js_name = "playerAcceptsMoveWire")]
pub fn player_accepts_move_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let player: serde_json::Value = wire::read_value(r, &S_PLAYER_ACCEPTS_MOVE_0)?;
        let club: serde_json::Value = wire::read_value(r, &S_PLAYER_ACCEPTS_MOVE_1)?;
        let context: Option<serde_json::Value> = wire::read_dyn_opt(r)?;
        let out = &port::player_accepts_move(player, club, context)?;
        wire::write_value(w, out, &S_PLAYER_ACCEPTS_MOVE_OUT)?;
        Ok(())
    })
}

static S_SETTLING_IN_MORALE_0: wire::Schema = wire::Schema::Dyn;
static S_SETTLING_IN_MORALE_OUT: wire::Schema = wire::Schema::Dyn;

/// `settlingInMorale` over the binary wire.
#[napi(js_name = "settlingInMoraleWire")]
pub fn settling_in_morale_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let player: serde_json::Value = wire::read_value(r, &S_SETTLING_IN_MORALE_0)?;
        let out = &port::settling_in_morale(player)?;
        wire::write_value(w, out, &S_SETTLING_IN_MORALE_OUT)?;
        Ok(())
    })
}

static S_EVALUATE_BID_0: wire::Schema = wire::Schema::Dyn;
static S_EVALUATE_BID_1: wire::Schema = wire::Schema::Dyn;
static S_EVALUATE_BID_OUT: wire::Schema = wire::Schema::Dyn;

/// `evaluateBid` over the binary wire.
#[napi(js_name = "evaluateBidWire")]
pub fn evaluate_bid_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let player: serde_json::Value = wire::read_value(r, &S_EVALUATE_BID_0)?;
        let bid_amount: serde_json::Value = wire::read_value(r, &S_EVALUATE_BID_1)?;
        let out = &port::evaluate_bid(player, bid_amount)?;
        wire::write_value(w, out, &S_EVALUATE_BID_OUT)?;
        Ok(())
    })
}

static S_EVALUATE_CONTRACT_OFFER_0: wire::Schema = wire::Schema::Dyn;
static S_EVALUATE_CONTRACT_OFFER_1: wire::Schema = wire::Schema::Dyn;
static S_EVALUATE_CONTRACT_OFFER_2: wire::Schema = wire::Schema::Dyn;
static S_EVALUATE_CONTRACT_OFFER_3: wire::Schema = wire::Schema::Dyn;
static S_EVALUATE_CONTRACT_OFFER_OUT: wire::Schema = wire::Schema::Dyn;

/// `evaluateContractOffer` over the binary wire.
#[napi(js_name = "evaluateContractOfferWire")]
pub fn evaluate_contract_offer_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let player: serde_json::Value = wire::read_value(r, &S_EVALUATE_CONTRACT_OFFER_0)?;
        let club: serde_json::Value = wire::read_value(r, &S_EVALUATE_CONTRACT_OFFER_1)?;
        let wage_offer: serde_json::Value = wire::read_value(r, &S_EVALUATE_CONTRACT_OFFER_2)?;
        let years: serde_json::Value = wire::read_value(r, &S_EVALUATE_CONTRACT_OFFER_3)?;
        let out = &port::evaluate_contract_offer(player, club, wage_offer, years)?;
        wire::write_value(w, out, &S_EVALUATE_CONTRACT_OFFER_OUT)?;
        Ok(())
    })
}

static S_GENERATE_INCOMING_OFFERS_0: wire::Schema = wire::Schema::Dyn;
static S_GENERATE_INCOMING_OFFERS_1: wire::Schema = wire::Schema::Dyn;
static S_GENERATE_INCOMING_OFFERS_2: wire::Schema = wire::Schema::Dyn;
static S_GENERATE_INCOMING_OFFERS_OUT: wire::Schema = wire::Schema::Dyn;

/// `generateIncomingOffers` over the binary wire.
#[napi(js_name = "generateIncomingOffersWire")]
pub fn generate_incoming_offers_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let club: serde_json::Value = wire::read_value(r, &S_GENERATE_INCOMING_OFFERS_0)?;
        let world: serde_json::Value = wire::read_value(r, &S_GENERATE_INCOMING_OFFERS_1)?;
        let week: serde_json::Value = wire::read_value(r, &S_GENERATE_INCOMING_OFFERS_2)?;
        let out = &port::generate_incoming_offers(club, world, week)?;
        wire::write_value(w, out, &S_GENERATE_INCOMING_OFFERS_OUT)?;
        Ok(())
    })
}

static S_GENERATE_AGENT_OFFER_0: wire::Schema = wire::Schema::Dyn;
static S_GENERATE_AGENT_OFFER_1: wire::Schema = wire::Schema::Dyn;
static S_GENERATE_AGENT_OFFER_OUT: wire::Schema = wire::Schema::Dyn;

/// `generateAgentOffer` over the binary wire.
#[napi(js_name = "generateAgentOfferWire")]
pub fn generate_agent_offer_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let player_id_counter: serde_json::Value = wire::read_value(r, &S_GENERATE_AGENT_OFFER_0)?;
        let week: serde_json::Value = wire::read_value(r, &S_GENERATE_AGENT_OFFER_1)?;
        let out = &port::generate_agent_offer(player_id_counter, week)?;
        wire::write_value(w, out, &S_GENERATE_AGENT_OFFER_OUT)?;
        Ok(())
    })
}

static S_CAN_LOAN_OUT_0: wire::Schema = wire::Schema::Dyn;
static S_CAN_LOAN_OUT_OUT: wire::Schema = wire::Schema::Dyn;

/// `canLoanOut` over the binary wire.
#[napi(js_name = "canLoanOutWire")]
pub fn can_loan_out_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let player: serde_json::Value = wire::read_value(r, &S_CAN_LOAN_OUT_0)?;
        let out = &port::can_loan_out(player)?;
        wire::write_value(w, out, &S_CAN_LOAN_OUT_OUT)?;
        Ok(())
    })
}

static S_LOAN_DESTINATION_0: wire::Schema = wire::Schema::Dyn;
static S_LOAN_DESTINATION_OUT: wire::Schema = wire::Schema::Dyn;

/// `loanDestination` over the binary wire.
#[napi(js_name = "loanDestinationWire")]
pub fn loan_destination_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let world: serde_json::Value = wire::read_value(r, &S_LOAN_DESTINATION_0)?;
        let out = &port::loan_destination(world)?;
        wire::write_value(w, out, &S_LOAN_DESTINATION_OUT)?;
        Ok(())
    })
}

static S_POACHING_COMPENSATION_0: wire::Schema = wire::Schema::Dyn;
static S_POACHING_COMPENSATION_OUT: wire::Schema = wire::Schema::Dyn;

/// `poachingCompensation` over the binary wire.
#[napi(js_name = "poachingCompensationWire")]
pub fn poaching_compensation_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let player: serde_json::Value = wire::read_value(r, &S_POACHING_COMPENSATION_0)?;
        let out = &port::poaching_compensation(player)?;
        wire::write_value(w, out, &S_POACHING_COMPENSATION_OUT)?;
        Ok(())
    })
}
