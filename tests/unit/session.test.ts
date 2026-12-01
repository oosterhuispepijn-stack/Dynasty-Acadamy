import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Session } from '../../src/logic/session';
import type { Club, World } from '../../src/types/game';

function newSave(seed: number, mode: 'dynasty' | 'founder' | 'coach' | 'manager' = 'dynasty'): Session {
    return Session.createNew({ clubName: 'Test United', gameMode: mode, seed });
}

function advanceDayAndPlay(s: Session) {
    for (let i = 0; i < 3; i++) {
        if (!s.dueUnplayedFixture()) break;
        const r = s.playInstant();
        expect(r.ok, r.message).toBe(true);
    }
    return s.advanceDay();
}

function playTo(s: Session, season: number, week: number): void {
    while (s.season < season || (s.season === season && s.week < week)) {
        advanceDayAndPlay(s);
    }
}

function loadFixture(name: string): Record<string, unknown> {
    return JSON.parse(readFileSync(fileURLToPath(new URL(`../fixtures/saves/${name}`, import.meta.url)), 'utf8'));
}

describe('Phase A: Session game loop', () => {
    it('a week runs the tick once and moves to next Monday', () => {
        const s = newSave(11, 'dynasty');
        const ages = s.club.squad.map(p => p.age);
        let ticks = 0;
        for (let i = 0; i < 7; i++) {
            if (advanceDayAndPlay(s)) ticks += 1;
        }
        expect(ticks).toBe(1);
        expect([s.week, s.day, s.season]).toEqual([2, 1, 1]);
        const report = s.world.weeklyReport as { week: number; finance: { income: { total: number } } };
        expect(report.week).toBe(1);
        expect(report.finance.income.total).toBeGreaterThan(0);

        const afterAges = s.club.squad.map(p => p.age);
        const len = Math.min(ages.length, afterAges.length);
        expect(afterAges.slice(0, len)).toEqual(ages.slice(0, len));
        expect(s.schedule[0].matches.every(m => m.played)).toBe(true);
    });

    it('the balance moves by the weeks net', () => {
        const s = newSave(12, 'dynasty');
        for (let i = 0; i < 6; i++) {
            advanceDayAndPlay(s);
        }
        const before = s.club.balance;
        const debtBefore = s.club.debt;
        const report = s.advanceDay();
        expect(report).toBeTruthy();
        const fin = (s.world.weeklyReport as { finance: { net: number; extraIncome: number } }).finance;
        const net = fin.net + fin.extraIncome;
        const after = s.club.balance - s.club.debt;
        expect(Math.abs(after - (before - debtBefore) - net)).toBeLessThan(1);
    });

    it('the season rolls over after week 34', () => {
        const s = newSave(13, 'dynasty');
        const academyBefore = s.club.academy.length;
        playTo(s, 2, 1);
        expect([s.season, s.week, s.day]).toEqual([2, 1, 1]);
        expect(s.schedule).toHaveLength(34);
        expect(s.schedule.every(w => w.season === 2)).toBe(true);
        expect(s.schedule.every(w => w.matches.every(m => !m.played))).toBe(true);
        const history = (s.world.legacy as { seasonHistory: Array<{ season: number }> }).seasonHistory;
        expect(history).toHaveLength(1);
        expect(history[0].season).toBe(1);
        expect(s.club.academy.length + 10).toBeGreaterThan(academyBefore);
    });

    it('the league is a double round robin of 18', () => {
        const s = newSave(14, 'dynasty');
        expect(s.schedule).toHaveLength(34);
        const games = new Map<string, [number, number]>();
        const pairs = new Map<string, number>();

        for (const w of s.schedule) {
            const seen: string[] = [];
            for (const m of w.matches) {
                expect(seen).not.toContain(m.home);
                expect(seen).not.toContain(m.away);
                seen.push(m.home, m.away);
                const hg = games.get(m.home) || [0, 0];
                hg[0] += 1;
                games.set(m.home, hg);
                const ag = games.get(m.away) || [0, 0];
                ag[1] += 1;
                games.set(m.away, ag);
                const key = `${m.home}__${m.away}`;
                pairs.set(key, (pairs.get(key) || 0) + 1);
            }
            expect(seen).toHaveLength(18);
        }

        expect(games.size).toBe(18);
        for (const [home, away] of games.values()) {
            expect(home).toBe(17);
            expect(away).toBe(17);
        }
        expect(pairs.size).toBe(18 * 17);
        for (const count of pairs.values()) {
            expect(count).toBe(1);
        }
        const ours = s.schedule.filter(w =>
            w.matches.some(m => m.home === 'Test United' || m.away === 'Test United')
        ).length;
        expect(ours).toBe(34);
    });

    it('the same seed plays the same season', () => {
        const run = (seed: number) => {
            const s = newSave(seed, 'dynasty');
            playTo(s, 1, 9);
            return {
                schedule: JSON.stringify(s.schedule),
                balance: s.club.balance
            };
        };
        expect(run(21)).toEqual(run(21));
        expect(run(21).schedule).not.toBe(run(22).schedule);
    });

    it('selling needs the window and pays the fee', () => {
        const s = newSave(15, 'dynasty');
        const id = s.club.squad[0].id;
        const balance = s.club.balance;
        const message = s.sellPlayer(id, 0);
        expect(message).toContain('sold to');
        expect(s.club.squad).toHaveLength(19);
        expect(s.club.balance).toBeGreaterThan(balance);

        s.week = 10;
        const id2 = s.club.squad[0].id;
        expect(s.sellPlayer(id2, 0)).toBe('The transfer window is closed.');
        expect(s.club.squad).toHaveLength(19);
    });

    it('a sale with sell-on is stored once', () => {
        const s = newSave(16, 'dynasty');
        const id = s.club.squad[1].id;
        s.sellPlayer(id, 20);
        expect(s.world.sellOnClauses).toHaveLength(1);
        const c = s.world.sellOnClauses[0];
        expect(Math.max(c.pct ?? 0, c.sellOnPct ?? 0)).toBe(20);
    });

    it('incoming offers can be rejected or accepted', () => {
        const s = newSave(17, 'dynasty');
        const player = s.club.squad[2];
        const offer = (id: string) => ({
            id,
            playerId: player.id,
            playerName: player.name,
            from: 'Rival Town',
            amount: 500000
        });
        s.world = { ...s.world, incomingOffers: [offer('o1'), offer('o2')] } as World;
        const rejectMsg = s.respondToOffer('o1', false);
        expect(rejectMsg).toContain('rejected');
        expect(s.club.squad).toHaveLength(20);

        const balance = s.club.balance;
        const acceptMsg = s.respondToOffer('o2', true);
        expect(acceptMsg).toContain('sold to Rival Town');
        expect(s.club.squad).toHaveLength(19);
        expect(s.club.balance).toBe(balance + 500000);
        expect(s.world.incomingOffers).toHaveLength(0);
    });

    it('old saves migrate and load', () => {
        for (const name of [
            'pre-schema-save.json',
            'schema-v1-partial-save.json',
            'pre-priority1-v5.json',
            'pre-priority1-founder-v5.json'
        ]) {
            const raw = loadFixture(name);
            const s = Session.fromSave(raw);
            expect(s.playerIdCounter).toBeGreaterThanOrEqual(1);
            expect(s.world.aiClubs.length).toBeGreaterThan(0);
            if (s.schedule.length === 0) s.generateSchedule(s.season);
            for (let i = 0; i < 7; i++) {
                advanceDayAndPlay(s);
            }
        }
    });

    it('a save round-trips', () => {
        const s = newSave(18, 'founder');
        playTo(s, 1, 4);
        const text = JSON.stringify(s.toSave());
        const back = JSON.parse(text) as Record<string, unknown>;
        const loaded = Session.fromSave(back);
        expect([loaded.season, loaded.week, loaded.day]).toEqual([s.season, s.week, s.day]);
        expect(loaded.club.squad).toHaveLength(s.club.squad.length);
        expect((loaded.club as Club).gameMode).toBe('founder');
        expect(loaded.world.rngSeed).toBe(18);
    });
});
