import { MatchEngine } from './match';
import { isClubTrained } from './registration.ts';
import { FOUNDER_CLUB_TRAINED_TARGET } from './rules.ts';

export const FOUNDER_HOMEGROWN_TARGET = FOUNDER_CLUB_TRAINED_TARGET;

export function founderObjectiveProgress(club) {
    const lineup = MatchEngine.getBestEleven(club?.squad || [], club?.tactics?.formation, club?.tactics?.lineup)
        .map(slot => slot.player);
    const homegrown = lineup.filter(player => isClubTrained(player)).length;
    const percentage = lineup.length > 0 ? homegrown / lineup.length : 0;
    return { homegrown, total: lineup.length, percentage };
}

/**
 * Evaluates Founder Mode's Champions League homegrown objective.
 * @param {{ club: any, competitionId: string, won: boolean, season: number, week: number, xi?: any[] | null }} params
 */
export function evaluateFounderObjective({ club, competitionId, won, season, week, xi = null }) {
    const starters = Array.isArray(xi) && xi.length > 0 ? xi : null;
    const progress = starters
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

export function createFounderObjective() {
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
