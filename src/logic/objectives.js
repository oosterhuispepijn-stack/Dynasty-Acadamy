import { MatchEngine } from './match';

export const FOUNDER_HOMEGROWN_TARGET = 0.8;

export function founderObjectiveProgress(club) {
    const lineup = MatchEngine.getBestEleven(club?.squad || [], club?.tactics?.formation, club?.tactics?.lineup)
        .map(slot => slot.player);
    const homegrown = lineup.filter(player => player.homegrown === true).length;
    const percentage = lineup.length > 0 ? homegrown / lineup.length : 0;
    return { homegrown, total: lineup.length, percentage };
}

export function evaluateFounderObjective({ club, competitionId, won, season, week }) {
    const progress = founderObjectiveProgress(club);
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
