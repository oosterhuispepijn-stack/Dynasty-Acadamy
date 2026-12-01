import { describe, expect, it } from 'vitest';
import { isGraduate, poachingPayment, trainingCompensation } from '../../src/logic/compensation';
import { generateRandomPlayer, marketValue } from '../../src/logic/player';
import { Session } from '../../src/logic/session';
import type { Club, Player } from '../../src/types/game';

function newSave(seed: number): Session {
    return Session.createNew({ clubName: 'Clause City', gameMode: 'dynasty', seed });
}

function graduate(id: number, seasons: number): Player {
    const base = generateRandomPlayer(id, 20, 20, false, {}) as Player;
    return {
        ...base,
        homegrown: true,
        skill: 70,
        clubHistory: { clubSeasons15to21: seasons, countrySeasons15to21: seasons, hgStatusSet: true }
    };
}

describe('Phase H: training compensation, clauses, and disciplinary logs', () => {
    it('calculates training compensation by academy level and seasons trained', () => {
        for (const [level, rate] of [
            [1, 10_000],
            [2, 20_000],
            [3, 40_000],
            [4, 70_000],
            [5, 100_000]
        ] as const) {
            const club: Partial<Club> = { academyLevel: level };
            expect(trainingCompensation(club, graduate(1, 3))).toBe(rate * 3);
            expect(trainingCompensation(club, graduate(1, 0))).toBe(rate);
        }
    });

    it('replaces raid training share with training compensation and pays only once', () => {
        const club: Partial<Club> = { academyLevel: 3 };
        const p = graduate(2, 2);
        const { training, development } = poachingPayment(club, p);
        expect(training).toBe(80_000);
        expect(development).toBe(Math.round(marketValue(p) * 0.35 * 0.4));
        const paid = { ...p, trainingCompPaid: true };
        expect(poachingPayment(club, paid).training).toBe(0);
    });

    it('leaves appearance, add-on, and buy-back clauses when selling a graduate', () => {
        const s = newSave(71);
        const g = graduate(9700, 3);
        s.club = { ...s.club, squad: [...s.club.squad, g] };
        s.sellPlayer(9700, 0);
        const kinds = (s.world.transferClauses || []).map((c) => c.type);
        expect(kinds).toContain('appearances');
        expect(kinds).toContain('addon');
        expect(kinds).toContain('buyBack');

        const s2 = newSave(72);
        const other = s2.club.squad.find((p) => !isGraduate(p))!;
        s2.sellPlayer(other.id, 0);
        expect((s2.world.transferClauses || []).map((c) => c.type)).toEqual(['addon']);
    });

    it('pays clause milestones once and expires clauses at end of window', () => {
        const s = newSave(73);
        s.recordDeparture(graduate(9800, 3), 'Nobody United', 1_000_000, 'sale');
        let paidTotal = 0;
        for (let season = 1; season <= 12; season++) {
            s.season = season;
            const before = s.club.balance;
            s.processTransferClauses();
            paidTotal += s.club.balance - before;
        }
        // 25k + 50k + 100k appearances + 100k add-on = 275k total.
        expect(paidTotal).toBe(275_000);
        expect(s.world.transferClauses || []).toHaveLength(0);
    });

    it('activates buy-back in a transfer window once and expires after 3 seasons', () => {
        const s = newSave(74);
        const g = graduate(9900, 3);
        s.club = { ...s.club, squad: [...s.club.squad, g] };
        s.sellPlayer(9900, 0);
        const clause = (s.world.transferClauses || []).find((c) => c.type === 'buyBack')!;
        const price = clause.price ?? 0;
        s.club = { ...s.club, balance: price + 1_000_000 };
        s.week = 10;
        expect(s.activateBuyBack(clause.id)).toContain('transfer window');

        s.week = 18;
        const msg = s.activateBuyBack(clause.id);
        expect(msg).toContain('back');
        expect(s.club.squad.some((p) => p.id === 9900)).toBe(true);
        expect((s.world.transferClauses || []).some((c) => c.type === 'buyBack')).toBe(false);

        const s2 = newSave(75);
        s2.recordDeparture(graduate(9901, 3), 'X FC', 500_000, 'sale');
        s2.season = 4;
        s2.processTransferClauses();
        expect((s2.world.transferClauses || []).some((c) => c.type === 'buyBack')).toBe(false);
    });

    it('pays training compensation on academy walkouts', () => {
        const s = newSave(76);
        const p: Player = { ...graduate(9950, 2), age: 17 };
        const before = s.club.balance;
        const line = s.walkoutCompensation(p);
        expect(line).toContain('training compensation');
        expect(s.club.balance - before).toBe(trainingCompensation({ academyLevel: s.club.academyLevel }, p));
        expect((s.world.transferClauses || []).some((c) => c.type === 'appearances')).toBe(true);
    });

    it('fines and logs illegal approaches from pending departures', () => {
        const s = newSave(77);
        s.world = { ...s.world, pendingIllegal: [{ offender: 'Rival FC', player: 'Kid' }] };
        s.settlePendingDepartures();
        const log = s.world.disciplinary || [];
        expect(log).toHaveLength(1);
        expect(log[0].fine).toBe(50_000);
        expect(log[0].compensation).toBe(25_000);
        expect(s.world.pendingIllegal).toEqual([]);
    });

    it('leaves appearance clauses when raids happen during weekly ticks', () => {
        let found = false;
        for (let seed = 1; seed <= 40; seed++) {
            const s = newSave(seed);
            s.club = {
                ...s.club,
                academy: s.club.academy.map((p) => ({
                    ...p,
                    potential: 95,
                    dynamicPotential: 95,
                    skill: 70,
                    homegrownAttachment: 0
                }))
            };
            for (let i = 0; i < 10; i++) {
                s.day = 7;
                s.advanceDay();
                if ((s.world.transferClauses || []).some((c) => c.reason === 'poached')) {
                    found = true;
                }
            }
            if (found) break;
        }
        expect(found).toBe(true);
    });

    it('preserves new-season world updates across a quiet rollover with empty academy', () => {
        const s = newSave(78);
        s.club = { ...s.club, academy: [] };
        s.week = 34;
        s.day = 7;
        s.advanceDay();
        expect(s.season).toBe(2);
        expect(s.world.board?.season).toBe(2);
        expect(s.world.board?.objectives).toBeTruthy();
    });
});
