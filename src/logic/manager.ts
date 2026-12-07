// The manager as a person: coaching licence, playing past, and eight 1-20
// attributes. 10 is neutral everywhere, so a save without a profile plays
// exactly as before. Each attribute nudges one existing system by a few
// percent (see `managerEdge` callers in clubSystems, match and transfers).

export type ManagerAttributeKey =
    | 'coaching'
    | 'youthDevelopment'
    | 'tacticalKnowledge'
    | 'motivation'
    | 'manManagement'
    | 'judgingAbility'
    | 'judgingPotential'
    | 'negotiation';

export type ManagerAttributes = Record<ManagerAttributeKey, number>;
export type LicenceId = 'none' | 'c' | 'b' | 'a' | 'pro';
export type PlayingPastId = 'sunday' | 'semi-pro' | 'professional' | 'international';

export const ATTRIBUTE_MIN = 1;
export const ATTRIBUTE_MAX = 20;
export const ATTRIBUTE_NEUTRAL = 10;

export const MANAGER_ATTRIBUTES: Record<ManagerAttributeKey, { name: string; group: 'Coaching' | 'Mental' | 'Knowledge'; effect: string }> = {
    coaching: { name: 'Coaching', group: 'Coaching', effect: 'First-team training growth' },
    youthDevelopment: { name: 'Working with youngsters', group: 'Coaching', effect: 'Academy player growth' },
    tacticalKnowledge: { name: 'Tactical knowledge', group: 'Coaching', effect: 'Match control from your tactics' },
    motivation: { name: 'Motivating', group: 'Mental', effect: 'Team-talk lift, fewer backfires' },
    manManagement: { name: 'Man management', group: 'Mental', effect: 'Mentor and psychologist results' },
    judgingAbility: { name: 'Judging ability', group: 'Knowledge', effect: 'Opponent analysis accuracy' },
    judgingPotential: { name: 'Judging potential', group: 'Knowledge', effect: 'Quality of scouted prospects' },
    negotiation: { name: 'Negotiating', group: 'Knowledge', effect: 'Wage demands in contract talks' }
};

export const ATTRIBUTE_KEYS = Object.keys(MANAGER_ATTRIBUTES) as ManagerAttributeKey[];

export const LICENCES: Record<LicenceId, { name: string; points: number; reputation: number; courseFee: number }> = {
    none: { name: 'No licence', points: 0, reputation: 0, courseFee: 5_000 },
    c: { name: 'National C Licence', points: 6, reputation: 2, courseFee: 15_000 },
    b: { name: 'National B Licence', points: 12, reputation: 4, courseFee: 40_000 },
    a: { name: 'National A Licence', points: 18, reputation: 7, courseFee: 90_000 },
    pro: { name: 'Continental Pro Licence', points: 24, reputation: 10, courseFee: 0 }
};
export const LICENCE_ORDER: LicenceId[] = ['none', 'c', 'b', 'a', 'pro'];

export const PLAYING_PAST: Record<PlayingPastId, { name: string; points: number; reputation: number }> = {
    sunday: { name: 'Sunday league', points: 0, reputation: 0 },
    'semi-pro': { name: 'Semi-professional', points: 4, reputation: 3 },
    professional: { name: 'Professional', points: 10, reputation: 8 },
    international: { name: 'International', points: 16, reputation: 14 }
};

/** Points to spread over the eight attributes (neutral 80 = all tens). */
export const BASE_POINTS = 64;
export function pointsBudget(licence: string, past: string): number {
    return BASE_POINTS + (LICENCES[licence as LicenceId]?.points ?? 0) + (PLAYING_PAST[past as PlayingPastId]?.points ?? 0);
}

export function startingReputationBonus(licence: string, past: string): number {
    return (LICENCES[licence as LicenceId]?.reputation ?? 0) + (PLAYING_PAST[past as PlayingPastId]?.reputation ?? 0);
}

export const neutralAttributes = (): ManagerAttributes =>
    Object.fromEntries(ATTRIBUTE_KEYS.map(k => [k, ATTRIBUTE_NEUTRAL])) as ManagerAttributes;

export const pointsSpent = (attrs: ManagerAttributes) => ATTRIBUTE_KEYS.reduce((sum, k) => sum + attrs[k], 0);

const clampAttr = (v: unknown, fallback = ATTRIBUTE_NEUTRAL) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.min(ATTRIBUTE_MAX, Math.max(ATTRIBUTE_MIN, n)) : fallback;
};

export function normalizeAttributes(raw: unknown): ManagerAttributes {
    const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    return Object.fromEntries(ATTRIBUTE_KEYS.map(k => [k, clampAttr(src[k])])) as ManagerAttributes;
}

/**
 * Spreads `budget` points following `weights` (bigger weight, more points),
 * respecting the 1-20 range. Used by the coaching-style quick fills.
 */
export function distribute(budget: number, weights: Partial<Record<ManagerAttributeKey, number>>): ManagerAttributes {
    const w = ATTRIBUTE_KEYS.map(k => Math.max(0.1, weights[k] ?? 1));
    const total = w.reduce((a, b) => a + b, 0);
    const attrs = Object.fromEntries(ATTRIBUTE_KEYS.map((k, i) => [k, clampAttr(Math.floor((budget * w[i]) / total))])) as ManagerAttributes;
    // Hand out the rounding remainder to the most-weighted attributes with room.
    const order = ATTRIBUTE_KEYS.map((k, i) => ({ k, w: w[i] })).sort((a, b) => b.w - a.w);
    let left = budget - pointsSpent(attrs);
    for (let guard = 0; left !== 0 && guard < 400; guard += 1) {
        const step = left > 0 ? 1 : -1;
        const list = step > 0 ? order : [...order].reverse();
        const target = list.find(({ k }) => (step > 0 ? attrs[k] < ATTRIBUTE_MAX : attrs[k] > ATTRIBUTE_MIN));
        if (!target) break;
        attrs[target.k] += step;
        left -= step;
    }
    return attrs;
}

/** Coaching styles: one click spreads your points in that shape. */
export const COACHING_STYLES: Record<string, { name: string; description: string; weights: Partial<Record<ManagerAttributeKey, number>> }> = {
    'youth-developer': {
        name: 'Youth Developer',
        description: 'Lives on the academy pitches.',
        weights: { youthDevelopment: 3, judgingPotential: 2.2, coaching: 1.6, manManagement: 1.4, negotiation: 0.6 }
    },
    tactician: {
        name: 'Tactician',
        description: 'Systems, analysis, and a plan for every opponent.',
        weights: { tacticalKnowledge: 3, judgingAbility: 2.2, coaching: 1.8, motivation: 0.8, negotiation: 0.6 }
    },
    motivator: {
        name: 'Motivator',
        description: 'Gets more out of players than they knew they had.',
        weights: { motivation: 3, manManagement: 2.4, coaching: 1.2, judgingAbility: 0.7 }
    },
    'talent-spotter': {
        name: 'Talent Spotter',
        description: 'Sees the player a kid will become.',
        weights: { judgingPotential: 3, judgingAbility: 2.4, youthDevelopment: 1.4, motivation: 0.7 }
    },
    'deal-maker': {
        name: 'Deal Maker',
        description: 'Contracts, agents and a good poker face.',
        weights: { negotiation: 3, manManagement: 2, judgingAbility: 1.6, youthDevelopment: 0.7 }
    },
    'all-rounder': {
        name: 'All-Rounder',
        description: 'No weak spots, no headline strength.',
        weights: {}
    }
};

// ---------------------------------------------------------------- in-game effects

interface ClubWithManager { manager?: { attributes?: Partial<ManagerAttributes> } | null }

export function managerAttribute(club: ClubWithManager | null | undefined, key: ManagerAttributeKey): number {
    const value = club?.manager?.attributes?.[key];
    return value === undefined ? ATTRIBUTE_NEUTRAL : clampAttr(value);
}

/** -0.9 .. +1.0; 0 at the neutral 10. */
export function managerEdge(club: ClubWithManager | null | undefined, key: ManagerAttributeKey): number {
    return (managerAttribute(club, key) - ATTRIBUTE_NEUTRAL) / ATTRIBUTE_NEUTRAL;
}

/** What the match engine needs from the manager. */
export function managerMatchProfile(club: ClubWithManager | null | undefined) {
    return {
        control: managerEdge(club, 'tacticalKnowledge') * 0.03,
        talk: managerEdge(club, 'motivation') * 0.5
    };
}

// ---------------------------------------------------------------- growth

/** Which attributes grow from a season of experience, by game mode. */
const EXPERIENCE_FOCUS: Record<string, ManagerAttributeKey[]> = {
    dynasty: ['youthDevelopment', 'judgingPotential'],
    founder: ['motivation', 'judgingAbility'],
    manager: ['tacticalKnowledge', 'negotiation'],
    coach: ['coaching', 'tacticalKnowledge']
};

export interface ManagerCareer {
    licence: LicenceId;
    course: { target: LicenceId; season: number } | null;
}

export interface SeasonGrowth {
    manager: Record<string, unknown>;
    messages: string[];
    reputationGain: number;
}

/**
 * End-of-season development: a year older, +1 in the two attributes the job
 * exercises most (until 64), and a finished licence course pays off.
 */
export function growManagerAtSeasonEnd(manager: Record<string, any> | null | undefined, gameMode: string, season: number): SeasonGrowth {
    if (!manager) return { manager: manager as any, messages: [], reputationGain: 0 };
    const attrs = normalizeAttributes(manager.attributes);
    const messages: string[] = [];
    let reputationGain = 0;
    const age = Number(manager.age) || 40;

    if (age <= 64) {
        const grown = (EXPERIENCE_FOCUS[gameMode] || EXPERIENCE_FOCUS.dynasty).filter(k => attrs[k] < ATTRIBUTE_MAX);
        grown.forEach(k => { attrs[k] += 1; });
        if (grown.length) messages.push(`A season's experience: ${grown.map(k => MANAGER_ATTRIBUTES[k].name).join(' and ')} +1.`);
    }

    let licence = (LICENCE_ORDER.includes(manager.licence) ? manager.licence : 'none') as LicenceId;
    let course = manager.course && typeof manager.course === 'object' ? manager.course : null;
    if (course && Number(course.season) <= season && LICENCE_ORDER.includes(course.target)) {
        licence = course.target;
        attrs.tacticalKnowledge = Math.min(ATTRIBUTE_MAX, attrs.tacticalKnowledge + 2);
        attrs.coaching = Math.min(ATTRIBUTE_MAX, attrs.coaching + 1);
        reputationGain += 3;
        messages.push(`You completed the ${LICENCES[licence].name}: Tactical knowledge +2, Coaching +1, reputation +3.`);
        course = null;
    }

    return {
        manager: { ...manager, age: age + 1, attributes: attrs, licence, course },
        messages,
        reputationGain
    };
}

export function nextLicence(licence: string): LicenceId | null {
    const i = LICENCE_ORDER.indexOf(licence as LicenceId);
    return i >= 0 && i < LICENCE_ORDER.length - 1 ? LICENCE_ORDER[i + 1] : null;
}
