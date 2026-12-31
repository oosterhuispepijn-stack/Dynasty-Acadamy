export type GameModeId = 'coach' | 'manager' | 'dynasty' | 'founder';

export type DifficultyId =
    | 'youth-coach'
    | 'academy-director'
    | 'dynasty-architect'
    | 'football-genius'
    | 'legend';

export type ContractType = 'registration' | 'scholarship' | 'professional' | 'youth-scholarship';

export interface PlayerAttributes {
    pace: number;
    shooting: number;
    passing: number;
    dribbling: number;
    defending: number;
    physical: number;
    crossing: number;
    finishing: number;
    stamina: number;
    vision: number;
    mentality: number;
    composure: number;
    goalkeeping: number;
    [key: string]: number;
}

export interface PlayerPersonality {
    ambition?: number;
    loyalty?: number;
    professionalism?: number;
    pressure?: number;
    determination?: number;
    adaptability?: number;
    temperament?: number;
    consistency?: number;
    discipline?: number;
    composure?: number;
    versatility?: number;
    [key: string]: number | undefined;
}

export interface PlayerHidden {
    workRate?: number;
    bigMatchMentality?: number;
    injurySusceptibility?: number;
    teamChemistry?: number;
    controversy?: number;
    [key: string]: number | undefined;
}

export interface PlayerDevelopment {
    lastMatchRating?: number | null;
    tacticalGrade?: string | null;
    mentalGrade?: string | null;
    trend?: number[];
    focus?: string | null;
    [key: string]: unknown;
}

export interface PlayerContract {
    wage: number;
    years: number;
    type?: ContractType | string;
    goal?: string;
    /** A fee at which the club must let him talk to the bidding club. */
    releaseClause?: number;
    /** The signing-on fee, paid in equal yearly instalments. */
    signingInstalment?: number;
    signingInstalmentsLeft?: number;
}

/** Where renewal talks with a player stand this season. */
export interface ContractTalks {
    season: number;
    failed: number;
    resumeSeason?: number;
    resumeWeek?: number;
}

export interface PendingContract {
    type: ContractType | string;
    years: number;
    wage: number;
}

export interface PlayerClubHistory {
    joinedSeason?: number;
    joinedAge?: number;
    clubSeasons15to21: number;
    countrySeasons15to21: number;
    estimated?: boolean;
    hgStatusSet?: boolean;
}

export interface PlayerStats {
    appearances: number;
    goals: number;
    assists: number;
    cleanSheets: number;
    yellowCards: number;
    redCards: number;
    avgRating: number;
    ratingSum?: number;
}

export interface PlayerInjury {
    type: string;
    weeksOut: number;
}

export interface PlayerAgent {
    name: string;
    aggression: number;
    fee: number;
    relationship?: number;
}

export interface Player {
    id: number | string;
    name: string;
    age: number;
    position: string;
    skill: number;
    potential: number;
    dynamicPotential?: number;
    attributes?: PlayerAttributes;
    personality?: PlayerPersonality;
    hidden?: PlayerHidden;
    contract?: PlayerContract;
    pendingContract?: PendingContract | null;
    talks?: ContractTalks | null;
    loanRole?: string | null;
    loanBoost?: number | null;
    loanWageShare?: number | null;
    releaseAtSeasonEnd?: boolean;
    releaseReason?: string | null;
    approachedBy?: string | null;
    clubHistory?: PlayerClubHistory;
    stats: PlayerStats;
    careerStats?: {
        appearances: number;
        goals: number;
        assists: number;
        cleanSheets: number;
    };
    youthStats?: {
        matches: number;
        goals: number;
        assists: number;
        avgRating: number;
        ratingSum: number;
    } | null;
    development?: {
        lastMatchRating?: number | null;
        tacticalGrade?: string | null;
        mentalGrade?: string | null;
        trend?: number[];
        focus?: string | null;
        [key: string]: unknown;
    };
    form: number;
    morale?: number;
    happiness?: number;
    fitness?: number;
    suspension?: number;
    injury?: PlayerInjury | null;
    injuryRiskWeeks?: number;
    skipTrainingWeeks?: number;
    homegrown?: boolean;
    homegrownAttachment?: number;
    familyTrust?: number;
    academics?: number;
    loanedTo?: string | null;
    hasBeenLoaned?: boolean;
    bTeam?: boolean;
    story?: string;
    storyLog?: Array<string | Record<string, unknown>>;
    mentorId?: number | string | null;
    agent?: PlayerAgent | null;
    careerGoal?: string;
    decisionProfile?: string;
    archetype?: string | null;
    intakeClass?: string;
    potentialDrawn?: boolean;
    scoutedLevel?: number;
    askingPrice?: number;
    scoutGrade?: number;
    watched?: number;
    promises?: Array<Record<string, unknown>>;
    protection?: Record<string, boolean>;
    isExternalRecruit?: boolean;
    trainingFocus?: string | null;
    preferredFoot?: string;
    nationality?: string;
    traits?: string[];
    trainingCompPaid?: boolean;
    freeAgent?: boolean;
    askingWage?: number;
    transferListed?: boolean;
}

export interface StaffTrait {
    id: string;
    name: string;
    category: string;
    effect: string;
    modifier: number;
    tag: string;
}

export interface StaffMember {
    id?: number | string;
    name: string;
    role?: string;
    roleName?: string;
    skill: number;
    rating?: number;
    wage: number;
    age?: number;
    reputation?: number;
    ambition?: number;
    traits?: string[];
    positiveTraits?: StaffTrait[];
    negativeTraits?: StaffTrait[];
    attributes?: Record<string, number>;
    personality?: Record<string, unknown>;
    [key: string]: unknown;
}

export interface ClubRegistration {
    domestic: Array<number | string>;
    continental: Array<number | string>;
    confirmedWindow: string | null;
}

export interface Club {
    id: string;
    name: string;
    gameMode: GameModeId | string;
    managerName?: string;
    /** Club identity chosen at creation (colours, crest, nickname, region). */
    identity?: import('../logic/clubCreation').ClubIdentity;
    /** Manager profile chosen at creation. */
    manager?: import('../logic/clubCreation').ManagerProfile;
    balance: number;
    reputation: number;
    level: number;
    prestige: number;
    academyLevel: number;
    debt: number;
    leagueName?: string;
    foundedSeason?: number;
    honors?: Array<Record<string, unknown>>;
    history?: Array<Record<string, unknown>>;
    squad: Player[];
    academy: Player[];
    transferList: Array<number | string>;
    sponsorDeal: {
        name: string;
        weekly: number;
        expiresSeason: number;
    } | null;
    staffList: StaffMember[];
    staff: Record<string, StaffMember>;
    stadium: {
        name: string;
        capacity: number;
    };
    facilities: Record<string, number>;
    tactics: {
        formation: string;
        style?: string;
        lineup?: Array<number | string | null>;
        tempo?: number;
        pressingHeight?: number;
        defensiveLine?: number;
        teamWidth?: number;
        passRisk?: number;
        [key: string]: unknown;
    };
    youthTactics?: Record<string, { formation: string; lineup?: Array<number | string | null> }>;
    dna?: {
        academyFocus: number;
        attackingStyle: number;
        type: string;
        secondaryTypes?: string[];
    };
    hardcoreRules?: Record<string, boolean> | null;
    registration?: ClubRegistration;
    [key: string]: unknown;
}

export interface CalendarFixture {
    key: string;
    competition: string;
    cupId?: string;
    name?: string;
    roundIndex?: number;
    roundName?: string;
    week: number;
    day: number;
    opponent: string;
    home: boolean;
    played: boolean;
    homeGoals?: number | null;
    awayGoals?: number | null;
    index?: number;
    stage?: string;
    strength?: number;
    [key: string]: unknown;
}

export interface ContinentalFixture {
    stage: 'group' | 'knockout';
    week: number;
    opponent: string;
    strength: number;
    home: boolean;
    played: boolean;
    roundName: string;
    homeGoals?: number;
    awayGoals?: number;
    won?: boolean;
    penalties?: boolean;
}

export interface ContinentalCampaign {
    id: string;
    name: string;
    prize: number;
    stage: 'group' | 'knockout';
    groupResults: Array<{ won: boolean; score: string }>;
    knockoutResults: Array<{ won: boolean; score: string }>;
    eliminated: boolean;
    winner: boolean;
    fixtures?: ContinentalFixture[];
    [key: string]: unknown;
}

export interface BoardObjective {
    id: string;
    label: string;
    target: number;
    kind?: string;
    startDebt?: number;
    startUpgrades?: number;
    apps?: number;
    youthApps?: number;
    endSeason?: number;
    [key: string]: unknown;
}

export interface BoardMultiObjective {
    id: string;
    label: string;
    startTier: number;
    startSeason: number;
    deadlineSeason: number;
    [key: string]: unknown;
}

export interface BoardReviewObjectiveState {
    id: string;
    verdict: string;
    progress: string;
}

export interface BoardReviewEntry {
    season: number;
    week: number;
    change: number;
    confidence: number;
    objectives: BoardReviewObjectiveState[];
}

export interface BoardState {
    season: number;
    startDebt?: number;
    objectives: BoardObjective[];
    multi: BoardMultiObjective | null;
    warning: 'none' | 'warning' | 'final';
    reviews?: BoardReviewEntry[];
    hadFinalWarning?: boolean;
    upgradesCompleted?: number;
    [key: string]: unknown;
}

export interface FinanceAmortisationEntry {
    playerId: number | string;
    fee: number;
    years: number;
    startSeason: number;
}

export interface FinanceHistoryEntry {
    season: number;
    ratio: number;
    wageRatio: number;
    limit: number;
    revenue: number;
    breach: boolean;
}

export interface FinanceState {
    season: number;
    revenue: number;
    wages: number;
    agentFees: number;
    amortisation: FinanceAmortisationEntry[];
    breaches: number;
    restricted: boolean;
    administration: boolean;
    graceSeason: number | null;
    history?: FinanceHistoryEntry[];
    [key: string]: unknown;
}

export interface TransferClauseMilestone {
    apps: number;
    amount: number;
}

export interface TransferClause {
    id: string;
    type: 'appearances' | 'addon' | 'buyBack';
    playerId: number | string;
    playerName: string;
    club: string;
    season: number;
    expiresSeason: number;
    milestones?: TransferClauseMilestone[];
    paid?: number[];
    apps?: number;
    price?: number;
    used?: boolean;
    reason?: string;
    player?: Partial<Player>;
}

export interface DisciplinaryEntry {
    season: number;
    week: number;
    offender: string;
    player: string;
    fine: number;
    compensation: number;
}

export interface SellOnClause {
    id?: string;
    playerId: number | string;
    playerName: string;
    buyer: string;
    sellOnPct?: number;
    pct?: number;
    originalFee: number;
    seasonSold?: number;
    expiresSeason?: number;
    [key: string]: unknown;
}

export interface AppearanceClause {
    playerId: number | string;
    playerName: string;
    buyer: string;
    buyerStrength: number;
    skill: number;
    apps: number;
    paidMilestones: number[];
    season: number;
    expiresSeason: number;
}

export interface BuyBackClause {
    playerId: number | string;
    playerName: string;
    buyer: string;
    fee: number;
    buyBackFee: number;
    season: number;
    expiresSeason: number;
    player: Player;
}

export interface AddOnClause {
    playerId: number | string;
    playerName: string;
    buyer: string;
    amount: number;
    appsRequired: number;
    paid: boolean;
}

export interface IllegalApproachEntry {
    offender: string;
    player: string;
    fine: number;
    compensation: number;
    season: number;
}

export interface FormerPlayerRecord {
    id: number | string;
    name: string;
    position: string;
    age: number;
    skill: number;
    potential: number;
    season: number;
    reason: string;
    careerStats?: Player['careerStats'];
    clubHistory?: PlayerClubHistory;
}

export interface World {
    playerTier: number;
    playerClubId?: string;
    difficulty: DifficultyId | string;
    rngSeed?: number;
    aiClubs: Array<{
        id?: string;
        name: string;
        tier: number;
        strength: number;
        academyQuality?: number;
        squad?: Player[];
        squadTarget?: number;
        formation?: string;
        tacticalProfile?: string;
        [key: string]: unknown;
    }>;
    cups: Record<string, Record<string, unknown> | null>;
    cupDays?: Record<string, number>;
    continental: ContinentalCampaign | null;
    qualifiedFor?: string | null;
    youth: Record<string, unknown>;
    recruitmentTargets: Array<Record<string, unknown>>;
    scoutMissions: Array<Record<string, unknown>>;
    staffMarket: StaffMember[];
    inbox: Array<Record<string, unknown>>;
    weeklyReport: Record<string, unknown> | null;
    lastSeasonSummary?: Record<string, unknown> | null;
    incomingOffers: Array<Record<string, unknown>>;
    agentOffer: Record<string, unknown> | null;
    sellOnClauses: SellOnClause[];
    transferClauses?: TransferClause[];
    disciplinary?: DisciplinaryEntry[];
    appearanceClauses?: AppearanceClause[];
    buyBackClauses?: BuyBackClause[];
    addOnClauses?: AddOnClause[];
    compensatedPlayers?: Array<number | string>;
    pendingDepartures?: Array<Record<string, unknown>>;
    pendingIllegal?: Array<Record<string, unknown>>;
    illegalApproaches?: IllegalApproachEntry[];
    formerPlayers?: FormerPlayerRecord[];
    freeAgents?: Player[];
    freeAgentWindow?: string | null;
    board?: BoardState;
    boardConfidence: number;
    finance?: FinanceState;
    pointsDeduction?: { season: number; points: number } | null;
    prospectsMigrated?: boolean;
    registrationMigrated?: boolean;
    sponsorOffers?: Array<{
        id: string | number;
        name: string;
        weekly: number;
        seasons: number;
        description?: string;
        [key: string]: unknown;
    }> | null;
    loans?: Array<Record<string, unknown>>;
    academyUpgrade?: { targetLevel: number; weeksLeft: number } | null;
    facilityUpgrade?: { facilityKey: string; targetLevel: number; weeksLeft: number } | null;
    stadiumUpgrade?: { seats: number; weeksLeft: number } | null;
    legacy: Record<string, unknown>;
    founderObjective?: Record<string, unknown> | null;
    gameOver?: string | null;
    managerRep?: number;
    [key: string]: unknown;
}

export interface ScheduleMatch {
    home: string;
    away: string;
    homeClubId?: string;
    awayClubId?: string;
    played: boolean;
    homeGoals: number | null;
    awayGoals: number | null;
    matchDay: number;
    [key: string]: unknown;
}

export interface ScheduleWeek {
    week: number;
    season: number;
    leagueName?: string;
    matches: ScheduleMatch[];
}

export interface GameSettings {
    autoAdvanceAfterMatch: boolean;
    youthFocus: boolean;
    compactTables: boolean;
    hardcoreRules: boolean;
    advisoryTasks?: boolean;
    [key: string]: boolean | undefined;
}

export interface SaveData {
    schemaVersion: number;
    week: number;
    season: number;
    day: number;
    view?: string;
    playerIdCounter: number;
    scoutReports: Player[];
    transferTargets: Player[];
    completedTaskIds: string[];
    settings: GameSettings;
    club: Club;
    world: World;
    schedule: ScheduleWeek[];
}

export interface SaveSummary {
    season?: number;
    week?: number;
    day?: number;
    tier?: number;
    balance?: number;
    academyLevel?: number;
    leaguePosition?: number;
    managerRep?: number;
    mode?: string;
    difficulty?: string;
}

export interface SaveRecord {
    schemaVersion?: number;
    id: string;
    slotName: string;
    clubName: string;
    managerName: string;
    savedAt: string;
    summary?: SaveSummary;
    data: SaveData;
}

export interface MatchPrepFailure {
    ok: false;
    message: string;
}

export interface MatchPrepLeague {
    ok: true;
    type: 'league';
    fixture: CalendarFixture;
    playerMatch: ScheduleMatch;
    currentWeekSchedule: ScheduleWeek;
    isPlayerHome: boolean;
    homeTeam: Record<string, unknown>;
    awayTeam: Record<string, unknown>;
    options: Record<string, unknown>;
}

export interface MatchPrepCup {
    ok: true;
    type: 'cup';
    fixture: CalendarFixture;
    cupMatch: Record<string, unknown>;
    isPlayerHome: boolean;
    homeTeam: Record<string, unknown>;
    awayTeam: Record<string, unknown>;
    options: Record<string, unknown>;
}

export interface MatchPrepContinental {
    ok: true;
    type: 'continental';
    fixture: CalendarFixture;
    isPlayerHome: boolean;
    homeTeam: Record<string, unknown>;
    awayTeam: Record<string, unknown>;
    options: Record<string, unknown>;
}

export type MatchPrepSuccess = MatchPrepLeague | MatchPrepCup | MatchPrepContinental;
export type MatchPrep = MatchPrepSuccess | MatchPrepFailure;
