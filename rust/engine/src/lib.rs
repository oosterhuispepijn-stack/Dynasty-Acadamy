//! The whole engine as one library: every unit's `port.rs`, included in place (ADR-015).
//!
//! Each unit crate in `rust/<unit>-rs` keeps its own `src/port.rs` (what `gate` checks) and
//! depends on this crate to call the other units as `engine::<unit>`. Here every port is
//! compiled once, so module state the original keeps per module (the RNG, id counters) exists
//! once, as in the JS app.

#![forbid(unsafe_code)]

extern crate self as engine;

/// The generated JS helpers every port uses as `crate::js` (identical in every unit crate).
#[path = "../../rng-rs/src/js.rs"]
pub mod js;

#[path = "../../rng-rs/src/port.rs"]
pub mod rng;
#[path = "../../constants-rs/src/port.rs"]
pub mod constants;
#[path = "../../dateutils-rs/src/port.rs"]
pub mod date_utils;
#[path = "../../formationlayouts-rs/src/port.rs"]
pub mod formation_layouts;
#[path = "../../gamemodes-rs/src/port.rs"]
pub mod game_modes;
#[path = "../../scouting-rs/src/port.rs"]
pub mod scouting;
#[path = "../../difficulty-rs/src/port.rs"]
pub mod difficulty;
#[path = "../../economy-rs/src/port.rs"]
pub mod economy;
#[path = "../../player-rs/src/port.rs"]
pub mod player;
#[path = "../../events-rs/src/port.rs"]
pub mod events;
#[path = "../../legacy-rs/src/port.rs"]
pub mod legacy;
#[path = "../../staff-rs/src/port.rs"]
pub mod staff;
#[path = "../../playerdisplay-rs/src/port.rs"]
pub mod player_display;
#[path = "../../promises-rs/src/port.rs"]
pub mod promises;
#[path = "../../match-rs/src/port.rs"]
pub mod r#match;
#[path = "../../clubsystems-rs/src/port.rs"]
pub mod club_systems;
#[path = "../../objectives-rs/src/port.rs"]
pub mod objectives;
#[path = "../../lineup-rs/src/port.rs"]
pub mod lineup;
#[path = "../../transfers-rs/src/port.rs"]
pub mod transfers;
#[path = "../../league-rs/src/port.rs"]
pub mod league;
#[path = "../../scoutingmissions-rs/src/port.rs"]
pub mod scouting_missions;
#[path = "../../recruitment-rs/src/port.rs"]
pub mod recruitment;
#[path = "../../youth-rs/src/port.rs"]
pub mod youth;
#[path = "../../engine-rs/src/port.rs"]
pub mod game;
#[path = "../../savecompatibility-rs/src/port.rs"]
pub mod save_compatibility;
#[path = "../../matchflow-rs/src/port.rs"]
pub mod match_flow;

/// The game loop without a UI: what the Dioxus app and the headless simulation share (ADR-031).
pub mod session;

/// Headless simulation over many seasons (Priority 1, Phase A).
pub mod sim;

/// The fixture calendar: every senior match of the club, with rest days (Priority 1, Phase C).
pub mod calendar;

/// The youth contract ladder and retain-or-release decisions (Priority 1, Phase D).
pub mod youth_contracts;

/// Squad registration and homegrown rules (Priority 1, Phase E).
pub mod registration;

/// Academy intake potential and uncertainty (Priority 1, Phase F).
pub mod intake;

/// Board objectives, reviews, warnings and spending limits (Priority 1, Phase G).
pub mod board;

/// Transfer compensation and clauses (Priority 1, Phase H).
pub mod compensation;

/// Financial regulations and the repaired economy (Priority 1, Phase I).
pub mod finance;

/// Free agents: unattached players who sign for wages only.
pub mod free_agents;
