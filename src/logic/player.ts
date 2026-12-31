import { rand, randInt, chance, pick } from './rng';
import { DNA_TYPES, STORY_ARCHETYPES, CAREER_GOALS, DECISION_PROFILES, ageGroupMaxAge, ageGroupMinAge, ownLookup } from './constants';
import type {
    PlayerAttributes,
    PlayerContract,
    PlayerDevelopment,
    PlayerHidden,
    PlayerInjury,
    PlayerPersonality,
    PlayerStats
} from '../types/game';

export const POSITION_GROUPS: Record<string, string> = {
    GK: 'GK',
    RB: 'DEF',
    CB: 'DEF',
    LB: 'DEF',
    RWB: 'DEF',
    LWB: 'DEF',
    CDM: 'MID',
    CM: 'MID',
    CAM: 'MID',
    RM: 'MID',
    LM: 'MID',
    RW: 'FWD',
    LW: 'FWD',
    CF: 'FWD',
    ST: 'FWD',
    DEF: 'DEF',
    MID: 'MID',
    FWD: 'FWD'
};

export const POSITION_LABELS: Record<string, string> = {
    GK: 'Goalkeeper',
    RB: 'Right Back',
    CB: 'Centre Back',
    LB: 'Left Back',
    RWB: 'Right Wing Back',
    LWB: 'Left Wing Back',
    CDM: 'Defensive Midfielder',
    CM: 'Central Midfielder',
    CAM: 'Attacking Midfielder',
    RM: 'Right Midfielder',
    LM: 'Left Midfielder',
    RW: 'Right Winger',
    LW: 'Left Winger',
    CF: 'Centre Forward',
    ST: 'Striker',
    DEF: 'Defender',
    MID: 'Midfielder',
    FWD: 'Forward'
};

export const positions: string[] = ['GK', 'RB', 'CB', 'LB', 'RWB', 'LWB', 'CDM', 'CM', 'CAM', 'RM', 'LM', 'RW', 'LW', 'CF', 'ST'];

export const positionGroup = (position: string): string => POSITION_GROUPS[position] || position || 'MID';
export const isGoalkeeper = (position: string): boolean => normalizeDetailedPosition(position) === 'GK';
export const isDefender = (position: string): boolean => DEFENDER_SET.has(normalizeDetailedPosition(position));

const POSITION_COMPATIBILITY: Record<string, string[]> = {
    GK: ['GK'],
    RB: ['RB', 'RWB', 'CB', 'LB'],
    CB: ['CB', 'RB', 'LB', 'CDM'],
    LB: ['LB', 'LWB', 'CB', 'RB'],
    RWB: ['RWB', 'RB', 'RM', 'RW'],
    LWB: ['LWB', 'LB', 'LM', 'LW'],
    CDM: ['CDM', 'CM', 'CB'],
    CM: ['CM', 'CDM', 'CAM', 'RM', 'LM'],
    CAM: ['CAM', 'CM', 'CF'],
    RM: ['RM', 'RW', 'CM', 'RWB'],
    LM: ['LM', 'LW', 'CM', 'LWB'],
    RW: ['RW', 'RM', 'LW', 'CF', 'ST'],
    LW: ['LW', 'LM', 'RW', 'CF', 'ST'],
    CF: ['CF', 'ST', 'CAM', 'RW', 'LW'],
    ST: ['ST', 'CF', 'RW', 'LW']
};

export const positionFitsSlot = (playerPosition: string, slotPosition: string): boolean => {
    if (playerPosition === slotPosition) return true;
    return (POSITION_COMPATIBILITY[slotPosition] || [slotPosition]).includes(playerPosition);
};

const FIT_SCORE_BY_SLOT: Record<string, Record<string, number>> = {};
for (const slotPos of positions) {
    const compat = POSITION_COMPATIBILITY[slotPos] || [slotPos];
    const row: Record<string, number> = {};
    for (const playerPos of positions) {
        row[playerPos] = playerPos === slotPos ? 3 : (compat.includes(playerPos) ? 2 : 0);
    }
    FIT_SCORE_BY_SLOT[slotPos] = row;
}

export const positionFitScore = (playerPosition: string, slotPosition: string): number => {
    const row = FIT_SCORE_BY_SLOT[slotPosition];
    if (row) {
        const cached = row[playerPosition];
        if (cached !== undefined) return cached;
    }
    if (playerPosition === slotPosition) return 3;
    if (positionFitsSlot(playerPosition, slotPosition)) return 2;
    return 0;
};

export const displayPositionForAge = (position: string, age: number): string => age <= 13 ? positionGroup(position) : position;

export const normalizeDetailedPosition = (position: string | undefined): string => {
    if (position && POSITION_SET.has(position)) return position;
    if (position === 'DEF') return 'CB';
    if (position === 'MID') return 'CM';
    if (position === 'FWD') return 'ST';
    return 'CM';
};

// Core attributes drive the overall rating; extended attributes add the
// technical/physical/mental depth described in the GDD.
export const attributeNames: string[] = [
    'pace',
    'shooting',
    'passing',
    'dribbling',
    'defending',
    'physical',
    'goalkeeping',
    'mentality'
];

export const extendedAttributeNames: string[] = [
    'ballControl',
    'crossing',
    'stamina',
    'strength',
    'agility',
    'decisions',
    'concentration',
    'bravery',
    'teamwork'
];

const ratingWeights: Record<string, Record<string, number>> = {
    GK: { goalkeeping: 0.42, mentality: 0.18, physical: 0.14, passing: 0.1, defending: 0.08, pace: 0.04, dribbling: 0.02, shooting: 0.02 },
    DEF: { defending: 0.32, physical: 0.2, pace: 0.14, mentality: 0.12, passing: 0.1, dribbling: 0.06, shooting: 0.04, goalkeeping: 0.02 },
    MID: { passing: 0.25, mentality: 0.18, dribbling: 0.16, physical: 0.12, defending: 0.12, pace: 0.1, shooting: 0.06, goalkeeping: 0.01 },
    FWD: { shooting: 0.3, pace: 0.18, dribbling: 0.17, mentality: 0.12, physical: 0.1, passing: 0.08, defending: 0.04, goalkeeping: 0.01 }
};

const detailedRatingAdjustments: Record<string, Record<string, number>> = {
    RB: { pace: 0.03, crossing: 0.04, stamina: 0.03, defending: -0.03, physical: -0.02 },
    LB: { pace: 0.03, crossing: 0.04, stamina: 0.03, defending: -0.03, physical: -0.02 },
    RWB: { pace: 0.05, crossing: 0.05, stamina: 0.04, defending: -0.06, shooting: -0.02 },
    LWB: { pace: 0.05, crossing: 0.05, stamina: 0.04, defending: -0.06, shooting: -0.02 },
    CB: { defending: 0.06, strength: 0.04, concentration: 0.03, pace: -0.04, dribbling: -0.03 },
    CDM: { defending: 0.05, stamina: 0.03, teamwork: 0.03, shooting: -0.04, dribbling: -0.02 },
    CM: { passing: 0.04, teamwork: 0.03, stamina: 0.03, shooting: -0.02 },
    CAM: { passing: 0.05, decisions: 0.04, dribbling: 0.04, defending: -0.05, physical: -0.02 },
    RM: { pace: 0.04, crossing: 0.04, stamina: 0.03, defending: -0.03 },
    LM: { pace: 0.04, crossing: 0.04, stamina: 0.03, defending: -0.03 },
    RW: { pace: 0.05, dribbling: 0.05, crossing: 0.04, defending: -0.04 },
    LW: { pace: 0.05, dribbling: 0.05, crossing: 0.04, defending: -0.04 },
    CF: { passing: 0.04, decisions: 0.04, ballControl: 0.04, physical: -0.02 },
    ST: { shooting: 0.06, physical: 0.03, ballControl: 0.02, passing: -0.03 }
};

const WEIGHTS_OBJ_BY_POSITION: Record<string, Record<string, number>> = {};
const WEIGHTS_ENTRIES_BY_POSITION: Record<string, ReadonlyArray<readonly [string, number]>> = {};
const TOP5_ATTRS_BY_POSITION: Record<string, readonly string[]> = {};
const ATTR_BONUS_BY_POSITION: Record<string, Int32Array> = {};
const POSITION_SET = new Set(positions);
const DEFENDER_SET = new Set(['RB', 'CB', 'LB', 'RWB', 'LWB']);
const ALL_ATTRIBUTE_NAMES: readonly string[] = [...attributeNames, ...extendedAttributeNames];
const DNA_ATTRS_CACHE = new Map<string, readonly string[]>();
const STORY_ARCHETYPE_KEYS = Object.keys(STORY_ARCHETYPES);
const U17_MIN_AGE = ageGroupMinAge('U17') ?? 17;

const computeWeightsForPosition = (position: string): Record<string, number> => {
    const group = positionGroup(position);
    const base: Record<string, number> = { ...(ratingWeights[group] || ratingWeights.MID) };
    const adj = detailedRatingAdjustments[position];
    if (adj) {
        for (const attribute in adj) {
            base[attribute] = Math.max(0.01, (base[attribute] || 0.03) + adj[attribute]);
        }
    }
    let total = 0;
    for (const attribute in base) total += base[attribute];
    const normalized: Record<string, number> = {};
    for (const attribute in base) normalized[attribute] = base[attribute] / total;
    return normalized;
};

const computeAttrBonusArray = (weights: Record<string, number>): Int32Array => {
    const arr = new Int32Array(ALL_ATTRIBUTE_NAMES.length);
    for (let i = 0; i < ALL_ATTRIBUTE_NAMES.length; i++) {
        arr[i] = Math.round((weights[ALL_ATTRIBUTE_NAMES[i]] || 0.05) * 30);
    }
    return arr;
};

for (const pos of Object.keys(POSITION_GROUPS)) {
    const w = computeWeightsForPosition(pos);
    WEIGHTS_OBJ_BY_POSITION[pos] = w;
    ATTR_BONUS_BY_POSITION[pos] = computeAttrBonusArray(w);
    const entries = Object.entries(w) as Array<readonly [string, number]>;
    WEIGHTS_ENTRIES_BY_POSITION[pos] = entries;
    TOP5_ATTRS_BY_POSITION[pos] = [...entries]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([attr]) => attr);
}

const weightsForPosition = (position: string): Record<string, number> => {
    let w = WEIGHTS_OBJ_BY_POSITION[position];
    if (!w) {
        w = computeWeightsForPosition(position);
        WEIGHTS_OBJ_BY_POSITION[position] = w;
        ATTR_BONUS_BY_POSITION[position] = computeAttrBonusArray(w);
        const entries = Object.entries(w) as Array<readonly [string, number]>;
        WEIGHTS_ENTRIES_BY_POSITION[position] = entries;
        TOP5_ATTRS_BY_POSITION[position] = [...entries]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([attr]) => attr);
    }
    return w;
};

const weightEntriesForPosition = (position: string): ReadonlyArray<readonly [string, number]> => {
    let entries = WEIGHTS_ENTRIES_BY_POSITION[position];
    if (!entries) {
        weightsForPosition(position);
        entries = WEIGHTS_ENTRIES_BY_POSITION[position];
    }
    return entries;
};

const top5AttrsForPosition = (position: string): readonly string[] => {
    let top5 = TOP5_ATTRS_BY_POSITION[position];
    if (!top5) {
        weightsForPosition(position);
        top5 = TOP5_ATTRS_BY_POSITION[position];
    }
    return top5;
};

const getDnaAttributes = (dnaTypes: string[]): readonly string[] => {
    if (dnaTypes.length === 0) return [];
    const key = dnaTypes.length === 1 ? dnaTypes[0] : dnaTypes.join('|');
    let cached = DNA_ATTRS_CACHE.get(key);
    if (!cached) {
        const seen = new Set<string>();
        const list: string[] = [];
        for (let i = 0; i < dnaTypes.length; i++) {
            const attrs = DNA_TYPES[dnaTypes[i]]?.attributes;
            if (!attrs) continue;
            for (let j = 0; j < attrs.length; j++) {
                const a = attrs[j];
                if (!seen.has(a)) {
                    seen.add(a);
                    list.push(a);
                }
            }
        }
        cached = list;
        DNA_ATTRS_CACHE.set(key, cached);
    }
    return cached;
};

// Extended attributes are derived from a related core attribute so the
// player profile stays coherent.
const extendedAttributeSources: Record<string, string> = {
    ballControl: 'dribbling',
    crossing: 'passing',
    stamina: 'physical',
    strength: 'physical',
    agility: 'pace',
    decisions: 'mentality',
    concentration: 'mentality',
    bravery: 'mentality',
    teamwork: 'mentality'
};

const clampRating = (value: number): number => Math.max(1, Math.min(99, Math.round(value)));
const clamp01 = (value: number, max = 100): number => Math.max(0, Math.min(max, Math.round(value)));

const FIRST_NAMES = ['John', 'James', 'Robert', 'Michael', 'William', 'David', 'Richard', 'Joseph', 'Thomas', 'Charles', 'Daniel', 'Matthew', 'Anthony', 'Mark', 'Donald', 'Steven', 'Paul', 'Andrew', 'Joshua', 'Kenneth', 'Luca', 'Mateo', 'Kofi', 'Yusuf', 'Sven', 'Pablo', 'Jamal', 'Andrei', 'Hugo', 'Emil'];
const LAST_NAMES = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Gonzalez', 'Wilson', 'Anderson', 'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin', 'Silva', 'Costa', 'Mensah', 'Kovac', 'Larsson', 'Dubois', 'Okafor', 'Petrov', 'Moreau', 'Weber'];
const AGENT_NAMES = ['Rico Vane', 'Petra Malk', 'Dario Fenn', 'Sasha Reyes', 'Milo Grand', 'Vera Holt', 'Jules Marek', 'Nadia Krum'];

export function randomName(): string {
    return `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
}

export function calculatePlayerRating(position: string, attributes: Record<string, number>): number {
    const entries = weightEntriesForPosition(position);
    let weightedRating = 0;
    for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        weightedRating += (attributes[entry[0]] || 1) * entry[1];
    }
    return clampRating(weightedRating);
}

export function generateAttributes(position: string, baseRating: number): PlayerAttributes {
    let b = ATTR_BONUS_BY_POSITION[position];
    if (!b) {
        weightsForPosition(position);
        b = ATTR_BONUS_BY_POSITION[position];
    }
    // Single fixed-shape object literal in exact ALL_ATTRIBUTE_NAMES order for monomorphic V8 hidden class & identical RNG order.
    return {
        pace: clampRating(baseRating + b[0] + randInt(-12, 12)),
        shooting: clampRating(baseRating + b[1] + randInt(-12, 12)),
        passing: clampRating(baseRating + b[2] + randInt(-12, 12)),
        dribbling: clampRating(baseRating + b[3] + randInt(-12, 12)),
        defending: clampRating(baseRating + b[4] + randInt(-12, 12)),
        physical: clampRating(baseRating + b[5] + randInt(-12, 12)),
        goalkeeping: clampRating(baseRating + b[6] + randInt(-12, 12)),
        mentality: clampRating(baseRating + b[7] + randInt(-12, 12)),
        ballControl: clampRating(baseRating + b[8] + randInt(-12, 12)),
        crossing: clampRating(baseRating + b[9] + randInt(-12, 12)),
        stamina: clampRating(baseRating + b[10] + randInt(-12, 12)),
        strength: clampRating(baseRating + b[11] + randInt(-12, 12)),
        agility: clampRating(baseRating + b[12] + randInt(-12, 12)),
        decisions: clampRating(baseRating + b[13] + randInt(-12, 12)),
        concentration: clampRating(baseRating + b[14] + randInt(-12, 12)),
        bravery: clampRating(baseRating + b[15] + randInt(-12, 12)),
        teamwork: clampRating(baseRating + b[16] + randInt(-12, 12))
    } as unknown as PlayerAttributes;
}

export function withExtendedAttributes(attributes: Record<string, number>): PlayerAttributes {
    let missing = false;
    for (let i = 0; i < extendedAttributeNames.length; i++) {
        if (attributes[extendedAttributeNames[i]] === undefined) {
            missing = true;
            break;
        }
    }
    if (!missing) return attributes as PlayerAttributes;
    const complete: Record<string, number> = { ...attributes };
    for (let i = 0; i < extendedAttributeNames.length; i++) {
        const name = extendedAttributeNames[i];
        if (complete[name] === undefined) {
            const source = complete[extendedAttributeSources[name]] || 50;
            complete[name] = clampRating(source + randInt(-8, 8));
        }
    }
    return complete as PlayerAttributes;
}

export function generatePersonality(archetypeId?: string | null): PlayerPersonality {
    const archetype = archetypeId ? ownLookup(STORY_ARCHETYPES, archetypeId) : undefined;
    return {
        professionalism: randInt(4, 18),
        ambition: clamp01(randInt(4, 18) + (archetype?.ambition || 0), 20),
        loyalty: clamp01(randInt(4, 18) + (archetype?.loyalty || 0), 20),
        discipline: clamp01(randInt(4, 18) + (archetype?.discipline || 0), 20),
        leadership: randInt(4, 18),
        composure: randInt(4, 18),
        // How much match rating swings week to week - low rollers are streaky.
        consistency: randInt(4, 18),
        // How quickly a player settles after a transfer/loan move.
        adaptability: randInt(4, 18),
        // How well a player performs when fielded out of his natural position.
        versatility: randInt(4, 18)
    };
}

export function generateHiddenAttributes(archetypeId?: string | null): PlayerHidden {
    const archetype = archetypeId ? ownLookup(STORY_ARCHETYPES, archetypeId) : undefined;
    return {
        workRate: randInt(20, 95),
        bigMatchMentality: clampRating(randInt(20, 95) / (archetype?.pressure || 1)),
        injurySusceptibility: randInt(5, 90),
        teamChemistry: randInt(30, 80),
        // Likelihood of generating media/dressing-room incidents.
        controversy: randInt(5, 60)
    };
}

export interface GeneratedAgent {
    name: string;
    aggression: number;
    fee: number;
    relationship: number;
}

export function generateAgent(skill: number): GeneratedAgent {
    return {
        name: pick(AGENT_NAMES),
        aggression: randInt(1, 10),
        fee: Math.max(1000, Math.floor(skill * 120)),
        relationship: randInt(30, 70)
    };
}

export function rollArchetype(): string | null {
    if (!chance(0.35)) return null;
    return pick(STORY_ARCHETYPE_KEYS);
}

const GENERIC_STORIES = [
    'Local talent from the academy.',
    'Discovered playing in a local park.',
    'Signed after a successful trial.',
    'Seeking to make a name for himself.',
    'A technical player with great vision.',
    'Found during an open trial day.',
    'Spotted by the Head of Youth scouting locally.'
];

export class Player {
    id: number | string;
    name: string;
    age: number;
    position: string;
    attributes: PlayerAttributes;
    skill: number;
    potential: number;
    dynamicPotential: number;
    form: number;
    fitness: number;
    happiness: number;
    morale: number;
    archetype: string | null;
    personality: PlayerPersonality;
    hidden: PlayerHidden;
    scoutedLevel: number;
    decisionProfile: string;
    careerGoal: string;
    agent: GeneratedAgent | null;
    injury: PlayerInjury | null;
    suspension: number;
    homegrownAttachment: number;
    familyTrust: number;
    homegrown: boolean;
    loanedTo: string | null;
    hasBeenLoaned: boolean;
    bTeam: boolean;
    mentorId: number | string | null;
    trainingFocus: string | null;
    skipTrainingWeeks: number;
    injuryRiskWeeks: number;
    protection: Record<string, boolean>;
    promises: Array<Record<string, unknown>>;
    academics: number;
    contract: PlayerContract;
    stats: PlayerStats;
    careerStats: { appearances: number; goals: number; assists: number; cleanSheets: number };
    development: PlayerDevelopment;
    story: string;
    storyLog: Array<Record<string, unknown>>;

    constructor(id: number | string, name: string, age: number, position: string, attributes: Record<string, number>, potential: number, precomputedSkill?: number) {
        this.id = id;
        this.name = name;
        this.age = age;
        this.position = position;
        if (precomputedSkill !== undefined) {
            this.attributes = attributes as PlayerAttributes;
            this.skill = precomputedSkill;
        } else {
            this.attributes = withExtendedAttributes(attributes);
            this.skill = calculatePlayerRating(position, this.attributes);
        }
        this.potential = potential;
        this.dynamicPotential = potential;
        this.form = 50;
        this.fitness = 100;
        this.happiness = 75;
        this.morale = 75;
        this.archetype = rollArchetype();
        this.personality = generatePersonality(this.archetype);
        this.hidden = generateHiddenAttributes(this.archetype);
        this.scoutedLevel = 3; // own players are fully known
        this.decisionProfile = pick(DECISION_PROFILES);
        this.careerGoal = pick(CAREER_GOALS);
        this.agent = age >= 16 ? generateAgent(this.skill) : null;
        this.injury = null;
        this.suspension = 0;
        this.homegrownAttachment = randInt(40, 80);
        this.familyTrust = 60; // how much the family backs the club's handling of him
        this.homegrown = false;
        this.loanedTo = null;
        this.hasBeenLoaned = false;
        this.bTeam = false;
        this.mentorId = null;
        this.trainingFocus = null;
        this.skipTrainingWeeks = 0;
        this.injuryRiskWeeks = 0;
        this.protection = { loyaltyProgramme: false, familySupport: false, wonderkidStatus: false };
        this.promises = [];
        this.academics = randInt(30, 90);
        this.contract = {
            wage: Math.floor(this.skill * 100),
            years: 3,
            type: age < U17_MIN_AGE ? 'youth-scholarship' : 'professional',
            goal: 'Stay at club'
        };
        this.stats = {
            appearances: 0,
            goals: 0,
            assists: 0,
            cleanSheets: 0,
            yellowCards: 0,
            redCards: 0,
            avgRating: 0
        };
        this.careerStats = { appearances: 0, goals: 0, assists: 0, cleanSheets: 0 };
        this.development = { lastMatchRating: null, tacticalGrade: 'C', mentalGrade: 'C', trend: [] };
        this.story = (this.archetype && ownLookup(STORY_ARCHETYPES, this.archetype)?.story) || pick(GENERIC_STORIES);
        this.storyLog = [];
    }
}

// Old saves and any legacy generation path get upgraded to the full model.
export function migratePlayer<T extends Record<string, unknown>>(player: T): T {
    if (!player) return player;
    const upgraded: Record<string, unknown> = { ...player };
    if (typeof upgraded.id === 'string' && /^\d+$/.test(upgraded.id)) upgraded.id = Number(upgraded.id);
    if (upgraded.dynamicPotential === undefined) upgraded.dynamicPotential = upgraded.potential ?? upgraded.skill ?? 50;
    if (upgraded.potential === undefined) upgraded.potential = upgraded.dynamicPotential;
    if (upgraded.skill === undefined) upgraded.skill = 50;
    if (upgraded.form === undefined) upgraded.form = 50;
    if (upgraded.fitness === undefined) upgraded.fitness = 100;
    upgraded.position = normalizeDetailedPosition(upgraded.position as string | undefined);
    upgraded.attributes = withExtendedAttributes(
        (player.attributes as Record<string, number> | undefined) || generateAttributes(upgraded.position as string, (player.skill as number) || 50)
    );
    if (upgraded.morale === undefined) upgraded.morale = upgraded.happiness ?? 75;
    if (upgraded.archetype === undefined) upgraded.archetype = null;
    upgraded.personality = {
        ...generatePersonality(upgraded.archetype as string | null),
        ...(upgraded.personality as Record<string, number | undefined> | undefined)
    };
    upgraded.hidden = {
        ...generateHiddenAttributes(upgraded.archetype as string | null),
        ...(upgraded.hidden as Record<string, number> | undefined)
    };
    if (upgraded.scoutedLevel === undefined) upgraded.scoutedLevel = 3;
    if (!upgraded.decisionProfile) upgraded.decisionProfile = pick(DECISION_PROFILES);
    if (!upgraded.careerGoal) upgraded.careerGoal = pick(CAREER_GOALS);
    if (upgraded.agent === undefined) upgraded.agent = ((upgraded.age as number) ?? 0) >= 16 ? generateAgent((upgraded.skill as number) || 50) : null;
    if (upgraded.injury === undefined) upgraded.injury = null;
    if (upgraded.suspension === undefined) upgraded.suspension = 0;
    if (upgraded.homegrownAttachment === undefined) upgraded.homegrownAttachment = randInt(40, 80);
    if (upgraded.familyTrust === undefined) upgraded.familyTrust = 60;
    if (upgraded.homegrown === undefined) upgraded.homegrown = false;
    if (upgraded.loanedTo === undefined) upgraded.loanedTo = null;
    if (upgraded.hasBeenLoaned === undefined) upgraded.hasBeenLoaned = false;
    if (upgraded.bTeam === undefined) upgraded.bTeam = false;
    if (upgraded.mentorId === undefined) upgraded.mentorId = null;
    if (upgraded.trainingFocus === undefined) upgraded.trainingFocus = null;
    if (upgraded.skipTrainingWeeks === undefined) upgraded.skipTrainingWeeks = 0;
    if (upgraded.injuryRiskWeeks === undefined) upgraded.injuryRiskWeeks = 0;
    if (!upgraded.protection) upgraded.protection = { loyaltyProgramme: false, familySupport: false, wonderkidStatus: false };
    if (!upgraded.promises) upgraded.promises = [];
    if (upgraded.academics === undefined) upgraded.academics = randInt(30, 90);
    const stats = (upgraded.stats as Partial<PlayerStats> | undefined) || {};
    if (!upgraded.careerStats) upgraded.careerStats = { appearances: stats.appearances || 0, goals: stats.goals || 0, assists: 0, cleanSheets: 0 };
    if (!upgraded.development) upgraded.development = { lastMatchRating: null, tacticalGrade: 'C', mentalGrade: 'C', trend: [] };
    if (!upgraded.storyLog) upgraded.storyLog = [];
    upgraded.stats = { appearances: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, avgRating: 0, ...stats };
    upgraded.contract = {
        type: ((upgraded.age as number) ?? 20) < 17 ? 'youth-scholarship' : 'professional',
        goal: 'Stay at club',
        wage: Math.floor(((upgraded.skill as number) || 50) * 100),
        years: 3,
        ...(upgraded.contract as Partial<PlayerContract> | undefined)
    };
    return upgraded as T;
}

export interface DevelopPlayerOptions {
    mentorBonus?: number;
    dnaTypes?: string[];
    dnaGrowthBonus?: number;
    dnaAttributeChance?: number;
    multiplier?: number;
}

export function developPlayerAttributes<T extends {
    position: string;
    skill: number;
    potential: number;
    dynamicPotential?: number;
    attributes?: Record<string, number>;
    trainingFocus?: string | null;
    personality?: PlayerPersonality;
    hidden?: PlayerHidden;
    injury?: PlayerInjury | null;
    contract?: PlayerContract;
}>(player: T, growthChance: number, options: DevelopPlayerOptions = {}, inPlace = false): T {
    const dynamicPotential = player.dynamicPotential ?? player.potential;
    const injured = Boolean(player.injury && player.injury.weeksOut > 0);
    if (player.skill >= dynamicPotential) {
        return player;
    }
    if (injured) {
        rand();
        return player;
    }

    const focusBonus = player.trainingFocus ? 0.04 : 0;
    const mentorBonus = options.mentorBonus ?? 0;
    const dnaTypes = Array.isArray(options.dnaTypes) ? options.dnaTypes : [];
    const dnaAttributes = dnaTypes.length > 0 ? getDnaAttributes(dnaTypes) : [];

    const professionalismBonus = ((player.personality?.professionalism ?? 10) - 10) * 0.004;
    const workRateBonus = (((player.hidden?.workRate ?? 50) - 50) / 50) * 0.03;
    const totalChance = Math.max(0, growthChance + focusBonus + mentorBonus + (dnaAttributes.length ? (options.dnaGrowthBonus ?? 0.012) : 0)
        + professionalismBonus + workRateBonus) * (options.multiplier ?? 1);

    if (rand() >= totalChance) {
        return player;
    }

    const currentAttributes = withExtendedAttributes(player.attributes || generateAttributes(player.position, player.skill || 50));
    const weightedAttributes = top5AttrsForPosition(player.position);
    let preferredDnaAttributes: string[] | null = null;
    if (dnaAttributes.length > 0) {
        for (let i = 0; i < dnaAttributes.length; i++) {
            const attr = dnaAttributes[i];
            if (currentAttributes[attr] !== undefined) {
                if (!preferredDnaAttributes) preferredDnaAttributes = [];
                preferredDnaAttributes.push(attr);
            }
        }
    }
    const attributeToImprove = player.trainingFocus && currentAttributes[player.trainingFocus] !== undefined
        ? player.trainingFocus
        : preferredDnaAttributes && chance(options.dnaAttributeChance ?? 0.7)
            ? pick(preferredDnaAttributes)
            : pick(weightedAttributes);
    const attributes: PlayerAttributes = { ...currentAttributes };
    attributes[attributeToImprove] = clampRating((attributes[attributeToImprove] || 1) + 1);
    // Nudge a related extended attribute along with the core one.
    let relatedExtended: string[] | null = null;
    for (let i = 0; i < extendedAttributeNames.length; i++) {
        const name = extendedAttributeNames[i];
        if (extendedAttributeSources[name] === attributeToImprove) {
            if (!relatedExtended) relatedExtended = [];
            relatedExtended.push(name);
        }
    }
    if (relatedExtended && chance(0.6)) {
        const extendedPickName = pick(relatedExtended);
        attributes[extendedPickName] = clampRating((attributes[extendedPickName] || 1) + 1);
    }
    const skill = Math.min(dynamicPotential, calculatePlayerRating(player.position, attributes));

    if (inPlace) {
        player.attributes = attributes;
        player.skill = skill;
        return player;
    }
    return {
        ...player,
        attributes,
        skill,
        // Contracted wage stays fixed until a new deal is signed (Priority 1, Phase I).
        contract: player.contract ? { ...player.contract } : player.contract
    };
}

export interface EvolvePotentialContext {
    facilityQuality?: number;
}

// Dynamic potential responds to environment, personality, and luck (GDD #10).
export function evolvePotential<T extends {
    age: number;
    skill: number;
    potential: number;
    dynamicPotential?: number;
    morale?: number;
    archetype?: string | null;
    personality?: PlayerPersonality;
}>(player: T, context: EvolvePotentialContext = {}, inPlace = false): T {
    if (player.age > 23) return player;
    let delta = 0;
    const facilityQuality = context.facilityQuality ?? 0.5; // 0..1
    const professionalism = (player.personality?.professionalism ?? 10) / 20;

    if (chance(0.05 * facilityQuality + 0.03 * professionalism)) delta += randInt(1, 3);
    if (chance(0.04 * (1 - facilityQuality) + ((player.morale ?? 75) < 40 ? 0.05 : 0))) delta -= randInt(1, 3);
    if (player.archetype && ownLookup(STORY_ARCHETYPES, player.archetype)?.lateSpike && player.age >= 18 && chance(0.04)) {
        delta += randInt(4, 8);
    }
    if (delta === 0) return player;
    const basePotential = player.dynamicPotential ?? player.potential;
    const dynamicPotential = Math.max(player.skill, Math.min(99, basePotential + delta));
    if (inPlace) {
        player.dynamicPotential = dynamicPotential;
        return player;
    }
    return { ...player, dynamicPotential };
}

export function potentialTier(player: { potential: number; dynamicPotential?: number }): string {
    const potential = player.dynamicPotential ?? player.potential;
    if (potential >= 90) return 'World Class';
    if (potential >= 80) return 'International Starter';
    if (potential >= 65) return 'Solid Professional';
    if (potential >= 50) return 'Squad Player';
    return 'Failed Talent Risk';
}

export function marketValue(player: { skill: number; potential: number; dynamicPotential?: number; age: number; form?: number }): number {
    const potentialFactor = 1 + Math.max(0, (player.dynamicPotential ?? player.potential) - player.skill) / 60;
    const ageFactor = player.age <= 21 ? 1.5 : player.age <= 26 ? 1.25 : player.age <= 30 ? 1 : 0.55;
    const formFactor = 0.85 + (player.form || 50) / 250;
    return Math.max(10000, Math.round(player.skill * player.skill * 28 * potentialFactor * ageFactor * formFactor));
}

export function wageDemand(
    player: {
        skill: number;
        decisionProfile?: string;
        personality?: PlayerPersonality;
        agent?: { aggression?: number } | null;
    },
    clubPrestige = 50
): number {
    const ambitionFactor = 1 + ((player.personality?.ambition ?? 10) - 10) / 30;
    const loyaltyDiscount = 1 - ((player.personality?.loyalty ?? 10) - 10) / 50;
    const financialFactor = player.decisionProfile === 'financial' ? 1.35 : 1;
    const agentFactor = 1 + ((player.agent?.aggression ?? 5) - 5) / 25;
    const prestigeFactor = 1 + Math.max(0, 60 - clubPrestige) / 200;
    return Math.max(500, Math.round(player.skill * 110 * ambitionFactor * loyaltyDiscount * financialFactor * agentFactor * prestigeFactor));
}

export interface AgeVisibility {
    showRating: boolean;
    showPotential: boolean | 'range';
    grades: boolean;
}

// GDD #6: what the club can see depends on the prospect's age band. Thresholds
// follow the canonical AGE_GROUPS bands (U13 = grades only, U15 = potential
// range, U17+ = full visibility).
export function visibilityForAge(age: number): AgeVisibility {
    if (age <= (ageGroupMaxAge('U13') ?? 14)) return { showRating: false, showPotential: false, grades: true };
    if (age <= (ageGroupMaxAge('U15') ?? 16)) return { showRating: true, showPotential: 'range', grades: false };
    return { showRating: true, showPotential: true, grades: false };
}

export interface GeneratePlayerOptions {
    position?: string;
    dnaType?: string;
    dnaTypes?: string[];
    qualityBonus?: number;
    homegrown?: boolean;
    scoutedLevel?: number;
    golden?: boolean;
}

export function generateRandomPlayer(
    id: number | string,
    minAge = 16,
    maxAge = 35,
    isAcademy = false,
    options: GeneratePlayerOptions = {}
): Player {
    const name = randomName();
    const age = randInt(minAge, maxAge);
    let position = options.position || pick(positions);
    const dnaTypes = Array.isArray(options.dnaTypes) && options.dnaTypes.length > 0
        ? options.dnaTypes
        : (options.dnaType ? [options.dnaType] : null);
    if (dnaTypes && !options.position && dnaTypes.includes('goalkeeping') && chance(dnaTypes[0] === 'goalkeeping' ? 0.4 : 0.22)) position = 'GK';

    let baseRating: number;
    let potential: number;
    if (isAcademy) {
        baseRating = randInt(24, 45);
        potential = randInt(Math.max(50, baseRating + 12), 99);
    } else {
        baseRating = randInt(40, 79);
        potential = Math.min(99, baseRating + randInt(5, 20));
    }
    if (options.qualityBonus) {
        baseRating = clampRating(baseRating + options.qualityBonus);
        potential = Math.min(99, potential + options.qualityBonus);
    }
    const attributes = generateAttributes(position, baseRating);

    // Academy DNA shapes the archetypes the academy produces (GDD #5).
    if (dnaTypes) {
        for (let index = 0; index < dnaTypes.length; index++) {
            const dnaAttributes = DNA_TYPES[dnaTypes[index]]?.attributes;
            if (!dnaAttributes) continue;
            const minBoost = index === 0 ? 4 : 2;
            const maxBoost = index === 0 ? 10 : 6;
            for (let j = 0; j < dnaAttributes.length; j++) {
                const attr = dnaAttributes[j];
                attributes[attr] = clampRating((attributes[attr] || 1) + randInt(minBoost, maxBoost));
            }
        }
    }

    const skill = calculatePlayerRating(position, attributes);
    if (potential < skill) potential = skill;

    const player = new Player(id, name, age, position, attributes, potential, skill);
    player.homegrown = options.homegrown === true;
    if (options.scoutedLevel !== undefined) player.scoutedLevel = options.scoutedLevel;
    return player;
}

export function generateAcademyIntake(startIndex: number, count = 3, options: GeneratePlayerOptions = {}): Player[] {
    const intake: Player[] = [];
    for (let i = 0; i < count; i++) {
        const group = i % 2 === 0 ? 'U13' : 'U15';
        const minAge = (options.golden ? ageGroupMinAge(group) : ageGroupMinAge('U13')) ?? 13;
        const maxAge = (options.golden ? ageGroupMaxAge(group) : ageGroupMaxAge('U15')) ?? 16;
        intake.push(generateRandomPlayer(startIndex + i, minAge, maxAge, true, { ...options, homegrown: true }));
    }
    return intake;
}

export function generateStartingAcademy(startIndex: number, count: number, dnaType = 'technique'): Player[] {
    const options: GeneratePlayerOptions = { dnaTypes: [dnaType], homegrown: true };
    const intake = generateAcademyIntake(startIndex, count, options);
    const u19Min = ageGroupMinAge('U19') ?? 19;
    const u19Max = ageGroupMaxAge('U19') ?? 20;
    // Keep a full XI in the age band after the first season rollover.
    const starterPositions = ['GK', 'RB', 'CB', 'CB', 'LB', 'CM', 'CM', 'CM', 'RW', 'ST', 'LW'];
    const reservePositions = ['GK', 'CB', 'RB', 'LB', 'CM', 'RW', 'ST'];
    const u19 = [...starterPositions, ...reservePositions].map((position, index) => {
        const maxAge = index < starterPositions.length ? u19Min : u19Max;
        return generateRandomPlayer(startIndex + intake.length + index, u19Min, maxAge, true, { ...options, position });
    });
    return [...intake, ...u19];
}

// GDD #13: intake years are classified; golden generations are rare.
export function classifyIntake(intake: Array<{ potential: number }>): 'golden' | 'strong' | 'standard' {
    const avgPotential = intake.reduce((sum, p) => sum + p.potential, 0) / Math.max(1, intake.length);
    const roll = rand();
    if (roll < 0.07 || avgPotential >= 85) return 'golden';
    if (roll < 0.3 || avgPotential >= 75) return 'strong';
    return 'standard';
}
