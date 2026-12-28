import { describe, it, expect, beforeEach } from 'vitest';
import { setSeed } from '../../src/logic/rng';
import {
    generateRandomPlayer, generateAcademyIntake, generateStartingAcademy, developPlayerAttributes, migratePlayer,
    marketValue, wageDemand, classifyIntake, calculatePlayerRating, generateAttributes,
    displayPositionForAge, positionFitScore, positions
} from '../../src/logic/player';
import { MatchEngine, cardSuspension } from '../../src/logic/match';
import { getFormationSlots } from '../../src/logic/formationLayouts';
import { getDateForWeekAndDay } from '../../src/logic/dateUtils';
import { computeWeeklyFinances, settleBalance } from '../../src/logic/economy';
import { createWorld, processWeeklyTick, processSeasonEnd, migrateGameState, applyInboxAction } from '../../src/logic/engine';
import { teamsForTier, pairingsForRound, sortTable, emptyTable, applyResult, aiSquadStrength, ensureAiSquads, progressAiClubs, tableFromSchedule, playerCupTie } from '../../src/logic/league';
import { applyLeagueResult, applyCupResult, getDueUnplayedFixture } from '../../src/logic/matchFlow';
import { createRecruitmentTarget, applyRecruitAction, applyProtectionAction, processPoachingThreats, progressRecruitmentBattles, RECRUIT_ACTIONS } from '../../src/logic/recruitment';
import { evaluateBid, evaluateContractOffer, playerAcceptsMove, isTransferWindowOpen, generateIncomingOffers, canLoanOut, computeSaleValuation, createSellOnClause, processSellOnClauses, MAX_SELL_ON_PCT } from '../../src/logic/transfers';
import { splitAcademyByAgeGroup, promotionCheck, playYouthRound, computeYouthAwards, previewYouthFixture, createYouthSeason, REGION_DIVISION_SIZE, youthSeasonRounds } from '../../src/logic/youth';
import { getAgeGroup, AGE_GROUPS } from '../../src/logic/constants';
import { DEFAULT_TACTICS, MATCH_PRESETS } from '../../src/logic/constants';
import { createStaffMember, migrateStaffMember, calculateStaffRating, staffFitForClub, staffTraitBonus, POSITIVE_STAFF_TRAITS, NEGATIVE_STAFF_TRAITS } from '../../src/logic/staff';
import { scoutAccuracy, accuracyTier, scoutedEstimate, progressScouting } from '../../src/logic/scouting';
import { deriveProsAndCons } from '../../src/logic/playerDisplay';

import type { Club, Player, World, ScheduleWeek } from '../../src/types/game';

beforeEach(() => setSeed(1234));

const makeClub = (overrides: Partial<Club> = {}): Club => {
    let id = 1;
    return {
        id: 'test-fc', name: 'Test FC', gameMode: 'dynasty', balance: 1000000, reputation: 72, level: 8, prestige: 68, academyLevel: 3, debt: 0,
        squad: Array.from({ length: 20 }, () => generateRandomPlayer(id++, 18, 32)),
        academy: Array.from({ length: 10 }, () => generateRandomPlayer(id++, 13, 18, true)),
        transferList: [], sponsorDeal: null, staffList: [],
        stadium: { name: 'Test Arena', capacity: 2500 },
        facilities: { trainingGround: 1, youthCampus: 1, medicalCenter: 1, dataHub: 1 },
        staff: { headOfYouth: { name: 'A', skill: 75, wage: 5000 }, coach: { name: 'B', skill: 82, wage: 8000 } },
        tactics: { ...DEFAULT_TACTICS },
        dna: { academyFocus: 80, attackingStyle: 65, type: 'technique' },
        ...overrides
    };
};

describe('player generation', () => {
    it('creates a full player model', () => {
        const p = generateRandomPlayer(1, 16, 20, true);
        expect(p.personality).toBeDefined();
        expect(p.hidden.workRate).toBeGreaterThan(0);
        expect(p.attributes.ballControl).toBeGreaterThan(0);
        expect(p.attributes.teamwork).toBeGreaterThan(0);
        expect(p.decisionProfile).toBeTruthy();
        expect(p.careerGoal).toBeTruthy();
        expect(p.potential).toBeGreaterThanOrEqual(p.skill);
        expect(['youth-scholarship', 'professional']).toContain(p.contract.type);
    });

    it('is deterministic with a seed', () => {
        setSeed(99);
        const a = generateRandomPlayer(1, 16, 20);
        setSeed(99);
        const b = generateRandomPlayer(1, 16, 20);
        expect(a.name).toBe(b.name);
        expect(a.skill).toBe(b.skill);
    });

    it('migrates old-shape players', () => {
        const old = {
            id: 1, name: 'Old Guy', age: 25, position: 'MID', skill: 60, potential: 70, form: 50,
            attributes: { pace: 60, shooting: 55, passing: 62, dribbling: 58, defending: 50, physical: 61, goalkeeping: 10, mentality: 59 },
            contract: { wage: 100, years: 1, goal: 'x' }, stats: { appearances: 3, goals: 1 }
        };
        const migrated = migratePlayer(old as unknown as Parameters<typeof migratePlayer>[0]) as unknown as Player;
        expect(migrated.personality).toBeDefined();
        expect(migrated.hidden).toBeDefined();
        expect(migrated.attributes!.stamina).toBeGreaterThan(0);
        expect(migrated.promises).toEqual([]);
        expect(migrated.stats!.yellowCards).toBe(0);
        expect(migrated.position).toBe('CM');
    });

    it('respects the dynamic potential cap in development', () => {
        let p = generateRandomPlayer(1, 18, 18, true);
        p = { ...p, dynamicPotential: p.skill };
        const developed = developPlayerAttributes(p, 1);
        expect(developed.skill).toBe(p.skill);
    });

    it('classifies intakes', () => {
        const intake = generateAcademyIntake(1, 5);
        expect(['golden', 'strong', 'standard']).toContain(classifyIntake(intake));
    });

    it('computes market value and wage demands', () => {
        const p = generateRandomPlayer(1, 21, 21);
        expect(marketValue(p)).toBeGreaterThan(10000);
        expect(wageDemand(p, 50)).toBeGreaterThan(400);
    });

    it('uses detailed positions and only shows broad position labels for U13 players', () => {
        expect(positions).toContain('RB');
        expect(positions).toContain('CDM');
        expect(positions).toContain('LW');
        expect(displayPositionForAge('CB', 13)).toBe('DEF');
        expect(displayPositionForAge('CB', 14)).toBe('CB');
        expect(positionFitScore('CB', 'CB')).toBe(3);
        expect(positionFitScore('RB', 'RWB')).toBe(2);
        expect(positionFitScore('ST', 'CB')).toBe(0);
        const striker = generateRandomPlayer(1, 20, 20, false, { position: 'ST' });
        expect(striker.position).toBe('ST');
        expect(striker.skill).toBe(calculatePlayerRating('ST', striker.attributes));
    });
});

describe('match engine', () => {
    it('produces a full match result with events and stats', () => {
        const home = { name: 'H', squad: Array.from({ length: 15 }, (_, i) => generateRandomPlayer(i + 1, 20, 30)), tactics: DEFAULT_TACTICS };
        const away = { name: 'A', squad: Array.from({ length: 15 }, (_, i) => generateRandomPlayer(i + 100, 20, 30)), tactics: { ...DEFAULT_TACTICS, formation: '4-4-2', style: 'counter-attack' } };
        const result = MatchEngine.simulate(home, away);
        expect(result.homeGoals).toBeGreaterThanOrEqual(0);
        expect(result.stats.possession[0] + result.stats.possession[1]).toBe(100);
        expect(result.momentum.length).toBe(6);
        // 22 starters, plus any forced substitutions after in-match injuries.
        expect(result.playedPlayers.length).toBeGreaterThanOrEqual(22);
        expect(Object.keys(result.ratings).length).toBeGreaterThan(0);
        expect(result.scorers.length).toBe(result.homeGoals + result.awayGoals);
    });

    it('respects formation shape when picking the eleven', () => {
        const squad = Array.from({ length: 20 }, (_, i) => generateRandomPlayer(i + 1, 20, 30));
        const eleven = MatchEngine.getBestEleven(squad, '4-3-3');
        expect(eleven.length).toBe(11);
    });

    it('treats exact detailed positions as natural fits for formation slots', () => {
        const squad = [
            generateRandomPlayer(1, 25, 25, false, { position: 'GK' }),
            ...['LB', 'CB', 'CB', 'RB'].map((position, i) => generateRandomPlayer(i + 2, 25, 25, false, { position })),
            ...['CM', 'CDM', 'CM'].map((position, i) => generateRandomPlayer(i + 6, 25, 25, false, { position })),
            ...['LW', 'ST', 'RW'].map((position, i) => generateRandomPlayer(i + 9, 25, 25, false, { position }))
        ];
        const eleven = MatchEngine.getBestEleven(squad, '4-3-3');
        expect(eleven).toHaveLength(11);
        expect(eleven.every(slot => slot.naturalFit)).toBe(true);
    });

    it('excludes injured and suspended players when possible', () => {
        const squad = Array.from({ length: 20 }, (_, i) => generateRandomPlayer(i + 1, 20, 30));
        squad[0].injury = { type: 'Test', weeksOut: 4 };
        squad[1].suspension = 1;
        const eleven = MatchEngine.getBestEleven(squad, '4-3-3');
        const ids = eleven.map(s => s.player.id);
        expect(ids).not.toContain(squad[0].id);
        expect(ids).not.toContain(squad[1].id);
    });
});

describe('AI squad persistence', () => {
    it('creates pyramid clubs with persistent squads, a formation, and squad-derived strength', () => {
        const world = createWorld('Me FC', { tier: 2 });
        world.aiClubs.forEach(c => {
            expect(c.squad!.length).toBeGreaterThanOrEqual(16);
            expect(c.formation).toBeTruthy();
            expect(c.strength).toBe(aiSquadStrength(c.squad!));
        });
    });

    it('migrates squadless AI clubs from old saves', () => {
        const upgraded = ensureAiSquads([{ name: 'Old Club', tier: 2, strength: 65 }]) as unknown as Array<{ squad: Player[]; formation: string }>;
        expect(upgraded[0].squad.length).toBeGreaterThan(0);
        expect(upgraded[0].formation).toBeTruthy();
        // Existing strength is kept as the generation target, then squads drive it.
        expect(aiSquadStrength(upgraded[0].squad)).toBeGreaterThan(40);
    });

    it('ages, retires, and regenerates AI squads across seasons without drift out of bounds', () => {
        let clubs = createWorld('Me FC', { tier: 2 }).aiClubs;
        for (let season = 0; season < 5; season++) clubs = progressAiClubs(clubs);
        clubs.forEach(c => {
            expect(c.squad!.length).toBeGreaterThanOrEqual(16);
            expect(c.strength).toBeGreaterThan(30);
            expect(c.strength).toBeLessThanOrEqual(95);
            c.squad!.forEach(p => {
                expect(p.age).toBeLessThan(40);
                expect(p.skill).toBeGreaterThanOrEqual(30);
            });
        });
    });
});

describe('live match engine', () => {
    const makeTeams = () => ({
        home: { name: 'H', squad: Array.from({ length: 18 }, (_, i) => generateRandomPlayer(i + 1, 20, 30)), tactics: DEFAULT_TACTICS },
        away: { name: 'A', squad: Array.from({ length: 18 }, (_, i) => generateRandomPlayer(i + 100, 20, 30)), tactics: { ...DEFAULT_TACTICS, formation: '4-4-2' } }
    });

    it('steps minute by minute and finalizes into the classic result shape', () => {
        const { home, away } = makeTeams();
        const state = MatchEngine.createLive(home, away, {});
        expect(state.minute).toBe(0);
        MatchEngine.stepLive(state, 45);
        expect(state.minute).toBe(45);
        expect(state.finished).toBe(false);
        MatchEngine.stepLive(state, 45);
        expect(state.finished).toBe(true);
        const result = MatchEngine.finalizeLive(state);
        expect(result.momentum.length).toBe(6);
        expect(result.scorers.length).toBe(result.homeGoals + result.awayGoals);
        expect(result.playedPlayers.length).toBeGreaterThanOrEqual(22);
        expect(result.stats.possession[0] + result.stats.possession[1]).toBe(100);
    });

    it('allows substitutions up to five and rejects the sixth', () => {
        const { home, away } = makeTeams();
        const state = MatchEngine.createLive(home, away, {});
        MatchEngine.stepLive(state, 10);
        while (state.home.subsUsed < 5 && state.home.bench.length > 0) {
            const out = state.home.eleven.find(s => s.enteredMinute === 0 && s.player.position !== 'GK')!;
            const outcome = MatchEngine.substituteLive(state, 'home', out.player.id, state.home.bench[0].id);
            expect(outcome.ok).toBe(true);
        }
        expect(state.home.subsUsed).toBe(5);
        const denied = MatchEngine.substituteLive(state, 'home', state.home.eleven[1].player.id, state.home.bench[0]?.id);
        expect(denied.ok).toBe(false);
        // Substituted players still count as participants for ratings/appearances.
        MatchEngine.stepLive(state, 90);
        const result = MatchEngine.finalizeLive(state);
        expect(result.playedPlayers.length).toBeGreaterThanOrEqual(27);
    });

    it('applies tactical presets on top of base tactics and lets the AI side react', () => {
        const { home, away } = makeTeams();
        const state = MatchEngine.createLive(home, away, { aiSides: ['away'] });
        MatchEngine.applyPresetLive(state, 'home', 'all-out-attack');
        expect(state.home.preset).toBe('all-out-attack');
        expect(state.home.tactics.tempo).toBe(Math.min(100, DEFAULT_TACTICS.tempo + MATCH_PRESETS['all-out-attack'].tempo));
        MatchEngine.stepLive(state, 90);
        expect(state.finished).toBe(true);
        // At least ten AI players remain on the pitch (barring red cards).
        expect(state.away.eleven.length).toBeGreaterThanOrEqual(9);
        const result = MatchEngine.finalizeLive(state);
        expect(result.result).toMatch(/[HAD]/);
    });
});

describe('live match engine — subs, fatigue, cards, tactics', () => {
    // Squad with controllable stamina/personality so behaviour is testable.
    const squad = (idBase: number, count: number, over: { stamina?: number; composure?: number; professionalism?: number } = {}) => Array.from({ length: count }, (_, i) => {
        const p = generateRandomPlayer(idBase + i, 24, 26);
        return {
            ...p,
            fitness: 100,
            attributes: { ...p.attributes, stamina: over.stamina ?? p.attributes.stamina },
            personality: {
                ...p.personality,
                composure: over.composure ?? p.personality.composure,
                professionalism: over.professionalism ?? p.personality.professionalism
            }
        };
    });
    const teams = (over: { home?: { stamina?: number; composure?: number; professionalism?: number }; away?: { stamina?: number; composure?: number; professionalism?: number }; homeTactics?: Record<string, unknown>; awayTactics?: Record<string, unknown> } = {}) => ({
        home: { name: 'H', squad: squad(1, 18, over.home), tactics: { ...DEFAULT_TACTICS, ...(over.homeTactics || {}) } },
        away: { name: 'A', squad: squad(100, 18, over.away), tactics: { ...DEFAULT_TACTICS, ...(over.awayTactics || {}) } }
    });

    it('tracks minutes for late substitutes and the players they replace', () => {
        setSeed(3);
        const { home, away } = teams();
        const state = MatchEngine.createLive(home, away, {});
        MatchEngine.stepLive(state, 80);
        const out = state.home.eleven.find(s => s.enteredMinute === 0 && s.player.position !== 'GK')!;
        const benchPlayer = state.home.bench[0];
        const res = MatchEngine.substituteLive(state, 'home', out.player.id, benchPlayer.id);
        expect(res.ok).toBe(true);
        MatchEngine.stepLive(state, 10);
        const result = MatchEngine.finalizeLive(state);
        expect(result.minutes[out.player.id]).toBe(80);
        expect(result.minutes[benchPlayer.id]).toBe(10);
    });

    it('makes an injured player hobble (visible strength penalty) when no sub is possible', () => {
        setSeed(1);
        const home = { name: 'H', squad: squad(1, 11), tactics: DEFAULT_TACTICS };
        const away = { name: 'A', squad: squad(100, 11), tactics: DEFAULT_TACTICS };
        const state = MatchEngine.createLive(home, away, {});
        expect(state.home.bench.length).toBe(0); // no substitutes available
        const strengthBefore = state.home.strength!;
        const slot = state.home.eleven.find(s => s.player.position !== 'GK')!;
        MatchEngine.forceInjurySub(state, 'home', slot);
        expect(slot.hobbled).toBe(true);
        expect(state.home.eleven.length).toBe(11); // stays on the pitch
        expect(state.home.strength).toBeLessThan(strengthBefore);
    });

    it('drains more fitness under high tempo, pressing, and gegenpressing', () => {
        setSeed(5);
        const { home, away } = teams({
            home: { stamina: 50 }, away: { stamina: 50 },
            homeTactics: { style: 'gegenpressing', tempo: 95, pressingHeight: 95 },
            awayTactics: { style: 'defensive-block', tempo: 15, pressingHeight: 15 }
        });
        const state = MatchEngine.createLive(home, away, {});
        MatchEngine.stepLive(state, 90);
        const result = MatchEngine.finalizeLive(state);
        const avg = (side: typeof state.home) => {
            const ids = side.eleven.map(s => s.player.id);
            return ids.reduce((a: number, id) => a + result.fitness[id], 0) / ids.length;
        };
        const homeFit = avg(state.home);
        const awayFit = avg(state.away);
        expect(homeFit).toBeLessThan(awayFit);
        expect(homeFit).toBeLessThan(100); // fitness actually dropped
    });

    it('consumes the gegenpressing fatigue modifier (style alone tires players more)', () => {
        const runStyle = (style: string) => {
            setSeed(9);
            const home = { name: 'H', squad: squad(1, 11, { stamina: 50 }), tactics: { ...DEFAULT_TACTICS, style, tempo: 50, pressingHeight: 50 } };
            const away = { name: 'A', squad: squad(100, 11, { stamina: 50 }), tactics: DEFAULT_TACTICS };
            const state = MatchEngine.createLive(home, away, {});
            MatchEngine.stepLive(state, 90);
            const result = MatchEngine.finalizeLive(state);
            const ids = state.home.eleven.map(s => s.player.id);
            return ids.reduce((a: number, id) => a + result.fitness[id], 0) / ids.length;
        };
        // Gegenpressing carries fatigue 1.5; possession has no fatigue factor.
        expect(runStyle('gegenpressing')).toBeLessThan(runStyle('possession'));
    });

    it('applies red-card and yellow-accumulation suspension rules', () => {
        expect(cardSuspension({ redCards: 1 })).toBe(1);
        expect(cardSuspension({ yellowCards: 1, priorSeasonYellows: 4 })).toBe(1); // 5th yellow
        expect(cardSuspension({ yellowCards: 1, priorSeasonYellows: 3 })).toBe(0); // only 4
        expect(cardSuspension({ redCards: 1, yellowCards: 1, priorSeasonYellows: 4 })).toBe(2); // red + accrual
        expect(cardSuspension({})).toBe(0);
    });

    it('turns a second yellow into a red (sent off) in live play', () => {
        for (const seed of [1, 2, 3, 7, 11, 21]) {
            setSeed(seed);
            const { home, away } = teams();
            const result = MatchEngine.simulate(home, away, {});
            const yellows: Record<string, number> = {};
            result.cards.forEach(c => { if (c.card === 'yellow') yellows[c.playerId] = (yellows[c.playerId] || 0) + 1; });
            Object.entries(yellows).forEach(([id, n]) => {
                if (n >= 2) {
                    expect(result.cards.some(c => c.playerId === Number(id) && c.card === 'red')).toBe(true);
                }
            });
        }
    });

    it('changes formation live, remapping on-pitch players with no duplicates or losses', () => {
        setSeed(4);
        const { home, away } = teams();
        const state = MatchEngine.createLive(home, away, {});
        MatchEngine.stepLive(state, 30);
        const before = state.home.eleven.map(s => Number(s.player.id)).sort((a, b) => a - b);
        const res = MatchEngine.setLiveFormation(state, 'home', '3-5-2');
        expect(res.ok).toBe(true);
        expect(state.home.tactics.formation).toBe('3-5-2');
        const after = state.home.eleven.map(s => Number(s.player.id));
        expect(new Set(after).size).toBe(after.length); // no duplicates
        expect([...after].sort((a, b) => a - b)).toEqual(before); // nobody dropped or added
        const slots = getFormationSlots('3-5-2');
        expect(state.home.eleven[0].pitch!.role).toBe(slots[0].role);
    });

    it('supports live tactical sliders and playing-style changes beyond presets', () => {
        setSeed(2);
        const { home, away } = teams();
        const state = MatchEngine.createLive(home, away, {});
        MatchEngine.stepLive(state, 20);
        expect(MatchEngine.setLiveTactic(state, 'home', 'tempo', 80).ok).toBe(true);
        expect(state.home.tactics.tempo).toBe(80);
        expect(MatchEngine.setLiveTactic(state, 'home', 'pressingHeight', 30).ok).toBe(true);
        expect(state.home.tactics.pressingHeight).toBe(30);
        expect(MatchEngine.setLiveTactic(state, 'home', 'style', 'counter-attack').ok).toBe(true);
        expect(state.home.tactics.style).toBe('counter-attack');
        expect(state.home.preset).toBe('custom');
        expect(MatchEngine.setLiveTactic(state, 'home', 'style', 'not-a-style').ok).toBe(false);
    });

    it('half-time talks react to player personality', () => {
        setSeed(1);
        const { home, away } = teams({
            home: { composure: 18, professionalism: 18 }, // cool, professional heads
            away: { composure: 4, professionalism: 4 }     // hot-heads
        });
        const state = MatchEngine.createLive(home, away, {});
        // Too early: talks are a half-time action.
        expect(MatchEngine.applyHalfTimeTalk(state, 'home', 'demanding').ok).toBe(false);
        MatchEngine.stepLive(state, 45);
        const strengthBefore = state.home.strength;
        const hi = MatchEngine.applyHalfTimeTalk(state, 'home', 'demanding');
        const lo = MatchEngine.applyHalfTimeTalk(state, 'away', 'demanding');
        expect(hi.ok).toBe(true);
        expect(hi.talkModifier).toBeGreaterThan(0);          // steady heads respond
        expect(hi.talkModifier).toBeGreaterThan(lo.talkModifier!); // hot-heads respond worse
        expect(state.home.strength).toBeGreaterThan(strengthBefore!); // boost is applied
    });

    it('is deterministic under setSeed', () => {
        const { home, away } = teams();
        const run = () => { setSeed(42); return MatchEngine.simulate(home, away, {}); };
        const a = run();
        const b = run();
        expect(a.homeGoals).toBe(b.homeGoals);
        expect(a.awayGoals).toBe(b.awayGoals);
        expect(a.cards.length).toBe(b.cards.length);
        expect(JSON.stringify(a.minutes)).toBe(JSON.stringify(b.minutes));
        expect(JSON.stringify(a.fitness)).toBe(JSON.stringify(b.fitness));
    });

    it('feeds accumulated fatigue back into team strength during play', () => {
        setSeed(5);
        // Low stamina + a fatigue-heavy, high-tempo, high-press setup: this side
        // should visibly tire, and that tiredness must show up in team strength
        // even with no substitutions or tactical changes to trigger a recompute.
        const home = { name: 'H', squad: squad(1, 11, { stamina: 30 }), tactics: { ...DEFAULT_TACTICS, style: 'gegenpressing', tempo: 95, pressingHeight: 95 } };
        const away = { name: 'A', squad: squad(100, 11, { stamina: 30 }), tactics: { ...DEFAULT_TACTICS, style: 'gegenpressing', tempo: 95, pressingHeight: 95 } };
        const state = MatchEngine.createLive(home, away, {});
        const strengthAtKickoff = state.home.strength!;
        MatchEngine.stepLive(state, 85); // no subs, no tactic changes
        expect(state.home.eleven.length).toBe(11); // nobody sent off, so it's pure fatigue
        expect(state.home.strength).toBeLessThan(strengthAtKickoff);
    });

    it('weights goalscoring toward the better finisher in a slot', () => {
        setSeed(1);
        const clinical = { ...generateRandomPlayer(1, 24, 26), position: 'ST', attributes: { ...generateRandomPlayer(2, 24, 26).attributes, shooting: 99 } };
        const poor = { ...generateRandomPlayer(3, 24, 26), position: 'ST', attributes: { ...generateRandomPlayer(4, 24, 26).attributes, shooting: 10 } };
        const slots = [{ player: clinical, naturalFit: true }, { player: poor, naturalFit: true }];
        let clinicalGoals = 0;
        for (let i = 0; i < 400; i++) {
            const scorer = MatchEngine.pickScorer(slots);
            if (scorer && scorer.id === clinical.id) clinicalGoals++;
        }
        expect(clinicalGoals).toBeGreaterThan(200); // the 99-rated finisher scores far more often
    });
});

describe('dates and league helpers', () => {
    it('adds break days to later weeks', () => {
        const early = getDateForWeekAndDay(1, 1);
        const late = getDateForWeekAndDay(20, 1);
        expect(late.getTime()).toBeGreaterThan(early.getTime());
    });

    it('generates valid round-robin pairings', () => {
        const teams = Array.from({ length: 18 }, (_, i) => `T${i}`);
        const seen = new Set();
        const round = pairingsForRound(teams, 0);
        expect(round.length).toBe(9);
        round.forEach(m => {
            expect(seen.has(m.home)).toBe(false);
            expect(seen.has(m.away)).toBe(false);
            seen.add(m.home); seen.add(m.away);
        });
    });

    it('sorts tables by points then goal difference', () => {
        const table = emptyTable(['A', 'B']);
        applyResult(table, 'A', 'B', 3, 0);
        const sorted = sortTable(table);
        expect(sorted[0].name).toBe('A');
        expect(sorted[0].points).toBe(3);
    });
});

describe('economy', () => {
    it('computes a full balance sheet', () => {
        const club = makeClub();
        const world = createWorld(club.name, { tier: 2 });
        const finances = computeWeeklyFinances(club, world);
        expect(finances.income.tickets).toBeGreaterThan(0);
        expect(finances.income.merchandise).toBeGreaterThan(0);
        expect(finances.income.broadcast).toBeGreaterThan(0);
        expect(finances.expenses.squadWages).toBeGreaterThan(0);
        expect(finances.expenses.maintenance).toBeGreaterThan(0);
    });

    it('converts negative balances to debt', () => {
        const { balance, debt } = settleBalance({ balance: 1000, debt: 0 }, -5000);
        expect(balance).toBe(0);
        expect(debt).toBe(4000);
    });

    it('repays debt from positive balances', () => {
        const { debt } = settleBalance({ balance: 100000, debt: 10000 }, 0);
        expect(debt).toBeLessThan(10000);
    });
});

describe('economy long-term balance (regression)', () => {
    const fullSquadClub = (opts: { rep?: number; prestige?: number; academyLevel?: number; squad?: number; capacity?: number } = {}): Club => {
        setSeed(4321);
        let id = 1;
        return {
            id: 'bal-fc', name: 'Bal FC', gameMode: 'dynasty', balance: 500000, reputation: opts.rep ?? 60, level: 8, prestige: opts.prestige ?? 55,
            academyLevel: opts.academyLevel ?? 2, debt: 0,
            squad: Array.from({ length: opts.squad ?? 20 }, () => generateRandomPlayer(id++, 22, 28)),
            academy: Array.from({ length: 8 }, () => generateRandomPlayer(id++, 14, 18, true)),
            transferList: [], sponsorDeal: null, staffList: [],
            stadium: { name: 'Arena', capacity: opts.capacity ?? 2500 },
            facilities: { trainingGround: 1, youthCampus: 1, medicalCenter: 1, dataHub: 1 },
            staff: { headOfYouth: { name: 'A', skill: 75, wage: 5000 }, coach: { name: 'B', skill: 82, wage: 8000 } },
            tactics: { ...DEFAULT_TACTICS }, dna: { academyFocus: 80, attackingStyle: 65, type: 'technique' }
        };
    };

    it('keeps a full-squad base-tier (Championship) club near break-even, not in a death spiral', () => {
        const club = fullSquadClub();
        const world = createWorld(club.name, { tier: 2 });
        const net = computeWeeklyFinances(club, world).net;
        // The default start tier must not bleed money just for fielding a normal squad.
        expect(net).toBeGreaterThan(-25000);
    });

    it('rewards climbing the pyramid — higher tiers out-earn lower tiers', () => {
        const club = fullSquadClub();
        const netAt = (tier: number) => computeWeeklyFinances(club, { ...createWorld(club.name, { tier }), playerTier: tier }).net;
        expect(netAt(1)).toBeGreaterThan(netAt(2));
        expect(netAt(2)).toBeGreaterThan(netAt(3));
        expect(netAt(3)).toBeGreaterThan(netAt(4));
        expect(netAt(1)).toBeGreaterThan(0); // top flight is comfortably profitable
    });

    it('a club maintaining a full squad across 5 seasons stays solvent', () => {
        setSeed(2024);
        let club = fullSquadClub();
        let world = createWorld(club.name, { tier: 2 });
        let idc = 6000;
        for (let s = 1; s <= 5; s++) {
            for (let w = 1; w <= 34; w++) {
                const tick = processWeeklyTick({ club, world, week: w, season: s, playerIdCounter: idc, settings: {} });
                club = tick.club; world = tick.world; idc = tick.playerIdCounter;
                (world.inbox || []).filter(i => Array.isArray(i.actions) && !i.resolved).forEach(item => {
                    const out = applyInboxAction(club, world, item as unknown as Parameters<typeof applyInboxAction>[2], (item.actions as Array<{ id: string }>)[0].id);
                    club = out.club; world = out.world;
                });
            }
            const teams = teamsForTier(world.aiClubs, world.playerTier, club.name, world.playerTier);
            const schedule = [{ week: 1, season: s, matches: [{ home: club.name, away: teams[1], played: true, homeGoals: 2, awayGoals: 1, matchDay: 6 }] }];
            const roll = processSeasonEnd({ club, world, season: s, schedule, playerIdCounter: idc });
            club = roll.club; world = roll.world; idc = roll.playerIdCounter;
            // Model an active manager keeping the squad topped up (signings/renewals).
            while (club.squad.length < 18) {
                club = { ...club, squad: [...club.squad, generateRandomPlayer(idc++, 22, 27)] };
            }
        }
        // Net worth hasn't collapsed into deep, unrecoverable debt.
        expect(club.balance - (club.debt || 0)).toBeGreaterThan(-1000000);
    });
});

describe('manual sale and sell-on clauses', () => {
    const seller = (skill = 72) => ({ ...generateRandomPlayer(1, 24, 24), skill, potential: 82 });

    it('trades up-front fee for a bigger sell-on percentage', () => {
        const p = seller();
        const world = createWorld('S FC', { tier: 2 });
        const none = computeSaleValuation(p, 0, world);
        const big = computeSaleValuation(p, MAX_SELL_ON_PCT, world);
        expect(none.fee).toBeGreaterThan(big.fee);              // more sell-on => less cash now
        expect(none.fee).toBeLessThanOrEqual(marketValue(p));   // "sell now" discount vs. market
        expect(big.sellOnPct).toBe(MAX_SELL_ON_PCT);
        expect(typeof big.buyer).toBe('string');
        expect(big.buyer.length).toBeGreaterThan(0);
    });

    it('pays out a share when the buyer resells, and a 0% clause never pays', () => {
        const clause = createSellOnClause({ player: seller(), buyer: 'Rival FC', sellOnPct: 20, fee: 1000000, season: 1 });
        let paid = 0;
        for (let seed = 0; seed < 40; seed++) {
            setSeed(seed);
            const res = processSellOnClauses([{ ...clause }], 3); // aged 2 seasons -> eligible
            if (res.payouts.length) {
                paid++;
                expect(res.payouts[0].amount).toBe(Math.round(res.payouts[0].resaleFee * 20 / 100));
                expect(res.clauses.length).toBe(0); // consumed on resale
            }
        }
        expect(paid).toBeGreaterThan(0);

        const zero = createSellOnClause({ player: seller(), buyer: 'Rival FC', sellOnPct: 0, fee: 1000000, season: 1 });
        for (let seed = 0; seed < 15; seed++) {
            setSeed(seed);
            expect(processSellOnClauses([{ ...zero }], 3).payouts.length).toBe(0);
        }
    });

    it('does not resolve before the clause ages, and expires it after a few seasons', () => {
        setSeed(1);
        const clause = createSellOnClause({ player: seller(), buyer: 'Rival', sellOnPct: 20, fee: 500000, season: 1 });
        const sameSeason = processSellOnClauses([{ ...clause }], 1); // age 0
        expect(sameSeason.payouts.length).toBe(0);
        expect(sameSeason.clauses.length).toBe(1); // still active
        const old = processSellOnClauses([{ ...clause }], 6); // age 5 >= maxAge 4
        expect(old.clauses.length).toBe(0); // expired
    });

    it('resolves an outstanding sell-on clause through the season rollover', () => {
        let result = null;
        for (let seed = 0; seed < 60 && !result; seed++) {
            setSeed(seed);
            const club = makeClub();
            let world = createWorld(club.name, { tier: 2 });
            const clause = createSellOnClause({ player: { id: 999, name: 'Ex Player' }, buyer: 'Rival FC', sellOnPct: 25, fee: 2000000, season: 1 });
            world = { ...world, sellOnClauses: [clause] };
            const teams = teamsForTier(world.aiClubs, world.playerTier, club.name, world.playerTier);
            const schedule = [{ week: 1, season: 2, matches: [{ home: club.name, away: teams[1], played: true, homeGoals: 1, awayGoals: 1, matchDay: 6 }] }];
            const roll = processSeasonEnd({ club, world, season: 2, schedule, playerIdCounter: 9000 });
            if (roll.summary.events.some(e => e.includes('Sell-on'))) {
                result = { clauses: roll.world.sellOnClauses };
            }
        }
        expect(result).toBeTruthy();
        // The resolved clause is consumed and no longer outstanding.
        expect((result!.clauses || []).some(c => c.playerName === 'Ex Player')).toBe(false);
    });
});

describe('engine weekly tick and season rollover', () => {
    it('runs a weekly tick without errors and produces a report', () => {
        const club = makeClub();
        const world = createWorld(club.name, { tier: 2 });
        const tick = processWeeklyTick({ club, world, week: 2, season: 1, playerIdCounter: 500, settings: {} });
        expect(tick.world.weeklyReport).toBeDefined();
        expect((tick.world.weeklyReport as { finance: { income: { total: number } } }).finance.income.total).toBeGreaterThan(0);
        expect(tick.club.squad.length).toBe(20);
    });

    it('rolls a season over with intake, aging, and history', () => {
        const club = makeClub();
        const world = createWorld(club.name, { tier: 2 });
        const teams = teamsForTier(world.aiClubs, 2, club.name, 2);
        const schedule = [{
            week: 1, season: 1,
            matches: [{ home: club.name, away: teams[1], played: true, homeGoals: 2, awayGoals: 0, matchDay: 6 }]
        }];
        const before = club.squad[0].age;
        const rollover = processSeasonEnd({ club, world, season: 1, schedule, playerIdCounter: 500 });
        expect(rollover.summary.position).toBeGreaterThanOrEqual(1);
        expect((rollover.world.legacy.seasonHistory as unknown[]).length).toBe(1);
        const survivor = rollover.club.squad.find(p => p.name === club.squad[0].name);
        if (survivor) expect(survivor.age).toBe(before + 1);
        expect(rollover.club.academy.length).toBeGreaterThan(0);
        expect(rollover.summary.intake!.names.length).toBeGreaterThan(0);
    });

    it('migrates a legacy save to the full model', () => {
        const legacyClub = {
            name: 'Old FC', balance: 5,
            squad: [{ id: 1, name: 'Old Guy', age: 25, position: 'MID', skill: 60, potential: 70, form: 50, contract: { wage: 100, years: 1, goal: 'x' }, stats: { appearances: 3, goals: 1 } }],
            academy: [], stadium: { name: 'X', capacity: 2500 },
            facilities: { trainingGround: 1, youthCampus: 1, medicalCenter: 1, dataHub: 1 },
            staff: {}, dna: { academyFocus: 60, attackingStyle: 50 }, leagueName: 'League Two'
        };
        const migrated = migrateGameState(legacyClub, undefined);
        expect(migrated.world.playerTier).toBe(4);
        expect(migrated.club.squad[0].personality).toBeDefined();
        expect(migrated.club.tactics.formation).toBe('4-3-3');
    });

    it('survives three consecutive seasons', () => {
        let club = makeClub();
        let world = createWorld(club.name, { tier: 2 });
        let idc = 500;
        for (let s = 1; s <= 3; s++) {
            for (let w = 1; w <= 34; w++) {
                const tick = processWeeklyTick({ club, world, week: w, season: s, playerIdCounter: idc, settings: {} });
                club = tick.club; world = tick.world; idc = tick.playerIdCounter;
                const actionable = (world.inbox || []).filter(i => Array.isArray(i.actions) && !i.resolved);
                for (const item of actionable) {
                    const out = applyInboxAction(club, world, item as unknown as Parameters<typeof applyInboxAction>[2], (item.actions as Array<{ id: string }>)[0].id);
                    club = out.club; world = out.world;
                }
            }
            const teams = teamsForTier(world.aiClubs, world.playerTier, club.name, world.playerTier);
            const schedule = [{ week: 1, season: s, matches: [{ home: club.name, away: teams[1], played: true, homeGoals: 1, awayGoals: 1, matchDay: 6 }] }];
            const rollover = processSeasonEnd({ club, world, season: s, schedule, playerIdCounter: idc });
            club = rollover.club; world = rollover.world; idc = rollover.playerIdCounter;
        }
        expect((world.legacy.seasonHistory as unknown[]).length).toBe(3);
        expect(club.academy.length).toBeGreaterThan(0);
        expect(world.playerTier).toBeGreaterThanOrEqual(1);
        expect(world.playerTier).toBeLessThanOrEqual(4);
    });
});

describe('match completion and calendar advance', () => {
    // Builds a club whose squad has known, sequential ids so we can assert on
    // per-player stats after a result is applied.
    const makeMatchClub = (): Club => {
        let id = 1;
        return {
            id: 'test-fc', name: 'Test FC', gameMode: 'dynasty', reputation: 60, prestige: 50, balance: 100000, level: 8, academyLevel: 3, debt: 0,
            squad: Array.from({ length: 16 }, () => generateRandomPlayer(id++, 20, 30)),
            academy: [], transferList: [], sponsorDeal: null, staffList: [],
            stadium: { name: 'Test Arena', capacity: 2500 },
            facilities: { trainingGround: 1, youthCampus: 1, medicalCenter: 1, dataHub: 1 },
            staff: { headOfYouth: { name: 'A', skill: 75, wage: 5000 }, coach: { name: 'B', skill: 82, wage: 8000 } },
            tactics: { ...DEFAULT_TACTICS },
            dna: { academyFocus: 80, attackingStyle: 65, type: 'technique' }
        };
    };

    // A minimal result in the shape MatchEngine.finalizeLive produces, with just
    // the fields the completion flow reads.
    const makeResult = (playedIds: Array<number | string>, { home = 2, away = 0, result = 'H', scorers = [] as Array<number | string> } = {}) => ({
        homeGoals: home, awayGoals: away, result,
        scorers, assists: [], cards: [], injuries: [], ratings: {},
        playedPlayers: playedIds,
        homeCleanSheet: away === 0, awayCleanSheet: home === 0,
        events: [], stats: {}, momentum: []
    }) as unknown as Parameters<typeof applyLeagueResult>[0]['result'];

    const leagueWeekSchedule = (week: number, club: Club, world: World): ScheduleWeek => {
        const teams = teamsForTier(world.aiClubs, world.playerTier, club.name, world.playerTier);
        const matches = [
            { home: club.name, away: teams[1], played: false, homeGoals: null, awayGoals: null, matchDay: 7 }
        ];
        for (let i = 2; i + 1 < teams.length; i += 2) {
            matches.push({ home: teams[i], away: teams[i + 1], played: false, homeGoals: null, awayGoals: null, matchDay: 7 });
        }
        return { week, season: 1, matches };
    };

    it('applies a league result and preserves it through the following weekly tick (Sunday auto-advance)', () => {
        const club = makeMatchClub();
        const world = createWorld(club.name, { tier: 2 });
        const week = 5; // not a cup week
        const currentWeekSchedule = leagueWeekSchedule(week, club, world);
        const schedule = [currentWeekSchedule];
        const playedIds = club.squad.slice(0, 11).map(p => p.id);
        const result = makeResult(playedIds, { home: 2, away: 0, result: 'H', scorers: [playedIds[9]] });
        const prep = { ok: true as const, playerMatch: currentWeekSchedule.matches[0], currentWeekSchedule, isPlayerHome: true };

        const applied = applyLeagueResult({ club, world, schedule, week, result, prep });
        // Fixture is marked played with the real scoreline.
        const playerFixture = applied.schedule[0].matches[0];
        expect(playerFixture.played).toBe(true);
        expect(playerFixture.homeGoals).toBe(2);
        // Appearances/goals landed on the players who featured.
        const scorer = applied.club.squad.find(p => p.id === playedIds[9])!;
        expect(scorer.stats.appearances).toBe(1);
        expect(scorer.stats.goals).toBe(1);
        // Board confidence responded to the win.
        expect(typeof applied.world.boardConfidence).toBe('number');

        // Advancing the week from the FRESH post-match state must not discard it.
        const tick = processWeeklyTick({ club: applied.club, world: applied.world, week, season: 1, playerIdCounter: 1000, settings: {} });
        const survivor = tick.club.squad.find(p => p.id === playedIds[9])!;
        expect(survivor.stats.appearances).toBe(1);
        expect(survivor.stats.goals).toBe(1);
    });

    it('applies a cup result and preserves cup progression through the following weekly tick (Sunday auto-advance)', () => {
        const club = makeMatchClub();
        const world = createWorld(club.name, { tier: 2 });
        const week = 4; // National Cup round 1
        const tie = playerCupTie(world.cups.nationalCup as unknown as Parameters<typeof playerCupTie>[0], club.name)!;
        expect(tie).toBeTruthy();
        const cupMatch = {
            competition: tie.cupName, cupId: 'nationalCup', roundName: tie.roundName, matchDay: tie.matchDay,
            opponent: tie.opponent, home: tie.home ? club.name : tie.opponent, away: tie.home ? tie.opponent : club.name,
            played: false, isCup: true
        };
        const isPlayerHome = tie.home;
        const playedIds = club.squad.slice(0, 11).map(p => p.id);
        // Ensure the player wins the tie regardless of home/away.
        const result = makeResult(playedIds, isPlayerHome ? { home: 3, away: 0, result: 'H' } : { home: 0, away: 3, result: 'A' });
        const prep = { ok: true as const, cupMatch, isPlayerHome };

        const applied = applyCupResult({ club, world, week, season: 1, result, prep });
        expect(applied.ok).toBe(true);
        if (!applied.ok) throw new Error('expected ok');
        expect(applied.isWinner).toBe(true);
        // The cup advanced a round and the player is still alive.
        expect((applied.world.cups.nationalCup as Record<string, unknown>).roundIndex).toBe(1);
        expect((applied.world.cups.nationalCup as Record<string, unknown>).playerAlive).toBe(true);
        const featured = applied.club.squad.find(p => p.id === playedIds[0])!;
        expect(featured.stats.appearances).toBe(1);

        // Weekly tick from the fresh state keeps the advanced cup and the appearances.
        const tick = processWeeklyTick({ club: applied.club, world: applied.world, week, season: 1, playerIdCounter: 1000, settings: {} });
        expect((tick.world.cups.nationalCup as Record<string, unknown>).roundIndex).toBe(1);
        const survivor = tick.club.squad.find(p => p.id === playedIds[0])!;
        expect(survivor.stats.appearances).toBe(1);
    });

    it('feeds the played week-34 fixture into the season rollover standings', () => {
        const club = makeMatchClub();
        const world = createWorld(club.name, { tier: 2 });
        const week = 34;
        const currentWeekSchedule = leagueWeekSchedule(week, club, world);
        const schedule = [currentWeekSchedule];
        const playedIds = club.squad.slice(0, 11).map(p => p.id);
        const result = makeResult(playedIds, { home: 3, away: 1, result: 'H' });
        const prep = { ok: true as const, playerMatch: currentWeekSchedule.matches[0], currentWeekSchedule, isPlayerHome: true };

        const applied = applyLeagueResult({ club, world, schedule, week, result, prep });
        // The standings source now counts the player's win.
        const teams = teamsForTier(world.aiClubs, world.playerTier, club.name, world.playerTier);
        const row = tableFromSchedule(applied.schedule, teams).find(r => r.name === club.name)!;
        expect(row.played).toBe(1);
        expect(row.points).toBe(3);

        // Rollover runs on the fresh schedule and records the season.
        const rollover = processSeasonEnd({ club: applied.club, world: applied.world, season: 1, schedule: applied.schedule, playerIdCounter: 1000 });
        expect(rollover.summary.position).toBeGreaterThanOrEqual(1);
        expect((rollover.world.legacy.seasonHistory as unknown[]).length).toBe(1);
    });

    it('flags a due but unplayed fixture so advancement can be blocked', () => {
        const club = makeMatchClub();
        const world = createWorld(club.name, { tier: 2 });
        const week = 5;
        const currentWeekSchedule = leagueWeekSchedule(week, club, world); // matchDay 7
        const schedule = [currentWeekSchedule];

        // Before the match day arrives: nothing due.
        expect(getDueUnplayedFixture({ schedule, world, club, week, day: 6 })).toBeNull();
        // On the match day, unplayed: fixture is due.
        const due = getDueUnplayedFixture({ schedule, world, club, week, day: 7 })!;
        expect(due).toBeTruthy();
        expect(due.isCup).toBe(false);
        expect(due.opponent).toBe(currentWeekSchedule.matches[0].away);

        // Once played, it is no longer due.
        const playedSchedule = [{ ...currentWeekSchedule, matches: [{ ...currentWeekSchedule.matches[0], played: true, homeGoals: 1, awayGoals: 0 }] }];
        expect(getDueUnplayedFixture({ schedule: playedSchedule, world, club, week, day: 7 })).toBeNull();
    });

    it('treats a due cup tie as the blocking fixture on cup weeks', () => {
        const club = makeMatchClub();
        const world = createWorld(club.name, { tier: 2 });
        const week = 4; // National Cup round 1, cup ties are matchDay 6
        const schedule = [leagueWeekSchedule(week, club, world)];
        expect(getDueUnplayedFixture({ schedule, world, club, week, day: 5 })).toBeNull();
        const due = getDueUnplayedFixture({ schedule, world, club, week, day: 6 })!;
        expect(due).toBeTruthy();
        expect(due.isCup).toBe(true);
    });
});

describe('recruitment and poaching', () => {
    it('builds interest through actions and can sign a scholar', () => {
        const club = makeClub({ prestige: 95 });
        let target = createRecruitmentTarget(900, club);
        for (let i = 0; i < 12; i++) {
            const outcome = applyRecruitAction(target, 'inviteTrial', club);
            target = outcome.target;
        }
        expect(target.interest).toBeGreaterThan(50);
        const final = applyRecruitAction(target, 'offerScholarship', club);
        expect(typeof final.success).toBe('boolean');
    });

    it('raises attachment via protection actions', () => {
        const player = generateRandomPlayer(1, 14, 16, true);
        const before = player.homegrownAttachment;
        const outcome = applyProtectionAction(player, 'loyaltyProgramme', { week: 1 });
        expect(outcome.player.homegrownAttachment).toBeGreaterThan(before);
    });

    it('processes poaching threats without losing protected players unfairly', () => {
        const club = makeClub();
        const academy = club.academy.map(p => ({ ...p, homegrownAttachment: 100, protection: { loyaltyProgramme: true, familySupport: true, wonderkidStatus: true } }));
        const result = processPoachingThreats(academy, club, { poachingMultiplier: 1 });
        expect(result.academy.length + result.poachedCount).toBe(academy.length);
    });

    it('has no paid instant-observe action - hidden attributes reveal for free over time instead', () => {
        expect(RECRUIT_ACTIONS.observe).toBeUndefined();
    });

    it('records scoutFurther in the recruitment target action history', () => {
        const club = makeClub();
        const target = { ...createRecruitmentTarget(902, club), actionsTaken: ['contactFamily'] };

        const outcome = applyRecruitAction(target, 'scoutFurther', club);

        expect(outcome.target.actionsTaken).toEqual(['contactFamily', 'scoutFurther']);
    });

    it('reveals a recruitment target\'s hidden attributes automatically as weeks pass, never regressing', () => {
        const club = makeClub();
        let target = createRecruitmentTarget(901, club);
        expect(target.player.scoutedLevel).toBe(0);
        let levels = [target.player.scoutedLevel];
        for (let i = 0; i < 10; i++) {
            const { targets } = progressRecruitmentBattles([target], club);
            target = targets[0];
            levels.push(target.player.scoutedLevel);
        }
        expect(target.player.scoutedLevel).toBeGreaterThan(0);
        expect(target.watched).toBeGreaterThan(1);
        for (let i = 1; i < levels.length; i++) {
            expect(levels[i]!).toBeGreaterThanOrEqual(levels[i - 1]!);
        }
    });
});

describe('transfers and contracts', () => {
    it('considers a transfer-listed player ranked outside the top eight for incoming offers', () => {
        const squad = Array.from({ length: 12 }, (_, index) => ({
            ...generateRandomPlayer(index + 1, 24, 24),
            skill: 90 - index
        }));
        const listedPlayer = squad[9];
        const club = makeClub({ squad, transferList: [listedPlayer.id] });
        const world = createWorld(club.name, { tier: 2 });

        setSeed(27);
        const offers = [1, 2, 3, 4, 5].flatMap(week => generateIncomingOffers(club, world, week));

        expect(offers.some(offer => offer.playerId === listedPlayer.id)).toBe(true);
    });

    it('accepts generous bids and counters lowballs', () => {
        const p = generateRandomPlayer(1, 24, 24);
        expect(evaluateBid(p, marketValue(p) * 2).verdict).toBe('accept');
        expect(['counter', 'reject']).toContain(evaluateBid(p, marketValue(p) * 0.5).verdict);
    });

    it('evaluates contract offers against demands', () => {
        const club = makeClub();
        const p = club.squad[0];
        const generous = evaluateContractOffer(p, club, wageDemand(p, club.prestige) * 3, 3);
        expect(['accept', 'agent-block']).toContain(generous.verdict);
        const insulting = evaluateContractOffer(p, club, 1, 3);
        expect(['reject', 'agent-block']).toContain(insulting.verdict);
    });

    it('models player agency on moves', () => {
        const p = generateRandomPlayer(1, 22, 22);
        const decision = playerAcceptsMove(p, makeClub(), { tier: 1, wageOffer: 1e9, playingTime: true });
        expect(typeof decision.accepts).toBe('boolean');
    });

    it('knows the windows', () => {
        expect(isTransferWindowOpen(2)).toBe(true);
        expect(isTransferWindowOpen(10)).toBe(false);
        expect(isTransferWindowOpen(18)).toBe(true);
    });
});

describe('staff market', () => {
    it('creates staff with role attributes, personality, traits, and a derived rating', () => {
        const coach = createStaffMember('coach', 70, 70);
        expect(coach.attributes!.coaching).toBeGreaterThan(0);
        expect((coach.personality as Record<string, number>).ambition).toBeGreaterThan(0);
        expect(coach.positiveTraits!.length).toBeGreaterThan(0);
        expect(coach.rating).toBe(calculateStaffRating(coach));
        expect(coach.skill).toBe(coach.rating);
    });

    it('migrates old simple staff into the full model without losing compatibility', () => {
        const migrated = migrateStaffMember({ id: 'old', name: 'Old Coach', role: 'coach', skill: 62, wage: 1200, age: 50 });
        expect(migrated.attributes!.coaching).toBeGreaterThan(0);
        expect((migrated.personality as Record<string, unknown>).type).toBeTruthy();
        expect(migrated.rating).toBeGreaterThan(0);
        expect(migrated.skill).toBe(migrated.rating);
    });

    it('scores staff fit for the current club context', () => {
        const club = makeClub();
        const scout = createStaffMember('youthScout', 75, 75);
        const fit = staffFitForClub(scout, club);
        expect(fit.score).toBeGreaterThan(0);
        expect(fit.verdict).toBeTruthy();
    });

    it('every catalogued trait is tagged so it can drive a real system', () => {
        [...POSITIVE_STAFF_TRAITS, ...NEGATIVE_STAFF_TRAITS].forEach(trait => {
            expect(trait.tag).toBeTruthy();
            expect(trait.category).toBeTruthy();
        });
    });

    it('sums tagged trait modifiers for staff in the requested role(s), ignoring other roles and tags', () => {
        const club = makeClub({ staffList: [], staff: {} });
        const sportsScientist = {
            ...createStaffMember('sportsScientist', 60, 60),
            positiveTraits: [{ id: 'elite-physio', name: 'Elite Physio', category: 'medical', effect: '', tag: 'injury', modifier: 3 }],
            negativeTraits: []
        };
        const coach = {
            ...createStaffMember('coach', 60, 60),
            positiveTraits: [],
            negativeTraits: [{ id: 'injury-risk', name: 'Risky Training Load', category: 'medical', effect: '', tag: 'injury', modifier: -4 }]
        };
        club.staffList = [sportsScientist, coach];

        // Only the sports scientist's injury-tagged trait counts for that role.
        expect(staffTraitBonus(club, 'sportsScientist', 'injury')).toBe(3);
        // A coach's injury-tagged trait still counts when the coach role is asked for.
        expect(staffTraitBonus(club, 'coach', 'injury')).toBe(-4);
        // Combining roles sums across both.
        expect(staffTraitBonus(club, ['sportsScientist', 'coach'], 'injury')).toBe(-1);
        // Wrong tag or absent role yields zero.
        expect(staffTraitBonus(club, 'sportsScientist', 'morale')).toBe(0);
        expect(staffTraitBonus(club, 'psychologist', 'injury')).toBe(0);
    });
});

describe('youth system', () => {
    it('splits the academy into age groups', () => {
        const academy = [13, 14, 15, 16, 17, 18, 19, 20, 21].map((age, i) => generateRandomPlayer(i + 1, age, age, true));
        const groups = splitAcademyByAgeGroup(academy);
        expect(groups.U13.length).toBe(2);
        expect(groups.U15.length).toBe(2);
        expect(groups.U21.length).toBe(1);
    });

    it('enforces promotion rules', () => {
        const young = generateRandomPlayer(1, 15, 15, true);
        expect(promotionCheck(young).allowed).toBe(false);
        const ready = { ...generateRandomPlayer(2, 18, 18, true), skill: 60, contract: { type: 'professional', wage: 500, years: 2 } };
        expect(promotionCheck(ready).allowed).toBe(true);
    });

    it('plays youth rounds and records development', () => {
        const club = makeClub();
        const world = createWorld(club.name, { tier: 2 });
        const academy = Array.from({ length: 8 }, (_, i) => generateRandomPlayer(i + 1, 16, 17, true));
        const { academy: after, reports } = playYouthRound(academy, world.youth as unknown as Parameters<typeof playYouthRound>[1], 1, club.name);
        expect(after.length).toBe(8);
        if (reports.length > 0) {
            expect(after.some(p => (p.youthStats?.matches ?? 0) > 0)).toBe(true);
        }
    });
});

describe('canonical youth age bands', () => {
    it('maps every academy age to exactly one non-overlapping band', () => {
        expect(getAgeGroup(12)).toBe('U13'); // below the youngest band clamps up
        expect(getAgeGroup(13)).toBe('U13');
        expect(getAgeGroup(14)).toBe('U13');
        expect(getAgeGroup(15)).toBe('U15');
        expect(getAgeGroup(16)).toBe('U15');
        expect(getAgeGroup(17)).toBe('U17');
        expect(getAgeGroup(18)).toBe('U17');
        expect(getAgeGroup(19)).toBe('U19');
        expect(getAgeGroup(20)).toBe('U19');
        expect(getAgeGroup(21)).toBe('U21');
        expect(getAgeGroup(22)).toBe('SENIOR');
        // Bands never overlap.
        for (let i = 0; i < AGE_GROUPS.length - 1; i++) {
            expect(AGE_GROUPS[i].maxAge).toBeLessThan(AGE_GROUPS[i + 1].minAge);
        }
    });

    it('ties loan eligibility to the U17 band boundary', () => {
        expect(canLoanOut({ age: 16 } as Player).allowed).toBe(false); // U15
        expect(canLoanOut({ age: 17 } as Player).allowed).toBe(true);  // start of U17
    });
});

describe('youth participation and reporting', () => {
    const u17Academy = (n = 16) => Array.from({ length: n }, (_, i) => generateRandomPlayer(i + 1, 17, 17, true));

    it('starts with a full U19 squad alongside the younger intake', () => {
        const academy = generateStartingAcademy(21, 8);
        const groups = splitAcademyByAgeGroup(academy);
        expect(groups.U13.length + groups.U15.length).toBe(8);
        expect(groups.U19).toHaveLength(18);
        expect(groups.U19.filter(p => p.position === 'GK')).toHaveLength(2);
        expect(splitAcademyByAgeGroup(academy.map(p => ({ ...p, age: p.age + 1 }))).U19.length).toBeGreaterThanOrEqual(11);
        expect(new Set(academy.map(p => p.id)).size).toBe(academy.length);
    });

    it('fills gaps in a manual XI the same way in watched and auto-resolved games', () => {
        const academy = u17Academy(16);
        academy[1].injury = { type: 'Knock', weeksOut: 2 };
        academy[2].suspension = 1;
        academy[3].loanedTo = 'Loan FC';
        const world = createWorld('Test FC', { tier: 2 });
        const lineup = [academy[0].id, academy[1].id, academy[2].id, academy[3].id, 9999, academy[0].id, ...Array(5).fill(null)];
        const tactics = { u17: { formation: '4-3-3', lineup } };
        const youthState = world.youth as unknown as Parameters<typeof previewYouthFixture>[2];
        const watched = previewYouthFixture('u17', academy, youthState, 1, tactics);
        if ('error' in watched) throw new Error(watched.error);
        const watchedStarters = watched.isHome ? watched.report.homeLineup : watched.report.awayLineup;
        const { academy: after } = playYouthRound(academy, youthState, 1, 'Test FC', tactics);
        const credited = after.filter(p => (p.youthStats?.matches ?? 0) > 0).map(p => p.id);

        expect(credited).toHaveLength(11);
        expect(credited).toContain(academy[0].id);
        for (const player of academy.slice(1, 4)) expect(credited).not.toContain(player.id);
        expect(new Set(credited)).toEqual(new Set(watchedStarters));
    });

    it('only credits the fielded XI with appearances, not the whole age group', () => {
        const academy = u17Academy(16);
        const world = createWorld('Test FC', { tier: 2 });
        const { academy: after } = playYouthRound(academy, world.youth as unknown as Parameters<typeof playYouthRound>[1], 1, 'Test FC', { u17: { formation: '4-3-3', lineup: [] } });
        const withApps = after.filter(p => (p.youthStats?.matches || 0) > 0);
        // A 4-3-3 fields eleven; the other five sit out with no appearance.
        expect(withApps.length).toBe(11);
    });

    it('uses the manual lineup to decide who participates', () => {
        const academy = u17Academy(16);
        const world = createWorld('Test FC', { tier: 2 });
        const starters = academy.slice(0, 11).map(p => p.id);
        const { academy: after } = playYouthRound(academy, world.youth as unknown as Parameters<typeof playYouthRound>[1], 1, 'Test FC', { u17: { formation: '4-3-3', lineup: starters } });
        academy.slice(0, 11).forEach(pl => {
            expect(after.find(p => p.id === pl.id)!.youthStats!.matches).toBe(1);
        });
        // A player left out of the lineup gets nothing.
        academy.slice(11).forEach(pl => {
            expect(after.find(p => p.id === pl.id)!.youthStats?.matches || 0).toBe(0);
        });
    });

    it('reuses a watched result verbatim instead of rerolling it, crediting real participants', () => {
        const academy = u17Academy(14);
        const world = createWorld('Test FC', { tier: 2 });
        const tactics = { u17: { formation: '4-3-3', lineup: [] } };
        const preview = previewYouthFixture('u17', academy, world.youth as unknown as Parameters<typeof previewYouthFixture>[2], 1, tactics);
        if ('error' in preview) throw new Error(preview.error);
        expect(preview.report).toBeTruthy();
        const cached = previewYouthFixture('u17', academy, preview.youth, 1, tactics);
        if ('error' in cached) throw new Error(cached.error);
        expect(cached.report).toBe(preview.report);
        const cachedScore = `${preview.report.homeGoals} - ${preview.report.awayGoals}`;
        const [injuredId] = (preview.isHome ? preview.report.homeLineup : preview.report.awayLineup) as Array<number | string>;
        preview.youth.pendingResults.u17.report = {
            ...preview.report, injuries: [{ playerId: injuredId, type: 'Knock', weeksOut: 2 }]
        };

        const { academy: after, youth: afterYouth, reports } = playYouthRound(academy, preview.youth, 1, 'Test FC', tactics);
        const u17Report = reports.find(r => r.competition.includes('U17'))!;
        expect(u17Report.text).toContain(cachedScore); // no reroll
        // Cache is consumed so a later tick can't double-apply it.
        expect(afterYouth!.pendingResults.u17).toBeUndefined();
        expect(after.find(p => p.id === injuredId)!.injury).toEqual({ type: 'Knock', weeksOut: 2 });
        // Real participants earned appearances (starters, up to the fielded squad).
        const withApps = after.filter(p => (p.youthStats?.matches || 0) > 0);
        expect(withApps.length).toBeGreaterThan(0);
        expect(withApps.length).toBeLessThanOrEqual(academy.length);
    });

    it('stops producing fixtures once the youth season is complete', () => {
        const academy = u17Academy(16);
        const world = createWorld('Test FC', { tier: 2 });
        const rounds = youthSeasonRounds(REGION_DIVISION_SIZE);
        const { reports } = playYouthRound(academy, world.youth as unknown as Parameters<typeof playYouthRound>[1], rounds + 1, 'Test FC', { u17: { formation: '4-3-3', lineup: [] } });
        expect(reports.length).toBe(0);
    });
});

describe('age-group-specific youth awards', () => {
    const award = (id: number, age: number, position: string, fields: { skill?: number; potential?: number; dynamicPotential?: number; trend?: number[]; avg?: number }) => ({
        id, age, position, name: `P${id}`,
        skill: fields.skill ?? 50,
        potential: fields.potential ?? 70,
        dynamicPotential: fields.dynamicPotential ?? (fields.potential ?? 70),
        development: { trend: fields.trend || [6, 6] },
        youthStats: { matches: 3, goals: 0, assists: 0, avgRating: fields.avg ?? 6, ratingSum: (fields.avg ?? 6) * 3 }
    }) as unknown as Player;

    it('draws each award from its documented age band', () => {
        const academy = [
            award(1, 13, 'CM', { potential: 95, trend: [5, 5] }),   // Best Prospect (U13, top potential)
            award(2, 13, 'CM', { potential: 60, trend: [9, 9] }),   // Most Improved (U13, best trend)
            award(3, 15, 'CB', { avg: 8.5 }),                       // Best Defender (U15)
            award(4, 15, 'CM', { avg: 8.4 }),                       // Best Midfielder (U15)
            award(5, 15, 'ST', { avg: 8.3 }),                       // Best Forward (U15)
            award(6, 17, 'CM', { avg: 9.1 }),                       // Academy Star (U17)
            award(7, 19, 'CM', { avg: 9.0 }),                       // Academy Player of the Year (U19)
            award(8, 21, 'CM', { skill: 82 })                       // First Team Ready (U21)
        ];
        const awards = computeYouthAwards(academy)!;
        expect(awards['Best Prospect']).toBe('P1');
        expect(awards['Most Improved']).toBe('P2');
        expect(awards['Best Defender']).toBe('P3');
        expect(awards['Best Midfielder']).toBe('P4');
        expect(awards['Best Forward']).toBe('P5');
        expect(awards['Academy Star']).toBe('P6');
        expect(awards['Academy Player of the Year']).toBe('P7');
        expect(awards['First Team Ready Award']).toBe('P8');
    });

    it('returns null when no prospect has played a youth match', () => {
        expect(computeYouthAwards([])).toBeNull();
        const noMatches = [{ id: 1, age: 15, position: 'CM', name: 'X', youthStats: { matches: 0 } }] as unknown as Player[];
        expect(computeYouthAwards(noMatches)).toBeNull();
    });
});

describe('youth season reset', () => {
    it('builds a practical regional division and resets all standings/cups', () => {
        const season = createYouthSeason('Test FC', 'North');
        expect(season.tables.u17.teams.length).toBe(REGION_DIVISION_SIZE);
        expect(season.tables.u17.playerTeam).toBe('Test FC U17');
        expect(season.tables.u17.table.every(r => r.played === 0)).toBe(true);
        expect(season.pendingResults).toEqual({});
        expect(season.cups.every(c => !c.played && !c.won)).toBe(true);
    });

    it('a fresh season wipes the previous season standings', () => {
        const academy = Array.from({ length: 16 }, (_, i) => generateRandomPlayer(i + 1, 17, 17, true));
        const first = createYouthSeason('Test FC', 'North');
        const { youth: played } = playYouthRound(academy, first, 1, 'Test FC', { u17: { formation: '4-3-3', lineup: [] } });
        expect(played!.tables.u17.table.some(r => r.played > 0)).toBe(true);
        // Rolling into a new season starts every table from zero again.
        const next = createYouthSeason('Test FC', 'North');
        expect(next.tables.u17.table.every(r => r.played === 0)).toBe(true);
    });

    it('season rollover clears youthStats and resets youth tables', () => {
        const club = makeClub();
        const world = createWorld(club.name, { tier: 2 });
        club.academy = club.academy.map((p, i) => i === 0
            ? { ...p, youthStats: { matches: 5, goals: 2, assists: 0, avgRating: 7, ratingSum: 35 } }
            : p);
        (world.youth.tables as Record<string, { table: Array<{ played: number }> }>).u17.table[0].played = 10;
        const teams = teamsForTier(world.aiClubs, 2, club.name, 2);
        const schedule = [{ week: 1, season: 1, matches: [{ home: club.name, away: teams[1], played: true, homeGoals: 1, awayGoals: 0, matchDay: 6 }] }];

        const rollover = processSeasonEnd({ club, world, season: 1, schedule, playerIdCounter: 500 });
        expect(rollover.club.academy.every(p => (p.youthStats?.matches || 0) === 0)).toBe(true);
        expect((rollover.world.youth.tables as Record<string, { table: Array<{ played: number }> }>).u17.table.every(r => r.played === 0)).toBe(true);
    });
});

describe('time-based scouting', () => {
    it('applies senior scouting staff as an accuracy bonus without changing the default', () => {
        expect(scoutAccuracy(3, 0)).toBe(scoutAccuracy(3));
        expect(scoutAccuracy(3, 2)).toBe(scoutAccuracy(3) + 20);
        expect(scoutAccuracy(50, 3)).toBe(100);
    });

    it('accuracy rises with weeks watched and caps at 100', () => {
        expect(scoutAccuracy(1)).toBeLessThan(scoutAccuracy(3));
        expect(scoutAccuracy(3)).toBeLessThan(scoutAccuracy(6));
        expect(scoutAccuracy(50)).toBe(100);
    });

    it('labels accuracy tiers consistently with scoutAccuracy', () => {
        expect(accuracyTier(scoutAccuracy(1))).toBe('Rough');
        expect(accuracyTier(scoutAccuracy(6))).toBe('Excellent');
    });

    it('narrows the estimate range as accuracy improves, collapsing to the exact value at 100%', () => {
        const rough = scoutedEstimate(70, scoutAccuracy(1));
        const sharp = scoutedEstimate(70, scoutAccuracy(6));
        expect(rough.exact).toBe(false);
        expect(sharp.exact).toBe(true);
        expect(sharp.label).toBe('70');
    });

    it('progressScouting only ever increments watched, never touching true values', () => {
        const list = [{ id: 1, watched: 1, skill: 55, potential: 70 }];
        const next = progressScouting(list);
        expect(next[0].watched).toBe(2);
        expect(next[0].skill).toBe(55);
        expect(next[0].potential).toBe(70);
    });
});

describe('pros and cons', () => {
    it('gives a young grades-only prospect a note instead of fabricated detail', () => {
        const young = generateRandomPlayer(1, 12, 12, true);
        const { pros, cons, note } = deriveProsAndCons(young);
        expect(note).toBeDefined();
        expect(pros).toEqual([]);
        expect(cons).toEqual([]);
    });

    it('surfaces standout attributes as pros for an adult player', () => {
        const star = { ...generateRandomPlayer(2, 25, 25), position: 'ST' };
        star.attributes = { ...star.attributes, shooting: 95, pace: 95 };
        const { pros, note } = deriveProsAndCons(star);
        expect(note).toBeUndefined();
        expect(pros).toContain('Clinical Finisher');
    });

    it('gates hidden-attribute pros/cons behind scoutedLevel like the rest of the modal', () => {
        const unscouted = { ...generateRandomPlayer(3, 24, 24), scoutedLevel: 0, hidden: { workRate: 95, bigMatchMentality: 95, injurySusceptibility: 90, teamChemistry: 90, controversy: 5 } };
        const { pros: hiddenPros, cons: hiddenCons } = deriveProsAndCons(unscouted);
        expect(hiddenPros).not.toContain('Tireless Work Rate');
        expect(hiddenCons).not.toContain('Injury Prone');
    });
});

import { resolvePromises, createPromise, normalizePromise, activePromises } from '../../src/logic/promises';
import { accrueHomegrownAttachment, wonderkidSlots, wonderkidCount } from '../../src/logic/recruitment';

describe('Academy promises and protection (Phase 1)', () => {
    const basePlayer = (over: Record<string, unknown> = {}): Player => ({
        id: 1, name: 'Youngster', age: 16, position: 'CM', skill: 50, potential: 75, form: 50,
        homegrownAttachment: 50, morale: 75, familyTrust: 60,
        personality: { loyalty: 10 }, stats: { appearances: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, avgRating: 0 }, careerStats: { appearances: 0, goals: 0, assists: 0, cleanSheets: 0 },
        contract: { type: 'youth-scholarship', wage: 0, years: 2 }, promises: [], ...over
    } as Player);

    it('keeps a first-team-pathway promise once the prospect makes a senior appearance', () => {
        const promise = createPromise('first-team-pathway', { season: 1, week: 5 });
        const player = basePlayer({ promises: [promise], stats: { appearances: 1 } });
        const { club: next, resolved } = resolvePromises({ club: { squad: [], academy: [player] } as unknown as Club, season: 1, week: 10 });
        expect(next.academy[0].promises![0].kept).toBe(true);
        expect(next.academy[0].homegrownAttachment).toBeGreaterThan(50);
        expect(resolved).toEqual([expect.objectContaining({ kept: true })]);
    });

    it('breaks a promise whose deadline passes with the condition unmet', () => {
        const promise = createPromise('first-team-pathway', { season: 1, week: 5 });
        const player = basePlayer({ promises: [promise] });
        const { club: next } = resolvePromises({ club: { squad: [], academy: [player] } as unknown as Club, season: 1, week: 31 });
        expect(next.academy[0].promises![0].kept).toBe(false);
        expect(next.academy[0].homegrownAttachment).toBeLessThan(50);
        expect(next.academy[0].morale).toBeLessThan(75);
    });

    it('normalizes a legacy { kept:null, deadlineSeasonWeek:30 } promise and resolves it fairly', () => {
        const legacy = { type: 'first-team-pathway', madeWeek: 2, deadlineSeasonWeek: 30, kept: null };
        const norm = normalizePromise(legacy, { currentSeason: 3 });
        expect(norm.deadlineWeek).toBe(30);
        expect(norm.deadlineSeason).toBe(3); // anchored to current season, not instantly broken
        expect(norm.kept).toBe(null);
        const club = { squad: [], academy: [basePlayer({ promises: [legacy] })] } as unknown as Club;
        expect(resolvePromises({ club, season: 3, week: 10 }).club.academy[0].promises![0].kept).toBe(null);
        expect(resolvePromises({ club, season: 3, week: 31 }).club.academy[0].promises![0].kept).toBe(false);
    });

    it('reminds once when a deadline is within three weeks', () => {
        const player = basePlayer({ promises: [createPromise('first-team-pathway', { season: 1, week: 5 })] });
        const { inbox, club } = resolvePromises({ club: { squad: [], academy: [player] } as unknown as Club, season: 1, week: 28 });
        expect(inbox.some(i => /deadline near/i.test(i.title))).toBe(true);
        expect(club.academy[0].promises![0].reminded).toBe(true);
        expect(activePromises(club.academy[0])).toHaveLength(1);
    });

    it('accrues homegrown attachment over a season without manual actions', () => {
        setSeed(42);
        let academy = [basePlayer({ homegrownAttachment: 50, youthStats: { matches: 3, avgRating: 7.5 } })];
        for (let i = 0; i < 20; i++) academy = accrueHomegrownAttachment(academy);
        expect(academy[0].homegrownAttachment).toBeGreaterThan(50);
    });

    it('enforces the wonderkid protection slot cap', () => {
        expect(wonderkidSlots({ academyLevel: 1 })).toBe(1);
        expect(wonderkidSlots({ academyLevel: 4 })).toBe(3);
        const ok = applyProtectionAction(basePlayer(), 'wonderkidStatus', { wonderkidSlotsAvailable: 1 });
        expect(ok.success).toBe(true);
        expect(ok.player.protection!.wonderkidStatus).toBe(true);
        expect(wonderkidCount([ok.player])).toBe(1);
        const blocked = applyProtectionAction(basePlayer(), 'wonderkidStatus', { wonderkidSlotsAvailable: 0 });
        expect(blocked.success).toBe(false);
    });
});

import {
    createScoutMission, tickScoutMissions, resolveScoutMission, scoutMissionQuote,
    MISSION_DURATION_WEEKS, scoutCountryName
} from '../../src/logic/scoutingMissions';

describe('Overseas scouting missions', () => {
    it('quotes more and better prospects for a bigger budget', () => {
        const small = scoutMissionQuote(10000, 'ghana');
        const big = scoutMissionQuote(120000, 'ghana');
        expect(big.count).toBeGreaterThan(small.count);
        expect(big.qualityBonus).toBeGreaterThan(small.qualityBonus);
    });

    it('creates a mission that is due after the fixed duration', () => {
        const mission = createScoutMission({ country: 'brazil', budget: 30000, positions: ['ST'], week: 5, season: 1 });
        expect(mission.weeksRemaining).toBe(MISSION_DURATION_WEEKS);
        let missions = [mission];
        for (let i = 0; i < MISSION_DURATION_WEEKS - 1; i++) {
            const r = tickScoutMissions(missions);
            expect(r.due).toHaveLength(0);
            missions = r.active;
        }
        const final = tickScoutMissions(missions);
        expect(final.active).toHaveLength(0);
        expect(final.due).toHaveLength(1);
    });

    it('resolves a mission into shortlist-ready prospects at the briefed positions', () => {
        setSeed(7);
        const mission = createScoutMission({ country: 'spain', budget: 60000, positions: ['CB'], week: 1, season: 1 });
        const { reports, nextId, countryName } = resolveScoutMission(mission, { idCounter: 500, club: { academyLevel: 3 } });
        expect(countryName).toBe(scoutCountryName('spain'));
        expect(reports.length).toBe(scoutMissionQuote(60000, 'spain').count);
        expect(nextId).toBe(500 + reports.length);
        reports.forEach(p => {
            expect(p.position).toBe('CB');
            expect(p.age).toBeGreaterThanOrEqual(15);
            expect(p.age).toBeLessThanOrEqual(20);
            expect(p.askingPrice).toBeGreaterThan(0);
            expect(p.scoutGrade).toBeGreaterThan(0);
            expect(p.fromScoutMission).toBe(true);
            expect(p.scoutCountry).toBe('Spain');
        });
    });

    it('scouts any position when the brief is empty', () => {
        setSeed(3);
        const mission = createScoutMission({ country: 'japan', budget: 40000, positions: [], week: 1, season: 1 });
        const { reports } = resolveScoutMission(mission, { idCounter: 800, club: { academyLevel: 2 } });
        expect(reports.length).toBeGreaterThan(0);
        reports.forEach(p => expect(typeof p.position).toBe('string'));
    });
});
