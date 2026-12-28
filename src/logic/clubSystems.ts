import { staffSystemAbility, staffTraitBonus } from './staff';
import { managerEdge } from './manager';
import type { Club, Player } from '../types/game';

export interface ClubSystemsInput {
    staffList?: Club['staffList'];
    staff?: Club['staff'];
    facilities?: Record<string, number>;
    manager?: { attributes?: Partial<Record<string, number>> } | null;
}

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));
const level = (club: ClubSystemsInput | null | undefined, key: string): number => clamp(Number(club?.facilities?.[key]) || 1, 1, 5);

export const FACILITY_UPGRADE_BASE_WEEKS: Readonly<Record<string, number>> = Object.freeze({
    trainingGround: 2,
    youthCampus: 3,
    medicalCenter: 3,
    dataHub: 2
});

export function facilityUpgradeWeeks(facilityKey: string, targetLevel: number | string): number {
    const base = FACILITY_UPGRADE_BASE_WEEKS[facilityKey] || 2;
    return base + Math.max(0, Number(targetLevel) - 2) * 2;
}

export function coachTrainingBonus(club: ClubSystemsInput): number {
    const ability = staffSystemAbility(club, 'coach', ['coaching', 'motivation', 'discipline']);
    // The manager's own coaching adds up to about +/-0.4 percentage points of weekly growth.
    return (ability ? 0.008 + ability * 0.00048 : 0) + managerEdge(club, 'coaching') * 0.004;
}

export function headOfYouthDevelopmentBonus(club: ClubSystemsInput): number {
    const ability = staffSystemAbility(club, 'headOfYouth', ['youthDevelopment', 'coaching', 'motivation']);
    return (ability ? 0.008 + ability * 0.00052 : 0) + managerEdge(club, 'youthDevelopment') * 0.005;
}

export function intakeQualityBonus(club: ClubSystemsInput): number {
    const ability = staffSystemAbility(club, 'headOfYouth', ['youthDevelopment', 'judgingPotential']);
    const staffBonus = ability ? Math.round((ability - 45) / 9) : -4;
    return clamp(staffBonus + (level(club, 'youthCampus') - 1), -4, 10);
}

export function mentorDevelopmentMultiplier(club: ClubSystemsInput, player: Pick<Player, 'mentorId'> | null | undefined): number {
    if (!player?.mentorId) return 1;
    const ability = staffSystemAbility(club, 'mentor', ['manManagement', 'motivation', 'youthDevelopment']);
    if (!ability) return 1;
    const traits = staffTraitBonus(club, 'mentor', 'youthGrowth');
    return clamp(1 + ability / 250 + traits * 0.025, 1, 1.65);
}

export function mentorActionMultiplier(club: ClubSystemsInput): number {
    const ability = staffSystemAbility(club, 'mentor', ['manManagement', 'motivation']);
    if (!ability) return 1;
    const manager = 1 + managerEdge(club, 'manManagement') * 0.12;
    return clamp((0.75 + ability / 100 + staffTraitBonus(club, 'mentor', 'youthGrowth') * 0.04) * manager, 0.7, 1.9);
}

export function medicalInjuryMultiplier(club: ClubSystemsInput): number {
    const ability = staffSystemAbility(club, 'sportsScientist', ['sportsScience', 'discipline']);
    const traitBonus = staffTraitBonus(club, 'sportsScientist', 'injury');
    return clamp(1.12 - ability * 0.0045 - (level(club, 'medicalCenter') - 1) * 0.07 - traitBonus * 0.025, 0.4, 1.2);
}

export function medicalRecoveryChance(club: ClubSystemsInput): number {
    const ability = staffSystemAbility(club, 'sportsScientist', ['sportsScience', 'manManagement']);
    const traitBonus = staffTraitBonus(club, 'sportsScientist', 'injury');
    return clamp(0.08 + ability * 0.006 + (level(club, 'medicalCenter') - 1) * 0.07 + traitBonus * 0.035, 0.08, 0.9);
}

export function weeklyFitnessRecovery(club: ClubSystemsInput, injured = false): number {
    const ability = staffSystemAbility(club, 'sportsScientist', ['sportsScience']);
    const base = injured ? 3 : 2;
    return base + level(club, 'medicalCenter') + Math.round(ability / 30);
}

export function psychologistOutcomeMultiplier(club: ClubSystemsInput): number {
    const ability = staffSystemAbility(club, 'psychologist', ['manManagement', 'motivation', 'discipline']);
    if (!ability) return 1;
    const manager = 1 + managerEdge(club, 'manManagement') * 0.12;
    return clamp((0.7 + ability / 100 + staffTraitBonus(club, 'psychologist', 'morale') * 0.04) * manager, 0.6, 1.9);
}

export function scoutingProgressPerWeek(club: ClubSystemsInput): number {
    const scout = staffSystemAbility(club, 'youthScout', ['judgingAbility', 'judgingPotential']);
    const analyst = staffSystemAbility(club, 'talentAnalyst', ['judgingAbility', 'judgingPotential', 'tacticalKnowledge']);
    const data = Math.max(scout, analyst) + (level(club, 'dataHub') - 1) * 8;
    return clamp(1 + Math.floor(data / 55), 1, 3);
}

export function scoutingProspectQualityBonus(club: ClubSystemsInput): number {
    const scout = staffSystemAbility(club, 'youthScout', ['judgingPotential']);
    const analyst = staffSystemAbility(club, 'talentAnalyst', ['judgingAbility']);
    const network = staffTraitBonus(club, ['youthScout', 'recruiter'], 'recruitment');
    const manager = Math.round(managerEdge(club, 'judgingPotential') * 2);
    return clamp(Math.round((scout * 0.7 + analyst * 0.3 - 45) / 12 + network) + manager, -4, 10);
}

export function opponentAnalysisMargin(club: ClubSystemsInput): number {
    const analyst = staffSystemAbility(club, 'talentAnalyst', ['judgingAbility', 'tacticalKnowledge']);
    const manager = Math.round(managerEdge(club, 'judgingAbility') * 2);
    return clamp(12 - level(club, 'dataHub') * 2 - Math.round(analyst / 15) - manager, 1, 10);
}

export function opponentStrengthEstimate(actualStrength: number, club: ClubSystemsInput): number {
    const margin = opponentAnalysisMargin(club);
    return clamp(Math.round(actualStrength / margin) * margin, 1, 99);
}
