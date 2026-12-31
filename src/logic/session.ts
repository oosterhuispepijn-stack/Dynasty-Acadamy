import type {
    CalendarFixture,
    Club,
    ContinentalCampaign,
    GameModeId,
    GameSettings,
    MatchPrep,
    Player,
    SaveData,
    ScheduleMatch,
    ScheduleWeek,
    World
} from '../types/game';
import {
    DEFAULT_TACTICS,
    FORMATIONS,
    LEAGUE_TIERS,
    PLAYING_STYLES,
    defaultFacilities,
    defaultYouthTactics,
    isTransferWindowOpen,
    money
} from './constants';
import {
    CONTINENTAL_GROUP_WEEKS,
    CONTINENTAL_KNOCKOUT_WEEKS,
    CONTINENTAL_WIN_PRIZE_SHARE,
    DYNASTY_WAGE_SHARE,
    FOUNDER_WAGE_SHARE,
    LEAGUE_DAYS,
    MAX_CONTRACT_YEARS_UNDER_18,
    STARTING_CONTRACT_YEARS
} from './rules';
import {
    activateBuyBackClause,
    appendIllegalApproachLog,
    processTransferClauses as processTransferClausesState,
    recordDepartureClauses,
    settlePendingDeparturesState,
    settleWalkoutCompensation,
    signingCompensation
} from './compensation';
import {
    applyRelegationClauseToClub,
    computeCostRatios,
    createFounderSquad,
    ensureFinanceState,
    financeBlockReason,
    fitStartingWages,
    getFinanceSummary,
    marketWage,
    processFinanceSeasonEnd,
    processFinanceWeek,
    recordAgentFeeState,
    recordTransferFeeState,
    contractWageFactor,
    wagePressureBlockReason
} from './finance';
import { refreshFreeAgentsState, signFreeAgentPlayer } from './freeAgents';
import { normalizeIdentity, normalizeManager, startingBudgetFor } from './clubCreation';
import { hireStaff as hireStaffMember, releaseStaff, renewStaffContract, sendOnCourse } from './coaching';
import { managerMatchProfile, startingReputationBonus } from './manager';
import {
    absDay,
    getPlayerFixtures,
    recoverClubDaily,
    syncCalendarState
} from './calendar';
import {
    applyYouthContractsNewSeason,
    decideYouthContract,
    migrateClubYouthContracts,
    pendingYouthDecisions,
    processYouthContractWeek,
    processYouthContractsSeasonEnd,
    offerRefusal
} from './youthContracts';
import {
    aiEligible,
    autoRegisterClub,
    confirmClubRegistration,
    eligibleSquad,
    processRegistrationWeek,
    registerPlayerIfFree,
    setPlayerRegistered,
    syncClubRegistration
} from './registration';
import { applySeasonPotentialUncertainty, normalizeProspectsState } from './intake';
import {
    applyBoardCupResult,
    ensureBoard as ensureBoardState,
    processBoardNewSeason,
    processBoardWeek,
    spendingBlockReason
} from './board';
import { medicalInjuryMultiplier, scoutingProgressPerWeek, scoutingProspectQualityBonus } from './clubSystems';
import { getDateForWeekAndDay } from './dateUtils';
import { matchInjuryMultiplier, scaleAiSquad, scaleAiStrength } from './difficulty';
import { createWorld, difficultyConfig, processSeasonEnd, processWeeklyTick } from './engine';
import { makeInboxItem } from './events';
import { teamsForTier } from './league';
import { MatchEngine, type MatchResult, type MatchTeamInput } from './match';
import { applyCupResult, applyLeagueResult, applyResultToSquad } from './matchFlow';
import { evaluateFounderObjective } from './objectives';
import { generateRandomPlayer, generateStartingAcademy, marketValue } from './player';
import { chance, pick, randInt, setSeed } from './rng';
import { isPlayerFixtureTeam, migrateSaveData, PLAYER_CLUB_ID, SAVE_SCHEMA_VERSION } from './saveCompatibility';
import { progressScouting } from './scouting';
import { scoutRevealLevel } from './staff';
import {
    computeSaleValuation,
    createSellOnClause,
    evaluateBid,
    counterIncomingBid,
    evaluateContractOffer,
    playerAcceptsMove,
    settlingInMorale,
    talksOnHold,
    TALKS_COOLDOWN_WEEKS,
    TALKS_ROUNDS
} from './transfers';

export const MAX_TRACKED_SCOUT_REPORTS = 16;

export interface NewSaveForm {
    slotName?: string;
    gameMode?: GameModeId | string;
    clubName?: string;
    managerName?: string;
    stadiumName?: string;
    startingBudget?: number;
    academyFocus?: number;
    attackingStyle?: number;
    difficulty?: string;
    dnaType?: string;
    seed?: number;
    /** Starting league, 1 (top) to 4. Founder mode always starts in tier 4. */
    startTier?: number;
    /** Club identity (colours, crest, nickname, region); validated on use. */
    identity?: unknown;
    /** Manager profile minus the name (age, nationality, background, philosophy). */
    manager?: unknown;
}

export function defaultSettings(gameMode: string): GameSettings {
    const founder = gameMode === 'founder';
    return {
        autoAdvanceAfterMatch: false,
        youthFocus: !founder,
        compactTables: false,
        hardcoreRules: founder
    };
}

/**
 * How a club that starts in each league looks on day one. Squad quality is
 * shifted by the gap between league strength bands, so every league starts
 * with the same relative challenge as the classic Championship start.
 */
export const START_TIER_PROFILE: Record<number, { reputation: number; prestige: number; level: number; squadQuality: number }> = {
    1: { reputation: 84, prestige: 80, level: 10, squadQuality: 12 },
    2: { reputation: 72, prestige: 68, level: 8, squadQuality: 0 },
    3: { reputation: 58, prestige: 52, level: 6, squadQuality: -10 },
    4: { reputation: 44, prestige: 36, level: 4, squadQuality: -20 }
};

export function defaultNewSaveForm(): Required<Omit<NewSaveForm, 'identity' | 'manager' | 'startTier'>> {
    return {
        slotName: 'New Dynasty',
        gameMode: 'dynasty',
        clubName: 'Dynasty FC',
        managerName: 'Academy Director',
        stadiumName: 'Dynasty Arena',
        startingBudget: 1_000_000,
        academyFocus: 80,
        attackingStyle: 65,
        difficulty: 'academy-director',
        dnaType: 'technique',
        seed: 1
    };
}

export function leagueNameForTier(tier: number): string {
    return LEAGUE_TIERS[Math.max(0, Math.min(LEAGUE_TIERS.length - 1, Math.round(tier) - 1))]?.name || 'Division';
}

export function startingSquads(
    dnaType = 'technique',
    founder = false,
    squadQuality = 0
): { squad: Player[]; academy: Player[]; nextId: number } {
    let id = 1;
    let rawSquad: Player[] = [];
    if (founder) {
        const fs = createFounderSquad(id);
        rawSquad = fs.squad;
        id = fs.nextId;
    } else {
        for (let i = 0; i < 20; i++) {
            rawSquad.push(generateRandomPlayer(id++, 18, 32, false, squadQuality ? { qualityBonus: squadQuality } : {}) as Player);
        }
    }
    const rawAcademy = generateStartingAcademy(id, 8, dnaType) as Player[];
    id += rawAcademy.length;

    const stagger = (list: Player[]): Player[] =>
        list.map(p => {
            const [min, max] = STARTING_CONTRACT_YEARS;
            const cap = p.age < 18 ? MAX_CONTRACT_YEARS_UNDER_18 : max;
            const years = randInt(min, Math.min(cap, max));
            return {
                ...p,
                contract: {
                    wage: p.contract?.wage ?? 500,
                    type: p.contract?.type ?? 'professional',
                    ...p.contract,
                    years
                }
            };
        });

    return {
        squad: stagger(rawSquad),
        academy: stagger(rawAcademy),
        nextId: id
    };
}

export function dateLabel(week: number, day: number): string {
    const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const name = DAYS[(Math.max(1, Math.floor(day)) - 1) % 7];
    const d = getDateForWeekAndDay(week, day);
    if (!Number.isNaN(d.getTime())) {
        return `${name} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
    }
    return `${name} of week ${week}`;
}

export function fixtureMatch(f: CalendarFixture, club: Club): Record<string, unknown> {
    const home = Boolean(f.home);
    const league = f.competition === 'league';
    return {
        competition: league ? null : (f.name ?? null),
        competitionId: f.competition,
        cupId: f.cupId ?? null,
        roundName: f.roundName ?? null,
        week: f.week,
        matchDay: f.day,
        opponent: f.opponent,
        home: home ? club.name : f.opponent,
        away: home ? f.opponent : club.name,
        ...(home ? { homeClubId: club.id } : { awayClubId: club.id }),
        played: Boolean(f.played),
        homeGoals: f.homeGoals ?? null,
        awayGoals: f.awayGoals ?? null,
        isCup: !league,
        isContinental: f.competition === 'continental'
    };
}

export class Session {
    week: number;
    season: number;
    day: number;
    playerIdCounter: number;
    club: Club;
    world: World;
    schedule: ScheduleWeek[];
    settings: GameSettings;
    scoutReports: Player[];
    transferTargets: Player[];

    private _fastMutable = false;

    constructor(init: {
        week: number;
        season: number;
        day: number;
        playerIdCounter: number;
        club: Club;
        world: World;
        schedule: ScheduleWeek[];
        settings: GameSettings;
        scoutReports?: Player[];
        transferTargets?: Player[];
        fastMutable?: boolean;
    }) {
        this.week = init.week;
        this.season = init.season;
        this.day = init.day;
        this.playerIdCounter = init.playerIdCounter;
        this.club = init.club;
        this.world = init.world;
        this.schedule = init.schedule;
        this.settings = init.settings;
        this.scoutReports = init.scoutReports ?? [];
        this.transferTargets = init.transferTargets ?? [];
        this._fastMutable = Boolean(init.fastMutable);
    }

    static createNew(form: NewSaveForm & { fastMutable?: boolean } = {}): Session {
        const defaults = defaultNewSaveForm();
        const seed = Number.isFinite(form.seed) && form.seed !== 0 ? Number(form.seed) : 1;
        setSeed(seed);

        const clubName = (form.clubName || '').trim() || defaults.clubName;
        const managerName = (form.managerName || '').trim() || defaults.managerName;
        const gameMode = (form.gameMode || defaults.gameMode) as GameModeId;
        const dnaType = form.dnaType || defaults.dnaType;
        const difficulty = form.difficulty || defaults.difficulty;

        const founder = gameMode === 'founder';
        const requestedTier = Math.round(Number(form.startTier));
        const tier = founder ? 4 : (requestedTier >= 1 && requestedTier <= 4 ? requestedTier : 2);
        const profile = START_TIER_PROFILE[tier];
        const { squad, academy, nextId } = startingSquads(dnaType, founder, founder ? 0 : profile.squadQuality);
        const stadiumTrimmed = (form.stadiumName || '').trim();
        const stadiumName = stadiumTrimmed || (founder ? `${clubName} Ground` : defaults.stadiumName);
        const identity = normalizeIdentity(form.identity, clubName);
        // Without a manager profile (tests, headless sims) every attribute is a neutral 10.
        const manager = normalizeManager(
            { ...(form.manager && typeof form.manager === 'object' ? form.manager : {}), name: managerName },
            managerName,
            { enforceBudget: Boolean(form.manager) }
        );
        const reputationBonus = form.manager ? startingReputationBonus(manager.licence, manager.playingPast) : 0;
        const budget = founder ? 0 : startingBudgetFor(tier, form.startingBudget ?? defaults.startingBudget);

        const world = (createWorld as unknown as (
            clubName: string,
            options: { tier: number; difficulty: string; gameMode: string }
        ) => World)(clubName, { tier, difficulty, gameMode, region: form.identity ? identity.region : null } as { tier: number; difficulty: string; gameMode: string });
        world.rngSeed = seed;
        world.managerRep = Math.min(100, (Number(world.managerRep) || 40) + reputationBonus);

        const staff = founder
            ? {
                headOfYouth: { name: 'Part-Time Youth Lead', skill: 42, wage: 1200 },
                coach: { name: 'Local First-Team Coach', skill: 46, wage: 1500 }
            }
            : {
                headOfYouth: { name: 'Marcus Thorne', skill: 75, wage: 5000 },
                coach: { name: 'Elena Rodriguez', skill: 82, wage: 8000 }
            };

        const facilities = defaultFacilities();

        const tactics = {
            ...DEFAULT_TACTICS,
            formation: manager.formation,
            style: manager.style,
            pressingHeight: manager.pressing,
            tempo: Number(form.attackingStyle) || defaults.attackingStyle
        };

        let club: Club = {
            id: PLAYER_CLUB_ID,
            name: clubName,
            gameMode,
            managerName,
            manager,
            identity,
            balance: budget,
            reputation: founder ? 12 : profile.reputation,
            level: founder ? 1 : profile.level,
            prestige: founder ? 0 : profile.prestige,
            academyLevel: founder ? 1 : 3,
            debt: 0,
            leagueName: leagueNameForTier(tier),
            foundedSeason: 1,
            honors: [],
            history: [],
            transferList: [],
            sponsorDeal: null,
            staffList: [],
            hardcoreRules: founder
                ? {
                    reducedSponsorIncome: true,
                    reducedTicketYield: true,
                    expensiveFacilityUpgrades: true,
                    noInheritedPrestige: true
                }
                : null,
            squad,
            academy,
            stadium: { name: stadiumName, capacity: 2500 },
            facilities,
            staff,
            tactics,
            youthTactics: defaultYouthTactics(),
            dna: {
                academyFocus: founder ? 45 : (Number(form.academyFocus) || defaults.academyFocus),
                attackingStyle: Number(form.attackingStyle) || defaults.attackingStyle,
                type: dnaType,
                secondaryTypes: []
            }
        };

        club = migrateClubYouthContracts(club, 1);
        club = fitStartingWages(club, world, founder ? FOUNDER_WAGE_SHARE : DYNASTY_WAGE_SHARE);

        const session = new Session({
            week: 1,
            season: 1,
            day: 1,
            playerIdCounter: nextId,
            club,
            world,
            schedule: [],
            settings: defaultSettings(gameMode),
            scoutReports: [],
            transferTargets: [],
            fastMutable: form.fastMutable
        });
        session.syncRegistration();
        session.generateSchedule(1);
        session.ensureBoard();
        session.ensureFinance(false);
        session.refreshFreeAgents();
        session.world = { ...session.world, prospectsMigrated: true };
        session.normalizeProspects();
        return session;
    }

    static fromSave(rawData: Record<string, unknown>): Session {
        const data = migrateSaveData(rawData) as SaveData;
        const club: Club = {
            ...data.club,
            gameMode: data.club?.gameMode || 'dynasty'
        };
        const session = new Session({
            week: data.week ?? 1,
            season: data.season ?? 1,
            day: data.day ?? 1,
            playerIdCounter: data.playerIdCounter,
            club: migrateClubYouthContracts(club, data.season ?? 1),
            world: data.world,
            schedule: data.schedule || [],
            settings: data.settings,
            scoutReports: data.scoutReports ?? [],
            transferTargets: data.transferTargets ?? []
        });
        session.syncRegistration();
        session.syncCalendar();
        session.ensureBoard();
        session.ensureFinance(true);
        session.normalizeProspects();
        return session;
    }

    toSave(extra: { view?: string; completedTaskIds?: string[] } = {}): SaveData {
        return {
            schemaVersion: SAVE_SCHEMA_VERSION,
            week: this.week,
            season: this.season,
            day: this.day,
            view: extra.view || 'dashboard',
            playerIdCounter: this.playerIdCounter,
            scoutReports: this.scoutReports,
            transferTargets: this.transferTargets,
            completedTaskIds: extra.completedTaskIds || [],
            settings: this.settings,
            club: this.club,
            world: this.world,
            schedule: this.schedule
        };
    }

    reseed(): void {
        const base = Number(this.world.rngSeed ?? 1) >>> 0;
        const position = Math.floor(this.season * 1000 + this.week * 10 + this.day) >>> 0;
        const mixed = ((base ^ Math.imul(position, 0x9e3779b9)) >>> 0) || 1;
        setSeed(mixed);
    }

    generateSchedule(season = this.season): ScheduleWeek[] {
        const tier = this.world.playerTier ?? 2;
        const league = leagueNameForTier(tier);
        const teams = teamsForTier(this.world.aiClubs, tier, this.club.name, tier) as string[];
        if (teams.length < 2) {
            this.schedule = [];
            return this.schedule;
        }
        const n = teams.length;
        const roundTeams = [...teams];
        const rounds: Array<Array<[string, string]>> = [];
        for (let r = 0; r < n - 1; r++) {
            const matches: Array<[string, string]> = [];
            for (let i = 0; i < Math.floor(n / 2); i++) {
                matches.push([roundTeams[i], roundTeams[n - 1 - i]]);
            }
            rounds.push(matches);
            const last = roundTeams.pop()!;
            roundTeams.splice(Math.min(1, roundTeams.length), 0, last);
        }

        const allRounds: Array<Array<[string, string]>> = [];
        for (const flip of [true, false]) {
            for (let r = 0; r < rounds.length; r++) {
                allRounds.push(
                    rounds[r].map(([h, a], m) => (((r + m) % 2 === 0) === flip ? [a, h] : [h, a]))
                );
            }
        }

        const playerId = this.world.playerClubId || this.club.id || PLAYER_CLUB_ID;
        this.schedule = allRounds.map((matches, index) => {
            const list: ScheduleMatch[] = matches.map(([home, away]) => {
                const dayPick = LEAGUE_DAYS[randInt(0, 1)];
                return {
                    home,
                    away,
                    ...(home === this.club.name ? { homeClubId: playerId } : {}),
                    ...(away === this.club.name ? { awayClubId: playerId } : {}),
                    played: false,
                    homeGoals: null,
                    awayGoals: null,
                    matchDay: dayPick
                };
            });
            return {
                week: index + 1,
                season,
                leagueName: league,
                matches: list
            };
        });
        this.syncCalendar();
        return this.schedule;
    }

    wageBill(): number {
        const squadWages = (this.club.squad || []).reduce((sum, p) => sum + (p.contract?.wage ?? 0), 0);
        const staffWages = Object.values(this.club.staff || {}).reduce((sum, s) => sum + (s?.wage ?? 0), 0)
            + (this.club.staffList || []).reduce((sum, s) => sum + (s?.wage ?? 0), 0);
        return squadWages + staffWages;
    }

    private _lastSyncClubId: string | undefined = undefined;
    private _lastSyncClubName: string | undefined = undefined;
    private _lastSyncLeagueName: string | undefined = undefined;
    private _lastSyncCups: World['cups'] | undefined = undefined;
    private _lastSyncCupDays: World['cupDays'] | undefined = undefined;
    private _lastSyncContinental: World['continental'] | undefined = undefined;
    private _lastSyncSchedule: ScheduleWeek[] | null = null;

    syncCalendar(): void {
        const club = this.club;
        const world = this.world;
        const schedule = this.schedule;
        if (
            this._lastSyncSchedule === schedule &&
            this._lastSyncClubId === club.id &&
            this._lastSyncClubName === club.name &&
            this._lastSyncLeagueName === club.leagueName &&
            this._lastSyncCups === world.cups &&
            this._lastSyncCupDays === world.cupDays &&
            this._lastSyncContinental === world.continental
        ) {
            return;
        }
        const synced = syncCalendarState(club, world, schedule);
        this.world = synced.world;
        this.schedule = synced.schedule;
        this._lastSyncClubId = this.club.id;
        this._lastSyncClubName = this.club.name;
        this._lastSyncLeagueName = this.club.leagueName;
        this._lastSyncCups = this.world.cups;
        this._lastSyncCupDays = this.world.cupDays;
        this._lastSyncContinental = this.world.continental;
        this._lastSyncSchedule = this.schedule;
    }

    private _fixturesCacheClubId: string | undefined = undefined;
    private _fixturesCacheClubName: string | undefined = undefined;
    private _fixturesCacheLeagueName: string | undefined = undefined;
    private _fixturesCacheCups: World['cups'] | undefined = undefined;
    private _fixturesCacheCupDays: World['cupDays'] | undefined = undefined;
    private _fixturesCacheContinental: World['continental'] | undefined = undefined;
    private _fixturesCacheSchedule: ScheduleWeek[] | null = null;
    private _fixturesCacheValue: CalendarFixture[] | null = null;

    playerFixtures(): CalendarFixture[] {
        const club = this.club;
        const world = this.world;
        const schedule = this.schedule;
        if (
            this._fixturesCacheValue &&
            this._fixturesCacheSchedule === schedule &&
            this._fixturesCacheClubId === club.id &&
            this._fixturesCacheClubName === club.name &&
            this._fixturesCacheLeagueName === club.leagueName &&
            this._fixturesCacheCups === world.cups &&
            this._fixturesCacheCupDays === world.cupDays &&
            this._fixturesCacheContinental === world.continental
        ) {
            return this._fixturesCacheValue;
        }
        const value = getPlayerFixtures(club, world, schedule);
        this._fixturesCacheClubId = club.id;
        this._fixturesCacheClubName = club.name;
        this._fixturesCacheLeagueName = club.leagueName;
        this._fixturesCacheCups = world.cups;
        this._fixturesCacheCupDays = world.cupDays;
        this._fixturesCacheContinental = world.continental;
        this._fixturesCacheSchedule = schedule;
        this._fixturesCacheValue = value;
        return value;
    }

    dueFixture(): CalendarFixture | null {
        const now = absDay(this.week, this.day);
        const list = this.playerFixtures();
        for (let i = 0; i < list.length; i++) {
            const f = list[i];
            if ((f.week - 1) * 7 + (f.day - 1) > now) break;
            if (!f.played) return f;
        }
        return null;
    }

    nextFixture(): CalendarFixture | null {
        return this.playerFixtures().find(f => !f.played) || null;
    }

    dueUnplayedFixture(): Record<string, unknown> | null {
        const due = this.dueFixture();
        return due ? fixtureMatch(due, this.club) : null;
    }

    cupMatchForWeek(week = this.week): Record<string, unknown> | null {
        const f = this.playerFixtures().find(
            item => item.week === week && !item.played && item.competition !== 'league' && item.competition !== 'continental'
        );
        return f ? fixtureMatch(f, this.club) : null;
    }

    dailyRecovery(): void {
        this.club = recoverClubDaily(this.club, this._fastMutable);
    }

    pendingYouthDecisions(): Player[] {
        return pendingYouthDecisions(this.club);
    }

    decideYouth(id: number | string, retain: boolean): string {
        const res = decideYouthContract(this.club, id, retain);
        this.club = res.club;
        return res.message;
    }

    syncRegistration(): void {
        const synced = syncClubRegistration(this.club, this.world, this.season);
        this.club = synced.club;
        this.world = synced.world;
    }

    setRegistered(id: number | string, on: boolean, continental = false): { ok: boolean; error: string | null } {
        const res = setPlayerRegistered(this.club, id, on, continental, this.season, this.week);
        this.club = res.club;
        return { ok: res.error === null, error: res.error };
    }

    autoRegister(): void {
        this.club = autoRegisterClub(this.club);
    }

    confirmRegistration(): { ok: boolean; message: string } {
        const res = confirmClubRegistration(this.club, this.season, this.week);
        this.club = res.club;
        return { ok: res.ok, message: res.message };
    }

    registerIfFree(id: number | string): void {
        this.club = registerPlayerIfFree(this.club, id, this.season, this.week);
    }

    registrationWeek(week = this.week): void {
        const res = processRegistrationWeek(this.club, this.world, this.season, week);
        this.club = res.club;
        this.world = res.world;
    }

    normalizeProspects(): void {
        const res = normalizeProspectsState({
            club: this.club,
            world: this.world,
            scoutReports: this.scoutReports,
            transferTargets: this.transferTargets
        });
        this.club = res.club;
        this.world = res.world;
        this.scoutReports = res.scoutReports;
        this.transferTargets = res.transferTargets;
    }

    ensureBoard(): void {
        this.world = ensureBoardState(this.club, this.world, this.season);
    }

    boardWeek(week = this.week): void {
        this.world = processBoardWeek(this.club, this.world, this.schedule, week, this.season);
    }

    boardNewSeason(): void {
        this.world = processBoardNewSeason(this.club, this.world, this.season);
    }

    boardCupResult(won: boolean): void {
        this.world = applyBoardCupResult(this.world, won);
    }

    spendingBlock(kind: 'transfer' | 'upgrade' | string, amount: number): string | null {
        const finBlock = financeBlockReason(this.world, kind, amount);
        return spendingBlockReason(this.club, this.world, kind, amount, finBlock);
    }

    recordDeparture(player: Player, buyer: string, fee: number, kind: 'sale' | 'poached' | 'walkout'): void {
        this.world = recordDepartureClauses(this.world, this.season, player, buyer, fee, kind);
    }

    walkoutCompensation(player: Player): string | null {
        const res = settleWalkoutCompensation(this.club, this.world, this.season, player);
        this.club = res.club;
        this.world = res.world;
        return res.line;
    }

    processTransferClauses(): string[] {
        const res = processTransferClausesState(this.club, this.world, this.season);
        this.club = res.club;
        this.world = res.world;
        return res.lines;
    }

    activateBuyBack(clauseId: string): string {
        const res = activateBuyBackClause({
            club: this.club,
            world: this.world,
            week: this.week,
            season: this.season,
            clauseId,
            spendingBlockFn: (k, a) => this.spendingBlock(k, a)
        });
        this.club = res.club;
        this.world = res.world;
        if (res.playerId !== null) {
            this.syncRegistration();
            this.registerIfFree(res.playerId);
        }
        return res.message;
    }

    settlePendingDepartures(): void {
        this.world = settlePendingDeparturesState(this.world, this.season, this.week);
    }

    logIllegalApproach(offender: string, playerName: string): void {
        this.world = appendIllegalApproachLog(this.world, this.season, this.week, offender, playerName);
    }

    ensureFinance(grace = false): void {
        this.world = ensureFinanceState(this.world, this.season, grace);
    }

    recordAgentFee(fee: number): void {
        this.world = recordAgentFeeState(this.world, fee);
    }

    recordTransferFee(playerId: number | string, fee: number, years: number): void {
        this.world = recordTransferFeeState(this.world, this.season, playerId, fee, years);
    }

    costRatios(): { ratio: number; wageRatio: number; limit: number } {
        return computeCostRatios(this.club, this.world, this.week, this.season);
    }

    financeWeek(): void {
        const res = processFinanceWeek(this.club, this.world, this.season);
        this.club = res.club;
        this.world = res.world;
    }

    financeSeasonEnd(): string[] {
        const res = processFinanceSeasonEnd(this.club, this.world, this.week, this.season);
        this.world = res.world;
        return res.lines;
    }

    financeBlock(kind: string, amount: number): string | null {
        return financeBlockReason(this.world, kind, amount);
    }

    wagePressureBlock(currentWage: number, offeredWage: number): string | null {
        return wagePressureBlockReason(this.world, currentWage, offeredWage);
    }

    applyRelegationClause(): string {
        const res = applyRelegationClauseToClub(this.club);
        this.club = res.club;
        return res.line;
    }

    financeSummary() {
        return getFinanceSummary(this.club, this.world, this.week, this.season);
    }

    refreshFreeAgents(): void {
        const res = refreshFreeAgentsState(this.club, this.world, this.week, this.playerIdCounter);
        this.world = res.world;
        this.playerIdCounter = res.playerIdCounter;
    }

    signFreeAgent(id: number | string): string {
        const res = signFreeAgentPlayer(this.club, this.world, this.week, this.season, id);
        this.club = res.club;
        this.world = res.world;
        return res.message;
    }

    advanceWeek(): { tick: Record<string, unknown>; rollover: Record<string, unknown> | null } {
        const { week, season } = this;
        const tick = processWeeklyTick({
            club: this.club,
            world: this.world,
            week,
            season,
            playerIdCounter: this.playerIdCounter,
            settings: this.settings,
            inPlace: this._fastMutable
        }) as { club: Club; world: World; playerIdCounter: number; scoutMissionReports?: Player[] };

        this.club = tick.club;
        this.world = tick.world;
        this.settlePendingDepartures();
        this.settleReleaseClauses();

        const yc = processYouthContractWeek(
            this.club,
            this.world,
            week,
            season,
            (p, c) => marketWage(p, c, this.world)
        );
        this.club = yc.club;
        this.world = yc.world;
        this.registrationWeek(week);
        this.boardWeek(week);
        this.financeWeek();
        this.refreshFreeAgents();

        let ladderEvents: string[] = [];
        if (week >= 34) {
            const ycEnd = processYouthContractsSeasonEnd(
                this.club,
                this.world,
                week,
                season,
                (p, c) => marketWage(p, c, this.world),
                (c, w, p) => settleWalkoutCompensation(c, w, season, p)
            );
            this.club = {
                ...ycEnd.club,
                academy: applySeasonPotentialUncertainty(ycEnd.club.academy || [])
            };
            this.world = ycEnd.world;
            ladderEvents = ycEnd.events;
            ladderEvents.push(...this.financeSeasonEnd());
        }

        let nextClub = this.club;
        let nextWorld = this.world;
        let idCounter = tick.playerIdCounter;
        let rollover: Record<string, unknown> | null = null;

        if (week >= 34) {
            const tierBefore = this.world.playerTier ?? 2;
            const se = processSeasonEnd({
                club: nextClub,
                world: nextWorld,
                season,
                schedule: this.schedule,
                playerIdCounter: idCounter
            }) as { club: Club; world: World; playerIdCounter: number; summary: Record<string, unknown> };
            rollover = se;
            nextClub = se.club;
            nextWorld = se.world;
            idCounter = se.playerIdCounter;

            const nextSeason = season + 1;
            this.season = nextSeason;
            this.week = 1;
            this.club = applyYouthContractsNewSeason(nextClub, nextSeason);
            this.world = nextWorld;
            this.syncRegistration();
            this.boardNewSeason();
            if ((this.world.playerTier ?? 2) > tierBefore) {
                ladderEvents.push(this.applyRelegationClause());
            }
            ladderEvents.push(...this.processTransferClauses());

            nextClub = this.club;
            nextWorld = this.world;
            if (ladderEvents.length > 0 && rollover.summary) {
                const summary = {
                    ...se.summary,
                    events: [...ladderEvents, ...((se.summary.events as string[]) || [])]
                };
                nextWorld = { ...nextWorld, lastSeasonSummary: summary };
                this.world = nextWorld;
                rollover = { ...rollover, summary };
            }
            this.generateSchedule(nextSeason);
            nextClub = { ...this.club, leagueName: leagueNameForTier(this.world.playerTier ?? 2) };
            nextWorld = this.world;
        } else {
            this.week = week + 1;
        }

        this.playerIdCounter = idCounter;
        this.club = nextClub;
        this.world = nextWorld;

        const progress = scoutingProgressPerWeek(nextClub);
        const missionReports = tick.scoutMissionReports || [];
        const progressed = progressScouting(this.scoutReports, progress) as Player[];
        const combined = [...progressed, ...missionReports];
        this.scoutReports = combined.slice(Math.max(0, combined.length - MAX_TRACKED_SCOUT_REPORTS));
        this.transferTargets = progressScouting(this.transferTargets, progress) as Player[];
        this.syncCalendar();
        this.normalizeProspects();

        return { tick, rollover };
    }

    advanceDay(): { tick: Record<string, unknown>; rollover: Record<string, unknown> | null } | null {
        for (let i = 0; i < 4; i++) {
            if (!this.dueFixture()) break;
            const res = this.playInstant();
            if (!res.ok) break;
        }
        this.dailyRecovery();
        if (this.day >= 7) {
            this.day = 1;
            return this.advanceWeek();
        }
        this.day += 1;
        return null;
    }

    buildOpponentTeam(opponentName: string): Record<string, unknown> {
        const opponentClub = (this.world.aiClubs || []).find(c => c.name === opponentName);
        const config = difficultyConfig(this.world);
        const baseStrength = opponentClub?.strength ?? 60;
        const strength = scaleAiStrength(baseStrength, config);
        const baseSquad = (opponentClub?.squad?.length ?? 0) >= 11
            ? opponentClub!.squad!
            : Array.from({ length: 14 }, (_, i) =>
                generateRandomPlayer(-(i + 1), 20, 32, false, { qualityBonus: baseStrength - 60 }) as Player
            );
        const squad = scaleAiSquad(aiEligible(baseSquad), config);
        const formation = opponentClub?.formation && (FORMATIONS as Record<string, unknown>)[opponentClub.formation]
            ? opponentClub.formation
            : pick(Object.keys(FORMATIONS));
        const style = opponentClub?.tacticalProfile && (PLAYING_STYLES as Record<string, unknown>)[opponentClub.tacticalProfile]
            ? opponentClub.tacticalProfile
            : 'possession';
        return {
            name: opponentName,
            squad,
            tactics: { ...DEFAULT_TACTICS, formation, style },
            strength
        };
    }

    continentalOpponent(fixture: CalendarFixture): Record<string, unknown> {
        const config = difficultyConfig(this.world);
        const base = fixture.strength ?? 75;
        const strength = scaleAiStrength(base, config);
        const squad = Array.from({ length: 16 }, (_, i) =>
            generateRandomPlayer(-(i + 101), 20, 32, false, { qualityBonus: strength - 60 }) as Player
        );
        const formation = pick(Object.keys(FORMATIONS)) || '4-3-3';
        return {
            name: fixture.opponent,
            squad,
            tactics: { ...DEFAULT_TACTICS, formation },
            strength
        };
    }

    prepareMatch(): MatchPrep {
        const config = difficultyConfig(this.world);
        const baseInjury = matchInjuryMultiplier(config, 1);
        const playerInjury = matchInjuryMultiplier(config, medicalInjuryMultiplier(this.club));
        const withMedical = (home: boolean) => ({
            injuryMultiplier: baseInjury,
            [home ? 'homeInjuryMultiplier' : 'awayInjuryMultiplier']: playerInjury
        });

        const fixture = this.dueFixture();
        if (!fixture) {
            const next = this.nextFixture();
            if (next && next.week === this.week) {
                const date = dateLabel(this.week, next.day);
                const what = next.competition === 'league' ? 'The match' : `The ${next.name} tie`;
                return { ok: false, message: `${what} is scheduled for ${date}. Please advance the day first.` };
            }
            return { ok: false, message: 'No match scheduled this week.' };
        }

        const continental = fixture.competition === 'continental';
        const playerTeam = {
            name: this.club.name,
            squad: eligibleSquad(this.club, continental),
            tactics: this.club.tactics,
            dna: this.club.dna,
            academyLevel: this.club.academyLevel,
            manager: managerMatchProfile(this.club)
        };
        const home = Boolean(fixture.home);
        const teams = (rival: Record<string, unknown>) => (home ? [playerTeam, rival] : [rival, playerTeam]);

        if (fixture.competition === 'league') {
            const current = (this.schedule || []).find(w => w.week === fixture.week);
            if (!current) return { ok: false, message: 'No match scheduled this week.' };
            const playerMatch = (current.matches || []).find(
                m => isPlayerFixtureTeam(m, 'home', this.club) || isPlayerFixtureTeam(m, 'away', this.club)
            );
            if (!playerMatch) return { ok: false, message: 'No fixture for your club this week.' };
            const [homeTeam, awayTeam] = teams(this.buildOpponentTeam(fixture.opponent));
            return {
                ok: true,
                type: 'league',
                playerMatch,
                currentWeekSchedule: current,
                isPlayerHome: home,
                homeTeam,
                awayTeam,
                options: withMedical(home),
                fixture
            };
        }

        if (fixture.competition === 'continental') {
            const [homeTeam, awayTeam] = teams(this.continentalOpponent(fixture));
            return {
                ok: true,
                type: 'continental',
                fixture,
                isPlayerHome: home,
                homeTeam,
                awayTeam,
                options: { ...withMedical(home), bigMatch: true }
            };
        }

        const cup = this.world.cups?.[fixture.cupId || fixture.competition];
        if (!cup || cup.winner) {
            return { ok: false, message: 'This cup tie is no longer available.' };
        }
        const cupMatch = fixtureMatch(fixture, this.club);
        const [homeTeam, awayTeam] = teams(this.buildOpponentTeam(fixture.opponent));
        return {
            ok: true,
            type: 'cup',
            cupMatch,
            isPlayerHome: home,
            homeTeam,
            awayTeam,
            options: { ...withMedical(home), bigMatch: true },
            fixture
        };
    }

    static bestPlayer(squad: Player[], ratings: Record<string, number> | undefined): { name: string; rating: number } | null {
        if (!ratings || !squad) return null;
        let best: { name: string; rating: number } | null = null;
        for (let i = 0; i < squad.length; i++) {
            const player = squad[i];
            const raw = ratings[player.id as unknown as string];
            if (raw === undefined) continue;
            const rating = Number(raw);
            if (!Number.isFinite(rating)) continue;
            if (!best || rating > best.rating) {
                best = { name: player.name, rating };
            }
        }
        return best;
    }

    private serveSuspensions(result: Record<string, unknown>): void {
        const squad = this.club.squad || [];
        let hasSuspended = false;
        for (let i = 0; i < squad.length; i++) {
            if ((squad[i].suspension ?? 0) > 0) { hasSuspended = true; break; }
        }
        if (!hasSuspended) return;
        const played = new Set(((result.playedPlayers as Array<number | string>) || []).map(String));
        if (this._fastMutable) {
            for (let i = 0; i < squad.length; i++) {
                const p = squad[i];
                const ban = p.suspension ?? 0;
                if (ban > 0 && !played.has(String(p.id))) p.suspension = ban - 1;
            }
            return;
        }
        let nextSquad: Player[] | null = null;
        for (let i = 0; i < squad.length; i++) {
            const p = squad[i];
            const ban = p.suspension ?? 0;
            if (ban > 0 && !played.has(String(p.id))) {
                if (!nextSquad) nextSquad = squad.slice();
                nextSquad[i] = { ...p, suspension: ban - 1 };
            }
        }
        if (nextSquad) this.club = { ...this.club, squad: nextSquad };
    }

    completeContinental(result: Record<string, unknown>, prep: MatchPrep): { ok: boolean; message?: string; report?: Record<string, unknown> } {
        const fixture = prep.fixture!;
        const index = fixture.index ?? 0;
        const home = Boolean(prep.isPlayerHome);
        const squadUpdate = applyResultToSquad(this.club.squad, result as unknown as MatchResult, home, this._fastMutable) as Player[];
        if (this._fastMutable) {
            this.club.squad = squadUpdate;
        } else {
            this.club = { ...this.club, squad: squadUpdate };
        }

        const hg = Number(result.homeGoals ?? 0);
        const ag = Number(result.awayGoals ?? 0);
        const ours = home ? hg : ag;
        const theirs = home ? ag : hg;
        const knockout = fixture.stage === 'knockout';
        const penalties = knockout && ours === theirs;
        const won = penalties ? chance(0.5) : ours > theirs;
        const score = `${hg} - ${ag}`;

        const campaign: ContinentalCampaign = { ...(this.world.continental!) };
        const fixtures = [...(campaign.fixtures || [])];
        if (fixtures[index]) {
            fixtures[index] = {
                ...fixtures[index],
                played: true,
                homeGoals: hg,
                awayGoals: ag,
                won,
                penalties
            };
        }
        campaign.fixtures = fixtures;

        let label = 'Group stage';
        let finalWon = false;
        if (knockout) {
            const results = [...(campaign.knockoutResults || []), { won, score }];
            const isFinal = results.length >= CONTINENTAL_KNOCKOUT_WEEKS.length;
            label = fixture.roundName || 'Knockout';
            finalWon = won && isFinal;
            campaign.knockoutResults = results;
            campaign.eliminated = !won;
            campaign.winner = finalWon;
        } else {
            const results = [...(campaign.groupResults || []), { won, score }];
            if (results.length >= CONTINENTAL_GROUP_WEEKS.length) {
                const wins = results.filter(r => r.won).length;
                if (wins >= 2) {
                    campaign.stage = 'knockout';
                } else {
                    campaign.eliminated = true;
                }
            }
            campaign.groupResults = results;
        }

        this.world = { ...this.world, continental: campaign };
        if (won) {
            this.club = {
                ...this.club,
                balance: this.club.balance + Math.round(campaign.prize * CONTINENTAL_WIN_PRIZE_SHARE)
            };
        }

        const pens = penalties ? ' (pens)' : '';
        const text = `${campaign.name} ${label}: ${score}${pens} - ${won ? 'won' : 'lost'}${finalWon ? ' - CHAMPIONS OF EUROPE!' : ''}`;
        const newInbox: Array<Record<string, unknown>> = [
            makeInboxItem(this.week, this.season, 'result', campaign.name, text, {})
        ];

        if (finalWon) {
            const legacy = this.world.legacy || {};
            const trophies = [...((legacy.trophies as Array<Record<string, unknown>>) || []), { name: campaign.name, season: this.season }];
            this.world = { ...this.world, legacy: { ...legacy, trophies } };
            this.club = {
                ...this.club,
                prestige: Math.max(0, Math.min(100, (this.club.prestige ?? 0) + 8))
            };
            if (!this.world.founderObjective?.completed) {
                const objective = evaluateFounderObjective({
                    club: this.club,
                    competitionId: campaign.id,
                    won: true,
                    season: this.season,
                    week: this.week
                }) as Record<string, unknown>;
                this.world = { ...this.world, founderObjective: objective };
                if (objective.completed) {
                    const pct = Math.round(Number(objective.percentage ?? 0) * 100);
                    newInbox.push(makeInboxItem(
                        this.week,
                        this.season,
                        'award',
                        'Founder objective complete',
                        `You won the Champions League with ${pct}% homegrown players in the winning XI.`,
                        {}
                    ));
                }
            }
        }

        this.world = {
            ...this.world,
            inbox: [...newInbox, ...(this.world.inbox || [])].slice(0, 120)
        };
        this._fixturesCacheValue = null;
        this.syncCalendar();

        const left = home ? this.club.name : fixture.opponent;
        const right = home ? fixture.opponent : this.club.name;
        return {
            ok: true,
            message: `${campaign.name}: ${left} ${score} ${right}${pens}`,
            report: {
                homeName: left,
                awayName: right,
                homeGoals: hg,
                awayGoals: ag,
                events: result.events,
                stats: result.stats,
                momentum: result.momentum,
                bestPlayer: Session.bestPlayer(this.club.squad, result.ratings as Record<string, number>),
                competition: campaign.name
            }
        };
    }

    completeMatch(result: Record<string, unknown>, prep: MatchPrep): { ok: boolean; message?: string; report?: Record<string, unknown> } {
        let applied: { ok: boolean; message?: string; report?: Record<string, unknown> };

        if (prep.type === 'continental') {
            applied = this.completeContinental(result, prep);
        } else if (prep.type === 'cup') {
            const res = applyCupResult({
                club: this.club,
                world: this.world,
                week: this.week,
                season: this.season,
                result: result as unknown as MatchResult,
                prep,
                inPlace: this._fastMutable
            }) as {
                ok: boolean;
                message?: string;
                club?: Club;
                world?: World;
                isWinner?: boolean;
                outcome?: Record<string, unknown>;
                cupMatch?: Record<string, unknown>;
            };
            if (!res.ok || !res.club || !res.world) {
                applied = { ok: false, message: res.message || 'Cup tie failed.' };
            } else {
                this.club = res.club;
                this.world = res.world;
                this.boardCupResult(Boolean(res.isWinner));
                const cupName = String((res.outcome?.cup as Record<string, unknown> | undefined)?.name || 'Cup');
                const cupMatch = res.cupMatch!;
                const tie = res.outcome?.playerTie as Record<string, unknown> | undefined;
                const pens = tie?.penalties ? ' (pens)' : '';
                applied = {
                    ok: true,
                    message: `${cupName}: ${cupMatch.home} ${result.homeGoals} - ${result.awayGoals} ${cupMatch.away}${pens}`,
                    report: {
                        homeName: cupMatch.home,
                        awayName: cupMatch.away,
                        homeGoals: result.homeGoals,
                        awayGoals: result.awayGoals,
                        events: result.events,
                        stats: result.stats,
                        momentum: result.momentum,
                        bestPlayer: Session.bestPlayer(this.club.squad, result.ratings as Record<string, number>),
                        competition: cupName
                    }
                };
            }
        } else {
            const matchWeek = prep.fixture?.week ?? this.week;
            const res = applyLeagueResult({
                club: this.club,
                world: this.world,
                schedule: this.schedule,
                week: matchWeek,
                result: result as unknown as MatchResult,
                prep,
                inPlace: this._fastMutable
            }) as { club: Club; world: World; schedule: ScheduleWeek[]; playerMatch: ScheduleMatch };
            this.club = res.club;
            this.world = res.world;
            this.schedule = res.schedule;
            const pm = res.playerMatch;
            applied = {
                ok: true,
                message: `${pm.home} ${result.homeGoals} - ${result.awayGoals} ${pm.away}`,
                report: {
                    homeName: pm.home,
                    awayName: pm.away,
                    homeGoals: result.homeGoals,
                    awayGoals: result.awayGoals,
                    events: result.events,
                    stats: result.stats,
                    momentum: result.momentum,
                    bestPlayer: Session.bestPlayer(this.club.squad, result.ratings as Record<string, number>)
                }
            };
        }

        if (applied.ok) {
            this.serveSuspensions(result);
        }
        this._fixturesCacheValue = null;
        this.syncCalendar();
        return applied;
    }

    playInstant(): { ok: boolean; message?: string; report?: Record<string, unknown> } {
        const prep = this.prepareMatch();
        if (!prep.ok) return { ok: false, message: prep.message };
        const options = {
            ...(prep.options || {}),
            aiSides: [prep.isPlayerHome ? 'away' : 'home'] as Array<'home' | 'away'>
        };
        const result = MatchEngine.simulate(
            prep.homeTeam as unknown as MatchTeamInput,
            prep.awayTeam as unknown as MatchTeamInput,
            options
        ) as unknown as Record<string, unknown>;
        return this.completeMatch(result, prep);
    }

    hireStaff(staffId: number | string): string {
        const res = hireStaffMember(this.club, this.world, staffId, this.season);
        this.club = res.club;
        if (res.world) this.world = res.world;
        return res.message;
    }

    releaseStaff(staffId: number | string): string {
        const res = releaseStaff(this.club, staffId);
        this.club = res.club;
        return res.message;
    }

    renewStaff(staffId: number | string): string {
        const res = renewStaffContract(this.club, staffId, this.season);
        this.club = res.club;
        return res.message;
    }

    sendStaffOnCourse(staffId: number | string): string {
        const res = sendOnCourse(this.club, staffId, this.season);
        this.club = res.club;
        return res.message;
    }

    promotePlayer(id: number | string): void {
        const player = (this.club.academy || []).find(p => p.id === id);
        if (!player) return;
        this.club = {
            ...this.club,
            academy: this.club.academy.filter(p => p.id !== id),
            squad: [...this.club.squad, player]
        };
    }

    respondToOffer(offerId: number | string, accept: boolean): string {
        const offer = (this.world.incomingOffers || []).find(o => o.id === offerId) as {
            id: number | string;
            playerId: number | string;
            playerName: string;
            from: string;
            amount: number;
            sellOn?: number;
            releaseClause?: boolean;
        } | undefined;
        if (!offer) return '';
        if (!accept && offer.releaseClause) return `${offer.playerName}'s release clause has been met: you cannot refuse it.`;

        let message = `Offer from ${offer.from} rejected.`;
        if (accept) {
            const player = (this.club.squad || []).find(p => p.id === offer.playerId);
            if (!player) return '';
            if (!offer.releaseClause && (this.club.squad || []).length <= 11) {
                return 'You cannot sell below a minimum squad of 11 players.';
            }
            this.club = {
                ...this.club,
                balance: this.club.balance + offer.amount,
                squad: this.club.squad.filter(p => p.id !== offer.playerId),
                transferList: (this.club.transferList || []).filter(id => id !== offer.playerId)
            };
            this.recordDeparture(player, offer.from, offer.amount, 'sale');
            this.syncRegistration();
            if ((offer.sellOn ?? 0) > 0) {
                const clause = createSellOnClause({
                    player,
                    buyer: offer.from,
                    sellOnPct: offer.sellOn ?? 0,
                    fee: offer.amount,
                    season: this.season
                });
                this.world = {
                    ...this.world,
                    sellOnClauses: [...(this.world.sellOnClauses || []), clause]
                };
            }
            const clauseText = offer.sellOn ? ` with a ${offer.sellOn}% sell-on clause` : '';
            message = `${offer.playerName} sold to ${offer.from} for ${money(offer.amount)}${clauseText}.`;
        }

        this.world = {
            ...this.world,
            incomingOffers: (this.world.incomingOffers || []).filter(o => o.id !== offerId)
        };
        return message;
    }

    sellPlayer(id: number | string, sellOnPct = 0): string {
        if (!isTransferWindowOpen(this.week)) return 'The transfer window is closed.';
        const player = (this.club.squad || []).find(p => p.id === id);
        if (!player) return '';
        if ((this.club.squad || []).length <= 11) {
            return 'You cannot sell below a minimum squad of 11 players.';
        }
        const valuation = (computeSaleValuation as unknown as (
            player: Player,
            sellOnPct: number,
            world: World
        ) => { fee: number; sellOnPct: number; buyer: string })(player, sellOnPct, this.world);
        this.club = {
            ...this.club,
            balance: this.club.balance + valuation.fee,
            squad: this.club.squad.filter(p => p.id !== id),
            transferList: (this.club.transferList || []).filter(x => x !== id)
        };
        this.recordDeparture(player, valuation.buyer, valuation.fee, 'sale');
        this.syncRegistration();
        if (valuation.sellOnPct > 0) {
            const clause = createSellOnClause({
                player,
                buyer: valuation.buyer,
                sellOnPct: valuation.sellOnPct,
                fee: valuation.fee,
                season: this.season
            });
            this.world = {
                ...this.world,
                sellOnClauses: [...(this.world.sellOnClauses || []), clause]
            };
        }
        const clauseText = valuation.sellOnPct > 0 ? ` with a ${valuation.sellOnPct}% sell-on clause` : '';
        return `${player.name} sold to ${valuation.buyer} for ${money(valuation.fee)}${clauseText}.`;
    }

    generateScoutReports(): void {
        const capacity = Math.max(0, MAX_TRACKED_SCOUT_REPORTS - this.scoutReports.length);
        if (capacity === 0) return;
        const count = Math.min(capacity, 4);
        const academyBias = this.settings.youthFocus ? Math.min(count, 3) : Math.min(count, 1);
        const reveal = scoutRevealLevel(this.club);
        const quality = scoutingProspectQualityBonus(this.club);
        const start = this.playerIdCounter;
        const reports: Player[] = [];
        for (let i = 0; i < count; i++) {
            const player = generateRandomPlayer(start + i, 15, 22, i < academyBias, {
                scoutedLevel: reveal,
                qualityBonus: quality
            }) as Player;
            const askingPrice = Math.max(20000, Math.round(marketValue(player) * 0.9));
            const scoutGrade = Math.min(99, Math.floor(player.potential * 0.65 + player.skill * 0.35));
            reports.push({ ...player, askingPrice, scoutGrade, watched: 1 });
        }
        this.playerIdCounter = start + reports.length;
        this.scoutReports = [...this.scoutReports, ...reports];
        this.normalizeProspects();
    }

    addScoutTarget(id: number | string): void {
        const target = this.scoutReports.find(p => p.id === id);
        if (!target || this.transferTargets.some(p => p.id === id)) return;
        this.transferTargets = [...this.transferTargets, target];
    }

    bidOnTarget(id: number | string, amount: number): { signed: boolean; message: string } {
        const target = this.transferTargets.find(p => p.id === id);
        if (!target) return { signed: false, message: '' };
        if (!isTransferWindowOpen(this.week)) return { signed: false, message: 'The transfer window is closed.' };
        const block = this.spendingBlock('transfer', amount);
        if (block) return { signed: false, message: block };
        const comp = signingCompensation(target);
        if (this.club.balance < amount + comp) {
            return {
                signed: false,
                message: comp > 0
                    ? `Not enough funds (need ${money(amount + comp)} including ${money(comp)} training compensation).`
                    : 'Not enough funds for this bid.'
            };
        }

        const verdict = evaluateBid(target, amount) as { verdict: string; counter: number };
        if (verdict.verdict === 'reject' || verdict.verdict === 'counter') {
            const message = verdict.verdict === 'reject'
                ? `${target.name}: bid rejected as far too low. They want around ${money(verdict.counter)}.`
                : `${target.name}: counter-offer of ${money(verdict.counter)}.`;
            this.transferTargets = this.transferTargets.map(p => (p.id === id ? { ...p, askingPrice: verdict.counter } : p));
            return { signed: false, message };
        }

        const wage = marketWage(target, this.club, this.world);
        const decision = playerAcceptsMove(target, this.club, {
            tier: this.world.playerTier,
            wageOffer: wage,
            playingTime: true
        }) as { accepts: boolean };
        if (!decision.accepts) {
            return {
                signed: false,
                message: `Fee agreed, but ${target.name} rejected the move - it doesn't fit his career goal (${target.careerGoal}).`
            };
        }

        const morale = settlingInMorale(target);
        const signed: Player = {
            ...target,
            morale,
            contract: { ...target.contract, wage, years: 3, type: 'professional' }
        };
        this.club = {
            ...this.club,
            balance: this.club.balance - amount - comp,
            squad: [...this.club.squad, signed]
        };
        this.recordTransferFee(id, amount + comp, 3);
        this.syncRegistration();
        this.registerIfFree(id);
        this.transferTargets = this.transferTargets.filter(p => p.id !== id);
        const compText = comp > 0 ? ` (+ ${money(comp)} training compensation)` : '';
        return { signed: true, message: `${target.name} signs for ${money(amount)}${compText} on ${money(wage)}/week` };
    }

    respondToAgentOffer(accept: boolean): string {
        const offer = this.world.agentOffer as { askingPrice: number; player: Player } | null;
        if (!offer) return '';
        if (accept) {
            if (!isTransferWindowOpen(this.week)) return 'The transfer window is closed.';
            const block = this.spendingBlock('transfer', offer.askingPrice);
            if (block) return block;
            if (this.club.balance < offer.askingPrice) return 'Not enough funds to sign this player.';
            const morale = settlingInMorale(offer.player);
            const years = offer.player.contract?.years ?? 3;
            this.club = {
                ...this.club,
                balance: this.club.balance - offer.askingPrice,
                squad: [...this.club.squad, { ...offer.player, morale }]
            };
            this.recordTransferFee(offer.player.id, offer.askingPrice, years);
            this.syncRegistration();
            this.registerIfFree(offer.player.id);
            this.world = { ...this.world, agentOffer: null };
            return `${offer.player.name} signed via his agent for ${money(offer.askingPrice)}.`;
        }
        this.world = { ...this.world, agentOffer: null };
        return `Declined agent offer for ${offer.player.name}.`;
    }

    offerContract(
        id: number | string,
        wage: number,
        years: number,
        isAcademy: boolean,
        terms: { signingFee?: number; releaseClause?: number } = {}
    ): { signed: boolean; message: string; verdict?: string; counterWage?: number } {
        const listKey = isAcademy ? 'academy' : 'squad';
        const player = (this.club[listKey] || []).find(p => p.id === id);
        if (!player) return { signed: false, message: '' };

        const refusal = offerRefusal(player.age, 'professional', years);
        if (refusal) return { signed: false, message: refusal };

        const resumeWeek = talksOnHold(player, this.season, this.week) as number | null;
        if (resumeWeek !== null) {
            return { signed: false, verdict: 'on-hold', message: `${player.name}'s agent has broken off talks. Try again from week ${resumeWeek}.` };
        }

        const pressureBlock = this.wagePressureBlock(player.contract?.wage ?? 0, wage);
        if (pressureBlock) return { signed: false, message: pressureBlock };

        const signingFee = Math.max(0, Math.round(terms.signingFee ?? 0));
        const releaseClause = Math.max(0, Math.round(terms.releaseClause ?? 0));
        const firstInstalment = signingFee > 0 ? Math.ceil(signingFee / years) : 0;
        const factor = contractWageFactor(this.club, this.world);
        const rawVerdict = evaluateContractOffer(player, this.club, wage / factor, years, {
            signingFee: signingFee / factor,
            releaseClause
        }) as {
            verdict: string;
            message?: string;
            demand?: number;
            counterWage?: number;
            agentFee?: number;
        };
        if (rawVerdict.verdict === 'agent-block') {
            return { signed: false, verdict: 'agent-block', message: rawVerdict.message || '' };
        }
        if (rawVerdict.verdict === 'reject' || rawVerdict.verdict === 'counter') {
            const counterWage = Math.max(250, Math.ceil((rawVerdict.counterWage ?? 0) * factor));
            const prior = player.talks?.season === this.season ? player.talks.failed : 0;
            const failed = prior + 1;
            const brokeOff = failed >= TALKS_ROUNDS;
            const talks = brokeOff
                ? { season: this.season, failed: 0, resumeSeason: this.season, resumeWeek: this.week + TALKS_COOLDOWN_WEEKS }
                : { season: this.season, failed };
            this.club = {
                ...this.club,
                [listKey]: (this.club[listKey] || []).map(p => (p.id === id ? { ...p, talks } : p))
            };
            const answer = rawVerdict.verdict === 'counter'
                ? `${player.name}'s agent comes back at ${money(counterWage)}/w on these terms.`
                : `${player.name}'s agent dismisses the offer. He wants about ${money(counterWage)}/w on these terms.`;
            const tail = brokeOff ? ` Talks have broken down until week ${this.week + TALKS_COOLDOWN_WEEKS}.` : '';
            return { signed: false, verdict: brokeOff ? 'broken-off' : rawVerdict.verdict, counterWage, message: answer + tail };
        }
        const fee = rawVerdict.agentFee ?? 0;
        if (this.club.balance < fee + firstInstalment) {
            return { signed: false, message: `Deal agreed, but you cannot afford ${money(fee + firstInstalment)} up front for the agent fee and the first signing-on instalment.` };
        }
        this.recordAgentFee(fee);
        const wasPro = player.contract?.type === 'professional';
        const nextList = (this.club[listKey] || []).map(p => {
            if (p.id !== id) return p;
            return {
                ...p,
                talks: null,
                contract: {
                    ...p.contract,
                    wage,
                    years,
                    type: 'professional',
                    releaseClause: releaseClause || undefined,
                    signingInstalment: firstInstalment || undefined,
                    signingInstalmentsLeft: firstInstalment ? years - 1 : undefined
                },
                morale: Math.min(100, (p.morale ?? 75) + 8)
            };
        });
        this.club = {
            ...this.club,
            balance: this.club.balance - fee - firstInstalment,
            [listKey]: nextList
        };
        const kindText = wasPro ? 'renewal' : 'professional contract';
        const extras = [
            fee ? `agent fee ${money(fee)}` : '',
            signingFee ? `signing-on fee ${money(signingFee)} over ${years} ${years === 1 ? 'year' : 'years'}` : '',
            releaseClause ? `release clause ${money(releaseClause)}` : ''
        ].filter(Boolean);
        return {
            signed: true,
            verdict: 'accept',
            message: `${player.name} signed a ${years}-year ${kindText} at ${money(wage)}/week${extras.length ? ` (${extras.join(', ')})` : ''}.`
        };
    }

    /** Your counter-demand to a bid for one of your players. */
    counterOffer(offerId: number | string, ask: number): string {
        const offers = this.world.incomingOffers || [];
        const offer = offers.find(o => o.id === offerId) as { from: string; playerName: string; amount: number; releaseClause?: boolean } | undefined;
        if (!offer || offer.releaseClause) return '';
        const res = counterIncomingBid(offer, ask);
        this.world = {
            ...this.world,
            incomingOffers: res.offer
                ? offers.map(o => (o.id === offerId ? res.offer : o)) as typeof offers
                : offers.filter(o => o.id !== offerId)
        };
        if (res.outcome === 'agreed') return `${offer.from} agree to pay ${money(res.offer!.amount)} for ${offer.playerName}. Accept to complete the sale.`;
        if (res.outcome === 'final') return `${offer.from} will not go that high. Their final offer is ${money(res.offer!.amount)}.`;
        return `${offer.from} have walked away from the deal for ${offer.playerName}.`;
    }

    /** Bids that meet a release clause go through: the club cannot block them. */
    settleReleaseClauses(): void {
        type ClauseBid = { id: string | number; from: string; playerName: string; amount: number; releaseClause?: boolean };
        const clauseBids = ((this.world.incomingOffers || []) as unknown as ClauseBid[]).filter(o => o.releaseClause);
        clauseBids.forEach(bid => {
            const message = this.respondToOffer(bid.id, true);
            if (!message) return;
            this.world = {
                ...this.world,
                inbox: [
                    makeInboxItem(this.week, this.season, 'transfer', `Release clause paid for ${bid.playerName}`,
                        `${bid.from} paid ${bid.playerName}'s ${money(bid.amount)} release clause. You could not refuse it. ${message}`),
                    ...(this.world.inbox || [])
                ].slice(0, 120)
            };
        });
    }
}
