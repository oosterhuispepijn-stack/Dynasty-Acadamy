import { randInt, pick } from './rng';
import { STAFF_ROLES } from './constants';
import { randomName } from './player';
import type { Club, StaffMember, StaffTrait } from '../types/game';

let staffIdCounter = 1;

export const STAFF_ATTRIBUTES: Record<string, string> = {
    coaching: 'Coaching',
    youthDevelopment: 'Youth Development',
    tacticalKnowledge: 'Tactical Knowledge',
    motivation: 'Motivation',
    discipline: 'Discipline',
    judgingAbility: 'Judging Ability',
    judgingPotential: 'Judging Potential',
    negotiation: 'Negotiation',
    sportsScience: 'Sports Science',
    manManagement: 'Man Management'
};

export interface StaffPersonalityTemplate {
    name: string;
    ambition: number;
    loyalty: number;
    pressure: number;
}

export const STAFF_PERSONALITIES: Record<string, StaffPersonalityTemplate> = {
    developer: { name: 'Developer', ambition: 55, loyalty: 75, pressure: 60 },
    disciplinarian: { name: 'Disciplinarian', ambition: 65, loyalty: 55, pressure: 75 },
    tactician: { name: 'Tactician', ambition: 72, loyalty: 48, pressure: 70 },
    motivator: { name: 'Motivator', ambition: 60, loyalty: 62, pressure: 68 },
    mercenary: { name: 'Mercenary', ambition: 82, loyalty: 25, pressure: 55 },
    loyalist: { name: 'Club Loyalist', ambition: 42, loyalty: 90, pressure: 58 },
    analyst: { name: 'Analyst', ambition: 58, loyalty: 60, pressure: 64 },
    mentor: { name: 'Mentor', ambition: 48, loyalty: 78, pressure: 72 }
};

// Curated from docs/Staff_Traits_Catalog.md: the traits picked here are the
// ones that map onto systems the game already simulates (growth, injuries,
// morale, scouting reveals, recruitment, poaching defense, negotiation,
// wages) so a `tag` can plug them into real calculations via
// `staffTraitBonus` below, rather than leaving them as flavor text feeding
// a single flat rating number. The full 210-trait catalog covers systems
// (in-match subs, culture score, manager market) that don't exist yet.
export const POSITIVE_STAFF_TRAITS: StaffTrait[] = [
    { id: 'elite-teacher', name: 'Elite Teacher', category: 'Coaching', effect: 'Improves attribute growth for players assigned to this coach', modifier: 4, tag: 'youthGrowth' },
    { id: 'individual-development-planner', name: 'Individual Development Planner', category: 'Coaching', effect: 'Makes assigned training focuses more effective', modifier: 3, tag: 'seniorGrowth' },
    { id: 'development-first', name: 'Development First', category: 'Coaching', effect: 'Boosts youth growth and reduces short-term selection complaints', modifier: 3, tag: 'youthGrowth' },
    { id: 'professional-habits', name: 'Professional Habits', category: 'Personality', effect: 'Improves professionalism growth across the squad', modifier: 2, tag: 'seniorGrowth' },
    { id: 'mentor-mindset', name: 'Mentor Mindset', category: 'Personality', effect: 'Increases the effectiveness of mentor assignments', modifier: 3, tag: 'youthGrowth' },
    { id: 'player-whisperer', name: 'Player Whisperer', category: 'Personality', effect: 'Improves morale recovery and reduces conflict after poor form', modifier: 3, tag: 'morale' },
    { id: 'culture-builder', name: 'Culture Builder', category: 'Personality', effect: 'Improves squad harmony and helps club culture evolve positively', modifier: 2, tag: 'morale' },
    { id: 'club-psychologist', name: 'Club Psychologist', category: 'Psychological', effect: 'Improves private-life event resolution', modifier: 3, tag: 'morale' },
    { id: 'great-network', name: 'Great Network', category: 'Scouting', effect: 'Improves market quality and increases the chance of rare prospects appearing', modifier: 3, tag: 'recruitment' },
    { id: 'hidden-gem-finder', name: 'Hidden Gem Finder', category: 'Scouting', effect: 'Increases the chance of finding low-reputation, high-potential players', modifier: 3, tag: 'recruitment' },
    { id: 'wonderkid-eye', name: 'Wonderkid Eye', category: 'Scouting', effect: 'Improves potential judging for elite youth players', modifier: 3, tag: 'scoutReveal' },
    { id: 'data-driven', name: 'Data Driven', category: 'Analyst', effect: 'Improves hidden attribute reveals and report confidence', modifier: 3, tag: 'scoutReveal' },
    { id: 'poaching-defender', name: 'Poaching Defender', category: 'Scouting', effect: 'Improves responses when rival clubs target academy players', modifier: 4, tag: 'poachingDefense' },
    { id: 'loyalty-builder', name: 'Loyalty Builder', category: 'Personality', effect: 'Reduces poaching and transfer-request risk', modifier: 3, tag: 'poachingDefense' },
    { id: 'contract-strategist', name: 'Contract Strategist', category: 'Business', effect: 'Improves contract renewal outcomes and clause value', modifier: 3, tag: 'negotiation' },
    { id: 'wage-structure-guardian', name: 'Wage Structure Guardian', category: 'Business', effect: 'Reduces wage inflation during staff and player negotiations', modifier: 2, tag: 'negotiation' },
    { id: 'elite-physio', name: 'Elite Physio', category: 'Medical', effect: 'Speeds injury recovery', modifier: 3, tag: 'injury' },
    { id: 'injury-prevention-expert', name: 'Injury Prevention Expert', category: 'Medical', effect: 'Lowers injury chance during training and matches', modifier: 3, tag: 'injury' },
    { id: 'tactical-detail', name: 'Tactical Detail', category: 'Coaching', effect: 'Improves match preparation', modifier: 3, tag: 'rating-only' },
    { id: 'hard-worker', name: 'Hard Worker', category: 'Personality', effect: 'Improves staff development', modifier: 2, tag: 'rating-only' },
    { id: 'calm-under-pressure', name: 'Calm Under Pressure', category: 'Personality', effect: 'Reduces panic during bad runs and protects morale before big matches', modifier: 2, tag: 'rating-only' }
];

export const NEGATIVE_STAFF_TRAITS: StaffTrait[] = [
    { id: 'stubborn', name: 'Stubborn', category: 'Coaching', effect: 'Resists tactical changes and reduces adaptability', modifier: -3, tag: 'rating-only' },
    { id: 'poor-communicator', name: 'Poor Communicator', category: 'Personality', effect: 'Reduces morale effects and increases promise misunderstanding', modifier: -4, tag: 'morale' },
    { id: 'blames-players', name: 'Blames Players', category: 'Personality', effect: 'Damages morale after losses', modifier: -3, tag: 'morale' },
    { id: 'expensive-demands', name: 'Expensive Demands', category: 'Ambition', effect: 'Higher wage demands', modifier: -2, tag: 'wage' },
    { id: 'mercenary', name: 'Mercenary', category: 'Ambition', effect: 'High wage demands and low loyalty', modifier: -3, tag: 'wage' },
    { id: 'low-discipline', name: 'Low Discipline', category: 'Coaching', effect: 'Reduces discipline and professionalism growth', modifier: -3, tag: 'seniorGrowth' },
    { id: 'low-professionalism', name: 'Low Professionalism', category: 'Personality', effect: 'Slower staff development and weaker training consistency', modifier: -2, tag: 'seniorGrowth' },
    { id: 'short-termist', name: 'Short-Termist', category: 'Coaching', effect: 'Prioritizes current results over youth development', modifier: -3, tag: 'youthGrowth' },
    { id: 'bad-with-youth', name: 'Bad With Youth', category: 'Coaching', effect: 'Reduces youth development and morale', modifier: -3, tag: 'youthGrowth' },
    { id: 'poor-eye-for-potential', name: 'Poor Eye For Potential', category: 'Scouting', effect: 'Increases inaccurate potential reports', modifier: -3, tag: 'scoutReveal' },
    { id: 'weak-network', name: 'Weak Network', category: 'Scouting', effect: 'Reduces candidate quality in the staff and player market', modifier: -3, tag: 'recruitment' },
    { id: 'bad-family-read', name: 'Bad Family Read', category: 'Scouting', effect: 'Misjudges family preference in recruitment battles', modifier: -3, tag: 'poachingDefense' },
    { id: 'media-leak', name: 'Media Leak', category: 'Personality', effect: 'Increases chance of controversy and leaked player unhappiness', modifier: -4, tag: 'rating-only' },
    { id: 'injury-risk', name: 'Risky Training Load', category: 'Medical', effect: 'Increases injury risk', modifier: -4, tag: 'injury' },
    { id: 'weak-rehab-plans', name: 'Weak Rehab Plans', category: 'Medical', effect: 'Slower injury recovery and higher recurrence chance', modifier: -3, tag: 'injury' },
    { id: 'bad-burnout-awareness', name: 'Bad Burnout Awareness', category: 'Medical', effect: 'Increases burnout and morale events', modifier: -3, tag: 'morale' },
    { id: 'wants-bigger-job', name: 'Wants Bigger Job', category: 'Ambition', effect: 'May leave if club reputation is below their ambition', modifier: -2, tag: 'rating-only' }
];

// Only generate traits for roles whose simulation paths consume their tag.
// Generic rating/wage traits are cross-role because those effects are applied
// by calculateStaffRating/createStaffMember for every staff member.
export const ROLE_TRAIT_TAGS: Record<string, string[]> = {
    coach: ['seniorGrowth', 'youthGrowth', 'morale', 'rating-only', 'wage'],
    gkCoach: ['seniorGrowth', 'morale', 'rating-only', 'wage'],
    defenceCoach: ['seniorGrowth', 'morale', 'rating-only', 'wage'],
    attackCoach: ['seniorGrowth', 'morale', 'rating-only', 'wage'],
    fitnessCoach: ['injury', 'seniorGrowth', 'rating-only', 'wage'],
    youthCoachFoundation: ['youthGrowth', 'morale', 'rating-only', 'wage'],
    youthCoachDevelopment: ['youthGrowth', 'morale', 'rating-only', 'wage'],
    youthCoachProfessional: ['youthGrowth', 'morale', 'rating-only', 'wage'],
    headOfYouth: ['youthGrowth', 'morale', 'poachingDefense', 'rating-only', 'wage'],
    recruiter: ['recruitment', 'poachingDefense', 'negotiation', 'rating-only', 'wage'],
    youthScout: ['recruitment', 'scoutReveal', 'poachingDefense', 'rating-only', 'wage'],
    talentAnalyst: ['scoutReveal', 'rating-only', 'wage'],
    sportsScientist: ['injury', 'rating-only', 'wage'],
    psychologist: ['morale', 'rating-only', 'wage'],
    mentor: ['youthGrowth', 'morale', 'poachingDefense', 'rating-only', 'wage']
};

export const ROLE_ATTRIBUTE_WEIGHTS: Record<string, Record<string, number>> = {
    coach: { coaching: 0.28, tacticalKnowledge: 0.2, motivation: 0.16, discipline: 0.12, manManagement: 0.14, youthDevelopment: 0.1 },
    gkCoach: { coaching: 0.4, tacticalKnowledge: 0.2, motivation: 0.15, discipline: 0.15, manManagement: 0.1 },
    defenceCoach: { coaching: 0.35, tacticalKnowledge: 0.3, discipline: 0.2, motivation: 0.15 },
    attackCoach: { coaching: 0.35, tacticalKnowledge: 0.25, motivation: 0.25, manManagement: 0.15 },
    fitnessCoach: { sportsScience: 0.45, coaching: 0.2, discipline: 0.2, motivation: 0.15 },
    youthCoachFoundation: { youthDevelopment: 0.35, coaching: 0.25, manManagement: 0.2, motivation: 0.2 },
    youthCoachDevelopment: { youthDevelopment: 0.35, coaching: 0.25, manManagement: 0.2, motivation: 0.2 },
    youthCoachProfessional: { youthDevelopment: 0.3, coaching: 0.3, tacticalKnowledge: 0.2, motivation: 0.2 },
    headOfYouth: { youthDevelopment: 0.32, judgingPotential: 0.22, manManagement: 0.14, coaching: 0.12, motivation: 0.1, discipline: 0.1 },
    recruiter: { negotiation: 0.28, judgingPotential: 0.2, judgingAbility: 0.14, motivation: 0.12, manManagement: 0.14, tacticalKnowledge: 0.12 },
    youthScout: { judgingPotential: 0.34, judgingAbility: 0.24, tacticalKnowledge: 0.12, youthDevelopment: 0.12, negotiation: 0.1, discipline: 0.08 },
    talentAnalyst: { judgingAbility: 0.26, judgingPotential: 0.24, tacticalKnowledge: 0.18, sportsScience: 0.12, discipline: 0.1, coaching: 0.1 },
    sportsScientist: { sportsScience: 0.4, discipline: 0.16, manManagement: 0.14, motivation: 0.1, coaching: 0.1, youthDevelopment: 0.1 },
    psychologist: { manManagement: 0.34, motivation: 0.22, discipline: 0.12, youthDevelopment: 0.12, judgingPotential: 0.1, coaching: 0.1 },
    mentor: { manManagement: 0.28, motivation: 0.22, discipline: 0.16, youthDevelopment: 0.14, coaching: 0.12, tacticalKnowledge: 0.08 }
};

const defaultWeights: Record<string, number> = { coaching: 0.2, youthDevelopment: 0.15, tacticalKnowledge: 0.15, motivation: 0.15, discipline: 0.1, judgingAbility: 0.1, judgingPotential: 0.1, manManagement: 0.05 };

const clamp = (value: number, min = 1, max = 99): number => Math.max(min, Math.min(max, Math.round(value)));

const createAttributes = (base: number): Record<string, number> => {
    const attrs: Record<string, number> = {};
    Object.keys(STAFF_ATTRIBUTES).forEach(key => {
        attrs[key] = clamp(base + randInt(-18, 18));
    });
    return attrs;
};

const deriveAttributes = (base: number): Record<string, number> => ({
    coaching: clamp(base + 4),
    youthDevelopment: clamp(base),
    tacticalKnowledge: clamp(base - 2),
    motivation: clamp(base + 1),
    discipline: clamp(base - 1),
    judgingAbility: clamp(base - 3),
    judgingPotential: clamp(base - 2),
    negotiation: clamp(base - 5),
    sportsScience: clamp(base - 4),
    manManagement: clamp(base + 2)
});

interface StaffRatingInput {
    role?: string;
    skill?: number;
    rating?: number;
    attributes?: Record<string, number>;
    positiveTraits?: StaffTrait[];
    negativeTraits?: StaffTrait[];
    personality?: Record<string, unknown>;
}

const ROLE_WEIGHT_ENTRIES: Record<string, ReadonlyArray<readonly [string, number]>> = {};
for (const role in ROLE_ATTRIBUTE_WEIGHTS) {
    ROLE_WEIGHT_ENTRIES[role] = Object.entries(ROLE_ATTRIBUTE_WEIGHTS[role]);
}
const DEFAULT_WEIGHT_ENTRIES: ReadonlyArray<readonly [string, number]> = Object.entries(defaultWeights);

export function calculateStaffRating(staff: StaffRatingInput): number {
    const attrs = staff.attributes;
    const entries = (staff.role && ROLE_WEIGHT_ENTRIES[staff.role]) || DEFAULT_WEIGHT_ENTRIES;
    const fallback = staff.skill || 40;
    let weighted = 0;
    for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        weighted += ((attrs ? attrs[entry[0]] : 0) || fallback) * entry[1];
    }
    let positive = 0;
    const posTraits = staff.positiveTraits;
    if (posTraits) {
        for (let i = 0; i < posTraits.length; i++) positive += posTraits[i].modifier || 0;
    }
    let negative = 0;
    const negTraits = staff.negativeTraits;
    if (negTraits) {
        for (let i = 0; i < negTraits.length; i++) negative += negTraits[i].modifier || 0;
    }
    const personality = staff.personality;
    const prof = personality ? (Number(personality.professionalism) || 50) : 50;
    const amb = personality ? (Number(personality.ambition) || 50) : 50;
    const mentalityBonus = (prof - 50) * 0.04 + (amb - 50) * 0.02;
    return clamp(weighted + positive + negative + mentalityBonus);
}

const pickTraits = (pool: StaffTrait[], count: number, role: string): StaffTrait[] => {
    const allowedTags = ROLE_TRAIT_TAGS[role] || ['rating-only', 'wage'];
    const available = pool.filter(trait => allowedTags.includes(trait.tag));
    const traits: StaffTrait[] = [];
    for (let i = 0; i < count && available.length > 0; i++) {
        const trait = pick(available);
        traits.push(trait);
        available.splice(available.findIndex(t => t.id === trait.id), 1);
    }
    return traits;
};

export function staffFitForClub(staff: StaffMember, club: Pick<Club, 'balance' | 'reputation' | 'dna'>): { score: number; verdict: string } {
    const rating = (staff.rating as number | undefined) ?? calculateStaffRating(staff);
    const wagePressure = (staff.wage || 0) > Math.max(1, (club.balance || 0) * 0.01) ? -6 : 0;
    const personality = (staff.personality || {}) as Record<string, unknown>;
    const ambitionRisk = (Number(personality.ambition) || 50) > (club.reputation || 50) + 20 ? -5 : 0;
    const loyaltyBonus = (Number(personality.loyalty) || 50) >= 75 ? 3 : 0;
    const academyBonus = staff.role === 'headOfYouth' || staff.role === 'youthScout' || staff.role === 'mentor'
        ? Math.round(((club.dna?.academyFocus || 50) - 50) / 20)
        : 0;
    const score = clamp(rating + wagePressure + ambitionRisk + loyaltyBonus + academyBonus, 1, 99);
    let verdict = 'Depth option';
    if (score >= 82) verdict = 'Elite fit';
    else if (score >= 70) verdict = 'Strong fit';
    else if (score >= 58) verdict = 'Useful fit';
    else if (score < 45) verdict = 'Risky hire';
    return { score, verdict };
}

export function createStaffMember(role: string, qualityMin = 30, qualityMax = 85): StaffMember {
    const base = randInt(qualityMin, qualityMax);
    const attributes = createAttributes(base);
    const personalityTemplate = STAFF_PERSONALITIES[pick(Object.keys(STAFF_PERSONALITIES))];
    const personality = {
        type: personalityTemplate.name,
        ambition: clamp(personalityTemplate.ambition + randInt(-12, 12), 1, 99),
        loyalty: clamp(personalityTemplate.loyalty + randInt(-12, 12), 1, 99),
        professionalism: clamp(base + randInt(-16, 16), 1, 99),
        pressureHandling: clamp(personalityTemplate.pressure + randInt(-14, 14), 1, 99),
        adaptability: clamp(base + randInt(-20, 20), 1, 99)
    };
    const positiveTraits = pickTraits(POSITIVE_STAFF_TRAITS, randInt(1, 2), role);
    const negativeTraits = pickTraits(NEGATIVE_STAFF_TRAITS, randInt(0, 2), role);
    const wageTraitMultiplier = negativeTraits.some(t => t.tag === 'wage') ? 1.25 : 1;
    const draft: StaffRatingInput = {
        role,
        attributes,
        personality,
        positiveTraits,
        negativeTraits
    };
    const rating = calculateStaffRating(draft);
    return {
        id: `staff-${Date.now()}-${staffIdCounter++}`,
        name: randomName(),
        role,
        roleName: STAFF_ROLES[role]?.name || role,
        skill: rating,
        rating,
        attributes,
        personality: personality as unknown as Record<string, number>,
        ambition: personality.ambition,
        positiveTraits,
        negativeTraits,
        wage: Math.round((rating * 85 + randInt(0, 1800)) * wageTraitMultiplier),
        age: randInt(30, 62),
        reputation: clamp(rating + randInt(-12, 12), 1, 99)
    };
}

// A rolling market of hireable staff (GDD #24).
// Every coaching area gets at least one candidate per refresh, so a gap in the
// department can always be filled; the rest of the market is random.
const MARKET_GUARANTEED_ROLES = [
    'coach', 'gkCoach', 'defenceCoach', 'attackCoach', 'fitnessCoach',
    'youthCoachFoundation', 'youthCoachDevelopment', 'youthCoachProfessional'
];

export function generateStaffMarket(extra = 6): StaffMember[] {
    const roles = Object.keys(STAFF_ROLES);
    return [
        ...MARKET_GUARANTEED_ROLES.map(role => createStaffMember(role)),
        ...Array.from({ length: extra }, () => createStaffMember(pick(roles)))
    ];
}

export const allClubStaff = (club: Partial<Pick<Club, 'staffList' | 'staff'>>): StaffMember[] => {
    const out: StaffMember[] = [];
    const list = club.staffList;
    if (list) {
        for (let i = 0; i < list.length; i++) out.push(migrateStaffMember(list[i]));
    }
    const legacy = club.staff;
    if (legacy) {
        for (const role in legacy) {
            const s = legacy[role];
            if (s && s.name) {
                out.push(s.role === role ? migrateStaffMember(s) : migrateStaffMember({ ...s, role }));
            }
        }
    }
    return out;
};

// Combines the displayed overall rating with the attributes that matter to a
// specific system. The best person in that role is used, matching staffSkill.
export function staffSystemAbility(club: Partial<Pick<Club, 'staffList' | 'staff'>>, role: string, attributes: string[] = []): number {
    let best = 0;
    const score = (raw: StaffMember, resolvedRole: string) => {
        if (resolvedRole !== role) return;
        const staff = migrateStaffMember(raw);
        const rating = (staff.rating as number | undefined) ?? calculateStaffRating(staff);
        if (attributes.length === 0) {
            if (rating > best) best = rating;
            return;
        }
        const attrs = staff.attributes as Record<string, number> | undefined;
        let sum = 0;
        for (let i = 0; i < attributes.length; i++) {
            sum += (attrs ? attrs[attributes[i]] : undefined) ?? rating;
        }
        const val = clamp(rating * 0.45 + (sum / attributes.length) * 0.55, 0, 99);
        if (val > best) best = val;
    };
    const list = club.staffList;
    if (list) {
        for (let i = 0; i < list.length; i++) {
            const s = list[i];
            if (s && s.role === role) score(s, role);
        }
    }
    const legacy = club.staff;
    if (legacy) {
        const s = legacy[role];
        if (s && s.name) {
            score(s.role === role ? s : { ...s, role }, role);
        }
    }
    return best;
}

// Sums the modifier of every trait tagged `tag` held by staff in the given
// role(s), so a trait can nudge a real calculation (growth rate, injury
// chance, morale drift, scouting reveal, recruitment pace, poaching
// defense, negotiation leverage) instead of only feeding the flat rating
// number in calculateStaffRating.
export function staffTraitBonus(club: Partial<Pick<Club, 'staffList' | 'staff'>>, roles: string | string[], tag: string): number {
    const roleList = Array.isArray(roles) ? roles : [roles];
    let total = 0;
    const addTraits = (traits: StaffTrait[] | undefined) => {
        if (!traits) return;
        for (let i = 0; i < traits.length; i++) {
            const t = traits[i];
            if (t.tag === tag) total += t.modifier || 0;
        }
    };
    const list = club.staffList;
    if (list) {
        for (let i = 0; i < list.length; i++) {
            const s = list[i];
            if (!s || s.role === undefined || !roleList.includes(s.role)) continue;
            addTraits(s.positiveTraits);
            addTraits(s.negativeTraits);
        }
    }
    const legacy = club.staff;
    if (legacy) {
        for (let i = 0; i < roleList.length; i++) {
            const s = legacy[roleList[i]];
            if (!s || !s.name) continue;
            addTraits(s.positiveTraits);
            addTraits(s.negativeTraits);
        }
    }
    return total;
}

export function staffSkill(club: Partial<Pick<Club, 'staffList' | 'staff'>>, role: string): number {
    const fromList = (club.staffList || []).filter(s => s.role === role).map(migrateStaffMember);
    const legacy = club.staff?.[role];
    const best = Math.max(
        0,
        ...fromList.map(s => (s.rating as number | undefined) ?? s.skill),
        legacy ? ((migrateStaffMember({ ...legacy, role }).rating as number | undefined) || legacy.skill || 0) : 0
    );
    return best;
}

export function hasStaff(club: Partial<Pick<Club, 'staffList' | 'staff'>>, role: string): boolean {
    return staffSkill(club, role) > 0;
}

// Staff grow slowly with experience.
export function developStaff(staffList: StaffMember[] | undefined): StaffMember[] {
    return (staffList || []).map(staff => {
        const s = migrateStaffMember(staff);
        const sRating = (s.rating as number | undefined) ?? s.skill;
        if (randInt(1, 40) !== 1 || sRating >= 95) return s;
        const roleWeights = (s.role && ROLE_ATTRIBUTE_WEIGHTS[s.role]) || defaultWeights;
        const key = pick(Object.keys(roleWeights));
        const sAttrs = (s.attributes || {}) as Record<string, number>;
        const attributes = { ...sAttrs, [key]: clamp((sAttrs[key] || sRating) + 1) };
        const updated = { ...s, attributes };
        const rating = calculateStaffRating(updated);
        return { ...updated, rating, skill: rating };
    });
}

export function migrateStaffMember(staff: StaffMember): StaffMember {
    if (!staff) return staff;
    if (
        staff.roleName &&
        staff.attributes &&
        staff.personality &&
        Array.isArray(staff.positiveTraits) &&
        Array.isArray(staff.negativeTraits) &&
        typeof staff.rating === 'number' &&
        staff.skill === staff.rating &&
        staff.reputation
    ) {
        return staff;
    }
    const base = staff.skill || (staff.rating as number | undefined) || 50;
    const attributes = (staff.attributes as Record<string, number> | undefined) || deriveAttributes(base);
    const personality = (staff.personality as Record<string, unknown> | undefined) || {
        type: 'Professional',
        ambition: (staff.ambition as number | undefined) ?? 55,
        loyalty: 60,
        professionalism: base,
        pressureHandling: 60,
        adaptability: 55
    };
    const role = staff.role || '';
    const migrated: StaffMember = {
        ...staff,
        roleName: (staff.roleName as string | undefined) || STAFF_ROLES[role]?.name || role,
        attributes,
        personality: personality as Record<string, number>,
        ambition: typeof personality.ambition === 'number' ? personality.ambition : undefined,
        positiveTraits: (staff.positiveTraits as StaffTrait[] | undefined) || [],
        negativeTraits: (staff.negativeTraits as StaffTrait[] | undefined) || [],
        reputation: (staff.reputation as number | undefined) || base
    };
    const rating = (staff.rating as number | undefined) || calculateStaffRating(migrated);
    return { ...migrated, rating, skill: rating };
}

// Scouting reveal level for hidden attributes (GDD #9).
export function scoutRevealLevel(club: Partial<Pick<Club, 'staffList' | 'staff' | 'facilities'>>): number {
    const analyst = staffSystemAbility(club, 'talentAnalyst', ['judgingAbility', 'judgingPotential', 'tacticalKnowledge']);
    const scout = staffSystemAbility(club, 'youthScout', ['judgingAbility', 'judgingPotential']);
    const traitBonus = staffTraitBonus(club, ['talentAnalyst', 'youthScout'], 'scoutReveal') * 2;
    const dataHubBonus = Math.max(0, (club.facilities?.dataHub || 1) - 1) * 5;
    const best = Math.max(analyst, scout) + traitBonus + dataHubBonus;
    if (best >= 75) return 3;
    if (best >= 55) return 2;
    if (best >= 30) return 1;
    return 0;
}
