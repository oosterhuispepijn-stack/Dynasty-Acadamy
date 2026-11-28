//! One module per React component in `src/components`.

mod calendar;
mod dashboard;
mod face;
mod icon;
mod sidebar;
mod stubs;

pub use calendar::CalendarModal;
pub use dashboard::Dashboard;
pub use face::{Face, age_of, seed_of};
pub use icon::{Icon, MatchEvent};
pub use sidebar::Sidebar;
pub use stubs::*;
