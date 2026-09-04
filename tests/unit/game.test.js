import { describe, it, expect, beforeEach } from 'vitest';
import { setSeed } from '../../src/logic/rng';
import {
    generateRandomPlayer, generateAcademyIntake, developPlayerAttributes, migratePlayer,
    marketValue, wageDemand, classifyIntake, calculatePlayerRating, generateAttributes,
    displayPositionForAge, positionFitScore, positions
} from '../../src/logic/player';
import { MatchEngine } from '../../src/logic/match';
import { getDateForWeekAndDay } from '../../src/logic/dateUtils';
import { computeWeeklyFinances, settleBalance } from '../../src/logic/economy';
import { createWorld, processWeeklyTick, processSeasonEnd, migrateGameState, applyInboxAction } from '../../src/logic/engine';
import { teamsForTier, pairingsForRound, sortTable, emptyTable, applyResult, aiSquadStrength, ensureAiSquads, progressAiClubs } from '../../src/logic/league';
import { createRecruitmentTarget, applyRecruitAction, applyProtectionAction, processPoachingThreats, progressRecruitmentBattles, RECRUIT_ACTIONS } from '../../src/logic/recruitment';
import { evaluateBid, evaluateContractOffer, playerAcceptsMove, isTransferWindowOpen } from '../../src/logic/transfers';
import { generateIncomingOffers } from '../../src/logic/transfers';
import { splitAcademyByAgeGroup, promotionCheck, playYouthRound } from '../../src/logic/youth';
import { DEFAULT_TACTICS, MATCH_PRESETS } from '../../src/logic/constants';
import { createStaffMember, migrateStaffMember, calculateStaffRating, staffFitForClub, staffTraitBonus, POSITIVE_STAFF_TRAITS, NEGATIVE_STAFF_TRAITS } from '../../src/logic/staff';
import { scoutAccuracy, accuracyTier, scoutedEstimate, progressScouting } from '../../src/logic/scouting';
import { deriveProsAndCons } from '../../src/logic/playerDisplay';

beforeEach(() => setSeed(1234));

const makeClub = (overrides = {}) => {
    let id = 1;
    return {
        name: 'Test FC', balance: 1000000, reputation: 72, level: 8, prestige: 68, academyLevel: 3, debt: 0,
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
        const migrated = migratePlayer(old);
        expect(migrated.personality).toBeDefined();
        expect(migrated.hidden).toBeDefined();
        expect(migrated.attributes.stamina).toBeGreaterThan(0);
        expect(migrated.promises).toEqual([]);
        expect(migrated.stats.yellowCards).toBe(0);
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
            expect(c.squad.length).toBeGreaterThanOrEqual(16);
            expect(c.formation).toBeTruthy();
            expect(c.strength).toBe(aiSquadStrength(c.squad));
        });
    });

    it('migrates squadless AI clubs from old saves', () => {
        const upgraded = ensureAiSquads([{ name: 'Old Club', tier: 2, strength: 65 }]);
        expect(upgraded[0].squad.length).toBeGreaterThan(0);
        expect(upgraded[0].formation).toBeTruthy();
        // Existing strength is kept as the generation target, then squads drive it.
        expect(aiSquadStrength(upgraded[0].squad)).toBeGreaterThan(40);
    });

    it('ages, retires, and regenerates AI squads across seasons without drift out of bounds', () => {
        let clubs = createWorld('Me FC', { tier: 2 }).aiClubs;
        for (let season = 0; season < 5; season++) clubs = progressAiClubs(clubs);
        clubs.forEach(c => {
            expect(c.squad.length).toBeGreaterThanOrEqual(16);
            expect(c.strength).toBeGreaterThan(30);
            expect(c.strength).toBeLessThanOrEqual(95);
            c.squad.forEach(p => {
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
            const out = state.home.eleven.find(s => s.enteredMinute === 0 && s.player.position !== 'GK');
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

describe('engine weekly tick and season rollover', () => {
    it('runs a weekly tick without errors and produces a report', () => {
        const club = makeClub();
        const world = createWorld(club.name, { tier: 2 });
        const tick = processWeeklyTick({ club, world, week: 2, season: 1, playerIdCounter: 500, settings: {} });
        expect(tick.world.weeklyReport).toBeDefined();
        expect(tick.world.weeklyReport.finance.income.total).toBeGreaterThan(0);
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
        expect(rollover.world.legacy.seasonHistory.length).toBe(1);
        const survivor = rollover.club.squad.find(p => p.name === club.squad[0].name);
        if (survivor) expect(survivor.age).toBe(before + 1);
        expect(rollover.club.academy.length).toBeGreaterThan(0);
        expect(rollover.summary.intake.names.length).toBeGreaterThan(0);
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
                const actionable = (world.inbox || []).filter(i => i.actions && !i.resolved);
                for (const item of actionable) {
                    const out = applyInboxAction(club, world, item, item.actions[0].id);
                    club = out.club; world = out.world;
                }
            }
            const teams = teamsForTier(world.aiClubs, world.playerTier, club.name, world.playerTier);
            const schedule = [{ week: 1, season: s, matches: [{ home: club.name, away: teams[1], played: true, homeGoals: 1, awayGoals: 1, matchDay: 6 }] }];
            const rollover = processSeasonEnd({ club, world, season: s, schedule, playerIdCounter: idc });
            club = rollover.club; world = rollover.world; idc = rollover.playerIdCounter;
        }
        expect(world.legacy.seasonHistory.length).toBe(3);
        expect(club.academy.length).toBeGreaterThan(0);
        expect(world.playerTier).toBeGreaterThanOrEqual(1);
        expect(world.playerTier).toBeLessThanOrEqual(4);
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
            expect(levels[i]).toBeGreaterThanOrEqual(levels[i - 1]);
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
        expect(coach.attributes.coaching).toBeGreaterThan(0);
        expect(coach.personality.ambition).toBeGreaterThan(0);
        expect(coach.positiveTraits.length).toBeGreaterThan(0);
        expect(coach.rating).toBe(calculateStaffRating(coach));
        expect(coach.skill).toBe(coach.rating);
    });

    it('migrates old simple staff into the full model without losing compatibility', () => {
        const migrated = migrateStaffMember({ id: 'old', name: 'Old Coach', role: 'coach', skill: 62, wage: 1200, age: 50 });
        expect(migrated.attributes.coaching).toBeGreaterThan(0);
        expect(migrated.personality.type).toBeTruthy();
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
            positiveTraits: [{ id: 'elite-physio', name: 'Elite Physio', tag: 'injury', modifier: 3 }],
            negativeTraits: []
        };
        const coach = {
            ...createStaffMember('coach', 60, 60),
            positiveTraits: [],
            negativeTraits: [{ id: 'injury-risk', name: 'Risky Training Load', tag: 'injury', modifier: -4 }]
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
        expect(groups.U13.length).toBe(1);
        expect(groups.U15.length).toBe(2);
        expect(groups.U21.length).toBe(2);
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
        const { academy: after, reports } = playYouthRound(academy, world.youth, 1, club.name);
        expect(after.length).toBe(8);
        if (reports.length > 0) {
            expect(after.some(p => p.youthStats?.matches > 0)).toBe(true);
        }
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
