import { toGrade } from './constants';
import { visibilityForAge } from './player';
import { recruitmentEstimate, scoutAccuracy } from './scouting';
import type { Player } from '../types/game';

const GRADE_CENTER: Record<string, number> = {
    A: 90,
    B: 77,
    C: 62,
    D: 47,
    E: 32,
    F: 18
};

export interface VisibilityDisplay {
    label: string;
    numeric: number | null;
    barPct: number;
}

export function scoutLevelFromAccuracy(accuracy: number): number {
    if (accuracy >= 95) return 3;
    if (accuracy >= 65) return 2;
    if (accuracy >= 30) return 1;
    return 0;
}

export function isExternallyMasked(player: Player | null | undefined): boolean {
    return Boolean(player?.isExternalRecruit && (player.scoutedLevel ?? 0) < 3);
}

/**
 * Returns a shallow copy of a scouted/shortlisted target marked with the
 * effective `scoutedLevel` derived from current scouting accuracy so opening
 * PlayerModal or PlayerCompareModal never leaks hidden attributes early.
 */
export function maskScoutedTarget(player: Player, staffRevealLevel = 0): Player {
    const accuracy = scoutAccuracy(player.watched, staffRevealLevel);
    const level = Math.max(player.scoutedLevel ?? 0, scoutLevelFromAccuracy(accuracy));
    return {
        ...player,
        isExternalRecruit: true,
        scoutedLevel: level
    };
}

export function formatPlayerRating(player: Player): VisibilityDisplay {
    if (isExternallyMasked(player)) {
        const est = recruitmentEstimate(player.skill, player.scoutedLevel ?? 0);
        return { label: est.label, numeric: null, barPct: 0 };
    }
    const vis = visibilityForAge(player.age);
    if (!vis.showRating) {
        const grade = toGrade(player.skill);
        return { label: grade, numeric: null, barPct: GRADE_CENTER[grade] ?? 50 };
    }
    return { label: String(player.skill), numeric: player.skill, barPct: player.skill };
}

export function formatPlayerPotential(player: Player): VisibilityDisplay {
    const pot = player.dynamicPotential ?? player.potential;
    if (isExternallyMasked(player)) {
        const est = recruitmentEstimate(pot, player.scoutedLevel ?? 0);
        return { label: est.label, numeric: null, barPct: 0 };
    }
    const vis = visibilityForAge(player.age);
    if (vis.grades) {
        const grade = toGrade(player.potential);
        return { label: grade, numeric: null, barPct: GRADE_CENTER[grade] ?? 50 };
    }
    if (vis.showPotential === 'range') {
        const low = Math.max(1, Math.floor(player.potential / 10) * 10 - 5);
        const high = Math.min(99, low + 15);
        return { label: `${low}–${high}`, numeric: null, barPct: Math.round((low + high) / 2) };
    }
    return { label: String(pot), numeric: pot, barPct: pot };
}

export function canShowHiddenDetail(player: Player): boolean {
    return !isExternallyMasked(player) && visibilityForAge(player.age).showRating;
}

export function canShowEliteBadge(player: Player): boolean {
    return !isExternallyMasked(player) && visibilityForAge(player.age).showPotential === true;
}

export function canShowWorkRate(player: Player): boolean {
    return !isExternallyMasked(player) && visibilityForAge(player.age).showPotential === true;
}
