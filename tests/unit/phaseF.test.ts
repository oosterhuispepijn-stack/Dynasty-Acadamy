import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getAgeGroup } from '../../src/logic/constants';
import {
    drawIntakeClass,
    drawPotential,
    generateRealisticIntake,
    intakeModifier,
    intakeRates
} from '../../src/logic/intake';
import { setSeed } from '../../src/logic/rng';
import { INTAKE_TARGETS } from '../../src/logic/rules';
import { Session } from '../../src/logic/session';
import type { Club } from '../../src/types/game';

function neutralClub(level: number): Partial<Club> {
    return {
        academyLevel: level,
        prestige: 50,
        facilities: { youthCampus: 3 },
        staff: {},
        staffList: []
    };
}

function measureRatesOnly(p80: number, p90: number, draws: number): [number, number] {
    let c80 = 0;
    let c90 = 0;
    for (let i = 0; i < draws; i++) {
        const pot = drawPotential(p80, p90);
        if (pot >= 80) c80 += 1;
        if (pot >= 90) c90 += 1;
    }
    return [c80 / draws, c90 / draws];
}

function close(actual: number, target: number): boolean {
    return Math.abs(actual - target) <= target * 0.2;
}

describe('Phase F: academy intake realism', () => {
    it('hits difficulty target rates at academy level 3', () => {
        setSeed(7);
        for (const [difficulty, t80, t90] of INTAKE_TARGETS) {
            const [r80, r90] = intakeRates({ difficulty }, neutralClub(3));
            const [a80, a90] = measureRatesOnly(r80, r90, 40_000);
            expect(close(a80, t80)).toBe(true);
            expect(close(a90, t90)).toBe(true);
        }
    });

    it('scales intake rates by academy level', () => {
        setSeed(19);
        const world = { difficulty: 'academy-director' };
        for (const [level, mult] of [
            [1, 0.5],
            [2, 0.75],
            [4, 1.3],
            [5, 1.6]
        ] as const) {
            const [r80, r90] = intakeRates(world, neutralClub(level));
            expect(r80).toBeCloseTo(0.12 * mult, 6);
            expect(r90).toBeCloseTo(0.02 * mult, 6);
            const [a80, a90] = measureRatesOnly(r80, r90, 30_000);
            expect(close(a80, 0.12 * mult)).toBe(true);
            expect(close(a90, 0.02 * mult)).toBe(true);
        }
    });

    it('caps staff, youth campus, and reputation modifier at +/-30%', () => {
        const best: Partial<Club> = {
            academyLevel: 3,
            prestige: 100,
            facilities: { youthCampus: 5 },
            staff: {},
            staffList: [{ role: 'headOfYouth', attributes: { youthDevelopment: 99, judgingPotential: 99 }, skill: 99, wage: 1000, name: 'HYD' }]
        };
        const worst: Partial<Club> = {
            academyLevel: 3,
            prestige: 0,
            facilities: { youthCampus: 1 },
            staff: {},
            staffList: []
        };
        expect(intakeModifier(best)).toBeLessThanOrEqual(1.3 + 1e-9);
        expect(intakeModifier(worst)).toBeGreaterThanOrEqual(0.7 - 1e-9);
        expect(intakeModifier(neutralClub(3))).toBeCloseTo(1.0, 9);
        const [r80] = intakeRates({ difficulty: 'academy-director' }, best);
        expect(r80).toBeLessThanOrEqual(0.12 * 1.3 + 1e-9);
    });

    it('produces golden and strong classes at their target rates', () => {
        setSeed(11);
        let golden = 0;
        let strong = 0;
        const trials = 12_000;
        for (let i = 0; i < trials; i++) {
            const cls = drawIntakeClass();
            if (cls === 'golden') golden += 1;
            else if (cls === 'strong') strong += 1;
        }
        expect(close(golden / trials, 1 / 12)).toBe(true);
        expect(close(strong / trials, 0.25)).toBe(true);
    });

    it('spreads golden generations across at least two age groups', () => {
        setSeed(3);
        const world = { difficulty: 'academy-director' };
        let seen = 0;
        for (let s = 0; s < 120; s++) {
            const { players, classification } = generateRealisticIntake(
                s * 10,
                6,
                {},
                world,
                neutralClub(3)
            );
            if (classification !== 'golden') continue;
            seen += 1;
            const groups = new Set(players.map((p) => getAgeGroup(p.age)));
            expect(groups.size).toBeGreaterThanOrEqual(2);
        }
        expect(seen).toBeGreaterThan(0);
    });

    it('preserves existing academy potentials on save load', () => {
        const raw = JSON.parse(
            fs.readFileSync(path.resolve('tests/fixtures/saves/pre-priority1-v5.json'), 'utf8')
        ) as Record<string, unknown>;
        const clubRaw = raw.club as { academy: Array<{ id: number; potential: number }> };
        const before = clubRaw.academy.map((p) => [p.id, p.potential] as const);
        const s = Session.fromSave(raw);
        for (const [id, pot] of before) {
            const found = s.club.academy.find((p) => p.id === id);
            expect(found?.potential).toBe(pot);
        }
    });
});
