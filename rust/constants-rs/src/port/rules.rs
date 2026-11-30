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
    "Porto Azul",
    "Real Valdora",
    "Sporting Lisvana",
    "Ajax Noordhaven",
    "Olympique Marlon",
    "Dynamo Kurev",
    "Inter Castellano",
    "Bayern Edelsee",
    "Celtic Glenmoor",
    "Galatas Bosfor",
    "Benfica Tajo",
    "Zenit Nevagrad",
    "Club Brugeval",
    "PSV Eindmark",
    "Shakhtar Donval",
    "Lazio Albano",
    "Atletico Sorvan",
    "Feyenoord Maasburg",
    "Basel Rheinau",
    "Salzburg Alpen",
    "Red Star Danub",
    "Copenhagen Oresund",
    "Anderlecht Senne",
    "Napoli Vesuvio",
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
pub const FATIGUE_INJURY_SCALE: f64 = 12.5;
/// Auto-picked line-ups leave out players below this fitness when enough fit ones are left.
pub const ROTATION_FITNESS_FLOOR: f64 = 60.0;

// --- Youth contract ladder (Phase D) ---

/// Ages 13 to this one are on a youth registration (no professional contract).
pub const REGISTRATION_MAX_AGE: f64 = 15.0;
/// The age a scholarship is offered at, and its length range.
pub const SCHOLARSHIP_AGE: f64 = 16.0;
pub const SCHOLARSHIP_YEARS: (f64, f64) = (1.0, 2.0);
/// The first age a professional contract is possible.
pub const FIRST_PRO_AGE: f64 = 17.0;
/// Weekly pay of a youth registration or a scholarship.
pub const SCHOLARSHIP_WAGE: f64 = 250.0;
/// Retained players' default contract length (scholarship / professional), capped by age.
pub const RETAIN_SCHOLARSHIP_YEARS: f64 = 2.0;
pub const RETAIN_PRO_YEARS: f64 = 2.0;
/// Retain-or-release: inbox reminders in these weeks, decisions due by the end of this week.
pub const RETAIN_REMINDER_WEEKS: [f64; 2] = [24.0, 28.0];
pub const RETAIN_DEADLINE_WEEK: f64 = 30.0;
/// Rival clubs approach unsigned 16+ players with an expiring deal from this week to the deadline.
pub const RIVAL_APPROACH_FROM_WEEK: f64 = 20.0;
/// Weekly approach chance for an unsigned player: base + per potential point above 60.
pub const RIVAL_APPROACH_BASE: f64 = 0.01;
pub const RIVAL_APPROACH_PER_POTENTIAL: f64 = 0.002;
/// Offer acceptance for a scholarship or professional deal (clamped to the range below).
pub const OFFER_ACCEPT_BASE: f64 = 0.78;
pub const OFFER_ACCEPT_RANGE: (f64, f64) = (0.1, 0.98);
/// Per point of family trust above or below 50 (0-100 scale).
pub const OFFER_FAMILY_TRUST_WEIGHT: f64 = 0.004;
/// Per point of loyalty above or below 10 (personality, 1-20).
pub const OFFER_LOYALTY_WEIGHT: f64 = 0.02;
/// Per point of agent aggression (1-10).
pub const OFFER_AGENT_WEIGHT: f64 = 0.02;
/// An ambitious player (ambition 15+) at a club below this prestige is harder to keep.
pub const OFFER_AMBITION_PRESTIGE: f64 = 50.0;
pub const OFFER_AMBITION_PENALTY: f64 = 0.1;
/// A clear pathway (academy player already at the senior squad's median skill) helps.
pub const OFFER_PATHWAY_BONUS: f64 = 0.1;
/// A rival's approach before the deadline makes him harder to keep.
pub const OFFER_APPROACH_PENALTY: f64 = 0.15;
/// Academy reputation (prestige) lost for releasing a high-potential player: (potential, cost).
pub const RELEASE_PRESTIGE_COST: [(f64, f64); 2] = [(90.0, 2.0), (80.0, 1.0)];
/// Club-history window: seasons aged 15 to 21 count towards club-trained and homegrown.
pub const TRAINING_AGE_WINDOW: (f64, f64) = (15.0, 21.0);

// --- Squad registration and homegrown rules (Phase E) ---

/// Places on a registered senior list.
pub const SQUAD_LIST_PLACES: usize = 25;
/// Homegrown players a full list needs, and how many of them must be club-trained.
pub const LIST_HOMEGROWN_MIN: usize = 8;
pub const LIST_CLUB_TRAINED_MIN: usize = 4;
/// Players this age or younger at the season's start need no place and may always play.
pub const LIST_EXEMPT_MAX_AGE: f64 = 21.0;
/// Seasons aged 15-21 at the club (club-trained) or in the country (homegrown) that count.
pub const TRAINED_SEASONS: f64 = 3.0;
/// Below this many eligible seniors, academy players this age or older may play as cover.
pub const EMERGENCY_ELIGIBLE_MIN: usize = 14;
pub const EMERGENCY_ACADEMY_MIN_AGE: f64 = 16.0;
/// Migration: the share of existing non-academy and AI seniors marked homegrown (seeded),
/// and the share of AI homegrown players who are club-trained.
pub const MIGRATION_HOMEGROWN_SHARE: f64 = 0.7;
pub const AI_CLUB_TRAINED_SHARE: f64 = 0.5;
/// AI senior squads hold this many players.
pub const AI_SQUAD_SIZE_RANGE: (f64, f64) = (22.0, 28.0);
/// Founder objective: share of club-trained players in the XI of the won Champions League final.
pub const FOUNDER_CLUB_TRAINED_TARGET: f64 = 0.8;

// --- Academy realism (Phase F) ---

/// Intake potential targets at academy level 3 with neutral staff, by difficulty:
/// (difficulty id, share with potential 80+, share with potential 90+).
pub const INTAKE_TARGETS: [(&str, f64, f64); 5] = [
    ("youth-coach", 0.20, 0.04),
    ("academy-director", 0.12, 0.02),
    ("dynasty-architect", 0.09, 0.012),
    ("football-genius", 0.06, 0.007),
    ("legend", 0.04, 0.004),
];
/// Academy level multiplies those rates (levels 1-5).
pub const INTAKE_LEVEL_MULTIPLIER: [f64; 5] = [0.5, 0.75, 1.0, 1.3, 1.6];
/// Head of youth, youth campus and reputation together move the rates by at most this share.
pub const INTAKE_MODIFIER_CAP: f64 = 0.3;
/// Neutral points of those modifiers and their weight per point away from neutral.
pub const INTAKE_NEUTRAL_YOUTH_ABILITY: f64 = 60.0;
pub const INTAKE_YOUTH_ABILITY_WEIGHT: f64 = 0.006;
pub const INTAKE_NEUTRAL_CAMPUS: f64 = 3.0;
pub const INTAKE_CAMPUS_WEIGHT: f64 = 0.05;
pub const INTAKE_NEUTRAL_PRESTIGE: f64 = 50.0;
pub const INTAKE_PRESTIGE_WEIGHT: f64 = 0.002;
/// Intake classes: (class, chance per season, rate multiplier). The standard class's multiplier
/// keeps the long-run average at 1.
pub const INTAKE_GOLDEN: (f64, f64) = (1.0 / 12.0, 2.5);
pub const INTAKE_STRONG: (f64, f64) = (0.25, 1.4);
/// A golden generation spreads over at least this many age groups (13-16 at intake).
pub const GOLDEN_MIN_AGE_GROUPS: usize = 2;
/// Below 80, potential is drawn between these.
pub const INTAKE_POTENTIAL_FLOOR: f64 = 50.0;
/// Uncertainty each season for academy players 15-20: (chance, min, max) of a stall for a
/// dynamic potential of 80+, and of a breakthrough below 75.
pub const POTENTIAL_STALL: (f64, f64, f64) = (0.10, 4.0, 10.0);
pub const POTENTIAL_BREAKTHROUGH: (f64, f64, f64) = (0.06, 5.0, 12.0);

// --- Board objectives (Phase G) ---

/// Board reviews at the end of these weeks (the last one is the season review).
pub const BOARD_REVIEW_WEEKS: [f64; 3] = [12.0, 24.0, 34.0];
/// Confidence per objective at a mid-season review: on track, behind.
pub const BOARD_MID_ON_TRACK: f64 = 1.0;
pub const BOARD_MID_BEHIND: f64 = -1.0;
/// Confidence per objective at the season review: met, missed.
pub const BOARD_FINAL_MET: f64 = 3.0;
pub const BOARD_FINAL_MISSED: f64 = -3.0;
/// The multi-year objective at its deadline: met, missed; and its length in seasons.
pub const BOARD_MULTI_MET: f64 = 10.0;
pub const BOARD_MULTI_MISSED: f64 = -12.0;
pub const BOARD_MULTI_SEASONS: f64 = 3.0;
/// A cup tie won or lost moves confidence like a league result.
pub const BOARD_CUP_WIN: f64 = 1.0;
pub const BOARD_CUP_LOSS: f64 = -1.0;
/// Below these the board warns, then gives a final warning.
pub const BOARD_WARNING: f64 = 35.0;
pub const BOARD_FINAL_WARNING: f64 = 20.0;
/// Dismissal: confidence at or below this, after a final warning, in the difficulties listed.
/// (The "No Sacking" pillar: only Legend Mode may end a career.)
pub const BOARD_DISMISSAL_CONFIDENCE: f64 = 5.0;
pub const BOARD_DISMISSAL_DIFFICULTIES: [&str; 1] = ["legend"];
/// Spending limits on low confidence (outside Legend's dismissal): below the warning line a
/// transfer may cost at most this share of the balance and no upgrades are approved; below the
/// final-warning line no transfer fees at all.
pub const BOARD_RESTRICTED_FEE_SHARE: f64 = 0.2;
/// Season objective shape: academy debuts wanted by academy level 1-5, and the youth share of
/// senior appearances (players 21 or younger) wanted by tier 1-4.
pub const BOARD_DEBUTS_BY_LEVEL: [f64; 5] = [1.0, 1.0, 2.0, 2.0, 3.0];
pub const BOARD_YOUTH_SHARE_BY_TIER: [f64; 4] = [0.08, 0.12, 0.15, 0.18];
/// Cup target round index (0 = first round) for the National Cup by tier 1-4.
pub const BOARD_CUP_ROUND_BY_TIER: [f64; 4] = [3.0, 2.0, 1.0, 1.0];

// --- Transfer compensation (Phase H) ---

/// Training compensation per season trained (aged 15-21, at least one), by academy level 1-5.
pub const TRAINING_COMP_PER_SEASON: [f64; 5] = [10_000.0, 20_000.0, 40_000.0, 70_000.0, 100_000.0];
/// Payments when a departed graduate reaches these senior appearances at his new club.
pub const APPEARANCE_MILESTONES: [(f64, f64); 3] =
    [(10.0, 25_000.0), (25.0, 50_000.0), (50.0, 100_000.0)];
/// Appearance clauses lapse this many seasons after the sale.
pub const APPEARANCE_CLAUSE_SEASONS: f64 = 8.0;
/// Buy-back: the club may re-sign a graduate it sold for this multiple of the fee, for this many
/// seasons.
pub const BUY_BACK_MULTIPLIER: f64 = 2.0;
pub const BUY_BACK_SEASONS: f64 = 3.0;
/// Performance add-on in every sale: this share of the fee when the player reaches this many
/// senior appearances for the buyer.
pub const ADDON_SHARE: f64 = 0.1;
pub const ADDON_APPEARANCES: f64 = 25.0;
/// A departed player's appearances per season at his new club: (min, max) for a regular and for
/// a squad player (regular: skill within 5 of the buying club's strength or better).
pub const DEPARTED_APPS_REGULAR: (f64, f64) = (20.0, 34.0);
pub const DEPARTED_APPS_SQUAD: (f64, f64) = (4.0, 16.0);
/// Illegal approach: the offender's fine, and the part paid to the affected club.
pub const ILLEGAL_APPROACH_FINE: f64 = 50_000.0;
pub const ILLEGAL_APPROACH_COMPENSATION: f64 = 25_000.0;

// --- Financial regulations (Phase I) ---

/// Wage demands follow the league's economy: a multiplier by tier 1-4 on the player's demand
/// (which is also scaled by the difficulty's income factor).
pub const TIER_WAGE_FACTOR: [f64; 4] = [1.0, 0.65, 0.42, 0.3];
/// New saves: senior wages at most this share of weekly income (Founder), and the share the
/// Dynasty start aims for; both also keep the weekly net at break-even or better.
pub const FOUNDER_WAGE_SHARE: f64 = 0.6;
pub const DYNASTY_WAGE_SHARE: f64 = 0.65;
/// The Founder start: a young, weak squad.
pub const FOUNDER_SQUAD_SIZE: (f64, f64) = (18.0, 20.0);
pub const FOUNDER_SQUAD_AGE: (f64, f64) = (17.0, 24.0);
pub const FOUNDER_QUALITY_BONUS: f64 = -12.0;
/// Transfer fees are spread over the contract, at most this many years.
pub const AMORTISATION_MAX_YEARS: f64 = 5.0;
/// Squad cost ratio limits: continental clubs, then by tier 1-4.
pub const COST_RATIO_CONTINENTAL: f64 = 0.70;
pub const COST_RATIO_BY_TIER: [f64; 4] = [0.85, 0.90, 1.0, 1.0];
/// Points deducted after a third consecutive breach, and for administration.
pub const BREACH_POINTS: f64 = 6.0;
pub const ADMINISTRATION_POINTS: f64 = 9.0;
/// Administration starts when debt exceeds this many seasons of revenue, and ends at season end
/// once debt is below this share of a season's revenue.
pub const ADMINISTRATION_DEBT_SEASONS: f64 = 1.0;
pub const ADMINISTRATION_EXIT_SHARE: f64 = 0.5;
/// Wage pressure in administration: weekly senior morale loss.
pub const ADMINISTRATION_MORALE_DROP: f64 = 2.0;
/// Founder clubs earn much less under their hardcore income rules, so their players' wage
/// demands are scaled down by this factor too.
pub const HARDCORE_WAGE_FACTOR: f64 = 0.7;

// --- Follow-ups after Priority 1 ---

/// Relegation clause: senior and staff wages fall by this share when the club goes down a tier.
pub const RELEGATION_WAGE_CUT: f64 = 0.25;
/// Free agents: how many unattached players are on the market each transfer window, their age
/// range, their quality relative to the club's league (points of strength below it), and the
/// contract they sign (years by age: under 30, 30 and older).
pub const FREE_AGENT_COUNT: usize = 8;
pub const FREE_AGENT_AGE: (f64, f64) = (21.0, 33.0);
pub const FREE_AGENT_QUALITY_GAP: f64 = 8.0;
pub const FREE_AGENT_YEARS: (f64, f64) = (2.0, 1.0);
/// Board confidence per league result, judged against expectation (the opponent's strength
/// against the club's best XI; within this margin the match is even): [win, draw, loss] against a
/// stronger, an even and a weaker side.
pub const BOARD_EVEN_MARGIN: f64 = 2.0;
pub const BOARD_RESULT_VS_STRONGER: [f64; 3] = [3.0, 1.0, -1.0];
pub const BOARD_RESULT_VS_EVEN: [f64; 3] = [2.0, 0.0, -2.0];
pub const BOARD_RESULT_VS_WEAKER: [f64; 3] = [1.0, -1.0, -3.0];
/// League position against the board's target after each match: this many places better earns
/// +1, this many worse costs -1.
pub const BOARD_POSITION_MARGIN: f64 = 3.0;
/// Signing a player this age or younger pays training compensation to his former club, at the
/// rate of an academy of this level (the selling club's academy is not modelled).
pub const SIGNING_COMP_MAX_AGE: f64 = 23.0;
pub const SIGNING_COMP_ACADEMY_LEVEL: f64 = 3.0;
/// Facility upkeep (1,500 a week per facility level) scales with the league, tiers 1-4.
pub const FACILITY_UPKEEP_BY_TIER: [f64; 4] = [1.0, 0.8, 0.6, 0.45];
