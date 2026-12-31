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
    const clubName = club.name;
    const defaultLeagueName = club.leagueName || 'League';

    if (schedule) {
        for (let wi = 0; wi < schedule.length; wi++) {
            const week = schedule[wi];
            const matches = week.matches;
            if (!matches) continue;
            const w = week.week;
            const leagueName = week.leagueName || defaultLeagueName;
            for (let mi = 0; mi < matches.length; mi++) {
                const m = matches[mi];
                const hId = m.homeClubId;
                const home = hId === clubId || (!hId && m.home === clubName);
                const aId = m.awayClubId;
                const away = !home && (aId === clubId || (!aId && m.away === clubName));
                if (!home && !away) continue;
                out.push({
                    key: `league-${w}`,
                    competition: 'league',
                    name: leagueName,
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
    }

    const cups = world.cups;
    if (cups) {
        for (const cupId in cups) {
            const cup = cups[cupId];
            if (!cup || cup.winner || !cup.playerAlive) continue;
            const round = Number(cup.roundIndex ?? 0);
            const weeks = (CUPS as Record<string, { weeks?: number[] }>)[cupId]?.weeks || [];
            const week = weeks[round];
            if (week === undefined) continue;
            const tie = playerCupTie(cup, clubName, clubId);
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
    }

    const campaign = world.continental;
    if (campaign && Array.isArray(campaign.fixtures)) {
        const fixtures = campaign.fixtures;
        for (let i = 0; i < fixtures.length; i++) {
            out.push({
                ...fixtures[i],
                key: `continental-${i}`,
                competition: 'continental',
                name: campaign.name,
                index: i,
                day: CONTINENTAL_DAY
            });
        }
    }

    return out;
}

function rests(list: CalendarFixture[], skipIdx: number, absTargetDay: number): boolean {
    for (let i = 0; i < list.length; i++) {
        if (i === skipIdx) continue;
        const d = (list[i].week - 1) * 7 + (list[i].day - 1);
        const diff = d - absTargetDay;
        if (diff >= -MIN_REST_DAYS && diff <= MIN_REST_DAYS) return false;
    }
    return true;
}

/**
 * Moves fixtures until every two matches of the club are at least MIN_REST_DAYS apart:
 * the later fixture first (league Sat <-> Sun, cup tie to fallback days), else the earlier one.
 */
export function resolveRest(list: CalendarFixture[]): void {
    const n = list.length;
    if (n < 2) return;
    // Fast path: if already sorted and all adjacent gaps exceed MIN_REST_DAYS, nothing to do.
    let sortedAndClear = true;
    let prevDay = (list[0].week - 1) * 7 + (list[0].day - 1);
    for (let i = 1; i < n; i++) {
        const d = (list[i].week - 1) * 7 + (list[i].day - 1);
        if (d < prevDay || d - prevDay <= MIN_REST_DAYS) {
            sortedAndClear = false;
            break;
        }
        prevDay = d;
    }
    if (sortedAndClear) return;
    const order = new Array<number>(n);
    for (let pass = 0; pass < 3; pass++) {
        let changed = false;
        for (let i = 0; i < n; i++) order[i] = i;
        order.sort((a, b) => dayOf(list[a]) - dayOf(list[b]));
        for (let idx = 0; idx + 1 < n; idx++) {
            const a = order[idx];
            const b = order[idx + 1];
            if (dayOf(list[b]) - dayOf(list[a]) > MIN_REST_DAYS) continue;
            for (let m = 0; m < 2; m++) {
                const moving = m === 0 ? b : a;
                const item = list[moving];
                if (item.played || item.competition === 'continental') continue;
                const week = item.week;
                const baseDay = (week - 1) * 7 - 1;
                const cands = item.competition === 'league' ? LEAGUE_DAYS : [CUP_DAY, ...CUP_FALLBACK_DAYS];
                let free = -1;
                for (let ci = 0; ci < cands.length; ci++) {
                    const d = cands[ci];
                    if (rests(list, moving, baseDay + d)) {
                        free = d;
                        break;
                    }
                }
                if (free !== -1) {
                    list[moving] = { ...item, day: free };
                    changed = true;
                    break;
                }
            }
        }
        if (!changed) break;
    }
}

export function clashes(list: CalendarFixture[]): Array<[string, string]> {
    const n = list.length;
    if (n < 2) return [];
    let isSorted = true;
    let prev = dayOf(list[0]);
    for (let i = 1; i < n; i++) {
        const d = dayOf(list[i]);
        if (d < prev) { isSorted = false; break; }
        prev = d;
    }
    const order = isSorted ? list : [...list].sort((a, b) => dayOf(a) - dayOf(b));
    const pairs: Array<[string, string]> = [];
    for (let i = 0; i + 1 < n; i++) {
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
    if (clashes(raw).length === 0) {
        return { world: nextWorld, schedule: nextSchedule };
    }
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

export function recoverClubDaily(club: Club, inPlace = false): Club {
    const healthyMedical = weeklyFitnessRecovery(club, false) / MEDICAL_RECOVERY_DAYS;
    const injuredMedical = weeklyFitnessRecovery(club, true) / MEDICAL_RECOVERY_DAYS;
    const recoverList = (list: Club['squad']) => {
        if (!list || list.length === 0) return list || [];
        let out: Club['squad'] | null = null;
        for (let i = 0; i < list.length; i++) {
            const p = list[i];
            const injured = Boolean(p.injury && p.injury.weeksOut > 0);
            const medical = injured ? injuredMedical : healthyMedical;
            const base = injured ? DAILY_FITNESS_RECOVERY_INJURED : DAILY_FITNESS_RECOVERY;
            const fitness = p.fitness ?? 100;
            const raw = fitness + base + medical;
            const next = raw <= 20 ? 20 : raw >= 100 ? 100 : Math.round(raw * 10) / 10;
            if (next !== p.fitness) {
                if (inPlace) {
                    p.fitness = next;
                } else {
                    if (!out) out = list.slice();
                    out[i] = { ...p, fitness: next };
                }
            }
        }
        return out || list;
    };

    const nextSquad = recoverList(club.squad);
    const nextAcademy = recoverList(club.academy);
    if (inPlace || (nextSquad === club.squad && nextAcademy === club.academy)) return club;
    return {
        ...club,
        squad: nextSquad,
        academy: nextAcademy
    };
}

export { CONTINENTAL_WIN_PRIZE_SHARE };
