import { beforeEach, describe, expect, it } from 'vitest';
import { setSeed } from '../../src/logic/rng';
import {
    developPlayerAttributes, generateAcademyIntake, generateRandomPlayer, generateStartingAcademy
} from '../../src/logic/player';
import { DEFAULT_TACTICS } from '../../src/logic/constants';
import {
    ROLE_TRAIT_TAGS, createStaffMember, scoutRevealLevel
} from '../../src/logic/staff';
import {
    coachTrainingBonus, facilityUpgradeWeeks, headOfYouthDevelopmentBonus,
    intakeQualityBonus, medicalInjuryMultiplier, medicalRecoveryChance,
    mentorActionMultiplier, opponentAnalysisMargin, psychologistOutcomeMultiplier,
    scoutingProgressPerWeek, scoutingProspectQualityBonus, weeklyFitnessRecovery
} from '../../src/logic/clubSystems';
import { dnaTacticalBonus, rollInjury } from '../../src/logic/match';
import { applyInboxAction, createWorld, migrateGameState, processWeeklyTick } from '../../src/logic/engine';
import { applyStoryEffect } from '../../src/logic/events';
import { applyProtectionAction, createRecruitmentTarget } from '../../src/logic/recruitment';
import { progressScouting } from '../../src/logic/scouting';

import type { Club, Player } from '../../src/types/game';

beforeEach(() => setSeed(4242));

const staffMember = (role: string, rating: number) => ({
    id: `${role}-${rating}`,
    name: `${role} ${rating}`,
    role,
    rating,
    skill: rating,
    attributes: {
        coaching: rating, youthDevelopment: rating, tacticalKnowledge: rating,
        motivation: rating, discipline: rating, judgingAbility: rating,
        judgingPotential: rating, negotiation: rating, sportsScience: rating,
        manManagement: rating
    },
    personality: { professionalism: 50, ambition: 50, loyalty: 50, pressureHandling: rating, adaptability: 50 },
    positiveTraits: [], negativeTraits: [], wage: 1000
});

const clubWithQuality = (rating: number, facilityLevel = 1): Club => ({
    id: 'player-club', name: 'Systems FC', balance: 1000000, reputation: 60, level: 8,
    prestige: 50, academyLevel: 3, gameMode: 'dynasty', squad: [] as Player[], academy: [] as Player[],
    staff: {},
    staffList: ['coach', 'headOfYouth', 'sportsScientist', 'psychologist', 'mentor', 'youthScout', 'talentAnalyst', 'recruiter']
        .map(role => staffMember(role, rating)),
    facilities: {
        trainingGround: facilityLevel, youthCampus: facilityLevel,
        medicalCenter: facilityLevel, dataHub: facilityLevel
    },
    stadium: { name: 'Systems Ground', capacity: 2500 },
    tactics: { ...DEFAULT_TACTICS }, youthTactics: {},
    dna: { type: 'technique', secondaryTypes: [], academyFocus: 70, attackingStyle: 60 },
    transferList: [], sponsorDeal: null, debt: 0
});

describe('Academy DNA integration', () => {
    it('uses the selected DNA for the starting academy profile', () => {
        setSeed(19);
        const technique = generateStartingAcademy(1, 1, 'technique')[0];
        setSeed(19);
        const pace = generateStartingAcademy(1, 1, 'pace')[0];
        expect(technique.attributes.passing).toBeGreaterThan(pace.attributes.passing);
        expect(technique.attributes.dribbling).toBeGreaterThan(pace.attributes.dribbling);
        expect(technique.attributes.ballControl).toBeGreaterThan(pace.attributes.ballControl);
    });

    it('biases ongoing development toward active DNA attributes', () => {
        const player = { ...generateRandomPlayer(1, 16, 16, true), dynamicPotential: 99, trainingFocus: null };
        setSeed(8);
        const developed = developPlayerAttributes(player, 1, { dnaTypes: ['technique'], dnaAttributeChance: 1 });
        const dnaAttributes = ['passing', 'dribbling', 'ballControl'];
        expect(dnaAttributes.some(key => developed.attributes[key] > player.attributes[key])).toBe(true);
    });

    it('applies the formation and style DNA bonuses advertised by tactics', () => {
        const matched = dnaTacticalBonus({ formation: '4-3-3', style: 'possession' }, { type: 'technique' }, 1);
        const unmatched = dnaTacticalBonus({ formation: '5-3-2', style: 'counter-attack' }, { type: 'creativity' }, 1);
        expect(matched.formation).toBe(true);
        expect(matched.style).toBe(true);
        expect(matched.attack + matched.control).toBeGreaterThan(0);
        expect(unmatched.attack + unmatched.control).toBe(0);
    });
});

describe('staff and facility outcomes', () => {
    const low = () => clubWithQuality(20, 1);
    const high = () => clubWithQuality(90, 5);

    it('turns coach and head-of-youth quality into different development and intake outcomes', () => {
        expect(coachTrainingBonus(high())).toBeGreaterThan(coachTrainingBonus(low()));
        expect(headOfYouthDevelopmentBonus(high())).toBeGreaterThan(headOfYouthDevelopmentBonus(low()));

        setSeed(101);
        const source = Array.from({ length: 160 }, (_, index) => ({
            ...generateRandomPlayer(index + 1, 20, 20), dynamicPotential: 99
        }));
        setSeed(202);
        const lowDeveloped = source.map(player => developPlayerAttributes(player, 0.025 + coachTrainingBonus(low())));
        setSeed(202);
        const highDeveloped = source.map(player => developPlayerAttributes(player, 0.025 + coachTrainingBonus(high())));
        const changed = (list: Player[]) => list.filter((player, index) => player.attributes !== source[index].attributes).length;
        expect(changed(highDeveloped)).toBeGreaterThan(changed(lowDeveloped));

        setSeed(303);
        const lowIntake = generateAcademyIntake(1, 20, { qualityBonus: intakeQualityBonus(low()) });
        setSeed(303);
        const highIntake = generateAcademyIntake(1, 20, { qualityBonus: intakeQualityBonus(high()) });
        const averagePotential = (list: Player[]) => list.reduce((sum, player) => sum + player.potential, 0) / list.length;
        expect(averagePotential(highIntake)).toBeGreaterThan(averagePotential(lowIntake));
    });

    it('makes sports science and the medical center prevent injuries and accelerate recovery', () => {
        expect(medicalInjuryMultiplier(high())).toBeLessThan(medicalInjuryMultiplier(low()));
        expect(medicalRecoveryChance(high())).toBeGreaterThan(medicalRecoveryChance(low()));
        expect(weeklyFitnessRecovery(high(), true)).toBeGreaterThan(weeklyFitnessRecovery(low(), true));

        const countInjuries = (club: Club) => {
            setSeed(707);
            return Array.from({ length: 2000 }, () => rollInjury(70, medicalInjuryMultiplier(club))).filter(Boolean).length;
        };
        expect(countInjuries(high())).toBeLessThan(countInjuries(low()));
    });

    it('scales psychologist and mentor outcomes by ability', () => {
        expect(psychologistOutcomeMultiplier(high())).toBeGreaterThan(psychologistOutcomeMultiplier(low()));
        expect(mentorActionMultiplier(high())).toBeGreaterThan(mentorActionMultiplier(low()));

        const player = { ...generateRandomPlayer(1, 15, 15, true), morale: 40, homegrownAttachment: 40 };
        const item = { id: 'life', type: 'private-life', eventId: 'homesick', playerId: player.id, week: 2 };
        const applyPsychologist = (club: Club) => applyInboxAction(
            { ...club, academy: [player] }, { inbox: [item] } as unknown as Parameters<typeof applyInboxAction>[1], item as unknown as Parameters<typeof applyInboxAction>[2], 'psychologist'
        ).club.academy[0].morale ?? 0;
        expect(applyPsychologist(high())).toBeGreaterThan(applyPsychologist(low()));

        setSeed(909);
        const lowMentoring = applyProtectionAction(player, 'assignMentor', {
            hasMentor: true, mentorMultiplier: mentorActionMultiplier(low())
        });
        setSeed(909);
        const highMentoring = applyProtectionAction(player, 'assignMentor', {
            hasMentor: true, mentorMultiplier: mentorActionMultiplier(high())
        });
        expect(highMentoring.player.homegrownAttachment).toBeGreaterThan(lowMentoring.player.homegrownAttachment ?? 0);
    });

    it('uses scouts, analysts, recruiters and the data hub in discovery and analysis', () => {
        expect(scoutingProgressPerWeek(high())).toBeGreaterThan(scoutingProgressPerWeek(low()));
        expect(scoutRevealLevel(high())).toBeGreaterThan(scoutRevealLevel(low()));
        expect(scoutingProspectQualityBonus(high())).toBeGreaterThan(scoutingProspectQualityBonus(low()));
        expect(opponentAnalysisMargin(high())).toBeLessThan(opponentAnalysisMargin(low()));
        expect(progressScouting([{ watched: 1 }], scoutingProgressPerWeek(high()))[0].watched)
            .toBeGreaterThan(progressScouting([{ watched: 1 }], scoutingProgressPerWeek(low()))[0].watched);

        setSeed(515);
        const lowTarget = createRecruitmentTarget(1, low());
        setSeed(515);
        const highTarget = createRecruitmentTarget(1, high());
        expect(highTarget.player.potential).toBeGreaterThan(lowTarget.player.potential);
    });

    it('only generates traits whose tags the role can consume', () => {
        Object.keys(ROLE_TRAIT_TAGS).forEach(role => {
            for (let index = 0; index < 30; index++) {
                const staff = createStaffMember(role, 30, 85);
                [...(staff.positiveTraits || []), ...(staff.negativeTraits || [])].forEach(trait => {
                    expect(ROLE_TRAIT_TAGS[role]).toContain(trait.tag);
                });
            }
        });
    });
});

describe('construction, migration, and event effects', () => {
    it('completes normal facility upgrades only after their saved construction timer', () => {
        const club = clubWithQuality(50, 1);
        club.squad = Array.from({ length: 16 }, (_, index) => generateRandomPlayer(index + 1, 20, 28));
        const world = createWorld(club.name, { gameMode: club.gameMode });
        world.facilityUpgrade = { facilityKey: 'medicalCenter', targetLevel: 2, weeksLeft: 2 };
        const first = processWeeklyTick({ club, world, week: 2, season: 1, playerIdCounter: 100, settings: {} });
        expect(first.club.facilities.medicalCenter).toBe(1);
        expect(first.world.facilityUpgrade!.weeksLeft).toBe(1);
        const second = processWeeklyTick({ ...first, week: 3, season: 1, settings: {} });
        expect(second.club.facilities.medicalCenter).toBe(2);
        expect(second.world.facilityUpgrade).toBeNull();
        expect(facilityUpgradeWeeks('medicalCenter', 2)).toBeGreaterThan(1);
    });

    it('adds save-compatible defaults for construction and player event flags', () => {
        const player: Partial<Player> = generateRandomPlayer(1, 16, 16, true);
        delete player.skipTrainingWeeks;
        delete player.injuryRiskWeeks;
        const migrated = migrateGameState({ ...clubWithQuality(50), academy: [player] }, undefined, {});
        expect(migrated.world.facilityUpgrade).toBeNull();
        expect(migrated.club.academy[0].skipTrainingWeeks).toBe(0);
        expect(migrated.club.academy[0].injuryRiskWeeks).toBe(0);
    });

    it('applies skipped training, injury risk, press form, and story ambition', () => {
        const player = { ...generateRandomPlayer(1, 15, 15, true), form: 50 };
        const baseClub = { ...clubWithQuality(60), academy: [player], squad: [player] };

        const studyItem = { id: 'study', type: 'private-life', eventId: 'academics', playerId: player.id, week: 1 };
        const studied = applyInboxAction(baseClub, { inbox: [studyItem] } as unknown as Parameters<typeof applyInboxAction>[1], studyItem as unknown as Parameters<typeof applyInboxAction>[2], 'study-leave');
        expect(studied.club.academy[0].skipTrainingWeeks).toBe(1);

        const burnoutItem = { id: 'burnout', type: 'private-life', eventId: 'burnout', playerId: player.id, week: 1 };
        const pushed = applyInboxAction(baseClub, { inbox: [burnoutItem] } as unknown as Parameters<typeof applyInboxAction>[1], burnoutItem as unknown as Parameters<typeof applyInboxAction>[2], 'push');
        expect(pushed.club.academy[0].injuryRiskWeeks).toBe(2);

        const pressItem = {
            id: 'press', type: 'press',
            pressOptions: [{ id: 'demand', effect: { form: 2 } }]
        };
        const pressed = applyInboxAction(baseClub, { inbox: [pressItem] } as unknown as Parameters<typeof applyInboxAction>[1], pressItem as unknown as Parameters<typeof applyInboxAction>[2], 'demand');
        expect(pressed.club.squad[0].form).toBe(52);

        const ambitious = applyStoryEffect(player, { ambition: 2 }, 'A defining moment.');
        expect(ambitious.personality.ambition).toBe(Math.min(20, (player.personality.ambition ?? 10) + 2));
        expect(ambitious.storyLog).toContain('A defining moment.');
    });
});
