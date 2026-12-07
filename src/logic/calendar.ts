import type {
    CalendarFixture,
    Club,
    ContinentalCampaign,
    ContinentalFixture,
    ScheduleWeek,
    World
} from '../types/game';
import {
    CONTINENTAL_CLUBS,
    CONTINENTAL_DAY,
    CONTINENTAL_GROUP_STRENGTH,
    CONTINENTAL_GROUP_WEEKS,
    CONTINENTAL_KNOCKOUT_ROUNDS,
    CONTINENTAL_KNOCKOUT_STRENGTH,
    CONTINENTAL_KNOCKOUT_WEEKS,
    CONTINENTAL_WIN_PRIZE_SHARE,
    CUP_DAY,
    CUP_FALLBACK_DAYS,
    DAILY_FITNESS_RECOVERY,
    DAILY_FITNESS_RECOVERY_INJURED,
    LEAGUE_DAYS,
    MEDICAL_RECOVERY_DAYS,
    MIN_REST_DAYS
} from './rules';
import { CUPS } from './constants';
import { weeklyFitnessRecovery } from './clubSystems';
import { playerCupTie } from './league';
import { isPlayerFixtureTeam } from './saveCompatibility';
import { pick, randInt } from './rng';

export function absDay(week: number, day: number): number {
    return (week - 1) * 7 + (day - 1);
}

function dayOf(f: CalendarFixture): number {
    return absDay(f.week, f.day);
}

function candidateDays(f: CalendarFixture): number[] {
    if (f.played) return [];
    if (f.competition === 'league') return [...LEAGUE_DAYS];
    if (f.competition === 'continental') return [];
    return [CUP_DAY, ...CUP_FALLBACK_DAYS];
}

export function rawFixtures(club: Club, world: World, schedule: ScheduleWeek[]): CalendarFixture[] {
    const out: CalendarFixture[] = [];
    const clubId = club.id || 'player-club';

    for (const week of schedule || []) {
        const w = week.week;
        for (const m of week.matches || []) {
            const home = isPlayerFixtureTeam(m, 'home', club);
            const away = isPlayerFixtureTeam(m, 'away', club);
            if (!home && !away) continue;
            out.push({
                key: `league-${w}`,
                competition: 'league',
                name: week.leagueName || club.leagueName || 'League',
                week: w,
                day: m.matchDay ?? LEAGUE_DAYS[0],
                opponent: home ? m.away : m.home,
                home,
                played: Boolean(m.played),
                homeGoals: m.homeGoals,
                awayGoals: m.awayGoals
            });
        }
    }

    const cups = world.cups || {};
    for (const [cupId, cup] of Object.entries(cups)) {
        if (!cup || cup.winner || !cup.playerAlive) continue;
        const round = Number(cup.roundIndex ?? 0);
        const weeks = (CUPS as Record<string, { weeks?: number[] }>)[cupId]?.weeks || [];
        const week = weeks[round];
        if (week === undefined) continue;
        const tie = playerCupTie(cup, club.name, clubId);
        if (!tie) continue;
        const key = `${cupId}-${round}`;
        const dayOverride = world.cupDays?.[key];
        out.push({
            key,
            competition: cupId,
            cupId,
            name: String(cup.name || cupId),
            roundIndex: round,
            roundName: String(tie.roundName || ''),
            week,
            day: typeof dayOverride === 'number' && dayOverride > 0 ? dayOverride : CUP_DAY,
            opponent: String(tie.opponent || ''),
            home: Boolean(tie.home),
            played: false
        });
    }

    const campaign = world.continental;
    if (campaign && Array.isArray(campaign.fixtures)) {
        campaign.fixtures.forEach((f, i) => {
            out.push({
                ...f,
                key: `continental-${i}`,
                competition: 'continental',
                name: campaign.name,
                index: i,
                day: CONTINENTAL_DAY
            });
        });
    }

    return out;
}

function rests(list: CalendarFixture[], skipIdx: number, absTargetDay: number): boolean {
    return list.every((f, i) => i === skipIdx || Math.abs(dayOf(f) - absTargetDay) > MIN_REST_DAYS);
}

/**
 * Moves fixtures until every two matches of the club are at least MIN_REST_DAYS apart:
 * the later fixture first (league Sat <-> Sun, cup tie to fallback days), else the earlier one.
 */
export function resolveRest(list: CalendarFixture[]): void {
    for (let pass = 0; pass < 3; pass++) {
        let changed = false;
        const order = list.map((_, i) => i).sort((a, b) => dayOf(list[a]) - dayOf(list[b]));
        for (let idx = 0; idx + 1 < order.length; idx++) {
            const a = order[idx];
            const b = order[idx + 1];
            if (dayOf(list[b]) - dayOf(list[a]) > MIN_REST_DAYS) continue;
            for (const moving of [b, a]) {
                const week = list[moving].week;
                const free = candidateDays(list[moving]).find(d => rests(list, moving, absDay(week, d)));
                if (free !== undefined) {
                    list[moving] = { ...list[moving], day: free };
                    changed = true;
                    break;
                }
            }
        }
        if (!changed) break;
    }
}

export function clashes(list: CalendarFixture[]): Array<[string, string]> {
    const order = [...list].sort((a, b) => dayOf(a) - dayOf(b));
    const pairs: Array<[string, string]> = [];
    for (let i = 0; i + 1 < order.length; i++) {
        if (dayOf(order[i + 1]) - dayOf(order[i]) <= MIN_REST_DAYS) {
            pairs.push([order[i].key, order[i + 1].key]);
        }
    }
    return pairs;
}

function drawOpponent(
    campaign: ContinentalCampaign,
    strengthRange: readonly [number, number]
): { opponent: string; strength: number } {
    const met = new Set((campaign.fixtures || []).map(f => f.opponent));
    const available = CONTINENTAL_CLUBS.filter(c => !met.has(c));
    const pool = available.length > 0 ? available : [...CONTINENTAL_CLUBS];
    const opponent = pick(pool) || 'Porto Azul';
    const strength = randInt(strengthRange[0], strengthRange[1]);
    return { opponent, strength };
}

export function ensureContinentalFixtures(world: World): World {
    const campaign = world.continental;
    if (!campaign || campaign.eliminated || campaign.winner) return world;
    const fixtures: ContinentalFixture[] = [...(campaign.fixtures || [])];
    if (fixtures.some(f => !f.played)) return world;

    let updatedCampaign: ContinentalCampaign = { ...campaign, fixtures };
    if (updatedCampaign.stage === 'group') {
        const done = (updatedCampaign.groupResults || []).length;
        for (let k = done; k < CONTINENTAL_GROUP_WEEKS.length; k++) {
            const { opponent, strength } = drawOpponent(updatedCampaign, CONTINENTAL_GROUP_STRENGTH);
            fixtures.push({
                stage: 'group',
                week: CONTINENTAL_GROUP_WEEKS[k],
                opponent,
                strength,
                home: k % 2 === 0,
                played: false,
                roundName: `Group game ${k + 1}`
            });
            updatedCampaign = { ...updatedCampaign, fixtures };
        }
    } else if (updatedCampaign.stage === 'knockout') {
        const k = (updatedCampaign.knockoutResults || []).length;
        if (k < CONTINENTAL_KNOCKOUT_WEEKS.length) {
            const { opponent, strength } = drawOpponent(updatedCampaign, CONTINENTAL_KNOCKOUT_STRENGTH);
            fixtures.push({
                stage: 'knockout',
                week: CONTINENTAL_KNOCKOUT_WEEKS[k],
                opponent,
                strength,
                home: k % 2 === 1,
                played: false,
                roundName: CONTINENTAL_KNOCKOUT_ROUNDS[k]
            });
        }
    }
    return {
        ...world,
        continental: { ...updatedCampaign, fixtures }
    };
}

export function getPlayerFixtures(club: Club, world: World, schedule: ScheduleWeek[]): CalendarFixture[] {
    const list = rawFixtures(club, world, schedule);
    resolveRest(list);
    list.sort((a, b) => dayOf(a) - dayOf(b));
    return list;
}

export function syncCalendarState(
    club: Club,
    world: World,
    schedule: ScheduleWeek[]
): { world: World; schedule: ScheduleWeek[] } {
    let nextWorld = ensureContinentalFixtures(world);
    let nextSchedule = schedule;
    const raw = rawFixtures(club, nextWorld, nextSchedule);
    const resolved = raw.map(item => ({ ...item }));
    resolveRest(resolved);

    for (let i = 0; i < raw.length; i++) {
        const before = raw[i];
        const after = resolved[i];
        if (before.day === after.day) continue;
        if (after.competition === 'league') {
            nextSchedule = nextSchedule.map(w => {
                if (w.week !== after.week) return w;
                return {
                    ...w,
                    matches: (w.matches || []).map(m => {
                        const ours = isPlayerFixtureTeam(m, 'home', club) || isPlayerFixtureTeam(m, 'away', club);
                        return ours ? { ...m, matchDay: after.day } : m;
                    })
                };
            });
        } else if (after.competition !== 'continental') {
            nextWorld = {
                ...nextWorld,
                cupDays: {
                    ...(nextWorld.cupDays || {}),
                    [after.key]: after.day
                }
            };
        }
    }

    return { world: nextWorld, schedule: nextSchedule };
}

export function recoverClubDaily(club: Club): Club {
    const recoverList = (list: Club['squad']) =>
        (list || []).map(p => {
            const injured = Boolean(p.injury && p.injury.weeksOut > 0);
            const medical = weeklyFitnessRecovery(club, injured) / MEDICAL_RECOVERY_DAYS;
            const base = injured ? DAILY_FITNESS_RECOVERY_INJURED : DAILY_FITNESS_RECOVERY;
            const fitness = p.fitness ?? 100;
            const next = Math.max(20, Math.min(100, fitness + base + medical));
            return { ...p, fitness: Math.round(next * 10) / 10 };
        });

    return {
        ...club,
        squad: recoverList(club.squad),
        academy: recoverList(club.academy)
    };
}

export { CONTINENTAL_WIN_PRIZE_SHARE };
