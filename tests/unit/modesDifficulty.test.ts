import { beforeEach, describe, expect, it } from 'vitest';
import { DIFFICULTIES } from '../../src/logic/constants';
import { generateRandomPlayer } from '../../src/logic/player';
import { setSeed } from '../../src/logic/rng';
import {
    GAME_MODES, canAccessView, filterTasksForMode, getAvailableViews,
    getSafeView, hasDynastyScope
} from '../../src/logic/gameModes';
import {
    applyGrowthDifficulty, careerCanEnd, difficultyIncomeMultiplier,
    difficultyPoachingMultiplier, matchInjuryMultiplier, scaleAiSquad, scaleAiStrength
} from '../../src/logic/difficulty';
import { evaluateFounderObjective, FOUNDER_HOMEGROWN_TARGET } from '../../src/logic/objectives';
import { resolveRestrictedModeDecisions } from '../../src/logic/engine';

beforeEach(() => setSeed(9001));

describe('documented game mode hierarchy', () => {
    it('exposes only Coach systems in Coach Mode', () => {
        expect(getAvailableViews(GAME_MODES.COACH)).toEqual([
            'dashboard', 'manager', 'squad', 'tactics', 'training', 'league', 'matchday',
            'analytics', 'inbox', 'settings'
        ]);
        expect(canAccessView(GAME_MODES.COACH, 'academy')).toBe(false);
        expect(canAccessView(GAME_MODES.COACH, 'finances')).toBe(false);
    });

    it('adds academy and squad-management systems in Manager Mode, but not Dynasty systems', () => {
        const views = getAvailableViews(GAME_MODES.MANAGER);
        ['academy', 'youth-competitions', 'recruitment', 'map', 'scouting', 'shortlist', 'transfers', 'contracts', 'staff', 'coaching']
            .forEach(view => expect(views).toContain(view));
        ['finances', 'facilities', 'competitions', 'legacy']
            .forEach(view => expect(views).not.toContain(view));
        expect(getSafeView('finances', GAME_MODES.MANAGER)).toBe('dashboard');
    });

    it('gives Dynasty and Founder the same full system scope', () => {
        expect(getAvailableViews(GAME_MODES.FOUNDER)).toEqual(getAvailableViews(GAME_MODES.DYNASTY));
        expect(hasDynastyScope(GAME_MODES.DYNASTY)).toBe(true);
        expect(hasDynastyScope(GAME_MODES.FOUNDER)).toBe(true);
        expect(hasDynastyScope(GAME_MODES.MANAGER)).toBe(false);
    });

    it('filters mandatory tasks to reachable screens and supplies a reachable fallback', () => {
        const tasks = [
            { id: 'finance', view: 'finances' },
            { id: 'contracts', view: 'contracts' },
            { id: 'inbox', view: 'inbox' }
        ];
        expect(filterTasksForMode(tasks, GAME_MODES.COACH).map(task => task.id)).toEqual(['inbox']);
        expect(filterTasksForMode(tasks, GAME_MODES.MANAGER).map(task => task.id)).toEqual(['contracts', 'inbox']);
        const fallback = { id: 'fallback', view: 'tactics' };
        expect(filterTasksForMode([{ id: 'finance', view: 'finances' }], GAME_MODES.COACH, fallback)).toEqual([fallback]);
    });

    it('automates decisions owned by hidden departments', () => {
        const club = { gameMode: GAME_MODES.COACH, sponsorDeal: null, reputation: 50, prestige: 50 };
        const world = {
            incomingOffers: [{ id: 'bid' }],
            agentOffer: { player: { id: 1 } },
            recruitmentTargets: [{ player: { id: 2 } }],
            sponsorOffers: [
                { name: 'Low', weekly: 1000, seasons: 1 },
                { name: 'High', weekly: 2000, seasons: 2 }
            ]
        };
        const resolved = resolveRestrictedModeDecisions(club as unknown as Parameters<typeof resolveRestrictedModeDecisions>[0], world as unknown as Parameters<typeof resolveRestrictedModeDecisions>[1], 3);
        expect(resolved.world.incomingOffers).toEqual([]);
        expect(resolved.world.agentOffer).toBeNull();
        expect(resolved.world.recruitmentTargets).toEqual([]);
        expect(resolved.world.sponsorOffers).toBeNull();
        expect(resolved.club.sponsorDeal).toMatchObject({ name: 'High', weekly: 2000, expiresSeason: 5 });
    });
});

describe('difficulty modifier wiring', () => {
    it('scales AI strength and squads monotonically without mutating saved ratings', () => {
        const baseSquad = [{ id: 'ai-1', skill: 60, potential: 65 }] as unknown as NonNullable<Parameters<typeof scaleAiSquad>[0]>;
        const easy = scaleAiSquad(baseSquad, DIFFICULTIES['youth-coach']);
        const normal = scaleAiSquad(baseSquad, DIFFICULTIES['academy-director']);
        const legend = scaleAiSquad(baseSquad, DIFFICULTIES.legend);
        expect(easy[0].skill).toBe(56);
        expect(normal[0].skill).toBe(60);
        expect(legend[0].skill).toBe(68);
        expect(baseSquad[0].skill).toBe(60);
        expect(scaleAiStrength(98, DIFFICULTIES.legend)).toBe(99);
    });

    it('consumes injury and career-ending modifiers directly', () => {
        expect(matchInjuryMultiplier(DIFFICULTIES['youth-coach'])).toBe(0.6);
        expect(matchInjuryMultiplier(DIFFICULTIES.legend, 0.5)).toBe(0.75);
        expect(careerCanEnd(DIFFICULTIES.legend)).toBe(true);
        expect(careerCanEnd(DIFFICULTIES['academy-director'])).toBe(false);
    });

    it('consumes growth, income, and poaching modifiers directly', () => {
        expect(applyGrowthDifficulty(1, DIFFICULTIES['youth-coach'])).toBe(1.3);
        expect(applyGrowthDifficulty(1, DIFFICULTIES.legend)).toBe(0.6);
        expect(difficultyIncomeMultiplier(DIFFICULTIES['dynasty-architect'])).toBe(0.85);
        expect(difficultyPoachingMultiplier(DIFFICULTIES['football-genius'])).toBe(1.8);
    });

    it('defines every gameplay modifier for every difficulty', () => {
        Object.values(DIFFICULTIES).forEach(config => {
            const cfg = config as unknown as Record<string, unknown>;
            ['growth', 'income', 'injury', 'aiStrength', 'poaching'].forEach(key => {
                expect(Number.isFinite(cfg[key]), `${config.name}.${key}`).toBe(true);
            });
        });
    });
});

describe('Founder objective', () => {
    const founderClub = (homegrownCount: number) => {
        const squad = Array.from({ length: 11 }, (_, index) => ({
            ...generateRandomPlayer(index + 1, 24, 24),
            homegrown: index < homegrownCount
        }));
        return { gameMode: GAME_MODES.FOUNDER, squad, tactics: { formation: '4-3-3', lineup: [] } };
    };

    it('completes after a Champions League win with at least 80% homegrown players', () => {
        const result = evaluateFounderObjective({
            club: founderClub(9), competitionId: 'champions', won: true, season: 12, week: 33
        });
        expect(result.completed).toBe(true);
        expect(result.percentage).toBeGreaterThanOrEqual(FOUNDER_HOMEGROWN_TARGET);
        expect(result.completedSeason).toBe(12);
    });

    it('does not complete with eight of eleven homegrown players or for another competition', () => {
        expect(evaluateFounderObjective({
            club: founderClub(8), competitionId: 'champions', won: true, season: 12, week: 33
        }).completed).toBe(false);
        expect(evaluateFounderObjective({
            club: founderClub(11), competitionId: 'europa', won: true, season: 12, week: 33
        }).completed).toBe(false);
    });
});
