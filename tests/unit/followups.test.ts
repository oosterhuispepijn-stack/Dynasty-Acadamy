import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { matchConfidenceDelta } from '../../src/logic/board';
import { signingCompensation } from '../../src/logic/compensation';
import { MatchEngine } from '../../src/logic/match';
import { Session } from '../../src/logic/session';

function newSave(seed: number, mode: string, difficulty: string): Session {
    return Session.createNew({ clubName: 'Follow FC', gameMode: mode, difficulty, seed });
}

describe('Priority 1 Follow-ups: relegation clauses, free agents, expectations, prospects, signing compensation', () => {
    it('relegation cuts player and staff wages by 25%', () => {
        const s = newSave(91, 'dynasty', 'academy-director');
        const playerBill = () => s.club.squad.reduce((sum, p) => sum + (p.contract?.wage ?? 0), 0);
        const staffBill = () => Object.values(s.club.staff).reduce((sum, x) => sum + (x?.wage ?? 0), 0);
        const beforeP = playerBill();
        const beforeS = staffBill();
        const line = s.applyRelegationClause();
        expect(line).toContain('25%');
        expect(Math.abs(playerBill() - beforeP * 0.75)).toBeLessThanOrEqual(s.club.squad.length);
        expect(Math.abs(staffBill() - beforeS * 0.75)).toBeLessThanOrEqual(2);
    });

    it('signs free agents for wages only during transfer windows', () => {
        const s = newSave(92, 'founder', 'football-genius');
        const pool = s.world.freeAgents || [];
        expect(pool).toHaveLength(8);
        const targetId = pool[0].id;
        const balanceBefore = s.club.balance;
        s.week = 10;
        expect(s.signFreeAgent(targetId)).toContain('transfer window');

        s.week = 2;
        const squadBefore = s.club.squad.length;
        const msg = s.signFreeAgent(targetId);
        expect(msg).toContain('free agent');
        expect(s.club.squad).toHaveLength(squadBefore + 1);
        expect(s.club.balance).toBe(balanceBefore);
        expect((s.world.freeAgents || []).some((p) => p.id === targetId)).toBe(false);
    });

    it('judges league results against opponent strength and league target', () => {
        const s = newSave(93, 'dynasty', 'legend');
        const xi = MatchEngine.getBestEleven(s.club.squad, s.club.tactics.formation, null);
        const ours = MatchEngine.calculateStrength(xi);
        const target = s.world.board!.objectives.find((o) => o.id === 'league')!.target;

        const delta = (oppStrength: number, letter: 'W' | 'D' | 'L', pos = target) =>
            matchConfidenceDelta(s.world, s.club, { strength: oppStrength }, letter, pos);

        expect(delta(ours + 10, 'L')).toBe(-1);
        expect(delta(ours - 10, 'L')).toBe(-3);
        expect(delta(ours + 10, 'W')).toBe(3);
        expect(delta(ours, 'D')).toBe(0);
        if (target + 4 <= 18) {
            expect(delta(ours, 'D', target + 4)).toBe(-1);
        }
    });

    it('normalizes new prospects to intake rates while preserving existing save potentials', () => {
        let total = 0;
        let high = 0;
        for (let seed = 1; seed <= 40; seed++) {
            const s = newSave(seed, 'dynasty', 'academy-director');
            s.generateScoutReports();
            for (const p of [...s.club.academy, ...s.scoutReports]) {
                if (p.age <= 18) {
                    total += 1;
                    if (p.potential >= 80) high += 1;
                    expect(Boolean(p.potentialDrawn || p.intakeClass)).toBe(true);
                }
            }
        }
        expect(high / total).toBeLessThan(0.2);

        const raw = JSON.parse(
            fs.readFileSync(path.resolve('tests/fixtures/saves/pre-priority1-v5.json'), 'utf8')
        ) as Record<string, unknown>;
        const before = (raw.club as { academy: Array<{ potential: number }> }).academy.map((p) => p.potential);
        const s = Session.fromSave(raw);
        expect(s.club.academy.map((p) => p.potential)).toEqual(before);
    });

    it('charges training compensation on young signings', () => {
        expect(signingCompensation({ age: 19 })).toBe(40_000 * 5);
        expect(signingCompensation({ age: 25 })).toBe(0);

        let checked = false;
        for (let seed = 95; seed <= 140; seed++) {
            const s = newSave(seed, 'dynasty', 'youth-coach');
            s.club = { ...s.club, balance: 50_000_000 };
            s.generateScoutReports();
            for (const target of s.scoutReports.filter((p) => p.age <= 21)) {
                s.addScoutTarget(target.id);
                const price = Math.round((target.askingPrice ?? 100_000) * 1.5);
                const before = s.club.balance;
                const res = s.bidOnTarget(target.id, price);
                if (res.signed) {
                    const comp = signingCompensation(target);
                    expect(res.message).toContain('training compensation');
                    expect(before - s.club.balance).toBe(price + comp);
                    checked = true;
                    break;
                }
            }
            if (checked) break;
        }
        expect(checked).toBe(true);
    });

    it('allows signing free agents at or below median squad wage even in administration', () => {
        const s = newSave(96, 'dynasty', 'academy-director');
        s.world = { ...s.world, finance: { ...s.world.finance!, administration: true } };
        s.week = 2;
        const wages = s.club.squad.map((p) => p.contract?.wage ?? 0).sort((a, b) => a - b);
        const median = wages[Math.floor(wages.length / 2)];
        const base = s.world.freeAgents![0];
        s.world = {
            ...s.world,
            freeAgents: [
                { ...base, id: 99001, askingWage: median * 2 },
                { ...base, id: 99002, askingWage: Math.round(median * 0.5) }
            ]
        };
        expect(s.signFreeAgent(99001)).toContain('median');
        expect(s.signFreeAgent(99002)).toContain('free agent');
    });

    it('generates free agents capped at or below the league average strength', () => {
        for (let seed = 1; seed <= 10; seed++) {
            const s = newSave(seed, 'dynasty', 'academy-director');
            const tier = s.world.playerTier;
            const clubs = s.world.aiClubs.filter((c) => c.tier === tier);
            const level = clubs.reduce((sum, c) => sum + c.strength, 0) / clubs.length;
            for (const p of s.world.freeAgents || []) {
                expect(p.skill).toBeLessThanOrEqual(level + 0.5);
            }
        }
    });
});
