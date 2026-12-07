import { describe, expect, it } from 'vitest';
import { Session } from '../../src/logic/session';
import { processSeasonEnd } from '../../src/logic/engine';
import { generateRandomPlayer } from '../../src/logic/player';
import type { Player, World } from '../../src/types/game';

function newSave(seed: number): Session {
    return Session.createNew({ clubName: 'Bug Rovers', gameMode: 'dynasty', seed });
}

describe('Phase B: existing bug fixes', () => {
    it('B1: accepted offer with sell-on stores the clause once', () => {
        const s = newSave(31);
        const player = s.club.squad[3];
        const offer = {
            id: 'o-sell',
            playerId: player.id,
            playerName: player.name,
            from: 'Harbor Town',
            amount: 400000,
            sellOn: 10
        };
        s.world = { ...s.world, incomingOffers: [offer] } as World;
        s.respondToOffer('o-sell', true);
        s.respondToOffer('o-sell', true);

        expect(s.world.sellOnClauses).toHaveLength(1);
        const c = s.world.sellOnClauses[0];
        expect(c.sellOnPct).toBe(10);
        expect(c.buyer).toBe('Harbor Town');
        expect(c.originalFee).toBe(400000);
        expect(c.playerId).toBe(player.id);
    });

    it('B1: accepted offer without sell-on stores nothing', () => {
        const s = newSave(32);
        const player = s.club.squad[3];
        const offer = {
            id: 'o-plain',
            playerId: player.id,
            playerName: player.name,
            from: 'Harbor Town',
            amount: 400000,
            sellOn: 0
        };
        s.world = { ...s.world, incomingOffers: [offer] } as World;
        s.respondToOffer('o-plain', true);
        expect(s.world.sellOnClauses).toHaveLength(0);
    });

    it('B2: poaching stores the announced 15% sell-on clause', () => {
        let raids = 0;
        for (let seed = 1; seed <= 40; seed++) {
            const s = newSave(seed);
            s.club = {
                ...s.club,
                academy: s.club.academy.map(p => ({
                    ...p,
                    potential: 95,
                    dynamicPotential: 95,
                    skill: 70,
                    homegrownAttachment: 0
                }))
            };
            for (let w = 0; w < 20; w++) {
                const before = s.world.sellOnClauses.length;
                s.day = 7;
                s.advanceDay();
                const alerts = ((s.world.weeklyReport as { alerts?: string[] })?.alerts || []).filter(
                    a => a.includes('ACADEMY RAID')
                );
                const stored = s.world.sellOnClauses.slice(before);
                expect(stored).toHaveLength(alerts.length);
                expect(stored.every(c => c.sellOnPct === 15)).toBe(true);
                raids += alerts.length;
            }
        }
        expect(raids).toBeGreaterThan(0);
    });

    it('B3: expiring academy contracts renew for 1 year at potential 70+ or release', () => {
        const mk = (id: number, age: number, potential: number, years: number): Player => {
            const p = generateRandomPlayer(id, age, age, true) as unknown as Player;
            return {
                ...p,
                potential,
                dynamicPotential: potential,
                contract: { ...(p.contract || { wage: 250, type: 'scholarship' }), type: 'scholarship', years }
            };
        };

        const s = newSave(33);
        const keep = mk(9001, 16, 75, 1);
        const go = mk(9002, 16, 62, 1);
        const running = mk(9003, 16, 50, 3);
        s.club = { ...s.club, academy: [keep, go, running] };
        const out = processSeasonEnd({
            club: s.club,
            world: s.world,
            season: 1,
            schedule: s.schedule,
            playerIdCounter: 9100
        }) as { club: { academy: Player[] }; summary: { events: string[] } };

        const kept = out.club.academy.find(p => p.id === 9001);
        expect(kept).toBeDefined();
        expect(kept?.contract?.years).toBe(1);
        expect(out.club.academy.find(p => p.id === 9002)).toBeUndefined();
        expect(out.club.academy.find(p => p.id === 9003)?.contract?.years).toBe(2);
        expect(out.summary.events.some(e => e.includes('retained') && e.includes('1-year'))).toBe(true);
        expect(out.summary.events.some(e => e.includes('released'))).toBe(true);
    });

    it('B4: starting contracts are staggered 1-4 years (under-18s max 3)', () => {
        const allYears: number[] = [];
        for (let seed = 1; seed <= 10; seed++) {
            const s = newSave(seed);
            for (const p of [...s.club.squad, ...s.club.academy]) {
                const years = p.contract?.years ?? 0;
                expect(years).toBeGreaterThanOrEqual(1);
                expect(years).toBeLessThanOrEqual(4);
                if (p.age < 18) {
                    expect(years).toBeLessThanOrEqual(3);
                }
                allYears.push(years);
            }
            const distinct = new Set(s.club.squad.map(p => p.contract?.years));
            expect(distinct.size).toBeGreaterThanOrEqual(3);
        }
        for (const y of [1, 2, 3, 4]) {
            expect(allYears).toContain(y);
        }
    });
});
