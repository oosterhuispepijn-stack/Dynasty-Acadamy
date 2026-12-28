import { DIFFICULTIES, type DifficultyConfig } from './constants';
import type { Player } from '../types/game';

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

export type DifficultyInput = string | DifficultyConfig | { difficulty?: string } | null | undefined;

export function getDifficultyConfig(difficultyOrWorld: DifficultyInput): DifficultyConfig {
    const id = typeof difficultyOrWorld === 'string'
        ? difficultyOrWorld
        : (difficultyOrWorld && 'difficulty' in difficultyOrWorld ? difficultyOrWorld.difficulty : undefined);
    return (id && DIFFICULTIES[id]) || DIFFICULTIES['academy-director'];
}

function resolveConfig(difficultyOrConfig: DifficultyInput, key: keyof DifficultyConfig): DifficultyConfig {
    if (difficultyOrConfig && typeof difficultyOrConfig === 'object' && key in difficultyOrConfig) {
        const val = (difficultyOrConfig as DifficultyConfig)[key];
        if (key === 'name' ? typeof val === 'string' : typeof val === 'number') {
            return difficultyOrConfig as DifficultyConfig;
        }
    }
    return getDifficultyConfig(difficultyOrConfig);
}

export function scaleAiStrength(baseStrength: number | string, difficultyOrConfig: DifficultyInput): number {
    const config = resolveConfig(difficultyOrConfig, 'aiStrength');
    return clamp((Number(baseStrength) || 0) + config.aiStrength, 1, 99);
}

export function scaleAiSquad<T extends Pick<Player, 'skill'> & { potential?: number }>(
    squad: T[] | null | undefined,
    difficultyOrConfig: DifficultyInput
): Array<T & { skill: number; potential: number }> {
    const config = resolveConfig(difficultyOrConfig, 'aiStrength');
    return (squad || []).map(player => {
        const skill = scaleAiStrength(player.skill, config);
        return { ...player, skill, potential: Math.max(skill, player.potential ?? skill) };
    });
}

export function applyGrowthDifficulty(baseGrowth: number, difficultyOrConfig: DifficultyInput): number {
    const config = resolveConfig(difficultyOrConfig, 'growth');
    return baseGrowth * config.growth;
}

export function difficultyIncomeMultiplier(difficultyOrConfig: DifficultyInput): number {
    const config = resolveConfig(difficultyOrConfig, 'income');
    return config.income;
}

export function difficultyPoachingMultiplier(difficultyOrConfig: DifficultyInput): number {
    const config = resolveConfig(difficultyOrConfig, 'poaching');
    return config.poaching;
}

export function matchInjuryMultiplier(difficultyOrConfig: DifficultyInput, staffDiscount = 1): number {
    const config = resolveConfig(difficultyOrConfig, 'injury');
    return config.injury * clamp(staffDiscount, 0.5, 1);
}

export function careerCanEnd(difficultyOrConfig: DifficultyInput): boolean {
    const config = resolveConfig(difficultyOrConfig, 'name');
    return config.noSacking === false;
}
