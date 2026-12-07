import { describe, expect, it } from 'vitest';
import {
    COACHING_AREAS,
    coachingContext,
    coachingCoverage,
    coachingSlots,
    coachingStaffCount,
    coachingWeight,
    coachStars,
    COURSE_COST,
    hireStaff,
    poachChance,
    processStaffSeason,
    releaseStaff,
    renewStaffContract,
    sendOnCourse,
    signingFee,
    specialistGrowthBonus
} from '../../src/logic/coaching';
import { setSeed } from '../../src/logic/rng';
import { generateStaffMarket } from '../../src/logic/staff';
import { Session } from '../../src/logic/session';
import type { Club, StaffMember, World } from '../../src/types/game';

const area = (id: string) => COACHING_AREAS.find((a) => a.id === id)!;

function coach(role: string, rating: number, extra: Partial<StaffMember> = {}): StaffMember {
    const attributes = Object.fromEntries(
        ['coaching', 'youthDevelopment', 'tacticalKnowledge', 'motivation', 'discipline', 'judgingAbility',
            'judgingPotential', 'negotiation', 'sportsScience', 'manManagement'].map((k) => [k, rating])
    );
    return { id: `${role}-${rating}`, name: `${role} ${rating}`, role, skill: rating, rating, wage: 2000, attributes, ...extra } as StaffMember;
}

function club(staffList: StaffMember[] = [], extra: Partial<Club> = {}): Club {
    return {
        balance: 1_000_000,
        reputation: 50,
        staff: {},
        staffList,
        squad: [],
        academy: [],
        facilities: { trainingGround: 1, youthCampus: 1 },
        ...extra
    } as unknown as Club;
}

describe('coaching areas', () => {
    it('match players to the coaches who work with them', () => {
        expect(coachingWeight(area('goalkeeping'), { position: 'GK', age: 25 })).toBe(1);
        expect(coachingWeight(area('goalkeeping'), { position: 'ST', age: 25 })).toBe(0);
        expect(coachingWeight(area('defence'), { position: 'CB', age: 25 })).toBe(1);
        expect(coachingWeight(area('defence'), { position: 'CM', age: 25 })).toBe(0.5);
        expect(coachingWeight(area('attack'), { position: 'CM', age: 25 })).toBe(0.5);
        expect(coachingWeight(area('foundation'), { position: 'CM', age: 11 })).toBe(1);
        expect(coachingWeight(area('development'), { position: 'CM', age: 15 })).toBe(1);
        expect(coachingWeight(area('professional'), { position: 'CM', age: 15 })).toBe(0);
    });

    it('turn ability into stars', () => {
        expect(coachStars(0)).toBe(0);
        expect(coachStars(99)).toBe(5);
        expect(coachStars(60)).toBe(3);
        expect(coachStars(3)).toBe(0.5);
    });

    it('give nothing without specialists, and only to the right players with them', () => {
        const none = coachingContext(club());
        expect(specialistGrowthBonus(none, { position: 'GK', age: 25 }, 'senior')).toBe(0);
        const ctx = coachingContext(club([coach('gkCoach', 80)]));
        expect(specialistGrowthBonus(ctx, { position: 'GK', age: 25 }, 'senior')).toBeGreaterThan(0.015);
        expect(specialistGrowthBonus(ctx, { position: 'ST', age: 25 }, 'senior')).toBe(0);
    });

    it('a full department beats one star coach', () => {
        const squad = ['GK', 'CB', 'CB', 'LB', 'RB', 'CM', 'CM', 'CDM', 'ST', 'ST', 'LW'].map((position) => ({ position, age: 24 }));
        const total = (c: Club) => {
            const ctx = coachingContext(c);
            return squad.reduce((sum, p) => sum + specialistGrowthBonus(ctx, p, 'senior'), 0);
        };
        const star = club([coach('defenceCoach', 95)]);
        const full = club([coach('gkCoach', 60), coach('defenceCoach', 60), coach('attackCoach', 60)]);
        expect(total(full)).toBeGreaterThan(total(star));
    });

    it('age-group coaches only help their band', () => {
        const ctx = coachingContext(club([coach('youthCoachDevelopment', 70)]));
        expect(specialistGrowthBonus(ctx, { position: 'CM', age: 14 }, 'academy')).toBeGreaterThan(0);
        expect(specialistGrowthBonus(ctx, { position: 'CM', age: 18 }, 'academy')).toBe(0);
    });

    it('report coverage and gaps', () => {
        const c = club([coach('gkCoach', 70)], { squad: [{ position: 'GK', age: 25 }, { position: 'ST', age: 25 }] as Club['squad'] });
        const cov = coachingCoverage(c);
        expect(cov.find((a) => a.area.id === 'goalkeeping')).toMatchObject({ coach: 'gkCoach 70', players: 1 });
        expect(cov.find((a) => a.area.id === 'attack')?.ability).toBe(0);
    });
});

describe('coaching posts and contracts', () => {
    const world = (market: StaffMember[]) => ({ staffMarket: market, aiClubs: [{ name: 'Rival FC', tier: 2, strength: 60 }] }) as unknown as World;

    it('posts depend on facilities', () => {
        expect(coachingSlots(club())).toBe(5);
        expect(coachingSlots(club([], { facilities: { trainingGround: 5, youthCampus: 4 } } as Partial<Club>))).toBe(12);
    });

    it('hiring charges a signing fee and gives a contract', () => {
        const candidate = coach('attackCoach', 75);
        const res = hireStaff(club(), world([candidate]), candidate.id!, 3);
        expect(res.ok).toBe(true);
        expect(res.club.balance).toBe(1_000_000 - signingFee(candidate));
        expect(res.club.staffList[0]).toMatchObject({ contract: { years: 3, signedSeason: 3 } });
        expect(res.world!.staffMarket).toHaveLength(0);
    });

    it('a full department cannot hire another coach, but can hire non-coaches', () => {
        const full = club(['coach', 'gkCoach', 'defenceCoach', 'attackCoach', 'fitnessCoach'].map((r) => coach(r, 50)));
        expect(coachingStaffCount(full)).toBe(5);
        const extra = coach('youthCoachFoundation', 60);
        expect(hireStaff(full, world([extra]), extra.id!, 1).ok).toBe(false);
        const scout = coach('youthScout', 60);
        expect(hireStaff(full, world([scout]), scout.id!, 1).ok).toBe(true);
    });

    it('contracts run down, warn in the final year, then expire', () => {
        const c = club([coach('gkCoach', 50, { contract: { years: 2 } } as Partial<StaffMember>)]);
        const w = world([]);
        const first = processStaffSeason(c, w, 1);
        expect(first.club.staffList).toHaveLength(1);
        expect(first.events[0]).toContain('final year');
        const second = processStaffSeason(first.club, w, 2);
        expect(second.club.staffList).toHaveLength(0);
        expect(second.events[0]).toContain('expired');
    });

    it('good, ambitious coaches at small clubs get poached, and we are paid for them', () => {
        const star = coach('coach', 90, { personality: { ambition: 90, loyalty: 20 } } as Partial<StaffMember>);
        const plain = coach('coach', 60);
        expect(poachChance(star as never, 40)).toBeGreaterThan(0.25);
        expect(poachChance(plain as never, 40)).toBe(0);
        setSeed(1);
        let poached = 0;
        for (let i = 0; i < 200; i++) {
            const res = processStaffSeason(club([{ ...star, contract: { years: 3 } } as StaffMember], { reputation: 40 } as Partial<Club>), world([]), 1);
            if (res.club.staffList.length === 0) {
                poached++;
                expect(res.club.balance).toBe(1_000_000 + 2000 * 26);
            }
        }
        expect(poached).toBeGreaterThan(30);
    });

    it('renewals cost a raise and add two seasons; courses improve a coach once a season', () => {
        const c = club([coach('defenceCoach', 70, { contract: { years: 1 } } as Partial<StaffMember>)]);
        const renewed = renewStaffContract(c, 'defenceCoach-70', 2);
        expect(renewed.ok).toBe(true);
        expect(renewed.club.staffList[0]).toMatchObject({ wage: 2200, contract: { years: 3 } });
        const course = sendOnCourse(c, 'defenceCoach-70', 2);
        expect(course.ok).toBe(true);
        expect(Number(course.club.staffList[0].rating)).toBeGreaterThan(70);
        expect(course.club.balance).toBe(1_000_000 - COURSE_COST);
        expect(sendOnCourse(course.club, 'defenceCoach-70', 2).ok).toBe(false);
        expect(sendOnCourse(course.club, 'defenceCoach-70', 3).ok).toBe(true);
    });

    it('releasing pays the coach off', () => {
        const res = releaseStaff(club([coach('gkCoach', 50, { contract: { years: 2 } } as Partial<StaffMember>)]), 'gkCoach-50');
        expect(res.club.staffList).toHaveLength(0);
        expect(res.club.balance).toBe(1_000_000 - 2000 * 8);
    });

    it('every market refresh has a candidate for every coaching area', () => {
        const roles = new Set(generateStaffMarket().map((s) => s.role));
        for (const a of COACHING_AREAS) expect(roles.has(a.role)).toBe(true);
    });

    it('the session hires through the market', () => {
        const s = Session.createNew({ clubName: 'Coach FC', seed: 3 });
        const candidate = s.world.staffMarket[0];
        const before = s.club.balance;
        const msg = s.hireStaff(candidate.id!);
        expect(msg).toContain(candidate.name);
        expect(s.club.balance).toBeLessThan(before);
        expect(s.club.staffList.some((x) => x.id === candidate.id)).toBe(true);
    });
});
