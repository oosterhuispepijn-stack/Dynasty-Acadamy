// Academy intake realism (Priority 1, Phase F).
//
// Each season's intake draws every player's potential from the difficulty's target rates
// (`INTAKE_TARGETS`, at academy level 3 with neutral staff), multiplied by the academy level,
// a capped staff / youth campus / reputation modifier, and the intake's class: golden (~1/12),
// strong (~1/4), or standard. Nothing is guaranteed: a golden class only raises the odds.
// A golden generation spreads over at least two age groups.
// Potential stays uncertain: every season academy players aged 15-20 may stall (80+) or break
// through (below 75) on their dynamic potential. Existing players' potential is never rewritten.

import { getAgeGroup } from './constants.js';
import { generateAcademyIntake } from './player.js';
import { chance, rand, randInt } from './rng.js';
import {
    GOLDEN_MIN_AGE_GROUPS,
    INTAKE_CAMPUS_WEIGHT,
    INTAKE_GOLDEN,
    INTAKE_LEVEL_MULTIPLIER,
    INTAKE_MODIFIER_CAP,
    INTAKE_NEUTRAL_CAMPUS,
    INTAKE_NEUTRAL_PRESTIGE,
    INTAKE_NEUTRAL_YOUTH_ABILITY,
    INTAKE_POTENTIAL_FLOOR,
    INTAKE_PRESTIGE_WEIGHT,
    INTAKE_STRONG,
    INTAKE_TARGETS,
    INTAKE_YOUTH_ABILITY_WEIGHT,
    POTENTIAL_BREAKTHROUGH,
    POTENTIAL_STALL
} from './rules.ts';
import { staffSystemAbility } from './staff.js';
import type { Club, Player, World } from '../types/game.ts';

export type IntakeClass = 'golden' | 'strong' | 'standard';

export interface IntakeGenerationOptions {
    dnaTypes?: string[];
    dnaType?: string;
    qualityBonus?: number;
    golden?: boolean;
}

/** The difficulty's (80+, 90+) target shares. */
export function intakeTargets(difficulty: string): readonly [number, number] {
    const found = INTAKE_TARGETS.find(([id]) => id === difficulty);
    return found ? [found[1], found[2]] : [INTAKE_TARGETS[1][1], INTAKE_TARGETS[1][2]];
}

/** The staff, youth campus, and reputation modifier: 1 +/- at most 30%. */
export function intakeModifier(club: Partial<Club>): number {
    const rawAbility = staffSystemAbility(club, 'headOfYouth', ['youthDevelopment', 'judgingPotential']);
    const ability = rawAbility > 0 ? rawAbility : INTAKE_NEUTRAL_YOUTH_ABILITY;
    const campus = club.facilities?.youthCampus ?? INTAKE_NEUTRAL_CAMPUS;
    const prestige = club.prestige ?? INTAKE_NEUTRAL_PRESTIGE;
    const shift =
        (ability - INTAKE_NEUTRAL_YOUTH_ABILITY) * INTAKE_YOUTH_ABILITY_WEIGHT +
        (campus - INTAKE_NEUTRAL_CAMPUS) * INTAKE_CAMPUS_WEIGHT +
        (prestige - INTAKE_NEUTRAL_PRESTIGE) * INTAKE_PRESTIGE_WEIGHT;
    return 1 + Math.max(-INTAKE_MODIFIER_CAP, Math.min(INTAKE_MODIFIER_CAP, shift));
}

/** The academy level's multiplier. */
export function intakeLevelMultiplier(level: number): number {
    const idx = Math.max(1, Math.min(5, Math.round(level))) - 1;
    return INTAKE_LEVEL_MULTIPLIER[idx];
}

/** The class multiplier; the standard class balances the long-run average to 1. */
export function intakeClassMultiplier(cls: IntakeClass | string): number {
    const [g, gm] = INTAKE_GOLDEN;
    const [s, sm] = INTAKE_STRONG;
    if (cls === 'golden') return gm;
    if (cls === 'strong') return sm;
    return (1 - g * gm - s * sm) / (1 - g - s);
}

/** Draws this season's intake class. */
export function drawIntakeClass(): IntakeClass {
    const r = rand();
    if (r < INTAKE_GOLDEN[0]) return 'golden';
    if (r < INTAKE_GOLDEN[0] + INTAKE_STRONG[0]) return 'strong';
    return 'standard';
}

/** Draws one potential from the (80+, 90+) rates: 90-99 skewed low, 80-89, or 50-79 skewed high. */
export function drawPotential(p80: number, p90: number): number {
    const u = rand();
    const r = rand();
    if (u < p90) {
        return 90 + Math.min(9, Math.floor(r * r * 10));
    }
    if (u < p80) {
        return 80 + Math.min(9, Math.floor(r * 10));
    }
    const span = 80 - INTAKE_POTENTIAL_FLOOR;
    return INTAKE_POTENTIAL_FLOOR + Math.min(span - 1, Math.floor((1 - Math.pow(1 - r, 1.4)) * span));
}

/** The intake rates for a club now: (80+, 90+), class excluded. */
export function intakeRates(world: Partial<World>, club: Partial<Club>): readonly [number, number] {
    const difficulty = typeof world.difficulty === 'string' ? world.difficulty : 'academy-director';
    const [p80, p90] = intakeTargets(difficulty);
    const m = intakeLevelMultiplier(club.academyLevel ?? 1) * intakeModifier(club);
    return [Math.min(0.95, p80 * m), Math.min(0.95, p90 * m)];
}

function spreadGoldenAges(intake: Player[]): Player[] {
    const groups = new Set(intake.map((p) => getAgeGroup(p.age)));
    if (groups.size >= GOLDEN_MIN_AGE_GROUPS || intake.length < 2) {
        return intake;
    }
    const half = Math.floor(intake.length / 2);
    return intake.map((p, index) => {
        if (index < half) return p;
        const nextAge = p.age <= 14 ? p.age + 2 : p.age - 2;
        return { ...p, age: Math.max(13, Math.min(16, nextAge)) };
    });
}

/**
 * A season's intake: `count` players from the usual generator with their potential drawn from
 * the club/difficulty rates. Returns `{ players, classification }`.
 */
export function generateRealisticIntake(
    startId: number,
    count: number,
    options: IntakeGenerationOptions,
    world: Partial<World>,
    club: Partial<Club>
): { players: Player[]; classification: IntakeClass } {
    const classification = drawIntakeClass();
    const [p80, p90] = intakeRates(world, club);
    const cm = intakeClassMultiplier(classification);
    const base = generateAcademyIntake(startId, count, options) as Player[];
    let intake: Player[] = base.map((p) => {
        const drawn = drawPotential(Math.min(0.95, p80 * cm), Math.min(0.95, p90 * cm));
        const potential = Math.min(99, Math.max(drawn, (p.skill ?? 30) + 5));
        return {
            ...p,
            potential,
            dynamicPotential: potential,
            intakeClass: classification
        };
    });
    if (classification === 'golden') {
        intake = spreadGoldenAges(intake);
    }
    return { players: intake, classification };
}

/** Every season, academy players aged 15-20 may stall or break through on dynamic potential. */
export function applySeasonPotentialUncertainty(academy: Player[]): Player[] {
    return (academy || []).map((p) => {
        const age = p.age ?? 0;
        if (age < 15 || age > 20) return p;
        const dynamic = p.dynamicPotential ?? p.potential;
        const skill = p.skill ?? 1;
        let next: number | null = null;
        if (dynamic >= 80 && chance(POTENTIAL_STALL[0])) {
            next = dynamic - randInt(POTENTIAL_STALL[1], POTENTIAL_STALL[2]);
        } else if (dynamic < 75 && chance(POTENTIAL_BREAKTHROUGH[0])) {
            next = dynamic + randInt(POTENTIAL_BREAKTHROUGH[1], POTENTIAL_BREAKTHROUGH[2]);
        }
        if (next === null) return p;
        return {
            ...p,
            dynamicPotential: Math.max(skill, Math.min(99, next))
        };
    });
}

function redrawProspect(p: Player, world: Partial<World>, club: Partial<Club>): Player {
    const difficulty = typeof world.difficulty === 'string' ? world.difficulty : 'academy-director';
    const [t80, t90] = intakeTargets(difficulty);
    const m = intakeModifier(club);
    const drawn = drawPotential(t80 * m, t90 * m);
    const potential = Math.min(99, Math.max(drawn, (p.skill ?? 30) + 5));
    return {
        ...p,
        potential,
        dynamicPotential: potential,
        potentialDrawn: true
    };
}

function needsProspectDraw(p: Player): boolean {
    return (p.age ?? 99) <= 18 && !p.potentialDrawn && !p.intakeClass;
}

function markProspectDrawn(p: Player): Player {
    return { ...p, potentialDrawn: true };
}

/**
 * Young players who join from outside the intake (scout reports, missions, recruitment
 * targets, self-applications, a new save's starting academy) get their potential from the
 * same rates as the intake, once. On an existing save's first load every current player is
 * only marked, so no existing potential changes.
 */
export function normalizeProspectsState(params: {
    club: Club;
    world: World;
    scoutReports: Player[];
    transferTargets: Player[];
}): {
    club: Club;
    world: World;
    scoutReports: Player[];
    transferTargets: Player[];
} {
    const { club, world, scoutReports, transferTargets } = params;
    const first = !world.prospectsMigrated;
    const fix = (p: Player): Player => {
        if (first) return markProspectDrawn(p);
        if (needsProspectDraw(p)) return redrawProspect(p, world, club);
        return p;
    };

    const nextAcademy = (club.academy || []).map(fix);
    const nextScoutReports = (scoutReports || []).map(fix);
    const nextTransferTargets = (transferTargets || []).map(fix);
    const nextRecruitTargets = (world.recruitmentTargets || []).map((target) => ({
        ...target,
        player: target.player ? fix(target.player as Player) : target.player
    }));

    return {
        club: { ...club, academy: nextAcademy },
        world: {
            ...world,
            recruitmentTargets: nextRecruitTargets,
            prospectsMigrated: true
        },
        scoutReports: nextScoutReports,
        transferTargets: nextTransferTargets
    };
}
