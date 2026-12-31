import { MatchEngine, cardSuspension, type MatchCard, type MatchInjury, type MatchResult } from './match';
import { isDefender, isGoalkeeper } from './player';
import {
    clubStrength, teamsForTier, tableFromSchedule, sortTable,
    simulateCupRound, cupRoundThisWeek, playerCupTie, type CupState, type CupTieInfo
} from './league';
import { boardConfidenceDelta } from './economy';
import { applyTableDeduction, matchConfidenceDelta } from './board';
import { makeInboxItem } from './events';
import { isPlayerFixtureTeam } from './saveCompatibility';
import type { Club, MatchPrepCup, MatchPrepLeague, Player, ScheduleMatch, ScheduleWeek, World } from '../types/game';

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

export interface MatchResultSummary {
    homeGoals?: number;
    awayGoals?: number;
    result: string;
    playedPlayers: Array<number | string>;
    scorers: Array<number | string>;
    assists: Array<number | string>;
    cards: Array<Pick<MatchCard, 'playerId' | 'card'> & Partial<MatchCard>>;
    injuries: Array<MatchInjury>;
    ratings: Record<string | number, number>;
    fitness?: Record<string | number, number>;
    homeCleanSheet?: boolean;
    awayCleanSheet?: boolean;
}

export interface SquadStatsLike {
    appearances: number;
    goals: number;
    assists?: number;
    cleanSheets?: number;
    yellowCards?: number;
    redCards?: number;
    avgRating: number;
    ratingSum?: number;
}

export interface SquadPlayerLike extends Partial<Omit<Player, 'stats'>> {
    id: number | string;
    position: string;
    form: number;
    stats: SquadStatsLike;
}

// Applies a finished match result to the player's squad: appearances, goals,
// assists, ratings, clean sheets, cards, injuries, fitness, form, and morale.
// Shared by both the league and cup flows so they stay in lock-step.
export function applyResultToSquad<T extends SquadPlayerLike>(
    squad: T[],
    result: MatchResultSummary,
    isPlayerHome: boolean,
    inPlace = false
): T[] {
    const isWinner = (isPlayerHome && result.result === 'H') || (!isPlayerHome && result.result === 'A');
    const isDraw = result.result === 'D';
    const ourCleanSheet = isPlayerHome ? result.homeCleanSheet : result.awayCleanSheet;

    const playedSet = new Set<number | string>(result.playedPlayers);
    const goalCounts = new Map<number | string, number>();
    for (let i = 0; i < result.scorers.length; i++) {
        const id = result.scorers[i];
        goalCounts.set(id, (goalCounts.get(id) || 0) + 1);
    }
    const assistCounts = new Map<number | string, number>();
    for (let i = 0; i < result.assists.length; i++) {
        const id = result.assists[i];
        assistCounts.set(id, (assistCounts.get(id) || 0) + 1);
    }
    const yellowCounts = new Map<number | string, number>();
    const redCounts = new Map<number | string, number>();
    for (let i = 0; i < result.cards.length; i++) {
        const c = result.cards[i];
        if (c.card === 'yellow') yellowCounts.set(c.playerId, (yellowCounts.get(c.playerId) || 0) + 1);
        else if (c.card === 'red') redCounts.set(c.playerId, (redCounts.get(c.playerId) || 0) + 1);
    }
    const injuryMap = new Map<number | string, { type: string; weeksOut: number }>();
    for (let i = 0; i < result.injuries.length; i++) {
        const inj = result.injuries[i];
        if (!injuryMap.has(inj.playerId)) injuryMap.set(inj.playerId, inj);
    }

    const formDelta = isWinner ? 5 : isDraw ? 1 : -3;
    const moraleDelta = isWinner ? 3 : isDraw ? 0 : -3;
    const out = inPlace ? squad : new Array<T>(squad.length);
    for (let i = 0; i < squad.length; i++) {
        const p = squad[i];
        if (!playedSet.has(p.id)) {
            if (!inPlace) out[i] = p;
            continue;
        }
        const goalsInMatch = goalCounts.get(p.id) || 0;
        const assistsInMatch = assistCounts.get(p.id) || 0;
        const yellowsThisMatch = yellowCounts.get(p.id) || 0;
        const redsThisMatch = redCounts.get(p.id) || 0;
        const injuryForPlayer = injuryMap.get(p.id);
        const rating = result.ratings[p.id] || 6;
        const apps = p.stats.appearances;
        const ratingSum = (p.stats.ratingSum ?? (p.stats.avgRating || 0) * apps) + rating;
        const newAvg = Math.round(ratingSum / (apps + 1) * 10) / 10;
        const redCard = redsThisMatch > 0;
        // Prefer the live engine's minutes-based end-of-match fitness; fall back
        // to a flat drain for results without per-player fitness (legacy paths).
        const endFitness = result.fitness?.[p.id];
        const fitness = endFitness != null
            ? clamp(Math.round(endFitness), 10, 100)
            : Math.max(20, (p.fitness ?? 100) - 12);
        // Suspension: red card and/or season yellow-card accumulation.
        const ban = cardSuspension({
            redCards: redsThisMatch,
            yellowCards: yellowsThisMatch,
            priorSeasonYellows: p.stats.yellowCards || 0
        });
        const cleanSheetAdd = (ourCleanSheet && (isGoalkeeper(p.position) || isDefender(p.position))) ? 1 : 0;
        if (inPlace) {
            p.form = clamp(p.form + formDelta, 1, 100);
            p.morale = clamp((p.morale ?? 75) + moraleDelta, 5, 100);
            p.fitness = fitness;
            if (ban > 0) p.suspension = ban;
            if (injuryForPlayer) p.injury = { type: injuryForPlayer.type, weeksOut: injuryForPlayer.weeksOut };
            const s = p.stats;
            s.appearances = apps + 1;
            s.goals += goalsInMatch;
            s.assists = (s.assists || 0) + assistsInMatch;
            s.cleanSheets = (s.cleanSheets || 0) + cleanSheetAdd;
            s.yellowCards = (s.yellowCards || 0) + yellowsThisMatch;
            s.redCards = (s.redCards || 0) + (redCard ? 1 : 0);
            s.ratingSum = ratingSum;
            s.avgRating = newAvg;
        } else {
            out[i] = {
                ...p,
                form: clamp(p.form + formDelta, 1, 100),
                morale: clamp((p.morale ?? 75) + moraleDelta, 5, 100),
                fitness,
                suspension: ban > 0 ? ban : p.suspension,
                injury: injuryForPlayer ? { type: injuryForPlayer.type, weeksOut: injuryForPlayer.weeksOut } : p.injury,
                stats: {
                    ...p.stats,
                    appearances: apps + 1,
                    goals: p.stats.goals + goalsInMatch,
                    assists: (p.stats.assists || 0) + assistsInMatch,
                    cleanSheets: (p.stats.cleanSheets || 0) + cleanSheetAdd,
                    yellowCards: (p.stats.yellowCards || 0) + yellowsThisMatch,
                    redCards: (p.stats.redCards || 0) + (redCard ? 1 : 0),
                    ratingSum,
                    avgRating: newAvg
                }
            };
        }
    }
    return out;
}

// Applies a finished league result and simulates the rest of that round using
// persistent AI strengths. Returns a fresh { club, world, schedule } derived
// only from the passed-in state, plus the display bits App needs. Pure: no
// React state is touched, so the caller can advance the week from this result.
export function applyLeagueResult({ club, world, schedule, week, result, prep, inPlace = false }: {
    club: Club;
    world: World;
    schedule: ScheduleWeek[];
    week: number;
    result: MatchResult;
    prep: { ok: true } & Pick<MatchPrepLeague, 'playerMatch' | 'currentWeekSchedule' | 'isPlayerHome'> & Partial<Pick<MatchPrepLeague, 'homeTeam' | 'awayTeam'>>;
    inPlace?: boolean;
}): {
    ok: true;
    club: Club;
    world: World;
    schedule: ScheduleWeek[];
    playerMatch: ScheduleMatch;
    isPlayerHome: boolean;
    position: number;
} {
    const playerMatch = prep.playerMatch;
    const currentWeekSchedule = prep.currentWeekSchedule;
    const isPlayerHome = prep.isPlayerHome;

    const strengthMap = new Map<string, number>();
    const aiClubs = world.aiClubs;
    for (let i = 0; i < aiClubs.length; i++) strengthMap.set(aiClubs[i].name, aiClubs[i].strength);
    const simulatedMatches = currentWeekSchedule.matches.map(m => {
        if (isPlayerFixtureTeam(m, 'home', club) || isPlayerFixtureTeam(m, 'away', club)) {
            return { ...m, played: true, homeGoals: result.homeGoals, awayGoals: result.awayGoals };
        }
        const quick = MatchEngine.quickSimulate(
            strengthMap.get(m.home) ?? 60,
            strengthMap.get(m.away) ?? 60
        );
        return { ...m, played: true, homeGoals: quick.homeGoals, awayGoals: quick.awayGoals };
    });
    let nextSchedule: ScheduleWeek[];
    if (inPlace) {
        for (let i = 0; i < schedule.length; i++) {
            if (schedule[i].week === week) { schedule[i].matches = simulatedMatches; break; }
        }
        nextSchedule = schedule;
    } else {
        nextSchedule = schedule.map(w =>
            w.week === week ? { ...w, matches: simulatedMatches } : w
        );
    }

    const isWinner = (isPlayerHome && result.result === 'H') || (!isPlayerHome && result.result === 'A');
    const isDraw = result.result === 'D';

    const nextSquad = applyResultToSquad(club.squad, result, isPlayerHome, inPlace);
    const nextRep = clamp(club.reputation + (isWinner ? 1 : isDraw ? 0 : -1), 1, 100);
    const nextClub: Club = inPlace
        ? ((club.squad = nextSquad), (club.reputation = nextRep), club)
        : { ...club, squad: nextSquad, reputation: nextRep };

    // Board confidence responds to the result and the resulting league position.
    const teams = teamsForTier(world.aiClubs, world.playerTier, club.name, world.playerTier);
    const table = applyTableDeduction(sortTable(tableFromSchedule(nextSchedule, teams)), world, club.name, world.board?.season ?? 1);
    const position = Math.max(1, table.findIndex(r => r.name === club.name) + 1);
    const letter = isWinner ? 'W' : isDraw ? 'D' : 'L';
    const opponent = (isPlayerHome ? prep.awayTeam : prep.homeTeam) as { strength?: number; squad?: Player[] } | null | undefined;
    const confidenceDelta = world.board?.objectives
        ? matchConfidenceDelta(world, nextClub, opponent, letter, position)
        : boardConfidenceDelta(letter, position, world.playerTier);
    const nextConf = clamp((world.boardConfidence ?? 60) + confidenceDelta, 0, 100);
    const nextWorld: World = inPlace
        ? ((world.boardConfidence = nextConf), world)
        : { ...world, boardConfidence: nextConf };

    return { ok: true, club: nextClub, world: nextWorld, schedule: nextSchedule, playerMatch, isPlayerHome, position };
}

// Applies a finished cup tie: cup progression, prize money, prestige, trophies,
// inbox, and squad stats. Returns a fresh { club, world } derived only from the
// passed-in state, plus display bits. Pure: no React state is touched.
export function applyCupResult({ club, world, week, season, result, prep, inPlace = false }: {
    club: Club;
    world: World;
    week: number;
    season: number;
    result: MatchResult;
    prep: { ok: true } & Pick<MatchPrepCup, 'cupMatch' | 'isPlayerHome'>;
    inPlace?: boolean;
}): {
    ok: false;
    message: string;
} | {
    ok: true;
    club: Club;
    world: World;
    outcome: ReturnType<typeof simulateCupRound>;
    isWinner: boolean;
    isPlayerHome: boolean;
    cupMatch: CupTieInfo;
    opponentName: string;
} {
    const cupMatch = prep.cupMatch as unknown as CupTieInfo;
    const isPlayerHome = Boolean(prep.isPlayerHome);
    const cup = world.cups?.[cupMatch.cupId] as CupState | null | undefined;
    if (!cup || cup.winner) {
        return { ok: false, message: 'This cup tie is no longer available.' };
    }
    const opponentName = cupMatch.opponent;
    const outcome = simulateCupRound(cup, world, club, null, () => result);
    if (!outcome.playerTie) {
        return { ok: false, message: 'Could not play this cup tie.' };
    }
    const isWinner = outcome.playerTie.won;
    const wonTrophy = outcome.cup.winner === club.name;

    const nextSquad = applyResultToSquad(club.squad, result, isPlayerHome, inPlace);
    const nextClub: Club = inPlace
        ? (
            (club.squad = nextSquad),
            (club.balance += outcome.prize),
            (club.prestige = wonTrophy ? Math.min(100, (club.prestige || 0) + 4) : club.prestige),
            (club.reputation = clamp(club.reputation + (isWinner ? 1 : -1), 1, 100)),
            club
        )
        : {
            ...club,
            squad: nextSquad,
            balance: club.balance + outcome.prize,
            prestige: wonTrophy ? Math.min(100, (club.prestige || 0) + 4) : club.prestige,
            reputation: clamp(club.reputation + (isWinner ? 1 : -1), 1, 100)
        };

    const text = `${outcome.roundName}: ${outcome.playerTie.home ? club.name : opponentName} ${outcome.playerTie.score} ${outcome.playerTie.home ? opponentName : club.name}${outcome.playerTie.penalties ? ' (pens)' : ''} - ${isWinner ? 'THROUGH!' : 'eliminated'}${isWinner && outcome.prize ? ` (+$${outcome.prize.toLocaleString()})` : ''}`;
    const legacyTrophies = (world.legacy?.trophies as Array<Record<string, unknown>> | undefined) || [];
    const nextWorld: World = {
        ...world,
        cups: { ...world.cups, [cupMatch.cupId]: outcome.cup },
        legacy: wonTrophy
            ? { ...world.legacy, trophies: [...legacyTrophies, { name: outcome.cup.name, season }] }
            : world.legacy,
        inbox: [
            makeInboxItem(week, season, 'result', outcome.cup.name, text),
            ...(wonTrophy ? [makeInboxItem(week, season, 'award', `🏆 ${outcome.cup.name} WINNERS!`, `You lifted the ${outcome.cup.name}! Prestige +4.`)] : []),
            ...(world.inbox || [])
        ].slice(0, 120)
    };

    return { ok: true, club: nextClub, world: nextWorld, outcome, isWinner, isPlayerHome, cupMatch, opponentName };
}

interface DueFixture {
    competition: string | null;
    opponent: string;
    matchDay: number;
    isCup: boolean;
    played: boolean;
}

// The senior fixture the player must play this week, mirroring prepareMatch's
// cup-over-league priority: a cup tie replaces the league fixture on cup weeks.
// Returns null when there is no such fixture (none scheduled, or the priority
// fixture is not a cup tie the player is in).
function seniorFixtureForWeek({ schedule, world, club, week }: {
    schedule: ScheduleWeek[];
    world: World;
    club: Club;
    week: number;
}): DueFixture | null {
    const dueCup = cupRoundThisWeek(week)
        .map(({ cupId, roundIndex }) => {
            const cup = world.cups?.[cupId] as CupState | null | undefined;
            if (!cup || cup.roundIndex !== roundIndex) return null;
            const tie = playerCupTie(cup, club.name, club.id);
            return tie ? { competition: cup.name, opponent: tie.opponent, matchDay: tie.matchDay, isCup: true, played: false } : null;
        })
        .find((x): x is { competition: string; opponent: string; matchDay: number; isCup: boolean; played: boolean } => x !== null);
    if (dueCup) return dueCup;

    const weekSchedule = schedule.find(m => m.week === week);
    const match = weekSchedule?.matches?.find(m => isPlayerFixtureTeam(m, 'home', club) || isPlayerFixtureTeam(m, 'away', club));
    if (!match) return null;
    return {
        competition: null,
        opponent: isPlayerFixtureTeam(match, 'home', club) ? match.away : match.home,
        matchDay: match.matchDay,
        isCup: false,
        played: Boolean(match.played)
    };
}

// Returns the player's senior fixture for this week when it is due (its match
// day has arrived) but still unplayed, otherwise null. Used to block advancing
// the day/week/season past a fixture that would otherwise be silently orphaned.
export function getDueUnplayedFixture({ schedule, world, club, week, day }: {
    schedule: ScheduleWeek[];
    world: World;
    club: Club;
    week: number;
    day: number;
}): DueFixture | null {
    const fixture = seniorFixtureForWeek({ schedule, world, club, week });
    if (!fixture || fixture.played) return null;
    return fixture.matchDay <= day ? fixture : null;
}
