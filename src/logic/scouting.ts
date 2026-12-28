// Senior-transfer scouting accuracy: time-based with a staff reveal bonus,
// never a cash cost.
// A prospect's grade/potential estimate sharpens automatically every week
// they stay on the scouting list or shortlist - no ongoing fee, no relation
// to the academy poaching system (recruitment.js), which is deliberately
// left untouched so this never affects poaching odds or costs.

export function scoutAccuracy(watchedWeeks = 1, staffRevealLevel = 0): number {
    const staffBonus = Math.max(0, Number(staffRevealLevel) || 0) * 10;
    return Math.min(100, 30 + (Math.max(1, watchedWeeks) - 1) * 14 + staffBonus);
}

export function accuracyTier(accuracy: number): 'Excellent' | 'Good' | 'Rough' {
    if (accuracy >= 85) return 'Excellent';
    if (accuracy >= 50) return 'Good';
    return 'Rough';
}

export interface ScoutEstimateResult {
    label: string;
    exact: boolean;
    unknown?: boolean;
}

// Renders a widening/narrowing range around the true value rather than ever
// fabricating a wrong number - the range collapses to the exact value once
// accuracy is high enough (long-term tracking pays off).
export function scoutedEstimate(trueValue: number, accuracy: number): ScoutEstimateResult {
    const margin = Math.round((100 - accuracy) / 6);
    if (margin <= 0) return { label: `${trueValue}`, exact: true };
    const low = Math.max(1, trueValue - margin);
    const high = Math.min(99, trueValue + margin);
    return { label: `${low}-${high}`, exact: false };
}

export function recruitmentEstimate(trueValue: number, scoutLevel = 0): ScoutEstimateResult {
    if (scoutLevel <= 0) return { label: 'Unknown', exact: false, unknown: true };
    if (scoutLevel >= 3) return { label: `${trueValue}`, exact: true };
    const margin = scoutLevel === 1 ? 12 : 6;
    const low = Math.max(1, trueValue - margin);
    const high = Math.min(99, trueValue + margin);
    return { label: `${low}-${high}`, exact: false };
}

export function recruitmentScoutLevel(watchedWeeks = 0, staffRevealLevel = 0): number {
    const staffSpeed = Math.min(2, Math.max(0, staffRevealLevel));
    const effectiveWeeks = Math.max(0, watchedWeeks) + staffSpeed;
    if (effectiveWeeks >= 8) return 3;
    if (effectiveWeeks >= 5) return 2;
    if (effectiveWeeks >= 2) return 1;
    return 0;
}

// Called once per week for every tracked report/shortlist entry - additive
// only, so leaving a prospect alone is all it takes to learn more about him.
export function progressScouting<T extends { watched?: number }>(list: T[] | null | undefined, progress = 1): T[] {
    const weeklyProgress = typeof progress === 'number' ? progress : 1;
    return (list || []).map(entry => ({ ...entry, watched: (entry.watched || 1) + Math.max(1, weeklyProgress) }));
}
