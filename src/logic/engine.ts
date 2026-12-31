import { randInt, chance, pick } from './rng';
import { LEAGUE_TIERS, ACADEMY_LEVELS, YOUTH_REGIONS, defaultYouthTactics, activeDnaTypes, maxDnaStrands, defaultFacilities, defaultStadium, getLeagueTier, type DifficultyConfig } from './constants';
import { developPlayerAttributes, evolvePotential, migratePlayer, generateRandomPlayer } from './player';
import { applyDeduction } from './finance';
import { normalizeIdentity, normalizeManager } from './clubCreation';
import { growManagerAtSeasonEnd } from './manager';
import { generateRealisticIntake } from './intake';
import { MatchEngine } from './match';
import {
    createPyramid, teamsForTier, simulateOtherTiers, tableFromSchedule, sortTable,
    processPromotionRelegation, leaguePrizeMoney, createCup, createSuperCup, cupRoundThisWeek, simulateCupRound,
    continentalQualification, createContinentalCampaign, simulateContinentalWeek, clubStrength,
    ensureAiSquads, progressAiClubs, type CupState, type TableRow
} from './league';
import { createYouthSeason, playYouthRound, playYouthCups, computeYouthAwards, type YouthSeasonState } from './youth';
import { computeWeeklyFinances, settleBalance, generateSponsorOffers, type SponsorOffer } from './economy';
import { generateStaffMarket, developStaff, hasStaff, migrateStaffMember, staffTraitBonus } from './staff';
import { coachingContext, fitnessCoachInjuryMultiplier, fitnessCoachRecovery, processStaffSeason, specialistGrowthBonus } from './coaching';
import { generateIncomingOffers, generateAgentOffer, processSellOnClauses, createSellOnClause, type IncomingOffer } from './transfers';
import { progressRecruitmentBattles, processPoachingThreats, maybeSelfApplication, accrueHomegrownAttachment, type RecruitmentTarget } from './recruitment';
import { resolvePromises, normalizePromise, createPromise } from './promises';
import { tickScoutMissions, resolveScoutMission, type ScoutMission, type ScoutMissionReportPlayer } from './scoutingMissions';
import {
    makeInboxItem, maybeGeneratePrivateLifeEvent, resolvePrivateLifeAction,
    maybeGenerateStoryEvent, applyStoryEffect, goldenGenerationNews, generatePressConference, resolvePressAction,
    type InboxItem
} from './events';
import { createLegacy, updateRecords, processRetirements, ballonDorCheck, managerRepDelta, legacyScore, type LegacyState } from './legacy';
import { canAccessView, GAME_MODES } from './gameModes';
import {
    applyGrowthDifficulty, difficultyIncomeMultiplier,
    difficultyPoachingMultiplier, getDifficultyConfig, matchInjuryMultiplier, scaleAiSquad
} from './difficulty';
import { createFounderObjective, evaluateFounderObjective } from './objectives';
import {
    coachTrainingBonus, headOfYouthDevelopmentBonus, intakeQualityBonus,
    medicalInjuryMultiplier, medicalRecoveryChance, mentorDevelopmentMultiplier,
    psychologistOutcomeMultiplier, weeklyFitnessRecovery
} from './clubSystems';
import { ACADEMY_RETAIN_POTENTIAL, ACADEMY_RETAIN_YEARS } from './rules';
import type { Club, ContinentalCampaign, GameSettings, Player, SaveData, ScheduleWeek, World } from '../types/game';

export function difficultyConfig(world: Partial<World> | string | null | undefined): DifficultyConfig {
    return getDifficultyConfig(world);
}

export function createWorld(
    clubName: string,
    { tier = 2, difficulty = 'academy-director', gameMode = GAME_MODES.DYNASTY, region = null }: {
        tier?: number;
        difficulty?: string;
        gameMode?: string;
        region?: string | null;
    } = {}
): World {
    const playerClubId = 'player-club';
    const aiClubs = createPyramid(clubName, tier);
    const academyRegion = region && YOUTH_REGIONS.includes(region) ? region : pick(YOUTH_REGIONS);
    return {
        playerTier: tier,
        playerClubId,
        difficulty,
        aiClubs,
        academyRegion,
        leagueTables: {},
        cups: {
            nationalCup: createCup('nationalCup', { aiClubs }, clubName, playerClubId),
            leagueCup: createCup('leagueCup', { aiClubs }, clubName, playerClubId)
        },
        continental: null,
        qualifiedFor: null,
        youth: createYouthSeason(clubName, academyRegion, playerClubId),
        recruitmentTargets: [],
        scoutMissions: [],
        staffMarket: generateStaffMarket(),
        inbox: [makeInboxItem(1, 1, 'board', 'Welcome to the club', 'The board expects steady progress and a thriving academy. Good luck.')],
        incomingOffers: [],
        agentOffer: null,
        sponsorOffers: generateSponsorOffers({ reputation: 50, prestige: 50 }) as World['sponsorOffers'],
        boardConfidence: 60,
        managerRep: 40,
        legacy: createLegacy(),
        weeklyReport: null,
        academyUpgrade: null,
        facilityUpgrade: null,
        stadiumUpgrade: null,
        loans: [],
        sellOnClauses: [],
        gameOver: null,
        founderObjective: gameMode === GAME_MODES.FOUNDER ? createFounderObjective() : null
    };
}

// Upgrades every persisted branch. The optional third argument keeps the old
// migrateGameState(club, world) API intact while allowing complete save migration.
export function migrateGameState(
    club: Record<string, unknown> | Partial<Club> | null | undefined,
    world: Record<string, unknown> | Partial<World> | null | undefined,
    saveData: Record<string, unknown> = {}
): Omit<SaveData, 'schemaVersion' | 'playerIdCounter'> {
    const sourceClub = (club || {}) as Record<string, unknown>;
    const sourceWorld = (world || {}) as Record<string, unknown>;
    const clubId = (typeof sourceClub.id === 'string' && sourceClub.id)
        || (typeof sourceWorld.playerClubId === 'string' && sourceWorld.playerClubId)
        || 'player-club';

    const migratedClub: Club = {
        name: 'Dynasty FC',
        gameMode: 'dynasty',
        managerName: 'Academy Director',
        balance: 0,
        reputation: 50,
        level: 1,
        prestige: 0,
        debt: 0,
        leagueName: 'Championship',
        foundedSeason: 1,
        honors: [],
        history: [],
        transferList: [],
        sponsorDeal: null,
        hardcoreRules: null,
        academyLevel: (sourceClub.academyLevel as number | undefined) || 1,
        staffList: [],
        squad: [],
        academy: [],
        tactics: { formation: '4-3-3', style: 'possession' },
        youthTactics: {},
        facilities: defaultFacilities(),
        staff: {},
        stadium: defaultStadium(),
        ...(sourceClub as Partial<Club>),
        id: clubId
    };

    migratedClub.balance = typeof migratedClub.balance === 'number' && Number.isFinite(migratedClub.balance) ? migratedClub.balance : 0;
    migratedClub.academyLevel = typeof migratedClub.academyLevel === 'number' && Number.isInteger(migratedClub.academyLevel)
        ? Math.max(1, Math.min(ACADEMY_LEVELS.length, migratedClub.academyLevel))
        : 1;
    migratedClub.squad = ((sourceClub.squad as Array<Record<string, unknown>> | undefined) || []).map(p => migratePlayer(p) as unknown as Player);
    migratedClub.academy = ((sourceClub.academy as Array<Record<string, unknown>> | undefined) || []).map(player => {
        const migrated = migratePlayer(player) as unknown as Player;
        return player.homegrown === undefined ? { ...migrated, homegrown: true } : migrated;
    });
    migratedClub.transferList = Array.isArray(sourceClub.transferList) ? (sourceClub.transferList as Array<number | string>) : [];
    migratedClub.staffList = ((sourceClub.staffList as Club['staffList'] | undefined) || []).map(migrateStaffMember);
    migratedClub.honors = Array.isArray(sourceClub.honors) ? (sourceClub.honors as Array<Record<string, unknown>>) : [];
    migratedClub.history = Array.isArray(sourceClub.history) ? (sourceClub.history as Array<Record<string, unknown>>) : [];
    migratedClub.facilities = { ...defaultFacilities(), ...(migratedClub.facilities || {}) };
    migratedClub.staff = migratedClub.staff || {};
    migratedClub.stadium = { ...defaultStadium(), ...(migratedClub.stadium || {}) };
    // Club identity and manager profile arrived after v5; older saves get defaults
    // (the youth region they were already playing in is kept).
    migratedClub.identity = normalizeIdentity(
        migratedClub.identity || { region: sourceWorld.academyRegion as string | undefined },
        migratedClub.name
    );
    migratedClub.manager = normalizeManager(migratedClub.manager, migratedClub.managerName || 'Academy Director');
    migratedClub.managerName = migratedClub.manager.name;

    // v5: normalize academy/senior promises to the (season, week) deadline shape,
    // anchoring legacy `deadlineSeasonWeek` promises to the current season.
    const currentSeason = (typeof saveData.season === 'number' && saveData.season) || 1;
    const normalizePlayerPromises = (p: Player): Player => (p.promises && p.promises.length
        ? { ...p, promises: p.promises.map(pr => normalizePromise(pr, { currentSeason })) }
        : p);
    migratedClub.squad = migratedClub.squad.map(normalizePlayerPromises);
    migratedClub.academy = migratedClub.academy.map(normalizePlayerPromises);

    const sourceDna = sourceClub.dna as Club['dna'] | undefined;
    const rawTactics = (migratedClub.tactics || {}) as Partial<Club['tactics']>;
    migratedClub.tactics = {
        ...rawTactics,
        formation: rawTactics.formation || '4-3-3',
        style: rawTactics.style || 'possession',
        pressingHeight: rawTactics.pressingHeight ?? 50,
        teamWidth: rawTactics.teamWidth ?? 50,
        tempo: rawTactics.tempo ?? sourceDna?.attackingStyle ?? 50,
        passRisk: rawTactics.passRisk ?? 50,
        defensiveLine: rawTactics.defensiveLine ?? 50,
        teamTalk: (rawTactics.teamTalk as string | undefined) || 'calm'
    };
    const youthTacticsDefaults = defaultYouthTactics();
    migratedClub.youthTactics = Object.fromEntries(Object.entries(youthTacticsDefaults).map(([groupId, defaults]) => [
        groupId,
        { ...defaults, ...(migratedClub.youthTactics?.[groupId] || {}) }
    ]));
    const dna: NonNullable<Club['dna']> = {
        academyFocus: 50,
        attackingStyle: 50,
        type: 'technique',
        secondaryTypes: [],
        ...(migratedClub.dna || {})
    };
    dna.secondaryTypes = activeDnaTypes(dna, migratedClub.academyLevel).filter(id => id !== dna.type);
    migratedClub.dna = dna;

    const fallbackTier = migratedClub.leagueName === 'League Two' ? 4 : 2;
    let migratedWorld: World;
    if (!world || !Array.isArray(sourceWorld.aiClubs)) {
        const defaults = createWorld(migratedClub.name, { tier: fallbackTier, difficulty: sourceWorld.difficulty as string | undefined, gameMode: migratedClub.gameMode });
        migratedWorld = { ...defaults, ...(sourceWorld as Partial<World>), aiClubs: defaults.aiClubs };
    } else {
        const rawTier = Number.isInteger(sourceWorld.playerTier) ? (sourceWorld.playerTier as number) : fallbackTier;
        const tier = Math.max(1, Math.min(LEAGUE_TIERS.length, rawTier));
        const defaults = createWorld(migratedClub.name, { tier, difficulty: sourceWorld.difficulty as string | undefined, gameMode: migratedClub.gameMode });
        migratedWorld = { ...defaults, ...(sourceWorld as Partial<World>) };
    }
    migratedWorld.playerTier = typeof migratedWorld.playerTier === 'number' && Number.isFinite(migratedWorld.playerTier)
        ? Math.max(1, Math.min(LEAGUE_TIERS.length, Math.round(migratedWorld.playerTier)))
        : fallbackTier;
    migratedWorld.playerClubId = clubId;
    migratedWorld.founderObjective = migratedClub.gameMode === GAME_MODES.FOUNDER
        ? { ...createFounderObjective(), ...(migratedWorld.founderObjective || {}) }
        : null;
    migratedWorld.leagueTables = migratedWorld.leagueTables && typeof migratedWorld.leagueTables === 'object' ? migratedWorld.leagueTables : {};
    migratedWorld.recruitmentTargets = ((migratedWorld.recruitmentTargets || []) as Array<Record<string, unknown>>).map(target => ({
        interest: 5, factors: {}, distanceKm: 0, rivalBidder: null, rivalInterest: 0,
        actionsTaken: [], watched: 0, currentClub: 'Unknown', status: 'monitoring',
        ...target,
        player: target?.player ? migratePlayer(target.player as Record<string, unknown>) : undefined
    })).filter(target => Boolean(target.player));
    migratedWorld.staffMarket = (migratedWorld.staffMarket || []).map(migrateStaffMember);
    migratedWorld.scoutMissions = Array.isArray(migratedWorld.scoutMissions) ? migratedWorld.scoutMissions : [];
    migratedWorld.inbox = Array.isArray(migratedWorld.inbox)
        ? migratedWorld.inbox.map(item => ({ read: false, resolved: false, ...item }))
        : [];
    migratedWorld.incomingOffers = Array.isArray(migratedWorld.incomingOffers) ? migratedWorld.incomingOffers : [];
    migratedWorld.sellOnClauses = Array.isArray(migratedWorld.sellOnClauses) ? migratedWorld.sellOnClauses : [];
    const agentOffer = migratedWorld.agentOffer as Record<string, unknown> | null;
    migratedWorld.agentOffer = agentOffer?.player
        ? { ...agentOffer, player: migratePlayer(agentOffer.player as Record<string, unknown>) }
        : null;
    const rawCont = migratedWorld.continental as Partial<ContinentalCampaign> | null;
    migratedWorld.continental = rawCont && typeof rawCont === 'object'
        ? {
            id: '', name: 'Continental Competition', prize: 0, stage: 'group',
            eliminated: false, winner: false, ...rawCont,
            groupResults: Array.isArray(rawCont.groupResults) ? rawCont.groupResults : [],
            knockoutResults: Array.isArray(rawCont.knockoutResults) ? rawCont.knockoutResults : []
        }
        : null;
    migratedWorld.sponsorOffers = Array.isArray(migratedWorld.sponsorOffers) ? migratedWorld.sponsorOffers : [];
    migratedWorld.loans = Array.isArray(migratedWorld.loans) ? migratedWorld.loans : [];
    migratedWorld.academyUpgrade = migratedWorld.academyUpgrade && typeof migratedWorld.academyUpgrade === 'object'
        ? { ...migratedWorld.academyUpgrade, targetLevel: migratedWorld.academyUpgrade.targetLevel ?? (migratedClub.academyLevel + 1), weeksLeft: migratedWorld.academyUpgrade.weeksLeft ?? 1 }
        : null;
    migratedWorld.facilityUpgrade = migratedWorld.facilityUpgrade && typeof migratedWorld.facilityUpgrade === 'object'
        ? { ...migratedWorld.facilityUpgrade, facilityKey: migratedWorld.facilityUpgrade.facilityKey ?? '', targetLevel: migratedWorld.facilityUpgrade.targetLevel ?? 1, weeksLeft: migratedWorld.facilityUpgrade.weeksLeft ?? 1 }
        : null;
    migratedWorld.stadiumUpgrade = migratedWorld.stadiumUpgrade && typeof migratedWorld.stadiumUpgrade === 'object'
        ? { ...migratedWorld.stadiumUpgrade, seats: migratedWorld.stadiumUpgrade.seats ?? 0, weeksLeft: migratedWorld.stadiumUpgrade.weeksLeft ?? 1 }
        : null;

    const legacyDefaults = createLegacy();
    const rawLegacy = (migratedWorld.legacy || {}) as Partial<LegacyState>;
    migratedWorld.legacy = {
        ...legacyDefaults,
        ...rawLegacy,
        records: { ...legacyDefaults.records, ...(rawLegacy.records || {}) },
        trophies: [...(rawLegacy.trophies || [])],
        hallOfFame: [...(rawLegacy.hallOfFame || [])],
        clubLegends: [...(rawLegacy.clubLegends || [])],
        ballonDorWinners: [...(rawLegacy.ballonDorWinners || [])],
        bestIntakes: [...(rawLegacy.bestIntakes || [])],
        seasonHistory: [...(rawLegacy.seasonHistory || [])]
    };

    const youthDefaults = createYouthSeason(migratedClub.name, migratedWorld.academyRegion as string | undefined, clubId);
    const oldYouth = (migratedWorld.youth || {}) as Partial<YouthSeasonState>;
    migratedWorld.youth = {
        ...youthDefaults,
        ...oldYouth,
        playerClubId: clubId,
        tables: Object.fromEntries(Object.entries(youthDefaults.tables).map(([id, tableDefaults]) => {
            const existing = oldYouth.tables?.[id] || ({} as Partial<typeof tableDefaults>);
            return [id, {
                ...tableDefaults,
                ...existing,
                playerClubId: clubId,
                teams: Array.isArray(existing.teams) ? existing.teams : tableDefaults.teams,
                strengths: Array.isArray(existing.strengths) ? existing.strengths : tableDefaults.strengths,
                table: (Array.isArray(existing.table) ? existing.table : tableDefaults.table).map(row => ({
                    ...row,
                    ...(row.name === (existing.playerTeam || tableDefaults.playerTeam) ? { clubId } : {})
                })),
                results: Array.isArray(existing.results) ? existing.results : []
            }];
        })),
        cups: Array.isArray(oldYouth.cups) ? oldYouth.cups : youthDefaults.cups,
        pendingResults: oldYouth.pendingResults && typeof oldYouth.pendingResults === 'object' ? oldYouth.pendingResults : {}
    };

    const knownAiNames = new Set(migratedWorld.aiClubs.map(aiClub => aiClub.name));
    const defaultCups = createWorld(migratedClub.name, { tier: migratedWorld.playerTier }).cups;
    migratedWorld.cups = Object.fromEntries(Object.entries({ ...defaultCups, ...(migratedWorld.cups || {}) }).map(([id, cup]) => {
        const cupDefaults = (defaultCups[id] as CupState | null) || {
            id, name: id, playerClubId: clubId, playerClubName: migratedClub.name, roundIndex: 0, alive: [], playerAlive: false, playerResults: [], winner: null
        };
        const rawCup = (cup || {}) as Partial<CupState>;
        return [id, {
            ...cupDefaults,
            ...rawCup,
            playerClubId: clubId,
            playerClubName: rawCup.playerClubName
                || (rawCup.alive?.includes(migratedClub.name) ? migratedClub.name : undefined)
                || rawCup.alive?.find(name => !knownAiNames.has(name))
                || migratedClub.name,
            alive: Array.isArray(rawCup.alive) ? rawCup.alive : cupDefaults.alive,
            playerResults: Array.isArray(rawCup.playerResults) ? rawCup.playerResults : cupDefaults.playerResults
        }];
    }));

    if (migratedWorld.aiClubs.some(c => !c.squad || !c.formation)) {
        migratedWorld.aiClubs = ensureAiSquads(migratedWorld.aiClubs);
    }
    const rawLeagueTables = (migratedWorld.leagueTables || {}) as Record<string, unknown>;
    migratedWorld.leagueTables = Object.fromEntries(Object.entries(rawLeagueTables).map(([tier, table]) => [tier,
        Array.isArray(table) ? (table as TableRow[]).map(row => ({
            ...row,
            ...(!knownAiNames.has(row.name) ? { clubId } : {})
        })) : []
    ]));

    const settings: GameSettings = {
        autoAdvanceAfterMatch: false,
        youthFocus: migratedClub.gameMode !== 'founder',
        compactTables: false,
        hardcoreRules: migratedClub.gameMode === 'founder',
        ...((saveData.settings as Partial<GameSettings> | undefined) || {})
    };
    const playerAliases = new Set([
        migratedClub.name,
        ...Object.values(migratedWorld.cups || {}).map(cup => (cup as CupState | null)?.playerClubName),
        ...Object.values((migratedWorld.youth as YouthSeasonState)?.tables || {}).map(table => table?.playerTeam?.replace(/ U(?:13|15|17|19|21)$/i, ''))
    ].filter((x): x is string => Boolean(x)));
    const aiNames = new Set(migratedWorld.aiClubs.map(aiClub => aiClub.name));
    const schedule: ScheduleWeek[] = (Array.isArray(saveData.schedule) ? (saveData.schedule as ScheduleWeek[]) : []).map(round => ({
        ...round,
        matches: (Array.isArray(round?.matches) ? round.matches : []).map(match => ({
            ...match,
            ...(match.homeClubId === clubId || playerAliases.has(match.home) || (!aiNames.has(match.home) && aiNames.has(match.away)) ? { homeClubId: clubId } : {}),
            ...(match.awayClubId === clubId || playerAliases.has(match.away) || (!aiNames.has(match.away) && aiNames.has(match.home)) ? { awayClubId: clubId } : {})
        }))
    }));
    return {
        week: typeof saveData.week === 'number' && Number.isInteger(saveData.week) && saveData.week > 0 ? saveData.week : 1,
        season: typeof saveData.season === 'number' && Number.isInteger(saveData.season) && saveData.season > 0 ? saveData.season : 1,
        day: typeof saveData.day === 'number' && Number.isInteger(saveData.day) && saveData.day >= 1 && saveData.day <= 7 ? saveData.day : 1,
        view: typeof saveData.view === 'string' ? saveData.view : 'dashboard',
        scoutReports: ((saveData.scoutReports as Array<Record<string, unknown>> | undefined) || []).map(p => migratePlayer(p) as unknown as Player),
        transferTargets: ((saveData.transferTargets as Array<Record<string, unknown>> | undefined) || []).map(p => migratePlayer(p) as unknown as Player),
        completedTaskIds: Array.isArray(saveData.completedTaskIds)
            ? [...new Set((saveData.completedTaskIds as unknown[]).filter((id): id is string => typeof id === 'string'))]
            : [],
        settings,
        schedule,
        club: migratedClub,
        world: migratedWorld
    };
}

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

function tickPlayerCondition(player: Player, moraleBonus = 0, fitnessRecovery = 0, inPlace = false): Player {
    // Fitness recovers day by day in Session (Phase C); suspensions are served per match played.
    void fitnessRecovery;
    const prevMorale = player.morale ?? 75;
    const moraleDrift = prevMorale < 50 ? randInt(0, 2) : randInt(-1, 1);
    const morale = clamp(prevMorale + moraleDrift + moraleBonus, 5, 100);
    const hasInjury = Boolean(player.injury && player.injury.weeksOut > 0);
    const hasRisk = (player.injuryRiskWeeks ?? 0) > 0;
    if (inPlace) {
        player.morale = morale;
        player.happiness = morale;
        if (hasInjury) {
            const weeksOut = player.injury!.weeksOut - 1;
            if (weeksOut <= 0) player.injury = null;
            else player.injury!.weeksOut = weeksOut;
        }
        if (hasRisk) player.injuryRiskWeeks = (player.injuryRiskWeeks ?? 0) - 1;
        return player;
    }
    if (!hasInjury && !hasRisk) {
        return { ...player, morale, happiness: morale };
    }
    const updated: Player = { ...player, morale, happiness: morale };
    if (hasInjury) {
        const weeksOut = player.injury!.weeksOut - 1;
        updated.injury = weeksOut <= 0 ? null : { ...player.injury!, weeksOut };
    }
    if (hasRisk) {
        updated.injuryRiskWeeks = (player.injuryRiskWeeks ?? 0) - 1;
    }
    return updated;
}

// Restricted modes keep hidden departments autonomous. This prevents an
// off-screen sponsor, transfer, or recruitment prompt from becoming a required
// decision that the player has no route to reach.
export function resolveRestrictedModeDecisions(club: Club, world: World, season: number): { club: Club; world: World } {
    const mode = club.gameMode || GAME_MODES.DYNASTY;
    const nextClub: Club = { ...club };
    const nextWorld: World = { ...world };

    if (!canAccessView(mode, 'transfers')) {
        nextWorld.incomingOffers = [];
        nextWorld.agentOffer = null;
    }
    if (!canAccessView(mode, 'recruitment')) {
        nextWorld.recruitmentTargets = [];
    }
    if (!canAccessView(mode, 'finances')) {
        const activeDeal = nextClub.sponsorDeal && nextClub.sponsorDeal.expiresSeason > season ? nextClub.sponsorDeal : null;
        if (!activeDeal) {
            const offers = ((nextWorld.sponsorOffers?.length ? nextWorld.sponsorOffers : generateSponsorOffers(nextClub)) as unknown as SponsorOffer[]);
            const best = [...offers].sort((a, b) => b.weekly - a.weekly)[0];
            if (best) {
                nextClub.sponsorDeal = {
                    name: best.name,
                    weekly: best.weekly,
                    expiresSeason: season + best.seasons
                };
            }
        }
        nextWorld.sponsorOffers = null;
    }

    return { club: nextClub, world: nextWorld };
}

export interface WeeklyReport {
    week: number;
    season: number;
    results: string[];
    development: string[];
    finance: Record<string, unknown> | null;
    transfers: string[];
    injuries: string[];
    youth: string[];
    alerts: string[];
    [key: string]: unknown;
}

// The full end-of-week tick. Pure-ish: takes state, returns new state + report.
export function processWeeklyTick({ club, world, week, season, playerIdCounter, inPlace = false }: {
    club: Club;
    world: World;
    week: number;
    season: number;
    playerIdCounter: number;
    settings?: Partial<GameSettings>;
    inPlace?: boolean;
}): {
    club: Club;
    world: World;
    playerIdCounter: number;
    scoutMissionReports: ScoutMissionReportPlayer[];
} {
    const config = difficultyConfig(world);
    const inbox: InboxItem[] = [];
    let nextClub: Club = inPlace ? club : { ...club };
    let nextWorld: World = inPlace ? world : { ...world };
    let idCounter = playerIdCounter;
    let extraIncome = 0;
    const report: WeeklyReport = {
        week, season,
        results: [], development: [], finance: null, transfers: [], injuries: [], youth: [], alerts: []
    };
    ({ club: nextClub, world: nextWorld } = resolveRestrictedModeDecisions(nextClub, nextWorld, season));

    // 1. Condition: injuries heal, suspensions tick down, fitness/morale drift.
    const medicalBonus = hasStaff(nextClub, 'sportsScientist') ? 1 : 0;
    const recoveryChance = medicalRecoveryChance(nextClub);
    const coaching = coachingContext(nextClub);
    const fitnessCoachBonus = fitnessCoachRecovery(coaching);
    const moraleTraitBonus = Math.round(staffTraitBonus(nextClub, ['psychologist', 'mentor', 'coach'], 'morale') * 0.3);
    const healthyRecovery = weeklyFitnessRecovery(nextClub, false) + fitnessCoachBonus;
    const injuredRecovery = weeklyFitnessRecovery(nextClub, true) + fitnessCoachBonus;
    const clubMedicalInjuryMult = medicalInjuryMultiplier(nextClub);
    const clubFitnessInjuryMult = fitnessCoachInjuryMultiplier(coaching);
    if (inPlace) {
        const sq = nextClub.squad;
        for (let i = 0; i < sq.length; i++) {
            const p = sq[i];
            const ticked = tickPlayerCondition(p, moraleTraitBonus, p.injury ? injuredRecovery : healthyRecovery, true);
            if (medicalBonus && ticked.injury && ticked.injury.weeksOut > 1 && chance(recoveryChance)) {
                ticked.injury.weeksOut -= 1;
            }
            if (ticked.injury) report.injuries.push(`${ticked.name}: ${ticked.injury.type} (${ticked.injury.weeksOut}w left)`);
        }
        const ac = nextClub.academy;
        for (let i = 0; i < ac.length; i++) {
            const p = ac[i];
            tickPlayerCondition(p, moraleTraitBonus, p.injury ? injuredRecovery : healthyRecovery, true);
        }
    } else {
        nextClub.squad = nextClub.squad.map(p => {
            let ticked = tickPlayerCondition(p, moraleTraitBonus, p.injury ? injuredRecovery : healthyRecovery);
            if (medicalBonus && ticked.injury && ticked.injury.weeksOut > 1 && chance(recoveryChance)) {
                ticked = { ...ticked, injury: { ...ticked.injury, weeksOut: ticked.injury.weeksOut - 1 } };
            }
            return ticked;
        });
        nextClub.academy = nextClub.academy.map(p => tickPlayerCondition(p, moraleTraitBonus, p.injury ? injuredRecovery : healthyRecovery));
        for (let i = 0; i < nextClub.squad.length; i++) {
            const p = nextClub.squad[i];
            if (p.injury) report.injuries.push(`${p.name}: ${p.injury.type} (${p.injury.weeksOut}w left)`);
        }
    }

    // 2. Training development + dynamic potential evolution.
    const facilityQuality = ((nextClub.facilities?.trainingGround || 1) + (nextClub.academyLevel || 1)) / 10;
    const seniorGrowthTraitBonus = staffTraitBonus(nextClub, 'coach', 'seniorGrowth') * 0.004;
    const youthGrowthTraitBonus = staffTraitBonus(nextClub, ['headOfYouth', 'mentor', 'coach'], 'youthGrowth') * 0.004;
    const seniorGrowth = applyGrowthDifficulty(0.035 + (nextClub.facilities?.trainingGround || 1) * 0.008
        + coachTrainingBonus(nextClub) + seniorGrowthTraitBonus, config);
    const academyGrowth = applyGrowthDifficulty(0.08 + (nextClub.dna?.academyFocus || 50) / 1000 + (nextClub.facilities?.youthCampus || 1) * 0.01
        + headOfYouthDevelopmentBonus(nextClub) + youthGrowthTraitBonus, config);
    // Specialist coaches add growth for the players they work with.
    const prevSquad = nextClub.squad;
    const nextSquad = inPlace ? prevSquad : new Array<Player>(prevSquad.length);
    for (let i = 0; i < prevSquad.length; i++) {
        const p = prevSquad[i];
        const beforeSkill = p.skill;
        const evolved = evolvePotential(developPlayerAttributes(p, seniorGrowth + specialistGrowthBonus(coaching, p, 'senior'), {}, inPlace), { facilityQuality }, inPlace);
        nextSquad[i] = evolved;
        if (evolved.skill > beforeSkill) report.development.push(`${evolved.name} improved to ${evolved.skill} OVR`);
    }
    nextClub.squad = nextSquad;
    const academyDnaTypes = activeDnaTypes(nextClub.dna, nextClub.academyLevel);
    const prevAcademy = nextClub.academy;
    const nextAcademy = inPlace ? prevAcademy : new Array<Player>(prevAcademy.length);
    for (let i = 0; i < prevAcademy.length; i++) {
        const p = prevAcademy[i];
        const beforeSkill = p.skill;
        let evolved: Player;
        if ((p.skipTrainingWeeks ?? 0) > 0) {
            if (inPlace) {
                p.skipTrainingWeeks = (p.skipTrainingWeeks ?? 0) - 1;
                evolved = p;
            } else {
                evolved = { ...p, skipTrainingWeeks: (p.skipTrainingWeeks ?? 0) - 1 };
            }
        } else if (!p.injury && (p.injuryRiskWeeks ?? 0) > 0 && chance(0.18 * clubMedicalInjuryMult * clubFitnessInjuryMult)) {
            const nextFit = clamp((p.fitness ?? 100) - 12, 20, 100);
            if (inPlace) {
                p.injury = { type: 'Training strain', weeksOut: 2 };
                p.fitness = nextFit;
                evolved = p;
            } else {
                evolved = { ...p, injury: { type: 'Training strain', weeksOut: 2 }, fitness: nextFit };
            }
        } else {
            const loanBoost = p.loanedTo ? (p.loanBoost ?? 1.4) : 1;
            const mentorMultiplier = mentorDevelopmentMultiplier(nextClub, p);
            evolved = evolvePotential(developPlayerAttributes(p, academyGrowth + specialistGrowthBonus(coaching, p, 'academy'), {
                multiplier: loanBoost * mentorMultiplier,
                dnaTypes: academyDnaTypes,
                mentorBonus: p.mentorId && mentorMultiplier > 1 ? 0.01 : 0
            }, inPlace), { facilityQuality }, inPlace);
        }
        nextAcademy[i] = evolved;
        if (evolved.skill > beforeSkill) report.development.push(`${evolved.name} improved to ${evolved.skill} OVR`);
    }
    nextClub.academy = nextAcademy;

    // 3. Youth fixtures and youth cups.
    const youthRound = playYouthRound(nextClub.academy, nextWorld.youth as YouthSeasonState, week, nextClub.name, nextClub.youthTactics, config.aiStrength, inPlace);
    nextClub.academy = youthRound.academy;
    nextWorld.youth = (youthRound.youth || {}) as Record<string, unknown>;
    report.youth.push(...youthRound.reports.map(r => r.text));
    const youthCupsResult = playYouthCups(nextClub.academy, nextWorld.youth as YouthSeasonState, week, nextClub, config.aiStrength);
    nextWorld.youth = (youthCupsResult.youth || {}) as Record<string, unknown>;
    youthCupsResult.reports.forEach(r => {
        report.youth.push(r.text);
        inbox.push(makeInboxItem(week, season, 'result', r.competition, r.text));
    });
    if (youthCupsResult.prestigeGain) nextClub.prestige = clamp((nextClub.prestige || 0) + youthCupsResult.prestigeGain, 0, 100);

    // 3b. Homegrown attachment drifts on its own, then promises keep/break.
    nextClub.academy = accrueHomegrownAttachment(nextClub.academy, inPlace);
    const promiseTick = resolvePromises({ club: nextClub, season, week });
    nextClub = promiseTick.club;
    promiseTick.inbox.forEach(item => inbox.push(item));
    promiseTick.alerts.forEach(text => report.alerts.push(text));

    // 4. Rival poaching pressure on the academy.
    const poaching = processPoachingThreats(nextClub.academy, nextClub, { poachingMultiplier: difficultyPoachingMultiplier(config) }, inPlace);
    nextClub.academy = poaching.academy;
    extraIncome += poaching.compensationIncome;
    if (poaching.raids?.length) {
        nextWorld.sellOnClauses = [
            ...(nextWorld.sellOnClauses || []),
            ...poaching.raids.map(raid => createSellOnClause({ ...raid, season }))
        ];
        nextWorld.pendingDepartures = [...(nextWorld.pendingDepartures || []), ...(poaching.raids as unknown as Array<Record<string, unknown>>)];
    }
    if (poaching.illegal?.length) {
        nextWorld.pendingIllegal = [...(nextWorld.pendingIllegal || []), ...(poaching.illegal as unknown as Array<Record<string, unknown>>)];
    }
    poaching.alerts.forEach(alert => {
        report.alerts.push(alert.text);
        inbox.push(makeInboxItem(week, season, 'poaching', alert.level === 'critical' ? '🚨 Poaching alert' : 'Scouting alert', alert.text));
    });

    // 5. Recruitment battles for external targets.
    const battles = canAccessView(nextClub.gameMode, 'recruitment')
        ? progressRecruitmentBattles((nextWorld.recruitmentTargets || []) as RecruitmentTarget[], nextClub)
        : { targets: [], alerts: [] };
    nextWorld.recruitmentTargets = battles.targets;
    battles.alerts.forEach(alert => {
        report.alerts.push(alert.text);
        inbox.push(makeInboxItem(week, season, 'poaching', 'Recruitment update', alert.text));
    });

    // 5b. Overseas scouting missions tick down; completed ones file a report.
    const scoutMissionReports: ScoutMissionReportPlayer[] = [];
    if ((nextWorld.scoutMissions || []).length) {
        const { active, due } = tickScoutMissions(nextWorld.scoutMissions as ScoutMission[]);
        due.forEach(mission => {
            const resolved = resolveScoutMission(mission, { idCounter, club: nextClub });
            idCounter = resolved.nextId;
            scoutMissionReports.push(...resolved.reports);
            report.alerts.push(`Scouting report in from ${resolved.countryName}.`);
            inbox.push(makeInboxItem(week, season, 'scouting', `Scouting report: ${resolved.countryName}`, resolved.summary));
        });
        nextWorld.scoutMissions = active;
    }

    // 6. Life events, story engine, press conferences.
    const lifeEvent = maybeGeneratePrivateLifeEvent(nextClub.academy, week, season);
    if (lifeEvent) inbox.push(lifeEvent);
    const storyEvent = maybeGenerateStoryEvent(nextClub.academy, week, season);
    if (storyEvent) {
        inbox.push(storyEvent.item);
        nextClub.academy = nextClub.academy.map(p => {
            if (p.id !== storyEvent.playerId) return p;
            return applyStoryEffect(p, storyEvent.effect, storyEvent.item.body);
        });
    }
    // Friday's "Club Day" always includes a press conference (GDD weekly loop).
    inbox.push(generatePressConference(week, season));

    // 7. Transfer market activity.
    const offers = canAccessView(nextClub.gameMode, 'transfers') ? generateIncomingOffers(nextClub, nextWorld, week) : [];
    const existingOffers = ((nextWorld.incomingOffers || []) as IncomingOffer[]).filter(o => o.expiresWeek > week);
    nextWorld.incomingOffers = [...existingOffers, ...offers];
    offers.forEach(o => {
        report.transfers.push(`${o.from} bid $${o.amount.toLocaleString()} for ${o.playerName}`);
        inbox.push(makeInboxItem(week, season, 'transfer', `Bid for ${o.playerName}`, `${o.from} have offered $${o.amount.toLocaleString()}${o.sellOn ? ` plus a ${o.sellOn}% sell-on clause` : ''}. Respond in the Transfers screen.`));
    });
    const agentOffer = canAccessView(nextClub.gameMode, 'transfers') ? generateAgentOffer(idCounter, week) : null;
    if (agentOffer) {
        idCounter += 1;
        nextWorld.agentOffer = agentOffer;
        inbox.push(makeInboxItem(week, season, 'transfer', 'Agent proposal', agentOffer.message + ' See the Transfers screen.'));
    }

    // 8. Elite academies attract self-applications.
    const applicant = maybeSelfApplication(nextClub, idCounter);
    if (applicant) {
        idCounter += 1;
        nextClub.academy = [...nextClub.academy, { ...applicant, homegrown: true }];
        inbox.push(makeInboxItem(week, season, 'media', 'Self-application', `${applicant.name} (${applicant.age}) asked to join your world-famous academy - and he looks good. He has been added to the intake.`));
    }

    // 9. Senior cup rounds this week.
    cupRoundThisWeek(week).forEach(({ cupId, roundIndex }) => {
        const cup = nextWorld.cups?.[cupId] as CupState | null | undefined;
        if (cup && cup.roundIndex !== roundIndex) return;
        if (!cup || cup.winner || !cup.playerAlive) {
            if (cup && !cup.winner) {
                const simulated = simulateCupRound(cup, nextWorld, nextClub, null, () => MatchEngine.quickSimulate(50, 50));
                nextWorld.cups = { ...nextWorld.cups, [cupId]: simulated.cup };
            }
            return;
        }
        const outcome = simulateCupRound(cup, nextWorld, nextClub, null, (opponentName, playerIsHome) => {
            const opponentClub = nextWorld.aiClubs.find(c => c.name === opponentName);
            const baseStrength = clubStrength(nextWorld.aiClubs, opponentName, 60);
            const baseOpponentSquad = opponentClub?.squad && opponentClub.squad.length >= 11
                ? opponentClub.squad
                : Array(14).fill(null).map((_, i) => generateRandomPlayer(-(i + 1), 20, 32, false, { qualityBonus: baseStrength - 60 }));
            const opponentSquad = scaleAiSquad(baseOpponentSquad, config);
            const opponentTeam = { name: opponentName, squad: opponentSquad, tactics: opponentClub?.formation ? { formation: opponentClub.formation } : undefined };
            const home = playerIsHome ? { ...nextClub } : opponentTeam;
            const away = playerIsHome ? opponentTeam : { ...nextClub };
            const baseInjuryMultiplier = matchInjuryMultiplier(config);
            const playerMedicalMultiplier = matchInjuryMultiplier(config, medicalInjuryMultiplier(nextClub));
            return MatchEngine.simulate(home, away, {
                bigMatch: true,
                injuryMultiplier: baseInjuryMultiplier,
                ...(playerIsHome
                    ? { homeInjuryMultiplier: playerMedicalMultiplier }
                    : { awayInjuryMultiplier: playerMedicalMultiplier })
            });
        });
        nextWorld.cups = { ...nextWorld.cups, [cupId]: outcome.cup };
        extraIncome += outcome.prize;
        if (outcome.playerTie) {
            const tie = outcome.playerTie;
            const text = `${outcome.roundName}: ${tie.home ? nextClub.name : tie.opponent} ${tie.score} ${tie.home ? tie.opponent : nextClub.name}${tie.penalties ? ' (pens)' : ''} - ${tie.won ? 'THROUGH!' : 'eliminated'}${tie.won && outcome.prize ? ` (+$${outcome.prize.toLocaleString()})` : ''}`;
            report.results.push(`${outcome.cup.name}: ${text}`);
            inbox.push(makeInboxItem(week, season, 'result', outcome.cup.name, text));
            if (outcome.cup.winner === nextClub.name) {
                const legacy = nextWorld.legacy as LegacyState;
                nextWorld.legacy = { ...legacy, trophies: [...(legacy.trophies || []), { name: outcome.cup.name, season }] };
                nextClub.prestige = clamp((nextClub.prestige || 0) + 4, 0, 100);
                inbox.push(makeInboxItem(week, season, 'award', `🏆 ${outcome.cup.name} WINNERS!`, `You lifted the ${outcome.cup.name}! Prestige +4.`));
            }
        }
    });

    // 10. Continental campaign.
    // Campaigns with fixtures are played as real matches via the calendar (Phase C).
    if (nextWorld.continental && !Array.isArray(nextWorld.continental.fixtures)) {
        const strength = MatchEngine.calculateStrength(MatchEngine.getBestEleven(nextClub.squad, nextClub.tactics?.formation, nextClub.tactics?.lineup));
        const { campaign, event } = simulateContinentalWeek(nextWorld.continental, week, strength, config.aiStrength);
        nextWorld.continental = campaign || null;
        if (event && campaign) {
            const label = event.type === 'group' ? 'Group stage' : event.round;
            const text = `${campaign.name} ${label}: ${event.score} - ${event.won ? 'won' : 'lost'}${event.isFinal && event.won ? ' - CHAMPIONS OF EUROPE!' : ''}`;
            report.results.push(text);
            inbox.push(makeInboxItem(week, season, 'result', campaign.name, text));
            if (event.won) extraIncome += Math.round(campaign.prize / 8);
            if (event.isFinal && event.won) {
                const legacy = nextWorld.legacy as LegacyState;
                nextWorld.legacy = { ...legacy, trophies: [...(legacy.trophies || []), { name: campaign.name, season }] };
                nextClub.prestige = clamp((nextClub.prestige || 0) + 8, 0, 100);
                if (!nextWorld.founderObjective?.completed) {
                    const objective = evaluateFounderObjective({
                        club: nextClub,
                        competitionId: campaign.id,
                        won: true,
                        season,
                        week
                    });
                    nextWorld.founderObjective = objective;
                    if (objective.completed) {
                        const percentage = Math.round(objective.percentage * 100);
                        inbox.push(makeInboxItem(
                            week,
                            season,
                            'award',
                            'Founder objective complete',
                            `You won the Champions League with ${percentage}% homegrown players in the winning XI.`
                        ));
                    }
                }
            }
        }
    }

    // 11. Rest of the pyramid plays its round.
    nextWorld = simulateOtherTiers(nextWorld, week, inPlace);

    // 12. Construction projects.
    if (nextWorld.academyUpgrade) {
        const weeksLeft = nextWorld.academyUpgrade.weeksLeft - 1;
        if (weeksLeft <= 0) {
            nextClub.academyLevel = nextWorld.academyUpgrade.targetLevel;
            const levelInfo = ACADEMY_LEVELS[nextClub.academyLevel - 1];
            const dnaSlots = maxDnaStrands(nextClub.academyLevel);
            const dnaUnlock = dnaSlots > 1 ? ` Academy DNA capacity is now ${dnaSlots} active strands.` : '';
            inbox.push(makeInboxItem(week, season, 'board', 'Academy upgrade complete', `Your academy is now a ${levelInfo.name}. Unlocked: ${levelInfo.unlocks}.${dnaUnlock}`));
            nextClub.prestige = clamp((nextClub.prestige || 0) + 3, 0, 100);
            nextWorld.academyUpgrade = null;
        } else {
            nextWorld.academyUpgrade = { ...nextWorld.academyUpgrade, weeksLeft };
        }
    }
    if (nextWorld.facilityUpgrade) {
        const weeksLeft = nextWorld.facilityUpgrade.weeksLeft - 1;
        if (weeksLeft <= 0) {
            const { facilityKey, targetLevel } = nextWorld.facilityUpgrade;
            if (Object.prototype.hasOwnProperty.call(defaultFacilities(), facilityKey)) {
                nextClub.facilities = { ...nextClub.facilities, [facilityKey]: clamp(targetLevel, 1, 5) };
                nextClub.prestige = clamp((nextClub.prestige || 0) + 2, 0, 100);
                inbox.push(makeInboxItem(week, season, 'board', 'Facility upgrade complete', `${facilityKey} is now level ${targetLevel}.`));
            }
            nextWorld.facilityUpgrade = null;
        } else {
            nextWorld.facilityUpgrade = { ...nextWorld.facilityUpgrade, weeksLeft };
        }
    }
    if (nextWorld.stadiumUpgrade) {
        const weeksLeft = nextWorld.stadiumUpgrade.weeksLeft - 1;
        if (weeksLeft <= 0) {
            nextClub.stadium = { ...nextClub.stadium, capacity: nextClub.stadium.capacity + nextWorld.stadiumUpgrade.seats };
            inbox.push(makeInboxItem(week, season, 'board', 'Stadium expansion complete', `${nextWorld.stadiumUpgrade.seats.toLocaleString()} new seats are open at ${nextClub.stadium.name}.`));
            nextWorld.stadiumUpgrade = null;
        } else {
            nextWorld.stadiumUpgrade = { ...nextWorld.stadiumUpgrade, weeksLeft };
        }
    }

    // 13. Staff develop; market refreshes occasionally.
    nextClub.staffList = developStaff(nextClub.staffList);
    if (week % 6 === 0) nextWorld.staffMarket = generateStaffMarket();

    // 14. Economy.
    const finances = computeWeeklyFinances(nextClub, nextWorld, { incomeMultiplier: difficultyIncomeMultiplier(config) });
    const settled = settleBalance(nextClub, finances.net + extraIncome);
    nextClub.balance = settled.balance;
    nextClub.debt = settled.debt;
    report.finance = { ...finances, extraIncome, debt: nextClub.debt };
    if (nextClub.debt > 0 && nextClub.debt > 250000) {
        inbox.push(makeInboxItem(week, season, 'board', '⚠ Financial difficulty', `Club debt has reached $${nextClub.debt.toLocaleString()}. The board is alarmed.`));
        nextWorld.boardConfidence = clamp(nextWorld.boardConfidence - 3, 0, 100);
    }
    if (nextClub.sponsorDeal && nextClub.sponsorDeal.expiresSeason <= season && week >= 30 && !nextWorld.sponsorOffers) {
        nextWorld.sponsorOffers = generateSponsorOffers(nextClub) as World['sponsorOffers'];
        inbox.push(makeInboxItem(week, season, 'board', 'Sponsor meeting', 'Your sponsorship deal is expiring. New offers are on the table in the Finances screen.'));
    }

    // 15. Legend Mode dismissal is handled by board reviews after a final warning (Phase G).

    nextWorld.legacy = updateRecords(nextWorld.legacy as LegacyState, [...nextClub.squad, ...nextClub.academy]);
    nextWorld.inbox = [...inbox, ...(nextWorld.inbox || [])].slice(0, 120);
    nextWorld.weeklyReport = report;

    return { club: nextClub, world: nextWorld, playerIdCounter: idCounter, scoutMissionReports };
}

export interface SeasonSummary {
    season: number;
    events: string[];
    position?: number;
    tier?: number;
    intake?: { classification: string; names: string[] };
    managerRep?: number;
    legacyScore?: number;
    [key: string]: unknown;
}

// Season rollover: final table, promotion/relegation, awards, intake, contracts, aging.
export function processSeasonEnd({ club, world, season, schedule, playerIdCounter }: {
    club: Club;
    world: World;
    season: number;
    schedule: ScheduleWeek[];
    playerIdCounter: number;
}): {
    club: Club;
    world: World;
    playerIdCounter: number;
    summary: SeasonSummary;
} {
    const inbox: InboxItem[] = [];
    let nextClub: Club = { ...club };
    let nextWorld: World = { ...world };
    let idCounter = playerIdCounter;
    const summary: SeasonSummary = { season, events: [] };

    // Final standings + prize money.
    const teams = teamsForTier(nextWorld.aiClubs, nextWorld.playerTier, nextClub.name, nextWorld.playerTier);
    const identitySchedule = (schedule || []).map(round => ({
        ...round,
        matches: (round.matches || []).map(match => ({
            ...match,
            ...(match.homeClubId && match.homeClubId === nextClub.id ? { home: nextClub.name } : {}),
            ...(match.awayClubId && match.awayClubId === nextClub.id ? { away: nextClub.name } : {})
        }))
    }));
    const playerTable = applyDeduction(
        sortTable(tableFromSchedule(identitySchedule, teams)),
        nextWorld,
        nextClub.name,
        season
    );
    const outcome = processPromotionRelegation(nextWorld, playerTable, nextClub.name);
    const prize = leaguePrizeMoney(nextWorld.playerTier, outcome.playerPosition);
    nextClub.balance += prize;
    summary.position = outcome.playerPosition;
    summary.tier = nextWorld.playerTier;
    summary.events.push(`Finished ${ordinal(outcome.playerPosition)} in the ${getLeagueTier(nextWorld.playerTier).name} (+$${prize.toLocaleString()} prize money).`);

    // Sell-on clauses: a buying club may resell a player we sold, paying our cut.
    const sellOn = processSellOnClauses(nextWorld.sellOnClauses, season);
    nextWorld.sellOnClauses = sellOn.clauses;
    sellOn.payouts.forEach(p => {
        nextClub.balance += p.amount;
        summary.events.push(`💰 Sell-on: ${p.buyer} resold ${p.playerName} for $${p.resaleFee.toLocaleString()} — your ${p.sellOnPct}% clause earned $${p.amount.toLocaleString()}.`);
        inbox.push(makeInboxItem(1, season + 1, 'transfer', 'Sell-on clause paid', `${p.buyer} resold ${p.playerName} for $${p.resaleFee.toLocaleString()}. Your ${p.sellOnPct}% sell-on clause earned $${p.amount.toLocaleString()}.`));
    });

    const trophiesWon: string[] = [];
    if (outcome.playerPosition === 1) {
        const leagueName = getLeagueTier(nextWorld.playerTier).name;
        trophiesWon.push(leagueName);
        const legacy = nextWorld.legacy as LegacyState;
        nextWorld.legacy = { ...legacy, trophies: [...(legacy.trophies || []), { name: leagueName, season }] };
        nextClub.prestige = clamp((nextClub.prestige || 0) + 5, 0, 100);
        summary.events.push(`🏆 CHAMPIONS of the ${leagueName}!`);
    }
    if (outcome.promoted) summary.events.push('🎉 PROMOTED!');
    if (outcome.relegated) summary.events.push('📉 Relegated.');

    // Continental qualification only applies from the top flight.
    nextWorld.continental = null;
    if (nextWorld.playerTier === 1) {
        const qualification = continentalQualification(outcome.playerPosition);
        if (qualification) {
            nextWorld.continental = createContinentalCampaign(qualification);
            summary.events.push(`Qualified for the ${nextWorld.continental.name}!`);
        }
    }
    nextWorld.playerTier = outcome.newPlayerTier;
    // AI squads age, develop, retire, and regenerate; strengths re-derive from squads.
    nextWorld.aiClubs = progressAiClubs(outcome.aiClubs);
    nextWorld.leagueTables = {};

    // Youth awards.
    const awards = computeYouthAwards(nextClub.academy);
    if (awards) {
        nextWorld.youth = { ...nextWorld.youth, awards };
        Object.entries(awards).forEach(([award, name]) => {
            if (name) summary.events.push(`${award}: ${name}`);
        });
        inbox.push(makeInboxItem(34, season, 'award', 'Youth awards night', Object.entries(awards).filter(([, n]) => n).map(([a, n]) => `${a}: ${n}`).join(' • ')));
    }

    // Resolve any promises still outstanding at the rollover, before aging
    // wipes this season's appearance counts.
    const promiseRollover = resolvePromises({ club: nextClub, season, week: 34, atSeasonEnd: true });
    nextClub = promiseRollover.club;
    promiseRollover.inbox.forEach(item => inbox.push(item));
    promiseRollover.resolved.forEach(r => summary.events.push(
        r.kept ? `✅ Kept your promise to ${r.name}.` : `💔 Broke your promise to ${r.name}.`));

    // Aging, contracts, morale reset bits.
    const expiries: string[] = [];
    const ageAndContract = (p: Player): Player => {
        const years = Math.max(0, (p.contract?.years ?? 1) - 1);
        if (years === 0) expiries.push(p.name);
        return {
            ...p,
            age: p.age + 1,
            contract: { ...(p.contract || { wage: 0, years: 0 }), years },
            stats: { appearances: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, avgRating: 0 },
            careerStats: {
                appearances: (p.careerStats?.appearances || 0) + (p.stats?.appearances || 0),
                goals: (p.careerStats?.goals || 0) + (p.stats?.goals || 0),
                assists: (p.careerStats?.assists || 0) + (p.stats?.assists || 0),
                cleanSheets: (p.careerStats?.cleanSheets || 0) + (p.stats?.cleanSheets || 0)
            },
            youthStats: null,
            loanedTo: null, // loans end at season end
            loanRole: null,
            loanBoost: null,
            loanWageShare: null
        };
    };
    nextClub.squad = nextClub.squad.map(ageAndContract);
    nextClub.academy = nextClub.academy.map(ageAndContract);
    if (!canAccessView(nextClub.gameMode, 'contracts')) {
        nextClub.squad = nextClub.squad.map(player => (player.contract?.years === 0
            ? { ...player, contract: { ...(player.contract || { wage: 0, years: 0 }), years: 2 } }
            : player));
    }
    // Players out of contract leave unless they love the club.
    nextClub.squad = nextClub.squad.filter(p => {
        if ((p.contract?.years ?? 1) > 0) return true;
        const stays = (p.personality?.loyalty ?? 10) >= 14 && chance(0.5);
        if (stays) { p.contract = { ...(p.contract || { wage: 0, years: 0 }), years: 2 }; return true; }
        summary.events.push(`${p.name} left on a free transfer (contract expired).`);
        return false;
    });
    // Signing-on fees are paid in equal yearly instalments while he stays.
    let instalments = 0;
    const payInstalment = (p: Player): Player => {
        const left = p.contract?.signingInstalmentsLeft ?? 0;
        if (left <= 0 || !p.contract?.signingInstalment) return p;
        instalments += p.contract.signingInstalment;
        return { ...p, contract: { ...p.contract, signingInstalmentsLeft: left - 1 } };
    };
    nextClub.squad = nextClub.squad.map(payInstalment);
    nextClub.academy = nextClub.academy.map(payInstalment);
    if (instalments > 0) {
        nextClub.balance -= instalments;
        summary.events.push(`Signing-on fee instalments paid: ${instalments.toLocaleString()}.`);
    }
    // U21 academy players over age move up or leave; expiring academy contracts retain 1y at 70+ or release.
    nextClub.academy = nextClub.academy.reduce<Player[]>((acc, p) => {
        const decided = Boolean(p.pendingContract) || p.contract?.type === 'registration';
        if (!decided && (p.contract?.years ?? 1) <= 0 && p.age <= 21) {
            if (p.potential >= ACADEMY_RETAIN_POTENTIAL) {
                summary.events.push(`${p.name} retained on a 1-year academy deal (potential ${p.potential}).`);
                acc.push({ ...p, contract: { ...(p.contract || { wage: 0, years: 0 }), years: ACADEMY_RETAIN_YEARS } });
            } else {
                summary.events.push(`${p.name} released by the academy (contract expired, potential ${p.potential}).`);
            }
            return acc;
        }
        if (p.age <= 21) {
            acc.push(p);
        } else {
            summary.events.push(`${p.name} (22) left the academy - too old for youth football.`);
        }
        return acc;
    }, []);

    // Retirements and Hall of Fame.
    const retirement = processRetirements(nextClub.squad, season);
    nextClub.squad = retirement.remaining;
    retirement.retirees.forEach(p => summary.events.push(`${p.name} retired at ${p.age}.`));
    if (retirement.hallOfFameEntries.length) {
        const legacy = nextWorld.legacy as LegacyState;
        nextWorld.legacy = {
            ...legacy,
            hallOfFame: [...(legacy.hallOfFame || []), ...retirement.hallOfFameEntries],
            clubLegends: [...(legacy.clubLegends || []), ...retirement.hallOfFameEntries.map(e => e.name)]
        };
        retirement.hallOfFameEntries.forEach(e => summary.events.push(`🏛 ${e.name} enters the Hall of Fame.`));
    }

    // Ballon d'Or.
    const ballon = ballonDorCheck(nextClub.squad, season);
    if (ballon) {
        const legacy = nextWorld.legacy as LegacyState;
        nextWorld.legacy = { ...legacy, ballonDorWinners: [...(legacy.ballonDorWinners || []), ballon] };
        nextClub.prestige = clamp((nextClub.prestige || 0) + 10, 0, 100);
        summary.events.push(`🌍 ${ballon.name} won the BALLON D'OR! (+10 prestige)`);
    }

    // New intake with realistic potential targets & generation classification (Priority 1, Phase F).
    const intakeSize = 4 + Math.floor((nextClub.academyLevel || 1) / 2);
    const intakeDnaTypes = activeDnaTypes(nextClub.dna, nextClub.academyLevel);
    const { players: intake, classification } = generateRealisticIntake(
        idCounter,
        intakeSize,
        {
            dnaTypes: intakeDnaTypes,
            dnaType: nextClub.dna?.type,
            qualityBonus: intakeQualityBonus(nextClub)
        },
        nextWorld,
        nextClub
    );
    idCounter += intakeSize;
    if (classification === 'golden') {
        nextClub.prestige = clamp((nextClub.prestige || 0) + 6, 0, 100);
        const legacy = nextWorld.legacy as LegacyState;
        nextWorld.legacy = { ...legacy, bestIntakes: [...(legacy.bestIntakes || []), { season: season + 1, classification, names: intake.map(p => p.name) }] };
    } else if (classification === 'strong') {
        nextClub.prestige = clamp((nextClub.prestige || 0) + 2, 0, 100);
    }
    inbox.push(goldenGenerationNews(classification, season + 1, 1, intake.map(p => p.name), intakeDnaTypes));
    nextClub.academy = [...nextClub.academy, ...intake];
    summary.intake = { classification, names: intake.map(p => p.name) };

    // Manager reputation & career history (GDD #25).
    const homegrownDebuts = nextClub.squad.filter(p => (p.homegrownAttachment ?? 0) >= 60 && (p.careerStats?.appearances || 0) > 0 && p.age <= 21).length;
    const repDelta = managerRepDelta({
        position: outcome.playerPosition,
        tier: summary.tier,
        promoted: outcome.promoted,
        relegated: outcome.relegated,
        trophies: trophiesWon.length,
        homegrownDebuts,
        debt: nextClub.debt || 0
    });
    const growth = growManagerAtSeasonEnd(nextClub.manager, nextClub.gameMode, season);
    if (nextClub.manager) nextClub.manager = growth.manager as unknown as Club['manager'];
    growth.messages.forEach(text => summary.events.push(text));
    nextWorld.managerRep = clamp((nextWorld.managerRep || 40) + repDelta + growth.reputationGain, 0, 100);
    const legacy = nextWorld.legacy as LegacyState;
    nextWorld.legacy = {
        ...legacy,
        seasonHistory: [...(legacy.seasonHistory || []), {
            season, tier: summary.tier, position: outcome.playerPosition,
            points: 0,
            trophies: trophiesWon, managerRep: nextWorld.managerRep,
            intake: classification
        }]
    };
    summary.managerRep = nextWorld.managerRep;
    summary.legacyScore = legacyScore(nextWorld.legacy, nextClub);

    // Fresh competitions for the new season.
    const nationalCupWinner = (nextWorld.cups?.nationalCup as CupState | null | undefined)?.winner;
    const leagueCupWinner = (nextWorld.cups?.leagueCup as CupState | null | undefined)?.winner;
    const domesticCupWinner = nationalCupWinner !== outcome.champions ? nationalCupWinner : leagueCupWinner;
    const superCup = createSuperCup(outcome.champions, domesticCupWinner, nextWorld, nextClub.name, nextClub.id);
    nextWorld.cups = {
        ...(superCup ? { superCup } : {}),
        nationalCup: createCup('nationalCup', nextWorld, nextClub.name, nextClub.id),
        leagueCup: createCup('leagueCup', nextWorld, nextClub.name, nextClub.id)
    };
    const prevAwards = (nextWorld.youth as YouthSeasonState | undefined)?.awards || null;
    nextWorld.youth = { ...createYouthSeason(nextClub.name, nextWorld.academyRegion as string | undefined, nextClub.id), awards: prevAwards };
    nextWorld.incomingOffers = [];
    nextWorld.boardConfidence = clamp(nextWorld.boardConfidence + (outcome.promoted ? 15 : outcome.relegated ? -10 : 5), 0, 100);
    if (nextClub.sponsorDeal) {
        nextClub.sponsorDeal = nextClub.sponsorDeal.expiresSeason <= season ? null : nextClub.sponsorDeal;
    }
    if (!nextClub.sponsorDeal) nextWorld.sponsorOffers = generateSponsorOffers(nextClub) as World['sponsorOffers'];
    // Staff contracts tick down, expire, or end in a poaching.
    const staffSeason = processStaffSeason(nextClub, nextWorld, season);
    nextClub = staffSeason.club;
    staffSeason.events.forEach(text => {
        summary.events.push(text);
        inbox.push(makeInboxItem(1, season + 1, 'board', 'Staff contracts', text));
    });
    ({ club: nextClub, world: nextWorld } = resolveRestrictedModeDecisions(nextClub, nextWorld, season + 1));

    nextWorld.inbox = [
        makeInboxItem(1, season + 1, 'board', `Season ${season} review`, summary.events.join(' • ')),
        ...inbox,
        ...(nextWorld.inbox || [])
    ].slice(0, 120);
    nextWorld.lastSeasonSummary = summary;

    return { club: nextClub, world: nextWorld, playerIdCounter: idCounter, summary };
}

// Resolve an inbox action button (private life, press conference).
export function applyInboxAction(
    club: Club,
    world: World,
    item: InboxItem,
    actionId: string
): { club: Club; world: World; message: string } {
    const nextClub: Club = { ...club };
    const nextWorld: World = { ...world };
    let message = '';

    if (item.type === 'private-life') {
        const effect = resolvePrivateLifeAction(item, actionId);
        if (effect.needsPsychologist && !hasStaff(nextClub, 'psychologist')) {
            return { club, world, message: 'You need a Club Psychologist on staff for that option.' };
        }
        if (effect.cost && nextClub.balance < effect.cost) {
            return { club, world, message: 'Not enough money for that option.' };
        }
        if (effect.cost) nextClub.balance -= effect.cost;
        if (effect.reputation) nextClub.reputation = clamp((nextClub.reputation || 50) + effect.reputation, 1, 100);
        const outcomeMultiplier = effect.needsPsychologist ? psychologistOutcomeMultiplier(nextClub) : 1;
        const scaled = (value: number) => Math.round(value * outcomeMultiplier);
        nextClub.academy = nextClub.academy.map(p => {
            if (p.id !== item.playerId) return p;
            const updated: Player = { ...p };
            if (effect.morale) updated.morale = clamp((updated.morale ?? 75) + scaled(effect.morale), 5, 100);
            if (effect.attachment) updated.homegrownAttachment = clamp((updated.homegrownAttachment ?? 50) + scaled(effect.attachment), 0, 100);
            if (effect.academics) updated.academics = clamp((updated.academics ?? 50) + scaled(effect.academics), 0, 100);
            if (effect.fitness) updated.fitness = clamp((updated.fitness ?? 100) + scaled(effect.fitness), 20, 100);
            if (effect.potential) updated.dynamicPotential = clamp((updated.dynamicPotential ?? updated.potential) + effect.potential, updated.skill, 99);
            if (effect.professionalism) updated.personality = { ...updated.personality, professionalism: clamp((updated.personality?.professionalism ?? 10) + effect.professionalism, 1, 20) };
            if (effect.promise) updated.promises = [...(updated.promises || []), createPromise('more-opportunities', { season: item.season, week: item.week, player: updated })];
            if (effect.skipTraining) updated.skipTrainingWeeks = Math.max(updated.skipTrainingWeeks || 0, 1);
            if (effect.injuryRisk) updated.injuryRiskWeeks = Math.max(updated.injuryRiskWeeks || 0, 2);
            return updated;
        });
        message = 'Handled.';
    } else if (item.type === 'press') {
        const effect = resolvePressAction(item, actionId);
        if (effect.prestige) nextClub.prestige = clamp((nextClub.prestige || 0) + effect.prestige, 0, 100);
        if (effect.reputation) nextClub.reputation = clamp((nextClub.reputation || 50) + effect.reputation, 1, 100);
        if (effect.squadMorale) nextClub.squad = nextClub.squad.map(p => ({ ...p, morale: clamp((p.morale ?? 75) + effect.squadMorale!, 5, 100) }));
        if (effect.form) nextClub.squad = nextClub.squad.map(p => ({ ...p, form: clamp((p.form ?? 50) + effect.form!, 1, 100) }));
        if (effect.attachmentAll) nextClub.academy = nextClub.academy.map(p => ({ ...p, homegrownAttachment: clamp((p.homegrownAttachment ?? 50) + effect.attachmentAll!, 0, 100) }));
        message = 'The press has their quotes.';
    }

    nextWorld.inbox = (nextWorld.inbox || []).map(msg =>
        msg.id === item.id ? { ...msg, resolved: true, read: true, chosen: actionId } : msg
    );
    return { club: nextClub, world: nextWorld, message };
}

function ordinal(n: number): string {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
