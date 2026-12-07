export const GAME_MODES = Object.freeze({
    COACH: 'coach',
    MANAGER: 'manager',
    DYNASTY: 'dynasty',
    FOUNDER: 'founder'
});

// Dashboard is the common shell/home rather than a management system.
const COACH_VIEWS = [
    'dashboard', 'manager', 'squad', 'tactics', 'training', 'league', 'matchday',
    'analytics', 'inbox', 'settings'
];
const MANAGER_ADDITIONS = [
    'registration', 'academy', 'youth-competitions', 'recruitment', 'map', 'scouting',
    'shortlist', 'transfers', 'contracts', 'staff', 'coaching'
];
const DYNASTY_ADDITIONS = ['finances', 'facilities', 'competitions', 'legacy'];

export const MODE_VIEWS = Object.freeze({
    [GAME_MODES.COACH]: Object.freeze([...COACH_VIEWS]),
    [GAME_MODES.MANAGER]: Object.freeze([...COACH_VIEWS, ...MANAGER_ADDITIONS]),
    [GAME_MODES.DYNASTY]: Object.freeze([...COACH_VIEWS, ...MANAGER_ADDITIONS, ...DYNASTY_ADDITIONS]),
    [GAME_MODES.FOUNDER]: Object.freeze([...COACH_VIEWS, ...MANAGER_ADDITIONS, ...DYNASTY_ADDITIONS])
});

export const ALL_GAME_VIEWS = Object.freeze([...new Set(Object.values(MODE_VIEWS).flat())]);

export function getAvailableViews(gameMode) {
    return MODE_VIEWS[gameMode] || MODE_VIEWS[GAME_MODES.DYNASTY];
}

export function canAccessView(gameMode, view) {
    return getAvailableViews(gameMode).includes(view);
}

export function getSafeView(targetView, gameMode) {
    return ALL_GAME_VIEWS.includes(targetView) && canAccessView(gameMode, targetView)
        ? targetView
        : 'dashboard';
}

export function filterTasksForMode(tasks, gameMode, fallbackTask) {
    const accessible = (tasks || []).filter(task => canAccessView(gameMode, task.view));
    if (accessible.length > 0) return accessible;
    return fallbackTask ? [fallbackTask] : [];
}

export function hasDynastyScope(gameMode) {
    return gameMode === GAME_MODES.DYNASTY || gameMode === GAME_MODES.FOUNDER;
}

export function getModeLabel(gameMode) {
    if (gameMode === GAME_MODES.COACH) return 'Coach Mode';
    if (gameMode === GAME_MODES.MANAGER) return 'Manager Mode';
    if (gameMode === GAME_MODES.FOUNDER) return 'Founder Mode';
    return 'Dynasty Mode';
}
