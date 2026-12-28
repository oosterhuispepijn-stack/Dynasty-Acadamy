import { MatchEngine } from './match';
import { isClubTrained } from './registration';
import { FOUNDER_CLUB_TRAINED_TARGET } from './rules';
import type { Club, Player } from '../types/game';

export const FOUNDER_HOMEGROWN_TARGET = FOUNDER_CLUB_TRAINED_TARGET;

export interface FounderObjectiveProgress {
    homegrown: number;
    total: number;
    percentage: number;
}

export interface FounderObjectiveState extends FounderObjectiveProgress {
    target: number;
    completed: boolean;
    completedSeason: number | null;
    completedWeek: number | null;
    [key: string]: unknown;
}

export function founderObjectiveProgress(club: Partial<Club> | null | undefined): FounderObjectiveProgress {
    const lineup = MatchEngine.getBestEleven(club?.squad || [], club?.tactics?.formation, club?.tactics?.lineup)
        .map(slot => slot.player);
    const homegrown = lineup.filter(player => isClubTrained(player)).length;
    const percentage = lineup.length > 0 ? homegrown / lineup.length : 0;
    return { homegrown, total: lineup.length, percentage };
}

/**
 * Evaluates Founder Mode's Champions League homegrown objective.
 */
export function evaluateFounderObjective({ club, competitionId, won, season, week, xi = null }: {
    club: Partial<Club> | null | undefined;
    competitionId: string;
    won: boolean;
    season: number;
    week: number;
    xi?: Player[] | null;
}): FounderObjectiveState {
    const starters = Array.isArray(xi) && xi.length > 0 ? xi : null;
    const progress: FounderObjectiveProgress = starters
        ? (() => {
            const homegrown = starters.filter(player => isClubTrained(player)).length;
            const total = starters.length;
            return { homegrown, total, percentage: total > 0 ? homegrown / total : 0 };
        })()
        : founderObjectiveProgress(club);
    const completed = club?.gameMode === 'founder'
        && competitionId === 'champions'
        && won === true
        && progress.total >= 11
        && progress.percentage >= FOUNDER_HOMEGROWN_TARGET;
    return {
        target: FOUNDER_HOMEGROWN_TARGET,
        completed,
        completedSeason: completed ? season : null,
        completedWeek: completed ? week : null,
        ...progress
    };
}

export function createFounderObjective(): FounderObjectiveState {
    return {
        target: FOUNDER_HOMEGROWN_TARGET,
        completed: false,
        completedSeason: null,
        completedWeek: null,
        homegrown: 0,
        total: 0,
        percentage: 0
    };
}
