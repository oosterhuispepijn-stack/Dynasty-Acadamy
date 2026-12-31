// Coaching department.
//
// One "First-Team Coach" used to be the only coaching input, and only the best
// coach counted, so a second hire did nothing. Now coaching is split into
// areas, each covered by its own role:
//  - senior specialists (goalkeeping, defence, attack, fitness) add growth for
//    the players they work with, on top of the first-team coach;
//  - academy age-group coaches (U9–U12, U13–U16, U17–U21) add growth for
//    their band, on top of the Head of Youth.
// A full department beats one star coach. The department is capped by
// facility levels, and hired staff carry contracts: they expire, can be
// renewed, and good ambitious coaches get poached at season end.

import { chance, randInt } from './rng';
import { money, STAFF_ROLES } from './constants';
import { positionGroup } from './player';
import {
    allClubStaff,
    calculateStaffRating,
    migrateStaffMember,
    ROLE_ATTRIBUTE_WEIGHTS,
    staffSystemAbility
} from './staff';
import type { Club, Player, StaffMember, World } from '../types/game';

export type CoachingAreaId =
    | 'senior' | 'goalkeeping' | 'defence' | 'attack' | 'fitness'
    | 'foundation' | 'development' | 'professional';

export interface CoachingArea {
    id: CoachingAreaId;
    role: string;
    label: string;
    squad: 'senior' | 'academy';
    /** Academy age band, inclusive. */
    ages?: [number, number];
    effect: string;
}

export const COACHING_AREAS: readonly CoachingArea[] = [
    { id: 'senior', role: 'coach', label: 'First team', squad: 'senior', effect: 'General growth for the whole senior squad' },
    { id: 'goalkeeping', role: 'gkCoach', label: 'Goalkeepers', squad: 'senior', effect: 'Extra growth for goalkeepers' },
    { id: 'defence', role: 'defenceCoach', label: 'Defence', squad: 'senior', effect: 'Extra growth for defenders, half for midfielders' },
    { id: 'attack', role: 'attackCoach', label: 'Attack', squad: 'senior', effect: 'Extra growth for forwards, half for midfielders' },
    { id: 'fitness', role: 'fitnessCoach', label: 'Fitness', squad: 'senior', effect: 'Faster fitness recovery, fewer training injuries' },
    { id: 'foundation', role: 'youthCoachFoundation', label: 'U9–U12', squad: 'academy', ages: [0, 12], effect: 'Extra growth for academy players aged 12 and under' },
    { id: 'development', role: 'youthCoachDevelopment', label: 'U13–U16', squad: 'academy', ages: [13, 16], effect: 'Extra growth for academy players aged 13–16' },
    { id: 'professional', role: 'youthCoachProfessional', label: 'U17–U21', squad: 'academy', ages: [17, 99], effect: 'Extra growth for academy players aged 17 and over' }
];

/** Every role that takes a coaching slot (the Head of Youth runs the academy and does not). */
export const COACHING_ROLES: readonly string[] = COACHING_AREAS.map((a) => a.role);

/** Max growth-chance a perfect specialist adds per week (the first-team coach adds ~0.055). */
const SPECIALIST_MAX = 0.025;
const YOUTH_COACH_MAX = 0.03;
/** Signing fee and renewal fee, in weeks of wages. */
export const SIGNING_FEE_WEEKS = 4;
/** Compensation an AI club pays when it poaches one of our coaches, in weeks of wages. */
export const POACH_COMPENSATION_WEEKS = 26;
export const COURSE_COST = 25_000;
export const COURSE_GAIN = 4;
export const DEFAULT_CONTRACT_YEARS = 2;

export interface StaffContract {
    years: number;
    signedSeason?: number;
}

type ContractedStaff = StaffMember & { contract?: StaffContract; lastCourseSeason?: number };

// --- ability & coverage --------------------------------------------------------

const TOP3_KEYS_BY_ROLE: Record<string, readonly string[]> = {};
for (const role in ROLE_ATTRIBUTE_WEIGHTS) {
    const weights = (ROLE_ATTRIBUTE_WEIGHTS as Record<string, Record<string, number>>)[role];
    TOP3_KEYS_BY_ROLE[role] = Object.entries(weights).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k);
}
const AREA_BY_ROLE: Record<string, CoachingAreaId> = {};
for (const area of COACHING_AREAS) AREA_BY_ROLE[area.role] = area.id;
const SENIOR_SPECIALIST_AREAS: readonly CoachingArea[] = COACHING_AREAS.filter(
    (a) => a.squad === 'senior' && a.id !== 'senior' && a.id !== 'fitness'
);
const ACADEMY_SPECIALIST_AREAS: readonly CoachingArea[] = COACHING_AREAS.filter(
    (a) => a.squad === 'academy'
);

function roleAbility(club: Partial<Club>, role: string): number {
    const keys = TOP3_KEYS_BY_ROLE[role] || [];
    return staffSystemAbility(club, role, keys as string[]);
}

/** 0–5 stars, in halves, from a 0–99 ability. */
export function coachStars(ability: number): number {
    if (ability <= 0) return 0;
    return Math.max(0.5, Math.min(5, Math.round(ability / 10) / 2));
}

export interface AreaCoverage {
    area: CoachingArea;
    ability: number;
    stars: number;
    coach: string | null;
    players: number;
}

/** Who covers each coaching area, how well, and how many players they work with. */
export function coachingCoverage(club: Partial<Club>): AreaCoverage[] {
    const staff = allClubStaff(club) as ContractedStaff[];
    return COACHING_AREAS.map((area) => {
        const ability = roleAbility(club, area.role);
        const best = staff
            .filter((s) => s.role === area.role)
            .sort((a, b) => Number(b.rating ?? b.skill ?? 0) - Number(a.rating ?? a.skill ?? 0))[0];
        const pool = area.squad === 'senior' ? club.squad || [] : club.academy || [];
        const players = pool.filter((p) => coachingWeight(area, p) > 0).length;
        return { area, ability, stars: coachStars(ability), coach: best?.name ?? null, players };
    });
}

/** How much of an area's coaching a player receives (0, 0.5 or 1). */
export function coachingWeight(area: CoachingArea, player: Pick<Player, 'position' | 'age'>): number {
    const group = positionGroup(player.position);
    switch (area.id) {
        case 'senior':
        case 'fitness':
            return 1;
        case 'goalkeeping':
            return group === 'GK' ? 1 : 0;
        case 'defence':
            return group === 'DEF' ? 1 : group === 'MID' ? 0.5 : 0;
        case 'attack':
            return group === 'FWD' ? 1 : group === 'MID' ? 0.5 : 0;
        default: {
            const age = player.age ?? 16;
            const [low, high] = area.ages ?? [0, 99];
            return age >= low && age <= high ? 1 : 0;
        }
    }
}

export interface CoachingContext {
    ability: Record<CoachingAreaId, number>;
    hasSeniorSpecialists?: boolean;
    hasAcademySpecialists?: boolean;
}

/** Computed once per week: each area's best coach ability (single staff pass). */
export function coachingContext(club: Partial<Club>): CoachingContext {
    const ability: Record<CoachingAreaId, number> = {
        senior: 0, goalkeeping: 0, defence: 0, attack: 0,
        fitness: 0, foundation: 0, development: 0, professional: 0
    };
    const scoreStaff = (raw: StaffMember, role: string) => {
        const areaId = AREA_BY_ROLE[role];
        if (!areaId) return;
        const staff = migrateStaffMember(raw);
        const rating = (staff.rating as number | undefined) ?? calculateStaffRating(staff);
        const keys = TOP3_KEYS_BY_ROLE[role];
        let val: number;
        if (!keys || keys.length === 0) {
            val = rating;
        } else {
            const attrs = staff.attributes as Record<string, number> | undefined;
            let sum = 0;
            for (let i = 0; i < keys.length; i++) {
                sum += (attrs ? attrs[keys[i]] : undefined) ?? rating;
            }
            const rawVal = rating * 0.45 + (sum / keys.length) * 0.55;
            val = rawVal <= 0 ? 0 : rawVal >= 99 ? 99 : rawVal;
        }
        if (val > ability[areaId]) ability[areaId] = val;
    };
    const list = club.staffList;
    if (list) {
        for (let i = 0; i < list.length; i++) {
            const s = list[i];
            if (s && s.role && AREA_BY_ROLE[s.role]) scoreStaff(s, s.role);
        }
    }
    const legacy = club.staff;
    if (legacy) {
        for (const role in legacy) {
            if (!AREA_BY_ROLE[role]) continue;
            const s = legacy[role];
            if (s && s.name) scoreStaff(s.role === role ? s : { ...s, role }, role);
        }
    }
    const hasSeniorSpecialists = ability.goalkeeping > 0 || ability.defence > 0 || ability.attack > 0;
    const hasAcademySpecialists = ability.foundation > 0 || ability.development > 0 || ability.professional > 0;
    return { ability, hasSeniorSpecialists, hasAcademySpecialists };
}

/** Extra weekly growth chance from specialist (senior) or age-group (academy) coaches. */
export function specialistGrowthBonus(ctx: CoachingContext, player: Pick<Player, 'position' | 'age'>, squad: 'senior' | 'academy'): number {
    if (squad === 'senior') {
        if (ctx.hasSeniorSpecialists === false) return 0;
        const group = positionGroup(player.position);
        let bonus = 0;
        for (let i = 0; i < SENIOR_SPECIALIST_AREAS.length; i++) {
            const area = SENIOR_SPECIALIST_AREAS[i];
            const ability = ctx.ability[area.id];
            if (!ability) continue;
            let w = 0;
            if (area.id === 'goalkeeping') w = group === 'GK' ? 1 : 0;
            else if (area.id === 'defence') w = group === 'DEF' ? 1 : group === 'MID' ? 0.5 : 0;
            else if (area.id === 'attack') w = group === 'FWD' ? 1 : group === 'MID' ? 0.5 : 0;
            if (w > 0) bonus += w * SPECIALIST_MAX * (ability / 99);
        }
        return bonus;
    }
    if (ctx.hasAcademySpecialists === false) return 0;
    const age = player.age ?? 16;
    let bonus = 0;
    for (let i = 0; i < ACADEMY_SPECIALIST_AREAS.length; i++) {
        const area = ACADEMY_SPECIALIST_AREAS[i];
        const ability = ctx.ability[area.id];
        if (!ability) continue;
        const [low, high] = area.ages ?? [0, 99];
        if (age >= low && age <= high) bonus += YOUTH_COACH_MAX * (ability / 99);
    }
    return bonus;
}

/** Extra fitness points recovered per week thanks to the fitness coach. */
export function fitnessCoachRecovery(ctx: CoachingContext): number {
    return Math.round(ctx.ability.fitness / 33);
}

/** Multiplier on training-injury risk (1 with no fitness coach, down to ~0.75). */
export function fitnessCoachInjuryMultiplier(ctx: CoachingContext): number {
    return 1 - ctx.ability.fitness * 0.0025;
}

// --- slots, hiring, contracts --------------------------------------------------

/** Coaching posts the facilities can support. */
export function coachingSlots(club: Partial<Club>): number {
    const tg = Math.max(1, Math.min(5, Number(club.facilities?.trainingGround) || 1));
    const yc = Math.max(1, Math.min(5, Number(club.facilities?.youthCampus) || 1));
    return 3 + tg + yc;
}

export function coachingStaffCount(club: Partial<Club>): number {
    return (allClubStaff(club) as ContractedStaff[]).filter((s) => COACHING_ROLES.includes(String(s.role))).length;
}

export function isCoachingRole(role: string | undefined): boolean {
    return COACHING_ROLES.includes(String(role));
}

export function signingFee(staff: Pick<StaffMember, 'wage'>): number {
    return Math.round((staff.wage || 0) * SIGNING_FEE_WEEKS);
}

export interface StaffActionResult {
    club: Club;
    world?: World;
    ok: boolean;
    message: string;
}

/** Hire a candidate from the market: coaching slots, signing fee and a contract. */
export function hireStaff(club: Club, world: World, staffId: string | number, season: number): StaffActionResult {
    const candidate = (world.staffMarket || []).find((s) => s.id === staffId) as ContractedStaff | undefined;
    if (!candidate) return { club, world, ok: false, message: '' };
    if (isCoachingRole(String(candidate.role)) && coachingStaffCount(club) >= coachingSlots(club)) {
        return {
            club, world, ok: false,
            message: `No coaching post free (${coachingSlots(club)} posts). Upgrade the Training Ground or Youth Campus, or let a coach go.`
        };
    }
    const fee = signingFee(candidate);
    if (club.balance < fee) {
        return { club, world, ok: false, message: `${candidate.name} wants a ${money(fee)} signing fee — you can't afford it.` };
    }
    const years = Number(candidate.rating ?? 50) >= 70 ? 3 : DEFAULT_CONTRACT_YEARS;
    const hired: ContractedStaff = { ...candidate, contract: { years, signedSeason: season } };
    return {
        club: { ...club, balance: club.balance - fee, staffList: [...(club.staffList || []), hired] },
        world: { ...world, staffMarket: (world.staffMarket || []).filter((s) => s.id !== staffId) },
        ok: true,
        message: `${candidate.name} joins as ${STAFF_ROLES[candidate.role as keyof typeof STAFF_ROLES]?.name ?? candidate.role} on a ${years}-year deal (signing fee ${money(fee)}).`
    };
}

/** Let a member of staff go: the rest of this season's wages are paid off (8 weeks, capped by contract). */
export function releaseStaff(club: Club, staffId: string | number): StaffActionResult {
    const staff = (club.staffList || []).find((s) => s.id === staffId) as ContractedStaff | undefined;
    if (!staff) return { club, ok: false, message: '' };
    const payoff = Math.round((staff.wage || 0) * 8 * Math.min(1, staff.contract?.years ?? 1));
    return {
        club: { ...club, balance: club.balance - payoff, staffList: (club.staffList || []).filter((s) => s.id !== staffId) },
        ok: true,
        message: `${staff.name} has left the club${payoff ? ` (pay-off ${money(payoff)})` : ''}.`
    };
}

/** What a renewal costs: a raise for a coach who has improved or is in demand. */
export function renewalTerms(staff: ContractedStaff): { wage: number; fee: number; years: number } {
    const rating = Number(staff.rating ?? staff.skill ?? 50);
    const raise = rating >= 80 ? 1.15 : rating >= 65 ? 1.1 : 1.05;
    const wage = Math.round((staff.wage || 0) * raise);
    return { wage, fee: wage * SIGNING_FEE_WEEKS, years: 2 };
}

export function renewStaffContract(club: Club, staffId: string | number, season: number): StaffActionResult {
    const staff = (club.staffList || []).find((s) => s.id === staffId) as ContractedStaff | undefined;
    if (!staff) return { club, ok: false, message: '' };
    const terms = renewalTerms(staff);
    if (club.balance < terms.fee) return { club, ok: false, message: `You can't afford the ${money(terms.fee)} renewal fee.` };
    const renewed: ContractedStaff = {
        ...staff,
        wage: terms.wage,
        contract: { years: (staff.contract?.years ?? 0) + terms.years, signedSeason: season }
    };
    return {
        club: { ...club, balance: club.balance - terms.fee, staffList: (club.staffList || []).map((s) => (s.id === staffId ? renewed : s)) },
        ok: true,
        message: `${staff.name} signs a ${terms.years}-year extension at ${money(terms.wage)}/w.`
    };
}

/** Send a member of staff on a course: +4 to the attributes that matter most for their role, once a season. */
export function sendOnCourse(club: Club, staffId: string | number, season: number): StaffActionResult {
    const raw = (club.staffList || []).find((s) => s.id === staffId) as ContractedStaff | undefined;
    if (!raw) return { club, ok: false, message: '' };
    if (raw.lastCourseSeason === season) return { club, ok: false, message: `${raw.name} has already been on a course this season.` };
    if (club.balance < COURSE_COST) return { club, ok: false, message: `A course costs ${money(COURSE_COST)}.` };
    const staff = migrateStaffMember(raw) as ContractedStaff & { attributes: Record<string, number> };
    const weights = (ROLE_ATTRIBUTE_WEIGHTS as Record<string, Record<string, number>>)[String(staff.role)] || {};
    const keys = Object.entries(weights).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => k);
    const attributes = { ...staff.attributes };
    for (const key of keys) attributes[key] = Math.min(99, (attributes[key] ?? 50) + COURSE_GAIN);
    const updated = { ...staff, attributes, lastCourseSeason: season };
    const rating = calculateStaffRating(updated);
    const next = { ...updated, rating, skill: rating };
    return {
        club: { ...club, balance: club.balance - COURSE_COST, staffList: (club.staffList || []).map((s) => (s.id === staffId ? next : s)) },
        ok: true,
        message: `${staff.name} completed a course: rating ${Number(staff.rating ?? 0)} → ${rating}.`
    };
}

/** Chance an AI club poaches a coach this summer. */
export function poachChance(staff: ContractedStaff, clubReputation: number): number {
    const rating = Number(staff.rating ?? staff.skill ?? 50);
    if (rating < 70) return 0;
    const p = (staff.personality || {}) as Record<string, number>;
    const ambition = p.ambition ?? 55;
    const loyalty = p.loyalty ?? 60;
    const raw = 0.05 + (ambition - 50) / 400 + (rating - 70) / 200 - (loyalty - 50) / 400 + (clubReputation < 60 ? 0.05 : 0);
    return Math.max(0, Math.min(0.35, raw));
}

/**
 * Season end for hired staff: contracts tick down and expire, rated coaches
 * may be poached (we receive compensation), and those entering their final
 * year are flagged.
 */
export function processStaffSeason(club: Club, world: World, season: number): { club: Club; events: string[] } {
    const events: string[] = [];
    let balance = club.balance;
    const aiNames = (world.aiClubs || []).map((c) => c.name);
    const kept: ContractedStaff[] = [];
    for (const raw of (club.staffList || []) as ContractedStaff[]) {
        const staff: ContractedStaff = { ...raw, contract: raw.contract ?? { years: DEFAULT_CONTRACT_YEARS } };
        const roleName = STAFF_ROLES[staff.role as keyof typeof STAFF_ROLES]?.name ?? staff.role;
        if (aiNames.length && chance(poachChance(staff, Number(club.reputation ?? 50)))) {
            const buyer = aiNames[randInt(0, aiNames.length - 1)];
            const compensation = Math.round((staff.wage || 0) * POACH_COMPENSATION_WEEKS);
            balance += compensation;
            events.push(`${staff.name} (${roleName}) was poached by ${buyer}. They pay ${money(compensation)} in compensation.`);
            continue;
        }
        const years = (staff.contract?.years ?? 1) - 1;
        if (years <= 0) {
            events.push(`${staff.name}'s contract as ${roleName} has expired and they have left the club.`);
            continue;
        }
        if (years === 1) events.push(`${staff.name} (${roleName}) enters the final year of their contract — renew on the Staff or Coaching screen.`);
        kept.push({ ...staff, contract: { ...staff.contract, years } });
    }
    return { club: { ...club, balance, staffList: kept }, events };
}
