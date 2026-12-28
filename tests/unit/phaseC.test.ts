import { describe, expect, it } from 'vitest';
import { absDay, clashes, resolveRest } from '../../src/logic/calendar';
import { processWeeklyTick } from '../../src/logic/engine';
import { createContinentalCampaign } from '../../src/logic/league';
import { MatchEngine } from '../../src/logic/match';
import { applyResultToSquad } from '../../src/logic/matchFlow';
import { generateRandomPlayer } from '../../src/logic/player';
import { Session } from '../../src/logic/session';
import type { CalendarFixture, ContinentalCampaign, Player } from '../../src/types/game';

function newSave(seed: number): Session {
    return Session.createNew({ clubName: 'Calendar City', gameMode: 'dynasty', seed });
}

function withCampaign(s: Session, id: string): void {
    const campaign = createContinentalCampaign(id) as ContinentalCampaign;
    s.world = { ...s.world, continental: campaign };
    s.syncCalendar();
}

function overdue(s: Session): CalendarFixture[] {
    const now = absDay(s.week, s.day);
    return s.playerFixtures().filter(f => !f.played && absDay(f.week, f.day) < now);
}

describe('Phase C: competition calendar, continental fixtures, and daily fitness', () => {
    it('50 seeded 2-season runs have zero clashes or unplayed fixtures', () => {
        let continental = 0;
        for (let seed = 1; seed <= 50; seed++) {
            const s = newSave(seed);
            if (seed % 2 === 0) withCampaign(s, 'champions');
            const target = s.season + 2;
            while (s.season < target) {
                const fixtures = s.playerFixtures();
                expect(clashes(fixtures), `seed ${seed} s${s.season} w${s.week}`).toEqual([]);
                expect(overdue(s), `seed ${seed} overdue`).toEqual([]);
                if (s.week === 34 && s.day === 7) {
                    while (s.dueFixture()) {
                        expect(s.playInstant().ok).toBe(true);
                    }
                    expect(s.playerFixtures().every(f => f.played)).toBe(true);
                }
                const due = s.dueFixture();
                if (due?.competition === 'continental') continental += 1;
                s.advanceDay();
                if (seed % 2 === 0 && s.week === 1 && s.day === 1 && !s.world.continental) {
                    withCampaign(s, 'europa');
                }
            }
        }
        expect(continental).toBeGreaterThanOrEqual(100);
    }, 30000);

    it('match days follow the calendar rules', () => {
        const s = newSave(3);
        withCampaign(s, 'champions');
        for (const f of s.playerFixtures()) {
            if (f.competition === 'league') {
                expect([6, 7]).toContain(f.day);
            } else if (f.competition === 'continental') {
                expect(f.day).toBe(2);
            } else {
                expect(f.day).toBeGreaterThanOrEqual(3);
                expect(f.day).toBeLessThanOrEqual(5);
            }
        }
        for (const w of s.schedule) {
            for (const m of w.matches) {
                expect([6, 7]).toContain(m.matchDay);
            }
        }
    });

    it('moves a cup tie after a continental game to Thursday', () => {
        const list: CalendarFixture[] = [
            { key: 'league-29', competition: 'league', week: 29, day: 7, opponent: 'A', home: true, played: false },
            { key: 'continental-5', competition: 'continental', week: 30, day: 2, opponent: 'B', home: true, played: false },
            { key: 'nationalCup-4', competition: 'nationalCup', week: 30, day: 3, opponent: 'C', home: true, played: false },
            { key: 'league-30', competition: 'league', week: 30, day: 6, opponent: 'D', home: true, played: false }
        ];
        expect(clashes(list)).toHaveLength(1);
        resolveRest(list);
        expect(clashes(list)).toEqual([]);
        expect(list[2].day).toBe(4);
        expect(list[3].day).toBe(6);

        const list2: CalendarFixture[] = [
            { key: 'a', competition: 'leagueCup', week: 5, day: 5, opponent: 'X', home: true, played: true },
            { key: 'b', competition: 'league', week: 5, day: 6, opponent: 'Y', home: true, played: false }
        ];
        resolveRest(list2);
        expect(list2[1].day).toBe(7);
    });

    it('plays a continental game as a real match', () => {
        const s = newSave(5);
        withCampaign(s, 'champions');
        const first = s.playerFixtures().find(f => f.competition === 'continental')!;
        expect([first.week, first.day]).toEqual([8, 2]);
        while (absDay(s.week, s.day) < absDay(8, 2)) {
            s.advanceDay();
        }
        const apps = () => s.club.squad.reduce((sum, p) => sum + p.stats.appearances, 0);
        const before = apps();
        const due = s.dueFixture();
        expect(due?.competition).toBe('continental');
        const res = s.playInstant();
        expect(res.ok, res.message).toBe(true);
        expect(apps()).toBeGreaterThanOrEqual(before + 11);
        expect(s.world.continental?.groupResults).toHaveLength(1);
        expect(s.world.continental?.fixtures?.[0].played).toBe(true);
    });

    it('advancing the day never skips a due fixture', () => {
        const s = newSave(6);
        const first = s.nextFixture()!;
        s.week = first.week;
        s.day = first.day;
        expect(s.dueFixture()).toBeTruthy();
        s.advanceDay();
        const same = s.playerFixtures().find(f => f.key === first.key)!;
        expect(same.played).toBe(true);
    });

    it('loads an old continental campaign without fixtures and generates group games', () => {
        const s = newSave(7);
        const campaign = createContinentalCampaign('conference') as ContinentalCampaign;
        s.world = { ...s.world, continental: campaign };
        expect(s.world.continental?.fixtures).toBeUndefined();
        const loaded = Session.fromSave(s.toSave() as unknown as Record<string, unknown>);
        expect(loaded.world.continental?.fixtures).toHaveLength(3);
    });

    it('serves bans per match played rather than per week', () => {
        const s = newSave(8);
        const bannedId = s.club.squad[0].id;
        s.club = {
            ...s.club,
            squad: s.club.squad.map(p => (p.id === bannedId ? { ...p, suspension: 2 } : p))
        };
        const getBan = () => s.club.squad.find(p => p.id === bannedId)!.suspension;
        let played = 0;
        while (played < 2) {
            if (s.dueFixture()) {
                expect(s.playInstant().ok).toBe(true);
                played += 1;
                expect(getBan()).toBe(2 - played);
            } else {
                s.advanceDay();
            }
        }

        const s2 = newSave(9);
        s2.club = { ...s2.club, squad: s2.club.squad.map(p => ({ ...p, suspension: 3 })) };
        const tick = processWeeklyTick({ club: s2.club, world: s2.world, week: 1, season: 1, playerIdCounter: 500, settings: s2.settings }) as {
            club: { squad: Player[] };
        };
        expect(tick.club.squad.every(p => p.suspension === 3)).toBe(true);
    });

    it('rotation beats playing the same XI twice a week on fitness and injuries', () => {
        let sameFitness = 0;
        let rotateFitness = 0;
        let sameInjuries = 0;
        let rotateInjuries = 0;
        const seeds = 100;
        const positions = ['GK', 'CB', 'CB', 'LB', 'RB', 'CM', 'CM', 'CAM', 'LW', 'RW', 'ST'];

        for (let seed = 1; seed <= seeds; seed++) {
            for (const rotate of [false, true]) {
                const s = newSave(seed);
                const squad: Player[] = Array.from({ length: 22 }, (_, i) => {
                    const p = generateRandomPlayer(5000 + i, 24, 28, false, {}) as unknown as Player;
                    return { ...p, position: positions[i % 11], skill: 70, fitness: 100 };
                });
                s.club = { ...s.club, squad };
                const ids = (half: number) => Array.from({ length: 11 }, (_, i) => 5000 + half * 11 + i);
                const opponent = s.buildOpponentTeam('Nobody FC');
                let injuries = 0;
                let kickoff = 0;

                for (let week = 0; week < 6; week++) {
                    for (const [m, restDays] of [[0, 3], [1, 4]] as const) {
                        const half = rotate ? m : 0;
                        const xi = ids(half);
                        s.club = {
                            ...s.club,
                            tactics: { ...s.club.tactics, formation: '4-3-3', lineup: xi }
                        };
                        if (week >= 4) {
                            const xiSet = new Set(xi);
                            kickoff += s.club.squad
                                .filter(p => xiSet.has(Number(p.id)))
                                .reduce((sum, p) => sum + (p.fitness ?? 100), 0) / 11;
                        }
                        const team = { name: s.club.name, squad: s.club.squad, tactics: s.club.tactics };
                        const result = MatchEngine.simulate(
                            team,
                            opponent as unknown as { name: string; squad: Player[] },
                            {}
                        );
                        injuries += result.injuries.length;
                        s.club = {
                            ...s.club,
                            squad: applyResultToSquad(s.club.squad, result, true) as Player[]
                        };
                        for (let d = 0; d < restDays; d++) {
                            s.dailyRecovery();
                        }
                    }
                }
                if (rotate) {
                    rotateFitness += kickoff / 4;
                    rotateInjuries += injuries;
                } else {
                    sameFitness += kickoff / 4;
                    sameInjuries += injuries;
                }
            }
        }

        sameFitness /= seeds;
        rotateFitness /= seeds;
        expect(rotateFitness).toBeGreaterThanOrEqual(90);
        expect(sameFitness).toBeLessThanOrEqual(rotateFitness - 15);
        expect(sameInjuries).toBeGreaterThanOrEqual(rotateInjuries * 1.2);
    }, 30000);
});
