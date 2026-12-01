import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
    ladderType,
    maxYears,
    needsDecision,
    offerRefusal,
    releaseCost
} from '../../src/logic/youthContracts';
import { generateRandomPlayer } from '../../src/logic/player';
import { Session } from '../../src/logic/session';
import type { FormerPlayerRecord, Player } from '../../src/types/game';

function newSave(seed: number): Session {
    return Session.createNew({ clubName: 'Ladder Town', gameMode: 'dynasty', seed });
}

function makeYouth(id: number, age: number, potential: number, kind: string, years: number): Player {
    const p = generateRandomPlayer(id, age, age, true) as unknown as Player;
    return {
        ...p,
        potential,
        contract: { type: kind, years, wage: 250 },
        familyTrust: 60,
        potentialDrawn: true
    };
}

function runWeeks(s: Session, weeks: number): void {
    for (let w = 0; w < weeks; w++) {
        while (true) {
            const wasSunday = s.day === 7;
            s.advanceDay();
            if (wasSunday) break;
        }
    }
}

describe('Phase D: youth contract ladder', () => {
    it('defines the ladder by age', () => {
        expect(ladderType(13)).toBe('registration');
        expect(ladderType(15)).toBe('registration');
        expect(ladderType(16)).toBe('scholarship');
        expect(ladderType(17)).toBe('professional');
        expect(maxYears(16)).toBe(2);
        expect(maxYears(17)).toBe(3);
        expect(maxYears(18)).toBe(5);
        expect(offerRefusal(16, 'professional', 2)).toBeTruthy();
        expect(offerRefusal(17, 'professional', 4)).toBeTruthy();
        expect(offerRefusal(17, 'professional', 3)).toBeNull();
        expect(offerRefusal(19, 'professional', 6)).toBeTruthy();
    });

    it('a new save follows the ladder', () => {
        for (let seed = 1; seed <= 10; seed++) {
            const s = newSave(seed);
            for (const p of s.club.academy) {
                expect(p.contract?.type).toBe(ladderType(p.age));
                expect(p.contract?.years).toBeLessThanOrEqual(maxYears(p.age));
                expect(p.clubHistory).toBeTruthy();
            }
            for (const p of s.club.squad) {
                expect(p.contract?.years).toBeLessThanOrEqual(5);
                expect(p.clubHistory).toBeTruthy();
            }
        }
    });

    it('offers respect the age limits', () => {
        const s = newSave(41);
        const kid = makeYouth(9100, 16, 80, 'scholarship', 2);
        s.club = { ...s.club, academy: [kid] };
        const { signed, message } = s.offerContract(9100, 5000, 2, true);
        expect(signed).toBe(false);
        expect(message).toContain('professional');
    });

    it('sends reminders, runs deadline, and applies defaults', () => {
        const s = newSave(42);
        s.club = {
            ...s.club,
            academy: [
                makeYouth(9201, 17, 78, 'professional', 1),
                makeYouth(9202, 17, 60, 'professional', 1),
                makeYouth(9203, 15, 75, 'registration', 1),
                makeYouth(9204, 14, 50, 'registration', 1)
            ]
        };
        expect(needsDecision(s.club.academy[0])).toBe(true);
        expect(needsDecision(s.club.academy[3])).toBe(false);

        s.week = 24;
        s.day = 7;
        s.advanceDay();
        const titles = s.world.inbox.map(i => i.title);
        expect(titles).toContain('Retain or release');

        s.week = 30;
        s.day = 7;
        s.advanceDay();
        const low = s.club.academy.find(p => p.id === 9202)!;
        expect(low.releaseAtSeasonEnd).toBe(true);
        const high = s.club.academy.find(p => p.id === 9201)!;
        expect(Boolean(high.pendingContract) || Boolean(high.releaseAtSeasonEnd)).toBe(true);
        expect(s.pendingYouthDecisions()).toHaveLength(0);
    });

    it('applies decisions at season end and records formerPlayers', () => {
        const s = newSave(43);
        const star = makeYouth(9301, 17, 92, 'professional', 1);
        const kid = makeYouth(9302, 13, 55, 'registration', 1);
        const scholar = makeYouth(9303, 15, 80, 'registration', 1);
        s.club = { ...s.club, academy: [star, kid, scholar] };
        s.decideYouth(9301, false);
        const msg = s.decideYouth(9303, true);
        expect(msg.includes('scholarship') || msg.includes('turned down')).toBe(true);

        s.week = 34;
        s.day = 7;
        s.advanceDay();
        expect(s.season).toBe(2);
        expect(s.club.academy.find(p => p.id === 9301)).toBeUndefined();

        const keptKid = s.club.academy.find(p => p.id === 9302)!;
        expect(keptKid.contract?.type).toBe('registration');
        expect(keptKid.age).toBe(14);

        const keptScholar = s.club.academy.find(p => p.id === 9303);
        if (keptScholar) {
            expect(keptScholar.contract?.type).toBe('scholarship');
            expect(keptScholar.contract?.years).toBe(2);
            expect(keptScholar.clubHistory?.clubSeasons15to21).toBe(1);
        }

        const former = (s.world.formerPlayers || []) as FormerPlayerRecord[];
        expect(former.some(f => f.id === 9301 && f.reason === 'released')).toBe(true);
        expect(releaseCost(92)).toBe(2);

        const events = (s.world.lastSeasonSummary as { events?: string[] })?.events || [];
        expect(events.some(e => e.includes('released by the academy'))).toBe(true);
    });

    it('some players turn down an offer', () => {
        let yes = 0;
        let no = 0;
        for (let seed = 1; seed <= 60; seed++) {
            const s = newSave(seed);
            const p: Player = {
                ...makeYouth(9400, 17, 85, 'professional', 1),
                familyTrust: 20,
                agent: { name: 'A', aggression: 9, fee: 0 }
            };
            s.club = { ...s.club, academy: [p] };
            const msg = s.decideYouth(9400, true);
            if (msg.includes('turned down')) no += 1;
            else yes += 1;
        }
        expect(no).toBeGreaterThan(0);
        expect(yes).toBeGreaterThan(0);
    });

    it('rivals approach unsigned prospects from week 20', () => {
        let approached = 0;
        for (let seed = 1; seed <= 20; seed++) {
            const s = newSave(seed);
            s.club = {
                ...s.club,
                academy: Array.from({ length: 6 }, (_, i) => makeYouth(9500 + i, 17, 95, 'professional', 1))
            };
            s.week = 20;
            s.day = 1;
            runWeeks(s, 9);
            approached += s.club.academy.filter(p => Boolean(p.approachedBy)).length;
        }
        expect(approached).toBeGreaterThan(0);
    });

    it('old saves migrate without losing anyone', () => {
        for (const name of ['pre-priority1-v5.json', 'pre-priority1-founder-v5.json']) {
            const raw = JSON.parse(
                readFileSync(fileURLToPath(new URL(`../fixtures/saves/${name}`, import.meta.url)), 'utf8')
            ) as { club: { academy: unknown[]; squad: unknown[] } };
            const before = raw.club.academy.length + raw.club.squad.length;
            const s = Session.fromSave(raw);
            const after = s.club.academy.length + s.club.squad.length;
            expect(after).toBe(before);
            for (const p of s.club.academy) {
                expect(p.contract?.years).toBeGreaterThanOrEqual(1);
                expect(p.contract?.years).toBeLessThanOrEqual(maxYears(p.age));
                expect(p.clubHistory).toBeTruthy();
            }
        }
    });
});
