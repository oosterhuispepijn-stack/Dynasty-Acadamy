// Tunable numbers for the Priority 1 rules (TypeScript engine). Everything a designer may want
// to change lives here, not inline in the systems that use it.

// --- Contracts (Phase B; the youth ladder of Phase D replaces the academy rule) ---

export const ACADEMY_RETAIN_POTENTIAL = 70;
export const ACADEMY_RETAIN_YEARS = 1;
export const STARTING_CONTRACT_YEARS: readonly [number, number] = [1, 4];
export const MAX_CONTRACT_YEARS_UNDER_18 = 3;
export const MAX_CONTRACT_YEARS = 5;

// --- Fixture calendar (Phase C). Days: 1 = Monday ... 7 = Sunday. ---

export const LEAGUE_DAYS: readonly [number, number] = [6, 7];
export const CONTINENTAL_DAY = 2;
export const CUP_DAY = 3;
export const CUP_FALLBACK_DAYS: readonly [number, number] = [4, 5];
export const MIN_REST_DAYS = 1;

export const CONTINENTAL_GROUP_WEEKS: readonly [number, number, number] = [8, 11, 14];
export const CONTINENTAL_KNOCKOUT_WEEKS: readonly [number, number, number, number] = [22, 26, 30, 33];
export const CONTINENTAL_KNOCKOUT_ROUNDS: readonly [string, string, string, string] = [
    'Round of 16',
    'Quarter-Final',
    'Semi-Final',
    'Final'
];
export const CONTINENTAL_GROUP_STRENGTH: readonly [number, number] = [68, 90];
export const CONTINENTAL_KNOCKOUT_STRENGTH: readonly [number, number] = [72, 92];
export const CONTINENTAL_WIN_PRIZE_SHARE = 1 / 8;
export const CONTINENTAL_CLUBS: readonly string[] = [
    'Porto Azul',
    'Real Valdora',
    'Sporting Lisvana',
    'Ajax Noordhaven',
    'Olympique Marlon',
    'Dynamo Kurev',
    'Inter Castellano',
    'Bayern Edelsee',
    'Celtic Glenmoor',
    'Galatas Bosfor',
    'Benfica Tajo',
    'Zenit Nevagrad',
    'Club Brugeval',
    'PSV Eindmark',
    'Shakhtar Donval',
    'Lazio Albano',
    'Atletico Sorvan',
    'Feyenoord Maasburg',
    'Basel Rheinau',
    'Salzburg Alpen',
    'Red Star Danub',
    'Copenhagen Oresund',
    'Anderlecht Senne',
    'Napoli Vesuvio'
];

// --- Fitness (Phase C) ---

export const DAILY_FITNESS_RECOVERY = 2.5;
export const DAILY_FITNESS_RECOVERY_INJURED = 1.0;
export const MEDICAL_RECOVERY_DAYS = 7.0;
export const FATIGUE_INJURY_THRESHOLD = 75.0;
export const FATIGUE_INJURY_SCALE = 12.5;
export const ROTATION_FITNESS_FLOOR = 60.0;

// --- Youth contract ladder (Phase D) ---

export const REGISTRATION_MAX_AGE = 15;
export const SCHOLARSHIP_AGE = 16;
export const SCHOLARSHIP_YEARS: readonly [number, number] = [1, 2];
export const FIRST_PRO_AGE = 17;
export const SCHOLARSHIP_WAGE = 250;
export const RETAIN_SCHOLARSHIP_YEARS = 2;
export const RETAIN_PRO_YEARS = 2;
export const RETAIN_REMINDER_WEEKS: readonly [number, number] = [24, 28];
export const RETAIN_DEADLINE_WEEK = 30;
export const RIVAL_APPROACH_FROM_WEEK = 20;
export const RIVAL_APPROACH_BASE = 0.01;
export const RIVAL_APPROACH_PER_POTENTIAL = 0.002;
export const OFFER_ACCEPT_BASE = 0.78;
export const OFFER_ACCEPT_RANGE: readonly [number, number] = [0.1, 0.98];
export const OFFER_FAMILY_TRUST_WEIGHT = 0.004;
export const OFFER_LOYALTY_WEIGHT = 0.02;
export const OFFER_AGENT_WEIGHT = 0.02;
export const OFFER_AMBITION_PRESTIGE = 50;
export const OFFER_AMBITION_PENALTY = 0.1;
export const OFFER_PATHWAY_BONUS = 0.1;
export const OFFER_APPROACH_PENALTY = 0.15;
export const RELEASE_PRESTIGE_COST: ReadonlyArray<readonly [number, number]> = [
    [90, 2],
    [80, 1]
];
export const TRAINING_AGE_WINDOW: readonly [number, number] = [15, 21];

// --- Squad registration and homegrown rules (Phase E) ---

export const SQUAD_LIST_PLACES = 25;
export const LIST_HOMEGROWN_MIN = 8;
export const LIST_CLUB_TRAINED_MIN = 4;
export const LIST_EXEMPT_MAX_AGE = 21;
export const TRAINED_SEASONS = 3;
export const EMERGENCY_ELIGIBLE_MIN = 14;
export const EMERGENCY_ACADEMY_MIN_AGE = 16;
export const MIGRATION_HOMEGROWN_SHARE = 0.7;
export const AI_CLUB_TRAINED_SHARE = 0.5;
export const AI_SQUAD_SIZE_RANGE: readonly [number, number] = [22, 28];
export const FOUNDER_CLUB_TRAINED_TARGET = 0.8;

// --- Academy realism (Phase F) ---

export const INTAKE_TARGETS: ReadonlyArray<readonly [string, number, number]> = [
    ['youth-coach', 0.20, 0.04],
    ['academy-director', 0.12, 0.02],
    ['dynasty-architect', 0.09, 0.012],
    ['football-genius', 0.06, 0.007],
    ['legend', 0.04, 0.004]
];
export const INTAKE_LEVEL_MULTIPLIER: readonly [number, number, number, number, number] = [0.5, 0.75, 1.0, 1.3, 1.6];
export const INTAKE_MODIFIER_CAP = 0.3;
export const INTAKE_NEUTRAL_YOUTH_ABILITY = 60;
export const INTAKE_YOUTH_ABILITY_WEIGHT = 0.006;
export const INTAKE_NEUTRAL_CAMPUS = 3;
export const INTAKE_CAMPUS_WEIGHT = 0.05;
export const INTAKE_NEUTRAL_PRESTIGE = 50;
export const INTAKE_PRESTIGE_WEIGHT = 0.002;
export const INTAKE_GOLDEN: readonly [number, number] = [1 / 12, 2.5];
export const INTAKE_STRONG: readonly [number, number] = [0.25, 1.4];
export const GOLDEN_MIN_AGE_GROUPS = 2;
export const INTAKE_POTENTIAL_FLOOR = 50;
export const POTENTIAL_STALL: readonly [number, number, number] = [0.10, 4, 10];
export const POTENTIAL_BREAKTHROUGH: readonly [number, number, number] = [0.06, 5, 12];

// --- Board objectives (Phase G) ---

export const BOARD_REVIEW_WEEKS: readonly [number, number, number] = [12, 24, 34];
export const BOARD_MID_ON_TRACK = 1;
export const BOARD_MID_BEHIND = -1;
export const BOARD_FINAL_MET = 3;
export const BOARD_FINAL_MISSED = -3;
export const BOARD_MULTI_MET = 10;
export const BOARD_MULTI_MISSED = -12;
export const BOARD_MULTI_SEASONS = 3;
export const BOARD_CUP_WIN = 1;
export const BOARD_CUP_LOSS = -1;
export const BOARD_WARNING = 35;
export const BOARD_FINAL_WARNING = 20;
export const BOARD_DISMISSAL_CONFIDENCE = 5;
export const BOARD_DISMISSAL_DIFFICULTIES: readonly string[] = ['legend'];
export const BOARD_RESTRICTED_FEE_SHARE = 0.2;
export const BOARD_DEBUTS_BY_LEVEL: readonly [number, number, number, number, number] = [1, 1, 2, 2, 3];
export const BOARD_YOUTH_SHARE_BY_TIER: readonly [number, number, number, number] = [0.08, 0.12, 0.15, 0.18];
export const BOARD_CUP_ROUND_BY_TIER: readonly [number, number, number, number] = [3, 2, 1, 1];

// --- Transfer compensation (Phase H) ---

export const TRAINING_COMP_PER_SEASON: readonly [number, number, number, number, number] = [
    10_000,
    20_000,
    40_000,
    70_000,
    100_000
];
export const APPEARANCE_MILESTONES: ReadonlyArray<readonly [number, number]> = [
    [10, 25_000],
    [25, 50_000],
    [50, 100_000]
];
export const APPEARANCE_CLAUSE_SEASONS = 8;
export const BUY_BACK_MULTIPLIER = 2.0;
export const BUY_BACK_SEASONS = 3;
export const ADDON_SHARE = 0.1;
export const ADDON_APPEARANCES = 25;
export const DEPARTED_APPS_REGULAR: readonly [number, number] = [20, 34];
export const DEPARTED_APPS_SQUAD: readonly [number, number] = [4, 16];
export const ILLEGAL_APPROACH_FINE = 50_000;
export const ILLEGAL_APPROACH_COMPENSATION = 25_000;

// --- Financial regulations (Phase I) ---

export const TIER_WAGE_FACTOR: readonly [number, number, number, number] = [1.0, 0.65, 0.42, 0.3];
export const FOUNDER_WAGE_SHARE = 0.6;
export const DYNASTY_WAGE_SHARE = 0.65;
export const FOUNDER_SQUAD_SIZE: readonly [number, number] = [18, 20];
export const FOUNDER_SQUAD_AGE: readonly [number, number] = [17, 24];
export const FOUNDER_QUALITY_BONUS = -12;
export const AMORTISATION_MAX_YEARS = 5;
export const COST_RATIO_CONTINENTAL = 0.70;
export const COST_RATIO_BY_TIER: readonly [number, number, number, number] = [0.85, 0.90, 1.0, 1.0];
export const BREACH_POINTS = 6;
export const ADMINISTRATION_POINTS = 9;
export const ADMINISTRATION_DEBT_SEASONS = 1.0;
export const ADMINISTRATION_EXIT_SHARE = 0.5;
export const ADMINISTRATION_MORALE_DROP = 2;
export const HARDCORE_WAGE_FACTOR = 0.7;

// --- Follow-ups after Priority 1 ---

export const RELEGATION_WAGE_CUT = 0.25;
export const FREE_AGENT_COUNT = 8;
export const FREE_AGENT_AGE: readonly [number, number] = [21, 33];
export const FREE_AGENT_QUALITY_GAP = 8;
export const FREE_AGENT_YEARS: readonly [number, number] = [2, 1];
export const BOARD_EVEN_MARGIN = 2;
export const BOARD_RESULT_VS_STRONGER: readonly [number, number, number] = [3, 1, -1];
export const BOARD_RESULT_VS_EVEN: readonly [number, number, number] = [2, 0, -2];
export const BOARD_RESULT_VS_WEAKER: readonly [number, number, number] = [1, -1, -3];
export const BOARD_POSITION_MARGIN = 3;
export const SIGNING_COMP_MAX_AGE = 23;
export const SIGNING_COMP_ACADEMY_LEVEL = 3;
export const FACILITY_UPKEEP_BY_TIER: readonly [number, number, number, number] = [1.0, 0.8, 0.6, 0.45];
