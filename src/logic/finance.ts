// Financial regulations and repaired economy helpers (Priority 1, Phase I).
//
// - Wage demands follow league income (`TIER_WAGE_FACTOR * incomeMultiplier`).
// - Starting squads calibrate wages to <= `share` of weekly income (Founder <= 60%).
// - Squad cost ratio = (senior wages + agent fees + amortised transfer fees) / revenue (excl. sales).
// - Limits: 70% continental, 85% tier 1, 90% tier 2, 100% tiers 3-4.
// - Consecutive breaches bring: warning -> transfer fee restriction -> -6 points.
// - Debt above 1 season's revenue puts the club in administration (-9 pts, frozen spend, wage pressure).
// - Existing saves get one grace season; points deductions apply to the next season's table.

import { difficultyIncomeMultiplier, getDifficultyConfig } from './difficulty';
import { computeWeeklyFinances } from './economy';
import { makeInboxItem } from './events';
import { sortTable } from './league';
import { generateRandomPlayer, wageDemand } from './player';
import { randInt } from './rng';
import { contractAskRaw, preferredContractYears, signingFeeWeekly } from './transfers';
import {
    ADMINISTRATION_DEBT_SEASONS,
    ADMINISTRATION_EXIT_SHARE,
    ADMINISTRATION_MORALE_DROP,
    ADMINISTRATION_POINTS,
    AMORTISATION_MAX_YEARS,
    BREACH_POINTS,
    COST_RATIO_BY_TIER,
    COST_RATIO_CONTINENTAL,
    FOUNDER_QUALITY_BONUS,
    FOUNDER_SQUAD_AGE,
    FOUNDER_SQUAD_SIZE,
    HARDCORE_WAGE_FACTOR,
    RELEGATION_WAGE_CUT,
    TIER_WAGE_FACTOR
} from './rules.ts';
import type { Club, FinanceAmortisationEntry, FinanceHistoryEntry, FinanceState, Player, World } from '../types/game.ts';

function tierOf(world: Partial<World>): number {
    return Math.max(1, Math.min(4, Math.trunc(world.playerTier ?? 2)));
}

/** The league tier and difficulty wage scaling factor. */
export function wageFactor(world: Partial<World>): number {
    const config = getDifficultyConfig(world);
    return TIER_WAGE_FACTOR[tierOf(world) - 1] * difficultyIncomeMultiplier(config);
}

/** What a player asks to earn at this club in this league. */
export function marketWage(player: Player, club: Partial<Club>, world: Partial<World>): number {
    const demand = wageDemand(player, club.prestige ?? 50);
    const hardcore = club.hardcoreRules?.reducedSponsorIncome ? HARDCORE_WAGE_FACTOR : 1;
    return Math.max(250, Math.round(demand * wageFactor(world) * hardcore));
}

/**
 * The lowest weekly wage the player signs for in a contract negotiation: the
 * same threshold `Session.offerContract` checks, so an offer of at least this
 * much is accepted unless an agent blocks the deal.
 */
export function settlingWage(
    player: Player,
    club: Partial<Club>,
    world: Partial<World>,
    terms: { years?: number; signingFee?: number; releaseClause?: number } = {}
): number {
    const factor = contractWageFactor(club, world);
    const years = terms.years ?? (preferredContractYears(player) as number);
    const raw = (contractAskRaw(player, club as Club, { years, releaseClause: terms.releaseClause }) as number)
        - (signingFeeWeekly((terms.signingFee ?? 0) / factor, years) as number);
    return Math.max(250, Math.ceil(raw * factor));
}

/** League and hardcore scaling between a player's raw wage demand and money. */
export function contractWageFactor(club: Partial<Club>, world: Partial<World>): number {
    const hardcore = club.hardcoreRules?.reducedSponsorIncome ? HARDCORE_WAGE_FACTOR : 1;
    return Math.max(0.01, wageFactor(world) * hardcore);
}

/** The squad cost ratio limit for the club now. */
export function costLimit(world: Partial<World>): number {
    return world.continental ? COST_RATIO_CONTINENTAL : COST_RATIO_BY_TIER[tierOf(world) - 1];
}

function weeklySnapshot(club: Club, world: World) {
    const config = getDifficultyConfig(world);
    return computeWeeklyFinances(club, world, {
        incomeMultiplier: difficultyIncomeMultiplier(config)
    }) as {
        income: { total: number };
        expenses: { squadWages: number; total: number };
        net: number;
    };
}

/** Generates the Founder Mode starting squad (18-20 young players). */
export function createFounderSquad(startId: number): { squad: Player[]; nextId: number } {
    const [lo, hi] = FOUNDER_SQUAD_SIZE;
    const size = randInt(lo, hi);
    const squad: Player[] = Array.from({ length: size }, (_, i) =>
        generateRandomPlayer(startId + i, FOUNDER_SQUAD_AGE[0], FOUNDER_SQUAD_AGE[1], false, {
            qualityBonus: FOUNDER_QUALITY_BONUS
        }) as Player
    );
    return { squad, nextId: startId + size };
}

/** Fits starting senior (and U19 pro academy) wages to within `share` of weekly income and breaking even. */
export function fitStartingWages(club: Club, world: World, share: number): Club {
    const withMarketWage = (p: Player): Player => ({
        ...p,
        contract: {
            ...p.contract,
            years: p.contract?.years ?? 1,
            type: p.contract?.type ?? 'professional',
            wage: marketWage(p, club, world)
        }
    });
    let nextSquad = (club.squad || []).map(withMarketWage);
    let nextAcademy = (club.academy || []).map((p) =>
        p.contract?.type === 'professional' ? withMarketWage(p) : p
    );
    let nextClub: Club = { ...club, squad: nextSquad, academy: nextAcademy };
    const f = weeklySnapshot(nextClub, world);
    const income = f.income.total;
    const squadBill = f.expenses.squadWages;
    const proAcademyBill = nextAcademy.reduce(
        (sum, p) => sum + (p.contract?.type === 'professional' ? p.contract.wage : 0),
        0
    );
    const totalProBill = squadBill + proAcademyBill;
    const fixedOthers = f.expenses.total - totalProBill;
    const maxBreakEven = Math.max(0, income - fixedOthers);
    const maxTotal = Math.min(income * share + proAcademyBill, maxBreakEven);

    if (totalProBill > 0 && (totalProBill > maxTotal || squadBill > income * share)) {
        const capByShare = squadBill > 0 ? (income * share) / squadBill : 1;
        const capByNet = maxBreakEven / totalProBill;
        const scale = Math.max(0, Math.min(capByShare, capByNet));
        const scalePlayer = (p: Player, minWage: number): Player => ({
            ...p,
            contract: {
                ...p.contract,
                years: p.contract?.years ?? 1,
                type: p.contract?.type ?? 'professional',
                wage: Math.max(minWage, Math.floor((p.contract?.wage ?? 0) * scale))
            }
        });
        nextSquad = nextSquad.map((p) => scalePlayer(p, 100));
        nextAcademy = nextAcademy.map((p) =>
            p.contract?.type === 'professional' ? scalePlayer(p, 250) : p
        );
        nextClub = { ...nextClub, squad: nextSquad, academy: nextAcademy };
    }
    return nextClub;
}

/** Applies any active season points deduction to a league table and re-sorts. */
export function applyDeduction<T extends { name: string; points: number; played: number; won: number; drawn: number; lost: number; gf: number; ga: number }>(
    table: T[],
    world: World,
    clubName: string,
    season: number
): T[] {
    const d = world.pointsDeduction;
    if (!d || d.season !== season || !d.points) {
        return table;
    }
    const adjusted = table.map((row) =>
        row.name === clubName ? { ...row, points: row.points - d.points } : row
    );
    return sortTable(adjusted) as unknown as T[];
}

/** Initializes `world.finance` if absent; `grace = true` grants an existing save one exempt season. */
export function ensureFinanceState(world: World, season: number, grace: boolean): World {
    if (world.finance) return world;
    const ledger: FinanceState = {
        season,
        revenue: 0,
        wages: 0,
        agentFees: 0,
        amortisation: [],
        breaches: 0,
        restricted: false,
        administration: false,
        graceSeason: grace ? season : null
    };
    return { ...world, finance: ledger };
}

/** Records an agent fee paid on contract signing/renewal. */
export function recordAgentFeeState(world: World, fee: number): World {
    if (fee <= 0 || !world.finance) return world;
    return {
        ...world,
        finance: {
            ...world.finance,
            agentFees: (world.finance.agentFees ?? 0) + fee
        }
    };
}

/** Records a transfer fee for multi-year FFP amortisation (capped at `AMORTISATION_MAX_YEARS`). */
export function recordTransferFeeState(
    world: World,
    season: number,
    playerId: number | string,
    fee: number,
    years: number
): World {
    if (fee <= 0) return world;
    const nextWorld = world.finance ? world : ensureFinanceState(world, season, false);
    const f = nextWorld.finance!;
    const entry: FinanceAmortisationEntry = {
        playerId,
        fee,
        years: Math.max(1, Math.min(AMORTISATION_MAX_YEARS, years)),
        startSeason: season
    };
    return {
        ...nextWorld,
        finance: {
            ...f,
            amortisation: [...(f.amortisation || []), entry]
        }
    };
}

function amortisationThisSeason(world: World, season: number, shareOfSeason: number): number {
    const list = world.finance?.amortisation || [];
    return (
        list
            .filter((a) => season < a.startSeason + a.years)
            .reduce((sum, a) => sum + a.fee / a.years, 0) * shareOfSeason
    );
}

/** Returns `{ ratio, wageRatio, limit }` for the current season/week. */
export function computeCostRatios(
    club: Club,
    world: World,
    week: number,
    season: number
): { ratio: number; wageRatio: number; limit: number } {
    const f = world.finance;
    const limit = costLimit(world);
    const revenue = f?.revenue ?? 0;
    const weeks = Math.max(0, week - 1);
    if (revenue <= 0 || weeks < 1) {
        const w = weeklySnapshot(club, world);
        const income = Math.max(1, w.income.total);
        const wages = w.expenses.squadWages;
        const amort = amortisationThisSeason(world, season, 1) / 34;
        return { ratio: (wages + amort) / income, wageRatio: wages / income, limit };
    }
    const wages = f?.wages ?? 0;
    const cost =
        wages +
        (f?.agentFees ?? 0) +
        amortisationThisSeason(world, season, Math.min(1, weeks / 34));
    return { ratio: cost / revenue, wageRatio: wages / revenue, limit };
}

/** Updates weekly finance ledger and applies administration morale pressure if in administration. */
export function processFinanceWeek(
    club: Club,
    world: World,
    season: number
): { club: Club; world: World } {
    let nextWorld = ensureFinanceState(world, season, false);
    const fin = (nextWorld.weeklyReport as { finance?: { income?: { total?: number }; expenses?: { squadWages?: number } } } | null)?.finance;
    const f = nextWorld.finance!;
    nextWorld = {
        ...nextWorld,
        finance: {
            ...f,
            revenue: (f.revenue ?? 0) + (fin?.income?.total ?? 0),
            wages: (f.wages ?? 0) + (fin?.expenses?.squadWages ?? 0)
        }
    };

    let nextClub = club;
    if (nextWorld.finance?.administration) {
        nextClub = {
            ...club,
            squad: (club.squad || []).map((p) => ({
                ...p,
                morale: Math.max(5, (p.morale ?? 75) - ADMINISTRATION_MORALE_DROP)
            }))
        };
    }

    return { club: nextClub, world: nextWorld };
}

/** Evaluates season FFP breaches and administration status before rollover. */
export function processFinanceSeasonEnd(
    club: Club,
    world: World,
    week: number,
    season: number
): { world: World; lines: string[] } {
    let nextWorld = ensureFinanceState(world, season, false);
    const { ratio, wageRatio, limit } = computeCostRatios(club, nextWorld, week, season);
    const f = nextWorld.finance!;
    const revenue = f.revenue ?? 0;
    const debt = club.debt ?? 0;
    const grace = f.graceSeason === season;
    const pct = (x: number) => `${Math.round(x * 100)}%`;

    const lines = [
        `Squad cost ratio ${pct(ratio)} (wages ${pct(wageRatio)} of revenue), limit ${pct(limit)}.`
    ];

    let breaches = f.breaches ?? 0;
    let restricted = false;
    let points = 0;

    if (grace) {
        lines.push('This season was a grace season: no sanctions.');
        breaches = 0;
    } else if (ratio > limit) {
        breaches += 1;
        if (breaches === 1) {
            lines.push('First breach: a warning from the league.');
        } else if (breaches === 2) {
            restricted = true;
            lines.push('Second breach in a row: transfer fees are blocked next season.');
        } else {
            restricted = true;
            points += BREACH_POINTS;
            lines.push(
                `Breach ${breaches} in a row: ${BREACH_POINTS} points deducted next season and transfer fees blocked.`
            );
        }
    } else {
        breaches = 0;
    }

    const wasAdmin = Boolean(f.administration);
    let administration = wasAdmin;
    if (!grace && revenue > 0 && debt > revenue * ADMINISTRATION_DEBT_SEASONS && !wasAdmin) {
        administration = true;
        points += ADMINISTRATION_POINTS;
        lines.push(
            `Debt above a season's revenue: the club enters administration (${ADMINISTRATION_POINTS} points deducted next season, spending frozen, wage pressure).`
        );
    } else if (wasAdmin && debt < revenue * ADMINISTRATION_EXIT_SHARE) {
        administration = false;
        lines.push('Debt is under control: the club leaves administration.');
    }

    if (points > 0) {
        nextWorld = {
            ...nextWorld,
            pointsDeduction: { season: season + 1, points }
        };
    }

    const amort = (f.amortisation || []).filter((a) => season + 1 < a.startSeason + a.years);
    const historyEntry: FinanceHistoryEntry = {
        season,
        ratio,
        wageRatio,
        limit,
        revenue,
        breach: ratio > limit && !grace
    };
    const history = [...(f.history || []), historyEntry].slice(-10);

    const item = makeInboxItem(week, season, 'board', 'Financial regulations', lines.join(' '));
    nextWorld = {
        ...nextWorld,
        finance: {
            season: season + 1,
            revenue: 0,
            wages: 0,
            agentFees: 0,
            amortisation: amort,
            breaches,
            restricted,
            administration,
            graceSeason: null,
            history
        },
        inbox: [item, ...(nextWorld.inbox || [])].slice(0, 120)
    };

    return { world: nextWorld, lines };
}

/** Spending block imposed by financial regulations (administration or FFP restriction). */
export function financeBlockReason(world: World, kind: string, amount: number): string | null {
    const f = world.finance;
    if (f?.administration && (kind === 'upgrade' || amount > 0)) {
        return 'The club is in administration: spending is frozen.';
    }
    if (kind === 'transfer' && amount > 0 && f?.restricted) {
        return 'Financial regulations: transfer fees are blocked this season after repeated breaches.';
    }
    return null;
}

/** Administration blocks offering higher wages on contract renewals. */
export function wagePressureBlockReason(world: World, currentWage: number, offeredWage: number): string | null {
    if (world.finance?.administration && offeredWage > currentWage) {
        return 'The club is in administration: no wage rises.';
    }
    return null;
}

/** Cuts senior and staff wages by 25% upon relegation. */
export function applyRelegationClauseToClub(club: Club): { club: Club; line: string } {
    const cut = 1 - RELEGATION_WAGE_CUT;
    const squad = (club.squad || []).map((p) => ({
        ...p,
        contract: {
            ...p.contract,
            years: p.contract?.years ?? 1,
            type: p.contract?.type ?? 'professional',
            wage: Math.round((p.contract?.wage ?? 0) * cut)
        }
    }));
    const staff: Club['staff'] = {};
    for (const [role, member] of Object.entries(club.staff || {})) {
        staff[role] = member?.wage
            ? { ...member, wage: Math.round(member.wage * cut) }
            : member;
    }
    const staffList = (club.staffList || []).map((s) => ({
        ...s,
        wage: Math.round((s.wage ?? 0) * cut)
    }));
    const line = `Relegation clauses: player and staff wages fall by ${Math.round(RELEGATION_WAGE_CUT * 100)}%.`;
    return {
        club: { ...club, squad, staff, staffList },
        line
    };
}

/** UI summary helper for current financial regulations status. */
export function getFinanceSummary(club: Club, world: World, week: number, season: number) {
    const { ratio, wageRatio, limit } = computeCostRatios(club, world, week, season);
    const f = world.finance;
    return {
        ratio,
        wageRatio,
        limit,
        breaches: f?.breaches ?? 0,
        restricted: Boolean(f?.restricted),
        administration: Boolean(f?.administration),
        grace: f?.graceSeason === season,
        deduction: world.pointsDeduction ?? null
    };
}
