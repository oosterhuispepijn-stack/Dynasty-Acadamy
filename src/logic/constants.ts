// Shared game-design constants derived from the docs in docs/.

export interface WeeklyFocusEntry {
    day: number;
    name: string;
    focus: string;
    icon: string;
}

export interface FormationDef {
    DEF: number;
    MID: number;
    FWD: number;
    counters: string[];
    dnaFit: string[];
}

export interface PlayingStyleDef {
    name: string;
    attack: number;
    control: number;
    defense: number;
    fatigue?: number;
    requires: string;
}

export interface TacticsConfig {
    formation: string;
    style: string;
    pressingHeight: number;
    teamWidth: number;
    tempo: number;
    passRisk: number;
    defensiveLine: number;
    teamTalk: string;
    lineup?: Array<number | string | null>;
    [key: string]: unknown;
}

export interface MatchPresetDef {
    name: string;
    tempo: number;
    passRisk: number;
    defensiveLine: number;
    pressingHeight: number;
}

export interface TeamTalkDef {
    name: string;
    boost: number;
    riskFree?: boolean;
    backfire?: number;
}

export interface DnaTypeDef {
    name: string;
    description: string;
    attributes: string[];
    mediaLine: string;
}

export interface ClubDna {
    academyFocus?: number;
    attackingStyle?: number;
    type?: string;
    secondaryTypes?: string[];
}

export interface DifficultyConfig {
    name: string;
    growth: number;
    income: number;
    injury: number;
    aiStrength: number;
    poaching: number;
    noSacking?: boolean;
    description: string;
}

export interface AcademyLevelDef {
    level: number;
    name: string;
    cost: number;
    upgradeWeeks: number;
    unlocks: string;
}

export interface LeagueTierDef {
    tier: number;
    name: string;
    prizeBase: number;
    prizeStep: number;
    broadcast: number;
    promoted: number;
    relegated: number;
}

export interface CupDef {
    name: string;
    rounds: string[];
    weeks: number[];
    prize: number[];
}

export interface ContinentalDef {
    name: string;
    qualify: string;
    prize: number;
}

export interface AgeGroupDef {
    id: string;
    minAge: number;
    maxAge: number;
}

export interface YouthCompetitionDef {
    id: string;
    name: string;
    minAge: number;
    maxAge: number;
}

export interface YouthCupDef {
    id: string;
    name: string;
    maxAge: number | undefined;
    week: number;
    prestige: number;
    minAcademyLevel?: number;
    minPrestige?: number;
}

export interface StaffRoleDef {
    name: string;
    effect: string;
}

export interface StoryArchetypeDef {
    name: string;
    story: string;
    pressure?: number;
    loyalty?: number;
    ambition?: number;
    resilience?: number;
    homesick?: number;
    flair?: number;
    discipline?: number;
    lateSpike?: boolean;
}

export interface PrestigeMilestoneDef {
    at: number;
    label: string;
    effect: string;
}

export interface TransferWindowDef {
    name: string;
    from: number;
    to: number;
}

// The 7-day weekly gameplay loop (GDD section 4). `day` is 1=Monday...7=Sunday,
// matching both the app's own day counter and JS Date.getDay() once Sunday (0) is
// remapped to 7.
export const WEEKLY_FOCUS: WeeklyFocusEntry[] = [
    { day: 1, name: 'Monday', focus: 'Training Centre', icon: 'TRN' },
    { day: 2, name: 'Tuesday', focus: 'Scouting Day', icon: 'SCT' },
    { day: 3, name: 'Wednesday', focus: 'Academy Review', icon: 'ACD' },
    { day: 4, name: 'Thursday', focus: 'Tactics Day', icon: 'TAC' },
    { day: 5, name: 'Friday', focus: 'Club Day', icon: 'CLB' },
    { day: 6, name: 'Saturday', focus: 'Matchday', icon: 'MTD' },
    { day: 7, name: 'Sunday', focus: 'Weekly Report', icon: 'RPT' }
];

export const gameDayFromDate = (date: Date): number => {
    const jsDay = date.getDay(); // 0=Sun...6=Sat
    return jsDay === 0 ? 7 : jsDay;
};

export const focusForDay = (day: number): WeeklyFocusEntry => WEEKLY_FOCUS.find(entry => entry.day === day) || WEEKLY_FOCUS[0];

export const FORMATIONS: Record<string, FormationDef> = {
    '4-3-3': { DEF: 4, MID: 3, FWD: 3, counters: ['4-4-2', '4-5-1'], dnaFit: ['technique', 'pace'] },
    '4-2-3-1': { DEF: 4, MID: 5, FWD: 1, counters: ['4-3-3', '3-4-3'], dnaFit: ['creativity', 'technique'] },
    '4-4-2': { DEF: 4, MID: 4, FWD: 2, counters: ['3-5-2', '4-1-2-1-2'], dnaFit: ['athleticism', 'mentality'] },
    '3-5-2': { DEF: 3, MID: 5, FWD: 2, counters: ['4-2-3-1', '4-5-1'], dnaFit: ['creativity', 'mentality'] },
    '5-3-2': { DEF: 5, MID: 3, FWD: 2, counters: ['4-3-3', '3-4-3'], dnaFit: ['mentality', 'athleticism'] },
    '4-1-2-1-2': { DEF: 4, MID: 4, FWD: 2, counters: ['4-2-3-1', '3-5-2'], dnaFit: ['technique', 'creativity'] },
    '4-5-1': { DEF: 4, MID: 5, FWD: 1, counters: ['4-4-2', '4-1-2-1-2'], dnaFit: ['mentality'] },
    '4-3-1-2': { DEF: 4, MID: 4, FWD: 2, counters: ['4-4-2', '5-3-2'], dnaFit: ['creativity'] },
    '3-4-3': { DEF: 3, MID: 4, FWD: 3, counters: ['4-5-1', '5-3-2'], dnaFit: ['pace', 'technique'] },
    '4-2-2-2': { DEF: 4, MID: 4, FWD: 2, counters: ['4-3-3', '4-3-1-2'], dnaFit: ['pace', 'athleticism'] }
};

export const PLAYING_STYLES: Record<string, PlayingStyleDef> = {
    'tiki-taka': { name: 'Tiki-Taka', attack: 0.12, control: 0.2, defense: -0.05, requires: 'technique' },
    'gegenpressing': { name: 'Gegenpressing', attack: 0.18, control: 0.05, defense: 0.02, fatigue: 1.5, requires: 'athleticism' },
    'possession': { name: 'Possession Play', attack: 0.05, control: 0.18, defense: 0.05, requires: 'technique' },
    'counter-attack': { name: 'Counter-Attack', attack: 0.15, control: -0.1, defense: 0.1, requires: 'pace' },
    'direct-play': { name: 'Direct Play', attack: 0.1, control: -0.12, defense: 0, requires: 'athleticism' },
    'defensive-block': { name: 'Defensive Block', attack: -0.1, control: -0.05, defense: 0.22, requires: 'mentality' }
};

export const DEFAULT_TACTICS: TacticsConfig = {
    formation: '4-3-3',
    style: 'possession',
    pressingHeight: 50,
    teamWidth: 50,
    tempo: 50,
    passRisk: 50,
    defensiveLine: 50,
    teamTalk: 'calm'
};

// In-match tactical presets: slider deltas applied on top of the pre-match tactics.
export const MATCH_PRESETS: Record<string, MatchPresetDef> = {
    balanced: { name: 'Balanced', tempo: 0, passRisk: 0, defensiveLine: 0, pressingHeight: 0 },
    'protect-lead': { name: 'Protect Lead', tempo: -15, passRisk: -25, defensiveLine: -20, pressingHeight: -15 },
    'chase-goal': { name: 'Chase The Game', tempo: 15, passRisk: 15, defensiveLine: 10, pressingHeight: 15 },
    'all-out-attack': { name: 'All-Out Attack', tempo: 30, passRisk: 35, defensiveLine: 30, pressingHeight: 25 }
};

export const TEAM_TALKS: Record<string, TeamTalkDef> = {
    calm: { name: 'Calm & Composed', boost: 0, riskFree: true },
    motivational: { name: 'Motivational', boost: 0.06, backfire: 0.15 },
    demanding: { name: 'Demand More', boost: 0.1, backfire: 0.3 }
};

export const DNA_TYPES: Record<string, DnaTypeDef> = {
    technique: { name: 'Technique', description: 'Silky, technically gifted players.', attributes: ['dribbling', 'passing', 'ballControl'], mediaLine: 'a polished technical school' },
    pace: { name: 'Pace', description: 'Explosive, rapid attacking players.', attributes: ['pace', 'agility'], mediaLine: 'a pace factory' },
    mentality: { name: 'Mentality', description: 'Leaders, warriors, big-game players.', attributes: ['mentality', 'bravery', 'concentration'], mediaLine: 'a hard-edged leadership academy' },
    creativity: { name: 'Creativity', description: 'Playmakers and unpredictable talents.', attributes: ['passing', 'decisions', 'dribbling'], mediaLine: 'a home for creative playmakers' },
    athleticism: { name: 'Athleticism', description: 'Physical monsters with engines.', attributes: ['physical', 'stamina', 'strength'], mediaLine: 'an elite athletic pipeline' },
    goalkeeping: { name: 'Goalkeeping', description: 'A production line of great keepers.', attributes: ['goalkeeping', 'concentration'], mediaLine: 'a goalkeeper production line' }
};

export function maxDnaStrands(academyLevel = 1): number {
    if (academyLevel >= 5) return 3;
    if (academyLevel >= 4) return 2;
    return 1;
}

export function activeDnaTypes(dna: ClubDna = {}, academyLevel = 1): string[] {
    const primary = dna.type || 'technique';
    const secondary = Array.isArray(dna.secondaryTypes) ? dna.secondaryTypes : [];
    return [primary, ...secondary]
        .filter((id, index, arr) => Boolean(DNA_TYPES[id]) && arr.indexOf(id) === index)
        .slice(0, maxDnaStrands(academyLevel));
}

export function dnaDisplayName(dna: ClubDna = {}, academyLevel = 1): string {
    return activeDnaTypes(dna, academyLevel).map(id => DNA_TYPES[id]?.name || id).join(' / ');
}

export const DIFFICULTIES: Record<string, DifficultyConfig> = {
    'youth-coach': {
        name: 'Youth Coach', growth: 1.3, income: 1.25, injury: 0.6, aiStrength: -4,
        poaching: 0.5, description: 'Relaxed development and finances. Tutorial-friendly.'
    },
    'academy-director': {
        name: 'Academy Director', growth: 1.0, income: 1.0, injury: 1.0, aiStrength: 0,
        poaching: 1.0, description: 'The intended balanced experience.'
    },
    'dynasty-architect': {
        name: 'Dynasty Architect', growth: 0.85, income: 0.85, injury: 1.2, aiStrength: 3,
        poaching: 1.4, description: 'Tight finances, smarter rivals, real poaching threat.'
    },
    'football-genius': {
        name: 'Football Genius', growth: 0.7, income: 0.7, injury: 1.4, aiStrength: 6,
        poaching: 1.8, description: 'Brutal economy and elite AI squads.'
    },
    'legend': {
        name: 'Legend Mode', growth: 0.6, income: 0.6, injury: 1.5, aiStrength: 8,
        poaching: 2.2, noSacking: false, description: 'One career. Board patience is finite - get sacked and the save ends.'
    }
};

export const ACADEMY_LEVELS: AcademyLevelDef[] = [
    { level: 1, name: 'Local Sports Pitch', cost: 0, upgradeWeeks: 0, unlocks: 'Local intake only' },
    { level: 2, name: 'Training Centre', cost: 250000, upgradeWeeks: 4, unlocks: 'Youth scouts (regional reach)' },
    { level: 3, name: 'Elite Academy', cost: 1000000, upgradeWeeks: 8, unlocks: 'External recruitment, sports scientist, video analysis' },
    { level: 4, name: 'World-Class Centre', cost: 4000000, upgradeWeeks: 12, unlocks: 'International scouting, performance lab, second DNA strand' },
    { level: 5, name: 'Global Talent Centre', cost: 12000000, upgradeWeeks: 20, unlocks: 'Global pipeline, self-sustaining prestige, third DNA strand' }
];

export const LEAGUE_TIERS: LeagueTierDef[] = [
    // `broadcast` is weekly TV income. Lower tiers were badly under-funded
    // (a full squad ran a structural weekly deficit); the curve below keeps the
    // base tier near break-even while still rewarding promotion.
    { tier: 1, name: 'Premier Division', prizeBase: 2000000, prizeStep: 120000, broadcast: 90000, promoted: 0, relegated: 3 },
    { tier: 2, name: 'Championship', prizeBase: 800000, prizeStep: 45000, broadcast: 60000, promoted: 3, relegated: 3 },
    { tier: 3, name: 'League One', prizeBase: 300000, prizeStep: 18000, broadcast: 40000, promoted: 3, relegated: 3 },
    { tier: 4, name: 'League Two', prizeBase: 120000, prizeStep: 8000, broadcast: 28000, promoted: 3, relegated: 0 }
];

export const CUPS: Record<string, CupDef> = {
    superCup: { name: 'Super Cup', rounds: ['Final'], weeks: [1], prize: [250000] },
    nationalCup: { name: 'National Cup', rounds: ['Round of 32', 'Round of 16', 'Quarter-Final', 'Semi-Final', 'Final'], weeks: [4, 10, 16, 24, 30], prize: [15000, 40000, 100000, 250000, 800000] },
    leagueCup: { name: 'League Cup', rounds: ['Round of 16', 'Quarter-Final', 'Semi-Final', 'Final'], weeks: [6, 13, 21, 27], prize: [10000, 30000, 90000, 350000] }
};

export const CONTINENTAL: Record<string, ContinentalDef> = {
    champions: { name: 'Champions League', qualify: 'Win the Premier Division', prize: 5000000 },
    europa: { name: 'Europa League', qualify: 'Finish 2nd-3rd in the Premier Division', prize: 2000000 },
    conference: { name: 'Conference League', qualify: 'Finish 4th-5th in the Premier Division', prize: 900000 }
};

// ---------------------------------------------------------------------------
// Canonical youth age bands. This is the SINGLE source of truth for age
// grouping across the whole game (academy grouping, youth leagues/cups,
// contracts, loans, promotion, and UI labels). Bands are inclusive [min, max]
// and must not overlap so every academy age maps to exactly one group. The
// senior game caps academy membership at ACADEMY_MAX_AGE; players older than
// that leave the academy at season end.
export const ACADEMY_MIN_AGE = 13;
export const ACADEMY_MAX_AGE = 21;

export const AGE_GROUPS: AgeGroupDef[] = [
    { id: 'U13', minAge: 13, maxAge: 14 },
    { id: 'U15', minAge: 15, maxAge: 16 },
    { id: 'U17', minAge: 17, maxAge: 18 },
    { id: 'U19', minAge: 19, maxAge: 20 },
    { id: 'U21', minAge: 21, maxAge: 21 }
];

export const getAgeGroup = (age: number): string => {
    const group = AGE_GROUPS.find(g => age >= g.minAge && age <= g.maxAge);
    if (group) return group.id;
    // Below the youngest band clamps into it; above the oldest band is senior.
    return age > ACADEMY_MAX_AGE ? 'SENIOR' : AGE_GROUPS[0].id;
};

// The youngest age at which a player belongs to a given band. Used so systems
// like loans/contracts/promotion express their thresholds through the bands
// instead of re-hardcoding magic numbers.
export const ageGroupMinAge = (groupId: string): number | undefined => AGE_GROUPS.find(g => g.id === groupId)?.minAge;
export const ageGroupMaxAge = (groupId: string): number | undefined => AGE_GROUPS.find(g => g.id === groupId)?.maxAge;

const COMPETITION_NAMES: Record<string, string> = {
    U13: 'U13 Regional League',
    U15: 'U15 Regional League',
    U17: 'U17 Regional League',
    U19: 'U19 National Championship',
    U21: 'U21 Reserve League'
};

// One league per age band; each competition's maxAge is the band's max so
// grouping and eligibility never drift apart.
export const YOUTH_COMPETITIONS: YouthCompetitionDef[] = AGE_GROUPS.map(g => ({
    id: g.id.toLowerCase(),
    name: COMPETITION_NAMES[g.id],
    minAge: g.minAge,
    maxAge: g.maxAge
}));

// Youth cups target a band (by id) rather than a loose age cap, so eligibility
// stays tied to the canonical bands.
export const YOUTH_CUPS: YouthCupDef[] = [
    { id: 'national-youth-cup', name: 'National Youth Cup', maxAge: ageGroupMaxAge('U19'), week: 12, prestige: 3 },
    { id: 'elite-academy-cup', name: 'Elite Academy Cup', maxAge: ageGroupMaxAge('U17'), week: 20, prestige: 4, minAcademyLevel: 3 },
    { id: 'youth-champions-league', name: 'Youth Champions League', maxAge: ageGroupMaxAge('U19'), week: 26, prestige: 6, minPrestige: 70 }
];

export const YOUTH_REGIONS: string[] = ['North', 'South', 'East', 'West'];

export function defaultYouthTactics(): Record<string, { formation: string; lineup: Array<number | string | null> }> {
    return YOUTH_COMPETITIONS.reduce<Record<string, { formation: string; lineup: Array<number | string | null> }>>((acc, comp) => {
        acc[comp.id] = { formation: '4-3-3', lineup: [] };
        return acc;
    }, {});
}

export const defaultFacilities = (): Record<string, number> => ({
    trainingGround: 1,
    youthCampus: 1,
    medicalCenter: 1,
    dataHub: 1
});

export const defaultStadium = (): { name: string; capacity: number } => ({
    name: 'Home Stadium',
    capacity: 2500
});

export const STAFF_ROLES: Record<string, StaffRoleDef> = {
    coach: { name: 'First-Team Coach', effect: 'Improves senior training growth' },
    gkCoach: { name: 'Goalkeeping Coach', effect: 'Develops goalkeepers' },
    defenceCoach: { name: 'Defensive Coach', effect: 'Develops defenders and holding midfielders' },
    attackCoach: { name: 'Attacking Coach', effect: 'Develops forwards and attacking midfielders' },
    fitnessCoach: { name: 'Fitness Coach', effect: 'Faster fitness recovery, fewer injuries, physical growth' },
    youthCoachFoundation: { name: 'Foundation Coach (U9-U12)', effect: 'Develops the youngest academy age group' },
    youthCoachDevelopment: { name: 'Youth Development Coach (U13-U16)', effect: 'Develops the middle academy age group' },
    youthCoachProfessional: { name: 'Professional Development Coach (U17-U21)', effect: 'Develops the oldest academy age group' },
    headOfYouth: { name: 'Head of Youth', effect: 'Improves intake quality' },
    recruiter: { name: 'Recruiter', effect: 'Improves recruitment battle odds' },
    youthScout: { name: 'Youth Scout', effect: 'Finds better external prospects' },
    talentAnalyst: { name: 'Talent Analyst', effect: 'Reveals hidden attributes' },
    sportsScientist: { name: 'Sports Scientist', effect: 'Reduces injuries, speeds recovery' },
    psychologist: { name: 'Club Psychologist', effect: 'Resolves personal-life problems' },
    mentor: { name: 'Club Legend Mentor', effect: 'Boosts youth growth and loyalty' }
};

export const STORY_ARCHETYPES: Record<string, StoryArchetypeDef> = {
    'son-of-legend': { name: 'Son of a Legend', story: 'Carries a famous surname and the weight that comes with it.', pressure: 1.4, loyalty: 2, ambition: 2 },
    'refugee': { name: 'Refugee', story: 'Fled conflict as a child; football was the constant.', resilience: 1.5, loyalty: 3, homesick: 1.5 },
    'street-footballer': { name: 'Street Footballer', story: 'Learned the game on concrete cages, not academies.', flair: 1.4, discipline: -2 },
    'village-prodigy': { name: 'Village Prodigy', story: 'The best player his village has ever seen.', homesick: 1.8, loyalty: 2 },
    'late-developer': { name: 'Late Developer', story: 'Overlooked for years - his body is only now catching up.', lateSpike: true },
    'sibling-of-pro': { name: 'Sibling of a Pro', story: 'An older sibling already plays professionally.', ambition: 3, pressure: 1.2 }
};

export const CAREER_GOALS: string[] = [
    'Champions League football',
    'First-team playing time',
    'Stay close to home',
    'Financial security',
    'Become a club legend'
];

export const DECISION_PROFILES: string[] = ['ambitious', 'loyal', 'professional', 'financial'];

export const PRESTIGE_MILESTONES: PrestigeMilestoneDef[] = [
    { at: 50, label: 'Respected Academy', effect: 'National recruitment reach' },
    { at: 70, label: 'Renowned Academy', effect: 'Sponsor investment bonus, Youth Champions League invite' },
    { at: 90, label: 'Elite Academy Status', effect: 'Self-applications, reduced recruitment costs' },
    { at: 100, label: 'Global Legacy Academy', effect: 'The best young players dream of joining you' }
];

export const TRANSFER_WINDOWS: TransferWindowDef[] = [
    { name: 'Summer Window', from: 1, to: 5 },
    { name: 'Winter Window', from: 17, to: 20 }
];

export const isTransferWindowOpen = (week: number): boolean => TRANSFER_WINDOWS.some(w => week >= w.from && week <= w.to);

export const ATTRIBUTE_GROUPS: Record<string, string[]> = {
    technical: ['shooting', 'passing', 'dribbling', 'ballControl', 'crossing'],
    physical: ['pace', 'stamina', 'strength', 'agility'],
    mental: ['mentality', 'decisions', 'concentration', 'bravery', 'teamwork'],
    goalkeeping: ['goalkeeping']
};

// The docs use a 1-20 scale for display; the engine keeps 1-99 internally.
export const toTwentyScale = (value?: number): number => Math.max(1, Math.min(20, Math.round((value || 1) / 5)));

export const toGrade = (value: number): string => {
    if (value >= 85) return 'A';
    if (value >= 70) return 'B';
    if (value >= 55) return 'C';
    if (value >= 40) return 'D';
    if (value >= 25) return 'E';
    return 'F';
};

export const money = (value: number): string => `$${Math.round(value).toLocaleString()}`;

export function ownLookup<T>(table: Record<string, T>, key: string | null | undefined): T | undefined {
    return typeof key === 'string' && Object.prototype.hasOwnProperty.call(table, key) ? table[key] : undefined;
}

export function getLeagueTier(tier: number | null | undefined): LeagueTierDef {
    const index = typeof tier === 'number' && Number.isFinite(tier)
        ? Math.max(0, Math.min(LEAGUE_TIERS.length - 1, Math.round(tier) - 1))
        : 0;
    return LEAGUE_TIERS[index];
}
