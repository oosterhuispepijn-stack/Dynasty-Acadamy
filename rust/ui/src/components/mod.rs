//! One module per React component in `src/components`.

mod calendar;
mod common;
mod dashboard;
mod face;
mod icon;
mod sidebar;
mod squad;
mod player_modal;
mod compare_modal;
mod formation_pitch;
mod tactics;
mod matchday;
mod analytics;
mod scouting;
mod staff;
mod inbox;
mod stubs;

pub use calendar::CalendarModal;
pub use dashboard::Dashboard;
pub use face::{Face, age_of, seed_of};
pub use icon::{Icon, MatchEvent};
pub use sidebar::Sidebar;
pub use squad::{Squad};
pub use player_modal::{PlayerModal};
pub use compare_modal::{PlayerCompareModal};
pub use formation_pitch::{FormationPitch, LineupPickerModal};
pub use tactics::{Tactics};
pub use matchday::{MatchdayView};
pub use analytics::{Analytics};
pub use scouting::{Scouting, Shortlist};
pub use staff::{StaffScreen};
pub use inbox::{Inbox};
pub use stubs::*;
