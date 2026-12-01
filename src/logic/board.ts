// The board (Priority 1, Phase G): season objectives scaled to the club, one multi-year
// objective, reviews at weeks 12, 24 and 34, warnings below 35 and 20, and what low confidence
// costs. Dismissal stays Legend Mode only (confidence 5 or lower after a final warning; the
// difficulties are listed in `BOARD_DISMISSAL_DIFFICULTIES`); everywhere else low confidence
// limits transfer and upgrade spending until it recovers.

import { CUPS, money } from './constants.js';
import { makeInboxItem } from './events.js';
import { sortTable, tableFromSchedule, teamsForTier } from './league.js';
import { legacyScore } from './legacy.js';
import { MatchEngine } from './match.js';
import {
    BOARD_CUP_LOSS,
    BOARD_CUP_ROUND_BY_TIER,
    BOARD_CUP_WIN,
    BOARD_DEBUTS_BY_LEVEL,
    BOARD_DISMISSAL_CONFIDENCE,
    BOARD_DISMISSAL_DIFFICULTIES,
    BOARD_EVEN_MARGIN,
    BOARD_FINAL_MET,
    BOARD_FINAL_MISSED,
    BOARD_FINAL_WARNING,
    BOARD_MID_BEHIND,
    BOARD_MID_ON_TRACK,
    BOARD_MULTI_MET,
    BOARD_MULTI_MISSED,
    BOARD_MULTI_SEASONS,
    BOARD_POSITION_MARGIN,
    BOARD_RESTRICTED_FEE_SHARE,
    BOARD_RESULT_VS_EVEN,
    BOARD_RESULT_VS_STRONGER,
    BOARD_RESULT_VS_WEAKER,
    BOARD_REVIEW_WEEKS,
    BOARD_WARNING,
    BOARD_YOUTH_SHARE_BY_TIER
} from './rules.ts';
import type {
    BoardMultiObjective,
    BoardObjective,
    BoardReviewObjectiveState,
    BoardState,
    Club,
    Player,
    ScheduleWeek,
    World
} from '../types/game.ts';

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

function getConfidence(world: World): number {
    return world.boardConfidence ?? 60;
}

function withConfidence(world: World, next: number): World {
    return { ...world, boardConfidence: clamp(next, 0, 100) };
}

function facilitiesTotal(club: Club): number {
    const facs = Object.values(club.facilities || {}).reduce((sum, n) => sum + (Number(n) || 0), 0);
    return facs + (club.academyLevel ?? 1) + (club.stadium?.capacity ?? 0) / 1000;
}

/** Takes points off the club's row and re-sorts when a Phase I deduction applies this season. */
export function applyTableDeduction<T extends { name: string; points: number }>(
    table: T[],
    world: World,
    clubName: string,
    season: number
): T[] {
    const deduction = world.pointsDeduction;
    if (!deduction || deduction.season !== season || !deduction.points) {
        return table;
    }
    const adjusted = table.map((row) =>
        row.name === clubName ? { ...row, points: row.points - deduction.points } : row
    );
    return sortTable(adjusted);
}

/** The club's league table position now (1-based). */
export function leaguePosition(club: Club, world: World, schedule: ScheduleWeek[], season: number): number {
    const tier = world.playerTier ?? 2;
    const teams = teamsForTier(world.aiClubs || [], tier, club.name, tier);
    const table = tableFromSchedule(schedule || [], teams);
    const sorted = applyTableDeduction(sortTable(table), world, club.name, season);
    const idx = sorted.findIndex((r) => r.name === club.name);
    return idx >= 0 ? idx + 1 : 18;
}

function predictedPosition(club: Club, world: World): number {
    const xi = MatchEngine.getBestEleven(club.squad || [], club.tactics?.formation, null);
    const ours = MatchEngine.calculateStrength(xi);
    const tier = world.playerTier ?? 2;
    const better = (world.aiClubs || []).filter((c) => c.tier === tier && c.strength > ours).length;
    return better + 1;
}

function graduatesWithDebut(club: Club): number {
    return (club.squad || []).filter((p) => p.homegrown && (p.stats?.appearances ?? 0) > 0).length;
}

function youthAppearanceShare(club: Club): number {
    let young = 0;
    let all = 0;
    for (const p of club.squad || []) {
        const apps = p.stats?.appearances ?? 0;
        all += apps;
        if ((p.age ?? 99) <= 21) young += apps;
    }
    return all > 0 ? young / all : 0;
}

function cupRoundsWon(world: World): number {
    const cup = world.cups?.nationalCup as { playerResults?: Array<{ won?: boolean }> } | null | undefined;
    return (cup?.playerResults || []).filter((r) => Boolean(r?.won)).length;
}

function cupRoundName(index: number): string {
    const rounds = (CUPS.nationalCup?.rounds || []) as string[];
    return rounds[Math.trunc(index)] || '';
}

function ordinal(n: number): string {
    const intN = Math.trunc(n);
    const mod10 = Math.abs(intN % 10);
    const mod100 = Math.abs(intN % 100);
    const suffix =
        mod10 === 1 && mod100 !== 11
            ? 'st'
            : mod10 === 2 && mod100 !== 12
                ? 'nd'
                : mod10 === 3 && mod100 !== 13
                    ? 'rd'
                    : 'th';
    return `${intN}${suffix}`;
}

/**
 * Board confidence delta after a league match, judged against expectation (Follow-up to Phase G):
 * the result against the opponent's strength, and the table position against the board's target.
 */
export function matchConfidenceDelta(
    world: World,
    club: Club,
    opponent: { strength?: number; squad?: Player[] } | null | undefined,
    letter: 'W' | 'D' | 'L' | string,
    position: number
): number {
    const xi = MatchEngine.getBestEleven(
        club.squad || [],
        club.tactics?.formation,
        (club.tactics?.lineup ?? null) as null | undefined
    );
    const ours = MatchEngine.calculateStrength(xi);
    const theirs = opponent?.strength ?? ours;
    const row =
        theirs > ours + BOARD_EVEN_MARGIN
            ? BOARD_RESULT_VS_STRONGER
            : theirs < ours - BOARD_EVEN_MARGIN
                ? BOARD_RESULT_VS_WEAKER
                : BOARD_RESULT_VS_EVEN;
    const resultDelta = letter === 'W' ? row[0] : letter === 'D' ? row[1] : row[2];
    const target = world.board?.objectives?.find((o) => o.id === 'league')?.target ?? 10;
    const placeDelta =
        position <= target - BOARD_POSITION_MARGIN
            ? 1
            : position > target + BOARD_POSITION_MARGIN
                ? -1
                : 0;
    return resultDelta + placeDelta;
}

/** This season's objectives, scaled to the club's tier, squad, and academy. */
export function seasonObjectives(club: Club, world: World): BoardObjective[] {
    const tier = Math.max(1, Math.min(4, world.playerTier ?? 2));
    const ti = Math.trunc(tier - 1);
    const targetPosition = clamp(predictedPosition(club, world) + 2, 1, 17);
    const level = Math.max(1, Math.min(5, club.academyLevel ?? 1));
    const debuts = BOARD_DEBUTS_BY_LEVEL[Math.trunc(level - 1)];
    const share = BOARD_YOUTH_SHARE_BY_TIER[ti];
    const cupRound = BOARD_CUP_ROUND_BY_TIER[ti];
    const debt = club.debt ?? 0;
    const financeLabel =
        debt > 0
            ? `Finish the season with no more than ${money(debt)} of debt`
            : 'Finish the season out of debt';

    return [
        { id: 'league', label: `Finish ${ordinal(targetPosition)} or higher in the league`, target: targetPosition },
        { id: 'cup', label: `Reach the National Cup ${cupRoundName(cupRound)}`, target: cupRound },
        { id: 'finances', label: financeLabel, target: debt },
        { id: 'debuts', label: `Give ${debuts} academy graduate(s) senior minutes`, target: debuts },
        {
            id: 'youth',
            label: `Players 21 or younger make ${Math.round(share * 100)}% of senior appearances`,
            target: share
        },
        {
            id: 'infrastructure',
            label: 'Improve a facility, the academy or the stadium',
            target: facilitiesTotal(club)
        }
    ];
}

/** An objective's state now: `{ met, onTrack, progress }`. */
export function objectiveState(
    club: Club,
    world: World,
    schedule: ScheduleWeek[],
    week: number,
    season: number,
    objective: BoardObjective,
    finalReview: boolean
): { met: boolean; onTrack: boolean; progress: string } {
    const target = objective.target ?? 0;
    const shareOfSeason = clamp(week / 34, 0, 1);

    switch (objective.id) {
        case 'league': {
            const p = leaguePosition(club, world, schedule, season);
            return { met: p <= target, onTrack: p <= target, progress: `${ordinal(p)} now` };
        }
        case 'cup': {
            const won = cupRoundsWon(world);
            const cup = world.cups?.nationalCup as { playerAlive?: boolean } | null | undefined;
            const alive = Boolean(cup?.playerAlive);
            const met = won >= target;
            return {
                met,
                onTrack: met || alive,
                progress: alive ? `${won} round(s) won, still in` : `out after ${won} round(s) won`
            };
        }
        case 'finances': {
            const debt = club.debt ?? 0;
            const met = debt <= target + 1;
            return { met, onTrack: met, progress: `debt ${money(debt)}` };
        }
        case 'debuts': {
            const n = graduatesWithDebut(club);
            const pace = Math.floor(target * shareOfSeason);
            return { met: n >= target, onTrack: n >= target || n >= pace, progress: `${n} so far` };
        }
        case 'youth': {
            const share = youthAppearanceShare(club);
            return {
                met: share >= target,
                onTrack: share >= target * 0.8,
                progress: `${Math.round(share * 100)}% so far`
            };
        }
        case 'infrastructure': {
            const done = facilitiesTotal(club) > target;
            return { met: done, onTrack: done || !finalReview, progress: done ? 'done' : 'not yet' };
        }
        default:
            return { met: false, onTrack: false, progress: '' };
    }
}

function multiObjective(world: World, season: number): BoardMultiObjective {
    const tier = world.playerTier ?? 2;
    const deadline = season + BOARD_MULTI_SEASONS - 1;
    if (tier > 1) {
        return {
            id: 'promotion',
            label: `Win promotion by the end of season ${deadline}`,
            startTier: tier,
            startSeason: season,
            deadlineSeason: deadline
        };
    }
    return {
        id: 'europe',
        label: `Qualify for Europe by the end of season ${deadline}`,
        startTier: tier,
        startSeason: season,
        deadlineSeason: deadline
    };
}

function pushBoardInbox(world: World, week: number, season: number, title: string, body: string): World {
    const item = makeInboxItem(week, season, 'board', title, body);
    return {
        ...world,
        inbox: [item, ...(world.inbox || [])].slice(0, 120)
    };
}

/** Ensures a save has an initialized board for the current season. Safe to call any time. */
export function ensureBoard(club: Club, world: World, season: number): World {
    const existing = world.board;
    if (existing && existing.season === season) {
        return world;
    }
    const nextBoard: BoardState = {
        ...(existing || {}),
        season,
        startDebt: club.debt ?? 0,
        objectives: seasonObjectives(club, world),
        multi: existing?.multi || multiObjective(world, season),
        warning: existing?.warning || 'none',
        reviews: existing?.reviews || []
    };
    return { ...world, board: nextBoard };
}

/** Warnings below 35 and 20; dismissal (Legend Mode only) at <= 5 after an earlier final warning. */
export function applyBoardWarnings(
    club: Club,
    world: World,
    week: number,
    season: number
): World {
    let nextWorld = ensureBoard(club, world, season);
    const c = getConfidence(nextWorld);
    const warning = nextWorld.board?.warning || 'none';
    const difficulty = typeof nextWorld.difficulty === 'string' ? nextWorld.difficulty : 'academy-director';
    const canDismiss = BOARD_DISMISSAL_DIFFICULTIES.includes(difficulty);

    if (canDismiss && warning === 'final' && c <= BOARD_DISMISSAL_CONFIDENCE) {
        const score = legacyScore(nextWorld.legacy, club);
        const text = `SACKED. In Legend Mode there are no second chances. Your final legacy score: ${score}`;
        nextWorld = { ...nextWorld, gameOver: text };
        return pushBoardInbox(nextWorld, week, season, 'SACKED', text);
    }

    const nextWarning: 'none' | 'warning' | 'final' =
        c < BOARD_FINAL_WARNING ? 'final' : c < BOARD_WARNING ? 'warning' : 'none';
    if (nextWarning !== warning) {
        let body: string;
        if (nextWarning === 'final' && canDismiss) {
            body = `Final warning: confidence is ${Math.round(c)}. In Legend Mode the board will dismiss you if it falls to ${BOARD_DISMISSAL_CONFIDENCE} or lower at a review. No transfer fees or upgrades until it recovers.`;
        } else if (nextWarning === 'final') {
            body = `Final warning: confidence is ${Math.round(c)}. No transfer fees or upgrades until it recovers above ${BOARD_FINAL_WARNING}.`;
        } else if (nextWarning === 'warning') {
            body = `Warning: confidence is ${Math.round(c)}. Transfer fees are capped and upgrades frozen until it recovers to ${BOARD_WARNING}.`;
        } else {
            body = "The board's confidence has recovered. Spending limits are lifted.";
        }
        nextWorld = {
            ...nextWorld,
            board: { ...nextWorld.board!, warning: nextWarning }
        };
        nextWorld = pushBoardInbox(nextWorld, week, season, 'Board', body);
    }
    return nextWorld;
}

/** Runs board review logic for weeks 12, 24, and 34. */
export function processBoardWeek(
    club: Club,
    world: World,
    schedule: ScheduleWeek[],
    week: number,
    season: number
): World {
    let nextWorld = ensureBoard(club, world, season);
    if (!BOARD_REVIEW_WEEKS.includes(week)) {
        return nextWorld;
    }

    const finalReview = week === BOARD_REVIEW_WEEKS[BOARD_REVIEW_WEEKS.length - 1];
    const objectives = nextWorld.board?.objectives || [];
    let delta = 0;
    const lines: string[] = [];
    const states: BoardReviewObjectiveState[] = [];

    for (const o of objectives) {
        const { met, onTrack, progress } = objectiveState(club, nextWorld, schedule, week, season, o, finalReview);
        const d = finalReview
            ? met
                ? BOARD_FINAL_MET
                : BOARD_FINAL_MISSED
            : onTrack
                ? BOARD_MID_ON_TRACK
                : BOARD_MID_BEHIND;
        delta += d;
        const verdict = finalReview ? (met ? 'met' : 'missed') : onTrack ? 'on track' : 'behind';
        lines.push(`${o.label}: ${verdict} (${progress})`);
        states.push({ id: o.id, verdict, progress });
    }

    const before = getConfidence(nextWorld);
    nextWorld = withConfidence(nextWorld, before + delta);
    const after = getConfidence(nextWorld);

    const review = {
        season,
        week,
        change: after - before,
        confidence: after,
        objectives: states
    };
    const reviews = [...(nextWorld.board?.reviews || []), review].slice(-9);
    nextWorld = {
        ...nextWorld,
        board: { ...nextWorld.board!, reviews }
    };

    const title = finalReview ? 'Board: season review' : 'Board review';
    nextWorld = pushBoardInbox(
        nextWorld,
        week,
        season,
        title,
        `Confidence ${Math.round(before)} -> ${Math.round(after)}. ${lines.join(' ')}`
    );
    return applyBoardWarnings(club, nextWorld, week, season);
}

/** After season rollover: judges multi-year objective if met or expired, then refreshes the board. */
export function processBoardNewSeason(club: Club, world: World, season: number): World {
    let nextWorld = world;
    const multi = nextWorld.board?.multi;
    if (multi) {
        const met =
            multi.id === 'promotion'
                ? (nextWorld.playerTier ?? 2) < multi.startTier
                : Boolean(nextWorld.continental);
        const finishedSeason = season - 1;
        const expired = finishedSeason >= multi.deadlineSeason;
        if (met || expired) {
            const change = met ? BOARD_MULTI_MET : BOARD_MULTI_MISSED;
            nextWorld = withConfidence(nextWorld, getConfidence(nextWorld) + change);
            nextWorld = pushBoardInbox(
                nextWorld,
                1,
                season,
                'Board: long-term objective',
                `${multi.label}: ${met ? 'achieved' : 'missed'}. Confidence ${met ? 'rises' : 'falls'}.`
            );
            nextWorld = {
                ...nextWorld,
                board: { ...nextWorld.board!, multi: multiObjective(nextWorld, season) }
            };
        }
    }
    nextWorld = ensureBoard(club, nextWorld, season);
    return applyBoardWarnings(club, nextWorld, 1, season);
}

/** A cup tie's result moves board confidence. */
export function applyBoardCupResult(world: World, won: boolean): World {
    const before = getConfidence(world);
    return withConfidence(world, before + (won ? BOARD_CUP_WIN : BOARD_CUP_LOSS));
}

/** Why the board (or financial regulations) would refuse this spending now, or `null` if allowed. */
export function spendingBlockReason(
    club: Club,
    world: World,
    kind: 'transfer' | 'upgrade' | string,
    amount: number,
    financeBlockReason: string | null = null
): string | null {
    if (financeBlockReason) return financeBlockReason;
    const c = getConfidence(world);
    if (c >= BOARD_WARNING) return null;
    if (kind === 'upgrade') {
        return `The board has frozen upgrades until its confidence recovers to ${BOARD_WARNING} (now ${Math.round(c)}).`;
    }
    if (amount <= 0) return null;
    if (c < BOARD_FINAL_WARNING) {
        return `The board allows no transfer fees until its confidence recovers above ${BOARD_FINAL_WARNING} (now ${Math.round(c)}).`;
    }
    const cap = Math.max(0, (club.balance ?? 0) * BOARD_RESTRICTED_FEE_SHARE);
    if (amount > cap) {
        return `With confidence at ${Math.round(c)}, the board caps a transfer fee at ${money(cap)}.`;
    }
    return null;
}
