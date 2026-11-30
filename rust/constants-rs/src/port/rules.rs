//! Tunable numbers for the Priority 1 rules (ADR-031). Everything a designer may want to change
//! lives here, not inline in the systems that use it.

// --- Contracts (Phase B; the youth ladder of Phase D replaces the academy rule) ---

/// An academy player whose contract runs out is kept for a year at this potential or above.
pub const ACADEMY_RETAIN_POTENTIAL: f64 = 70.0;
/// Length of that one-year renewal.
pub const ACADEMY_RETAIN_YEARS: f64 = 1.0;
/// A new save's senior contracts run this many years, drawn evenly.
pub const STARTING_CONTRACT_YEARS: (f64, f64) = (1.0, 4.0);
/// The longest contract an under-18 may sign.
pub const MAX_CONTRACT_YEARS_UNDER_18: f64 = 3.0;
/// The longest contract anyone may sign.
pub const MAX_CONTRACT_YEARS: f64 = 5.0;

// --- Fixture calendar (Phase C). Days: 1 = Monday ... 7 = Sunday. ---

/// League rounds are played on Saturday or Sunday.
pub const LEAGUE_DAYS: [f64; 2] = [6.0, 7.0];
/// Continental games are on Tuesday.
pub const CONTINENTAL_DAY: f64 = 2.0;
/// Domestic cup ties (National Cup, League Cup, Super Cup) are on Wednesday...
pub const CUP_DAY: f64 = 3.0;
/// ...or on these days, in order, when Wednesday would leave a club no rest day.
pub const CUP_FALLBACK_DAYS: [f64; 2] = [4.0, 5.0];
/// Full rest days a club gets between two matches.
pub const MIN_REST_DAYS: f64 = 1.0;

/// Continental group games (three; two wins go through) and knockout rounds, by week.
pub const CONTINENTAL_GROUP_WEEKS: [f64; 3] = [8.0, 11.0, 14.0];
pub const CONTINENTAL_KNOCKOUT_WEEKS: [f64; 4] = [22.0, 26.0, 30.0, 33.0];
pub const CONTINENTAL_KNOCKOUT_ROUNDS: [&str; 4] =
    ["Round of 16", "Quarter-Final", "Semi-Final", "Final"];
/// Continental opponents' strength before the difficulty's AI modifier: group, knockout.
pub const CONTINENTAL_GROUP_STRENGTH: (f64, f64) = (68.0, 90.0);
pub const CONTINENTAL_KNOCKOUT_STRENGTH: (f64, f64) = (72.0, 92.0);
/// Share of the competition's prize paid per continental win.
pub const CONTINENTAL_WIN_PRIZE_SHARE: f64 = 1.0 / 8.0;
/// Foreign clubs met in continental competitions (fictional).
pub const CONTINENTAL_CLUBS: [&str; 24] = [
    "Porto Azul", "Real Valdora", "Sporting Lisvana", "Ajax Noordhaven", "Olympique Marlon",
    "Dynamo Kurev", "Inter Castellano", "Bayern Edelsee", "Celtic Glenmoor", "Galatas Bosfor",
    "Benfica Tajo", "Zenit Nevagrad", "Club Brugeval", "PSV Eindmark", "Shakhtar Donval",
    "Lazio Albano", "Atletico Sorvan", "Feyenoord Maasburg", "Basel Rheinau", "Salzburg Alpen",
    "Red Star Danub", "Copenhagen Oresund", "Anderlecht Senne", "Napoli Vesuvio",
];

// --- Fitness (Phase C) ---

/// Fitness a healthy player recovers each day (on top of the medical bonus, below).
pub const DAILY_FITNESS_RECOVERY: f64 = 2.5;
/// Fitness an injured player recovers each day.
pub const DAILY_FITNESS_RECOVERY_INJURED: f64 = 1.0;
/// The weekly medical/sports-science recovery bonus is spread over the week: bonus / 7 a day.
pub const MEDICAL_RECOVERY_DAYS: f64 = 7.0;
/// Below this match fitness a player's injury risk rises...
pub const FATIGUE_INJURY_THRESHOLD: f64 = 75.0;
/// ...by +100% for every this many points below it.
pub const FATIGUE_INJURY_SCALE: f64 = 25.0;
/// Auto-picked line-ups leave out players below this fitness when enough fit ones are left.
pub const ROTATION_FITNESS_FLOOR: f64 = 60.0;
