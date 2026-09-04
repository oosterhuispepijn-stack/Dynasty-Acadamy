import { DIFFICULTIES } from './constants';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function getDifficultyConfig(difficultyOrWorld) {
    const id = typeof difficultyOrWorld === 'string' ? difficultyOrWorld : difficultyOrWorld?.difficulty;
    return DIFFICULTIES[id] || DIFFICULTIES['academy-director'];
}

export function scaleAiStrength(baseStrength, difficultyOrConfig) {
    const config = typeof difficultyOrConfig?.aiStrength === 'number'
        ? difficultyOrConfig
        : getDifficultyConfig(difficultyOrConfig);
    return clamp((Number(baseStrength) || 0) + config.aiStrength, 1, 99);
}

export function scaleAiSquad(squad, difficultyOrConfig) {
    const config = typeof difficultyOrConfig?.aiStrength === 'number'
        ? difficultyOrConfig
        : getDifficultyConfig(difficultyOrConfig);
    return (squad || []).map(player => {
        const skill = scaleAiStrength(player.skill, config);
        return { ...player, skill, potential: Math.max(skill, player.potential ?? skill) };
    });
}

export function applyGrowthDifficulty(baseGrowth, difficultyOrConfig) {
    const config = typeof difficultyOrConfig?.growth === 'number'
        ? difficultyOrConfig
        : getDifficultyConfig(difficultyOrConfig);
    return baseGrowth * config.growth;
}

export function difficultyIncomeMultiplier(difficultyOrConfig) {
    const config = typeof difficultyOrConfig?.income === 'number'
        ? difficultyOrConfig
        : getDifficultyConfig(difficultyOrConfig);
    return config.income;
}

export function difficultyPoachingMultiplier(difficultyOrConfig) {
    const config = typeof difficultyOrConfig?.poaching === 'number'
        ? difficultyOrConfig
        : getDifficultyConfig(difficultyOrConfig);
    return config.poaching;
}

export function matchInjuryMultiplier(difficultyOrConfig, staffDiscount = 1) {
    const config = typeof difficultyOrConfig?.injury === 'number'
        ? difficultyOrConfig
        : getDifficultyConfig(difficultyOrConfig);
    return config.injury * clamp(staffDiscount, 0.5, 1);
}

export function careerCanEnd(difficultyOrConfig) {
    const config = typeof difficultyOrConfig?.name === 'string'
        ? difficultyOrConfig
        : getDifficultyConfig(difficultyOrConfig);
    return config.noSacking === false;
}
