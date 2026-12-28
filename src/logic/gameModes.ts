export const GAME_MODES = Object.freeze({
    COACH: 'coach',
    MANAGER: 'manager',
    DYNASTY: 'dynasty',
    FOUNDER: 'founder'
} as const);

// Dashboard is the common shell/home rather than a management system.
const COACH_VIEWS: readonly string[] = [
    'dashboard', 'manager', 'squad', 'tactics', 'training', 'league', 'matchday',
    'analytics', 'inbox', 'settings'
];
const MANAGER_ADDITIONS: readonly string[] = [
    'registration', 'academy', 'youth-competitions', 'recruitment', 'map', 'scouting',
    'shortlist', 'transfers', 'contracts', 'staff', 'coaching'
];
const DYNASTY_ADDITIONS: readonly string[] = ['finances', 'facilities', 'competitions', 'legacy'];

export const MODE_VIEWS: Readonly<Record<string, readonly string[]>> = Object.freeze({
    [GAME_MODES.COACH]: Object.freeze([...COACH_VIEWS]),
    [GAME_MODES.MANAGER]: Object.freeze([...COACH_VIEWS, ...MANAGER_ADDITIONS]),
    [GAME_MODES.DYNASTY]: Object.freeze([...COACH_VIEWS, ...MANAGER_ADDITIONS, ...DYNASTY_ADDITIONS]),
    [GAME_MODES.FOUNDER]: Object.freeze([...COACH_VIEWS, ...MANAGER_ADDITIONS, ...DYNASTY_ADDITIONS])
});

export const ALL_GAME_VIEWS: readonly string[] = Object.freeze([...new Set(Object.values(MODE_VIEWS).flat())]);

export function getAvailableViews(gameMode: string | undefined): readonly string[] {
    return (gameMode && MODE_VIEWS[gameMode]) || MODE_VIEWS[GAME_MODES.DYNASTY];
}

export function canAccessView(gameMode: string | undefined, view: string): boolean {
    return getAvailableViews(gameMode).includes(view);
}

export function getSafeView(targetView: string, gameMode: string | undefined): string {
    return ALL_GAME_VIEWS.includes(targetView) && canAccessView(gameMode, targetView)
        ? targetView
        : 'dashboard';
}

export interface ModeTaskLike {
    view: string;
    [key: string]: unknown;
}

export function filterTasksForMode<T extends ModeTaskLike>(
    tasks: T[] | null | undefined,
    gameMode: string | undefined,
    fallbackTask?: T
): T[] {
    const accessible = (tasks || []).filter(task => canAccessView(gameMode, task.view));
    if (accessible.length > 0) return accessible;
    return fallbackTask ? [fallbackTask] : [];
}

export function hasDynastyScope(gameMode: string | undefined): boolean {
    return gameMode === GAME_MODES.DYNASTY || gameMode === GAME_MODES.FOUNDER;
}

export function getModeLabel(gameMode: string | undefined): string {
    if (gameMode === GAME_MODES.COACH) return 'Coach Mode';
    if (gameMode === GAME_MODES.MANAGER) return 'Manager Mode';
    if (gameMode === GAME_MODES.FOUNDER) return 'Founder Mode';
    return 'Dynasty Mode';
}
