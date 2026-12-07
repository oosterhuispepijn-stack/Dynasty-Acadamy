import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { leaguePosition } from '../../src/logic/board';
import { difficultyIncomeMultiplier, getDifficultyConfig } from '../../src/logic/difficulty';
import { computeWeeklyFinances } from '../../src/logic/economy';
import { applyDeduction } from '../../src/logic/finance';
import { sortTable, tableFromSchedule, teamsForTier } from '../../src/logic/league';
import { developPlayerAttributes, generateRandomPlayer } from '../../src/logic/player';
import { Session } from '../../src/logic/session';
import type { FinanceState, Player } from '../../src/types/game';

function newSave(seed: number, mode: string, difficulty: string): Session {
    return Session.createNew({ clubName: 'Ledger Town', gameMode: mode, difficulty, seed });
}

function patchLedger(s: Session, fields: Partial<FinanceState>): void {
    s.world = {
        ...s.world,
        finance: {
            ...s.world.finance!,
            ...fields
        }
    };
}

function weekly(s: Session) {
    const config = getDifficultyConfig(s.world);
    return computeWeeklyFinances(s.club, s.world, {
        incomeMultiplier: difficultyIncomeMultiplier(config)
    }) as { income: { total: number }; expenses: { squadWages: number }; net: number };
}

describe('Phase I: repaired economy and financial regulations', () => {
    it('does not raise contracted wages during weekly attribute development', () => {
        const base = generateRandomPlayer(1, 19, 19, false, {}) as Player;
        const p: Player = {
            ...base,
            skill: 60,
            contract: { wage: 1000, years: 3, type: 'professional' }
        };
        const developed = developPlayerAttributes(p, 0.5, {}) as Player;
        expect(developed.contract?.wage).toBe(1000);
    });

    it('starts every mode and difficulty compliant and breaking even', () => {
        for (const mode of ['dynasty', 'founder']) {
            for (const difficulty of [
                'youth-coach',
                'academy-director',
                'dynasty-architect',
                'football-genius',
                'legend'
            ]) {
                const s = newSave(81, mode, difficulty);
                const w = weekly(s);
                expect(w.net).toBeGreaterThanOrEqual(0);
                const { ratio, limit } = s.costRatios();
                expect(ratio).toBeLessThanOrEqual(limit);
                if (mode === 'founder') {
                    expect(w.expenses.squadWages).toBeLessThanOrEqual(w.income.total * 0.6 + 1);
                    expect(s.club.squad.length).toBeGreaterThanOrEqual(18);
                    expect(s.club.squad.length).toBeLessThanOrEqual(20);
                    const avgAge = s.club.squad.reduce((sum, p) => sum + p.age, 0) / s.club.squad.length;
                    expect(avgAge).toBeLessThanOrEqual(22);
                }
            }
        }
    });

    it('escalates consecutive breaches: warning -> fee restriction -> 6-point deduction', () => {
        const s = newSave(82, 'dynasty', 'academy-director');
        for (let breach = 1; breach <= 3; breach++) {
            patchLedger(s, { revenue: 1_000_000, wages: 2_000_000, graceSeason: null });
            s.week = 34;
            const lines = s.financeSeasonEnd();
            if (breach === 1) {
                expect(lines.some((l) => l.includes('warning'))).toBe(true);
            } else if (breach === 2) {
                expect(s.world.finance?.restricted).toBe(true);
                expect(s.spendingBlock('transfer', 1000)).not.toBeNull();
            } else {
                expect(s.world.pointsDeduction?.points).toBe(6);
                expect(s.world.pointsDeduction?.season).toBe(s.season + 1);
            }
        }

        patchLedger(s, { revenue: 1_000_000, wages: 400_000 });
        s.financeSeasonEnd();
        expect(s.world.finance?.breaches).toBe(0);
    });

    it('triggers administration on heavy debt without ending the save', () => {
        const s = newSave(83, 'dynasty', 'academy-director');
        s.club = { ...s.club, debt: 5_000_000 };
        patchLedger(s, { revenue: 3_000_000, wages: 1_000_000 });
        s.financeSeasonEnd();

        expect(s.world.finance?.administration).toBe(true);
        expect(s.world.pointsDeduction?.points).toBe(9);
        expect(s.spendingBlock('upgrade', 0)).not.toBeNull();
        expect(s.spendingBlock('transfer', 1)).not.toBeNull();
        expect(s.wagePressureBlock(1000, 2000)).not.toBeNull();
        expect(s.world.gameOver).toBeFalsy();

        s.club = { ...s.club, debt: 100_000 };
        patchLedger(s, { revenue: 3_000_000, wages: 1_000_000 });
        s.financeSeasonEnd();
        expect(s.world.finance?.administration).toBe(false);
    });

    it('applies points deductions to league table standings', () => {
        const s = newSave(84, 'dynasty', 'academy-director');
        s.world = { ...s.world, pointsDeduction: { season: 1, points: 9 } };
        const teams = teamsForTier(s.world.aiClubs, 2, s.club.name, 2);
        const table = sortTable(tableFromSchedule(s.schedule, teams));
        const after = applyDeduction(table, s.world, s.club.name, 1);
        const ours = after.find((r) => r.name === s.club.name)!;
        expect(ours.points).toBe(-9);
        expect(leaguePosition(s.club, s.world, s.schedule, s.season)).toBe(18);
    });

    it('spreads transfer fees over contract up to 5 years and tracks agent fees', () => {
        const s = newSave(85, 'dynasty', 'academy-director');
        const before = s.costRatios().ratio;
        s.recordTransferFee(1, 5_000_000, 10);
        const amort = s.world.finance?.amortisation || [];
        expect(amort[0].years).toBe(5);
        expect(s.costRatios().ratio).toBeGreaterThan(before);
        s.recordAgentFee(20_000);
        expect(s.world.finance?.agentFees).toBe(20_000);
    });

    it('gives migrated legacy saves one grace season', () => {
        const raw = JSON.parse(
            fs.readFileSync(path.resolve('tests/fixtures/saves/pre-priority1-v5.json'), 'utf8')
        ) as Record<string, unknown>;
        const s = Session.fromSave(raw);
        expect(s.world.finance?.graceSeason).toBe(s.season);
        patchLedger(s, { revenue: 1_000_000, wages: 5_000_000 });
        const lines = s.financeSeasonEnd();
        expect(lines.some((l) => l.includes('grace'))).toBe(true);
        expect(s.world.finance?.breaches).toBe(0);
    });

    // GLM F-05 guardrail: advancing through a season never skips matches for unearned weeks.
    it('plays every due league fixture before rolling a week forward', () => {
        const s = newSave(86, 'dynasty', 'academy-director');
        while (s.week <= 5) {
            s.advanceDay();
        }
        const playedCount = s.schedule
            .filter((w) => w.week <= 5)
            .flatMap((w) => w.matches)
            .filter((m) => (m.home === s.club.name || m.away === s.club.name) && m.played).length;
        expect(playedCount).toBe(5);
        expect(s.world.finance?.revenue ?? 0).toBeGreaterThan(0);
    });
});
