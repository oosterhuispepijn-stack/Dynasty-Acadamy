// Club and manager creation: identity, manager profile and setup presets.
// The identity is cosmetic plus the home region; the manager profile carries
// the 1-20 attributes from ./manager that keep mattering all game.

import { DNA_TYPES, DIFFICULTIES, FORMATIONS, PLAYING_STYLES, YOUTH_REGIONS } from './constants';
import {
    COACHING_STYLES,
    LICENCES,
    LICENCE_ORDER,
    PLAYING_PAST,
    distribute,
    normalizeAttributes,
    pointsBudget,
    pointsSpent
} from './manager';
import type { LicenceId, ManagerAttributes, PlayingPastId } from './manager';

export type CrestShape = 'shield' | 'round' | 'diamond' | 'classic';
export type CrestEmblem = 'star' | 'ball' | 'crown' | 'tree' | 'stripes' | 'lion' | 'none';

export interface ClubIdentity {
    shortName: string;
    nickname: string;
    foundedYear: number;
    colors: { primary: string; secondary: string };
    crest: { shape: CrestShape; emblem: CrestEmblem };
    region: string;
}

export interface ManagerProfile {
    name: string;
    age: number;
    nationality: string;
    licence: LicenceId;
    playingPast: PlayingPastId;
    coachingStyle: string;
    attributes: ManagerAttributes;
    formation: string;
    style: string;
    pressing: number;
    /** A licence course in progress: finishes at the end of `season`. */
    course?: { target: LicenceId; season: number } | null;
}

export type SetupManager = Omit<ManagerProfile, 'name' | 'course'>;

/** Everything the setup wizard collects. Field names match NewSaveForm. */
export interface SetupForm {
    slotName: string;
    gameMode: string;
    difficulty: string;
    dnaType: string;
    clubName: string;
    stadiumName: string;
    startingBudget: number;
    /** Starting league: 1 Premier Division ... 4 League Two (Founder is always 4). */
    startTier: number;
    academyFocus: number;
    attackingStyle: number;
    managerName: string;
    identity: ClubIdentity;
    manager: SetupManager;
}

export const CREST_SHAPES: Record<CrestShape, string> = {
    shield: 'Shield',
    round: 'Roundel',
    diamond: 'Diamond',
    classic: 'Classic'
};

export const CREST_EMBLEMS: Record<CrestEmblem, string> = {
    star: 'Star',
    ball: 'Ball',
    crown: 'Crown',
    tree: 'Oak',
    stripes: 'Stripes',
    lion: 'Chevron',
    none: 'Monogram'
};

export const CLUB_COLOR_SWATCHES = [
    '#c8102e', '#e35205', '#f2b544', '#ffd100', '#2e8b57', '#00843d',
    '#1e88e5', '#003da5', '#0b1f4b', '#6a1b9a', '#7a263a', '#87ceeb',
    '#ffffff', '#111111', '#8a8d8f', '#a67c52'
];

export const START_LEAGUES = [
    { tier: 1, name: 'Premier Division', blurb: 'The top flight. Rich, famous, and no room for error.' },
    { tier: 2, name: 'Championship', blurb: 'The classic start: a promotion push with a real academy.' },
    { tier: 3, name: 'League One', blurb: 'Smaller crowds, cheaper players, a long way up.' },
    { tier: 4, name: 'League Two', blurb: 'The bottom of the pyramid. Every step up is earned.' }
] as const;

/** Standard starting cash by league: richer leagues start richer. */
export const LEAGUE_START_BUDGET: Readonly<Record<number, number>> = { 1: 10_000_000, 2: 5_000_000, 3: 3_500_000, 4: 2_000_000 };

/**
 * The budget choice is stored as its legacy value (500k Lean / 1m Standard /
 * 2.5m Ambitious, so old presets still load) and scaled by league here.
 */
export const BUDGET_CHOICES = [
    { value: 500_000, label: 'Lean', multiplier: 0.5 },
    { value: 1_000_000, label: 'Standard', multiplier: 1 },
    { value: 2_500_000, label: 'Ambitious', multiplier: 2 }
] as const;

/** Actual starting cash for a budget choice in a league (0 stays 0, for Founder mode). */
export function startingBudgetFor(tier: number, choice: number): number {
    if (!choice) return 0;
    const base = LEAGUE_START_BUDGET[tier] ?? LEAGUE_START_BUDGET[2];
    const option = BUDGET_CHOICES.find(b => b.value === choice) ?? BUDGET_CHOICES[1];
    return Math.round(base * option.multiplier);
}

export const leagueName = (tier: number) => START_LEAGUES.find(l => l.tier === tier)?.name || 'Championship';

export const NATIONALITIES = [
    'England', 'Scotland', 'Wales', 'Ireland', 'Netherlands', 'Germany', 'Spain',
    'Portugal', 'France', 'Italy', 'Belgium', 'Denmark', 'Norway', 'Sweden',
    'Brazil', 'Argentina', 'Uruguay', 'United States', 'Mexico', 'Japan',
    'South Korea', 'Nigeria', 'Ghana', 'Senegal', 'Australia'
];

export const MANAGER_AGE_RANGE = { min: 25, max: 72 };

const HEX = /^#[0-9a-f]{6}$/i;
const clampInt = (value: unknown, min: number, max: number, fallback: number) => {
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const cleanString = (value: unknown, fallback: string, max = 40) =>
    typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : fallback;
const oneOf = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
    typeof value === 'string' && (allowed as readonly string[]).includes(value) ? value as T : fallback;

export function defaultShortName(clubName: string): string {
    const words = clubName.replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
    const meaningful = words.filter(w => !/^(fc|afc|cf|sc|ac|club|the)$/i.test(w));
    const source = meaningful.length ? meaningful : words;
    if (source.length >= 3) return source.slice(0, 3).map(w => w[0]).join('').toUpperCase();
    if (source.length === 2) return (source[0].slice(0, 2) + source[1][0]).toUpperCase();
    return (source[0] || 'DYN').slice(0, 3).toUpperCase();
}

export function defaultIdentity(clubName = 'Dynasty FC'): ClubIdentity {
    return {
        shortName: defaultShortName(clubName),
        nickname: 'The Academy',
        foundedYear: 1904,
        colors: { primary: '#0b1f4b', secondary: '#f2b544' },
        crest: { shape: 'shield', emblem: 'star' },
        region: 'North'
    };
}

/** Validates an identity from a save, preset or form. Never throws. */
export function normalizeIdentity(raw: unknown, clubName = 'Dynasty FC'): ClubIdentity {
    const base = defaultIdentity(clubName);
    const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
    const colors = (src.colors && typeof src.colors === 'object' ? src.colors : {}) as Record<string, unknown>;
    const crest = (src.crest && typeof src.crest === 'object' ? src.crest : {}) as Record<string, unknown>;
    return {
        shortName: cleanString(src.shortName, base.shortName, 4).toUpperCase(),
        nickname: cleanString(src.nickname, base.nickname, 32),
        foundedYear: clampInt(src.foundedYear, 1850, 2026, base.foundedYear),
        colors: {
            primary: typeof colors.primary === 'string' && HEX.test(colors.primary) ? colors.primary : base.colors.primary,
            secondary: typeof colors.secondary === 'string' && HEX.test(colors.secondary) ? colors.secondary : base.colors.secondary
        },
        crest: {
            shape: oneOf(crest.shape, Object.keys(CREST_SHAPES) as CrestShape[], base.crest.shape),
            emblem: oneOf(crest.emblem, Object.keys(CREST_EMBLEMS) as CrestEmblem[], base.crest.emblem)
        },
        region: oneOf(src.region, YOUTH_REGIONS as string[], base.region)
    };
}

/** A manager whose attributes are all 10: plays exactly like no profile at all. */
export function neutralManager(): SetupManager {
    return {
        age: 41,
        nationality: 'England',
        licence: 'b',
        playingPast: 'sunday',
        coachingStyle: 'all-rounder',
        attributes: normalizeAttributes({}),
        formation: '4-3-3',
        style: 'possession',
        pressing: 50
    };
}

/** Builds a creation-time manager whose attributes spend exactly its budget. */
export function makeManager(fields: Partial<SetupManager> & { coachingStyle?: string }): SetupManager {
    const base = neutralManager();
    const licence = oneOf(fields.licence, LICENCE_ORDER, base.licence);
    const playingPast = oneOf(fields.playingPast, Object.keys(PLAYING_PAST) as PlayingPastId[], base.playingPast);
    const coachingStyle = oneOf(fields.coachingStyle, Object.keys(COACHING_STYLES), base.coachingStyle);
    return {
        ...base,
        ...fields,
        licence,
        playingPast,
        coachingStyle,
        attributes: fields.attributes ?? distribute(pointsBudget(licence, playingPast), COACHING_STYLES[coachingStyle].weights)
    };
}

/**
 * Validates a manager from a save or form. With `enforceBudget` (creation),
 * attributes that overspend the licence + playing-past budget are redistributed.
 */
export function normalizeManager(raw: unknown, name = 'Academy Director', { enforceBudget = false } = {}): ManagerProfile {
    const base = neutralManager();
    const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
    const licence = oneOf(src.licence, LICENCE_ORDER, base.licence);
    const playingPast = oneOf(src.playingPast, Object.keys(PLAYING_PAST) as PlayingPastId[], base.playingPast);
    const coachingStyle = oneOf(src.coachingStyle, Object.keys(COACHING_STYLES), base.coachingStyle);
    let attributes = normalizeAttributes(src.attributes);
    if (enforceBudget && pointsSpent(attributes) > pointsBudget(licence, playingPast)) {
        attributes = distribute(pointsBudget(licence, playingPast), COACHING_STYLES[coachingStyle].weights);
    }
    const course = src.course && typeof src.course === 'object' && LICENCE_ORDER.includes(src.course.target)
        ? { target: src.course.target as LicenceId, season: clampInt(src.course.season, 1, 999, 1) }
        : null;
    return {
        name: cleanString(src.name, name, 40),
        age: clampInt(src.age, MANAGER_AGE_RANGE.min, 99, base.age),
        nationality: oneOf(src.nationality, NATIONALITIES, base.nationality),
        licence,
        playingPast,
        coachingStyle,
        attributes,
        formation: oneOf(src.formation, Object.keys(FORMATIONS), base.formation),
        style: oneOf(src.style, Object.keys(PLAYING_STYLES), base.style),
        pressing: clampInt(src.pressing, 20, 90, base.pressing),
        course
    };
}

// ---------------------------------------------------------------- presets

export interface SetupPreset {
    id: string;
    name: string;
    tagline: string;
    builtIn: boolean;
    form: SetupForm;
}

const preset = (id: string, name: string, tagline: string, form: Omit<SetupForm, 'startTier'> & { startTier?: number }): SetupPreset => ({
    id, name, tagline, builtIn: true,
    form: { ...form, startTier: form.gameMode === 'founder' ? 4 : form.startTier ?? 2 }
});

export function defaultSetupForm(): SetupForm {
    return {
        slotName: 'New Dynasty',
        gameMode: 'dynasty',
        difficulty: 'academy-director',
        dnaType: 'technique',
        clubName: 'Dynasty FC',
        stadiumName: 'Dynasty Arena',
        startingBudget: 1_000_000,
        startTier: 2,
        academyFocus: 80,
        attackingStyle: 65,
        managerName: 'Academy Director',
        identity: defaultIdentity('Dynasty FC'),
        manager: makeManager({ coachingStyle: 'youth-developer', playingPast: 'semi-pro', licence: 'b' })
    };
}

export const BUILT_IN_PRESETS: SetupPreset[] = [
    preset('town-academy', 'Town Academy', 'A proud local club that has always lived off its own kids.', {
        slotName: 'Town Academy', gameMode: 'dynasty', difficulty: 'academy-director', dnaType: 'technique',
        clubName: 'Ashford Town', stadiumName: 'Mill Lane', startingBudget: 1_000_000, academyFocus: 85, attackingStyle: 60,
        managerName: 'Sam Whitlock',
        identity: { shortName: 'AST', nickname: 'The Millers', foundedYear: 1889, colors: { primary: '#7a263a', secondary: '#87ceeb' }, crest: { shape: 'shield', emblem: 'tree' }, region: 'North' },
        manager: makeManager({ age: 47, nationality: 'England', licence: 'b', playingPast: 'semi-pro', coachingStyle: 'youth-developer', formation: '4-3-3', style: 'possession', pressing: 55 })
    }),
    preset('fallen-giant', 'Fallen Giant', 'Former champions down in League One, with a board that remembers better days.', {
        slotName: 'Fallen Giant', gameMode: 'manager', difficulty: 'dynasty-architect', dnaType: 'mentality', startTier: 3,
        clubName: 'Royal Kingsbridge', stadiumName: 'The Old Crown', startingBudget: 2_500_000, academyFocus: 60, attackingStyle: 55,
        managerName: 'Marco Vettori',
        identity: { shortName: 'RKB', nickname: 'The Royals', foundedYear: 1878, colors: { primary: '#003da5', secondary: '#ffffff' }, crest: { shape: 'classic', emblem: 'crown' }, region: 'South' },
        manager: makeManager({ age: 52, nationality: 'Italy', licence: 'a', playingPast: 'international', coachingStyle: 'motivator', formation: '4-4-2', style: 'counter-attack', pressing: 45 })
    }),
    preset('moneyed-newcomers', 'Moneyed Newcomers', 'New owners, new badge, and money to make noise in League One.', {
        slotName: 'New Money', gameMode: 'manager', difficulty: 'academy-director', dnaType: 'athleticism', startTier: 3,
        clubName: 'Harbour City', stadiumName: 'Quayside Stadium', startingBudget: 2_500_000, academyFocus: 50, attackingStyle: 75,
        managerName: 'Jordan Hale',
        identity: { shortName: 'HCY', nickname: 'The Mariners', foundedYear: 2011, colors: { primary: '#111111', secondary: '#ffd100' }, crest: { shape: 'diamond', emblem: 'star' }, region: 'East' },
        manager: makeManager({ age: 38, nationality: 'United States', licence: 'a', playingPast: 'sunday', coachingStyle: 'deal-maker', formation: '4-2-3-1', style: 'gegenpressing', pressing: 75 })
    }),
    preset('street-collective', 'Street Football Collective', 'Cages, futsal courts, and kids who can do anything with a ball.', {
        slotName: 'Street Collective', gameMode: 'dynasty', difficulty: 'academy-director', dnaType: 'creativity', startTier: 4,
        clubName: 'Westway Rovers', stadiumName: 'The Cage', startingBudget: 500_000, academyFocus: 90, attackingStyle: 80,
        managerName: 'Rafael Costa',
        identity: { shortName: 'WWR', nickname: 'The Ballers', foundedYear: 1996, colors: { primary: '#2e8b57', secondary: '#ffd100' }, crest: { shape: 'round', emblem: 'ball' }, region: 'West' },
        manager: makeManager({ age: 34, nationality: 'Brazil', licence: 'c', playingPast: 'professional', coachingStyle: 'youth-developer', formation: '4-1-2-1-2', style: 'tiki-taka', pressing: 60 })
    }),
    preset('tactical-lab', 'Tactical Laboratory', 'Just coaching: a squad, a laptop and a system to prove.', {
        slotName: 'Tactical Lab', gameMode: 'coach', difficulty: 'academy-director', dnaType: 'technique',
        clubName: 'Northgate Athletic', stadiumName: 'Northgate Park', startingBudget: 1_000_000, academyFocus: 70, attackingStyle: 70,
        managerName: 'Lena Fischer',
        identity: { shortName: 'NGA', nickname: 'The Gate', foundedYear: 1921, colors: { primary: '#c8102e', secondary: '#111111' }, crest: { shape: 'shield', emblem: 'stripes' }, region: 'North' },
        manager: makeManager({ age: 39, nationality: 'Germany', licence: 'pro', playingPast: 'sunday', coachingStyle: 'tactician', formation: '3-4-3', style: 'gegenpressing', pressing: 80 })
    }),
    preset('founders-dream', "Founder's Dream", 'Nothing but a pitch, a scout\'s notebook and League Two.', {
        slotName: "Founder's Dream", gameMode: 'founder', difficulty: 'academy-director', dnaType: 'pace',
        clubName: 'Fenmoor FC', stadiumName: 'Fenmoor Ground', startingBudget: 0, academyFocus: 45, attackingStyle: 65,
        managerName: 'Kwame Mensah',
        identity: { shortName: 'FEN', nickname: 'The Marshmen', foundedYear: 2026, colors: { primary: '#e35205', secondary: '#0b1f4b' }, crest: { shape: 'round', emblem: 'lion' }, region: 'East' },
        manager: makeManager({ age: 44, nationality: 'Ghana', licence: 'none', playingPast: 'semi-pro', coachingStyle: 'talent-spotter', formation: '4-3-3', style: 'counter-attack', pressing: 55 })
    }),
    preset('title-contenders', 'Title Contenders', 'A Premier Division giant. Anything but the title is failure.', {
        slotName: 'Title Contenders', gameMode: 'manager', difficulty: 'dynasty-architect', dnaType: 'technique', startTier: 1,
        clubName: 'Sovereign City', stadiumName: 'The Citadel', startingBudget: 2_500_000, academyFocus: 55, attackingStyle: 75,
        managerName: 'Andrea Moreau',
        identity: { shortName: 'SOV', nickname: 'The Sovereigns', foundedYear: 1880, colors: { primary: '#87ceeb', secondary: '#ffffff' }, crest: { shape: 'classic', emblem: 'crown' }, region: 'South' },
        manager: makeManager({ age: 49, nationality: 'France', licence: 'pro', playingPast: 'international', coachingStyle: 'tactician', formation: '4-3-3', style: 'tiki-taka', pressing: 70 })
    }),
    preset('promoted-minnows', 'Promoted Minnows', 'Up to the Premier Division on a shoestring. Survival is the dream.', {
        slotName: 'Promoted Minnows', gameMode: 'dynasty', difficulty: 'academy-director', dnaType: 'mentality', startTier: 1,
        clubName: 'Bramley Athletic', stadiumName: 'Brook Road', startingBudget: 500_000, academyFocus: 75, attackingStyle: 45,
        managerName: 'Charlie Byrne',
        identity: { shortName: 'BRA', nickname: 'The Larks', foundedYear: 1902, colors: { primary: '#ffd100', secondary: '#0b1f4b' }, crest: { shape: 'shield', emblem: 'star' }, region: 'North' },
        manager: makeManager({ age: 45, nationality: 'Ireland', licence: 'a', playingPast: 'semi-pro', coachingStyle: 'motivator', formation: '5-3-2', style: 'defensive-block', pressing: 35 })
    }),
    preset('yo-yo-club', 'Seaside Yo-Yo Club', 'Up, down, up again. This time the academy breaks the cycle.', {
        slotName: 'Yo-Yo Club', gameMode: 'dynasty', difficulty: 'academy-director', dnaType: 'pace', startTier: 2,
        clubName: 'Saltash Albion', stadiumName: 'The Promenade', startingBudget: 1_000_000, academyFocus: 80, attackingStyle: 70,
        managerName: 'Morgan Okafor',
        identity: { shortName: 'SAL', nickname: 'The Gulls', foundedYear: 1893, colors: { primary: '#1e88e5', secondary: '#ffffff' }, crest: { shape: 'round', emblem: 'stripes' }, region: 'West' },
        manager: makeManager({ age: 42, nationality: 'Nigeria', licence: 'b', playingPast: 'professional', coachingStyle: 'youth-developer', formation: '4-2-3-1', style: 'counter-attack', pressing: 60 })
    }),
    preset('cathedral-city', 'Cathedral City', 'Old money, patient owners, and a beautiful way of playing.', {
        slotName: 'Cathedral City', gameMode: 'dynasty', difficulty: 'dynasty-architect', dnaType: 'technique', startTier: 2,
        clubName: 'Elmstead City', stadiumName: 'Minster Park', startingBudget: 2_500_000, academyFocus: 70, attackingStyle: 60,
        managerName: 'Luca Novak',
        identity: { shortName: 'ELM', nickname: 'The Canons', foundedYear: 1874, colors: { primary: '#6a1b9a', secondary: '#f2b544' }, crest: { shape: 'classic', emblem: 'tree' }, region: 'East' },
        manager: makeManager({ age: 56, nationality: 'Netherlands', licence: 'pro', playingPast: 'professional', coachingStyle: 'all-rounder', formation: '4-3-3', style: 'possession', pressing: 55 })
    }),
    preset('works-team', 'The Works Team', 'Founded by the steelworks. Hard running, harder tackling.', {
        slotName: 'Works Team', gameMode: 'manager', difficulty: 'academy-director', dnaType: 'athleticism', startTier: 3,
        clubName: 'Calder Ironworks', stadiumName: 'Furnace Lane', startingBudget: 500_000, academyFocus: 60, attackingStyle: 55,
        managerName: 'Jamie Lindqvist',
        identity: { shortName: 'CIW', nickname: 'The Iron', foundedYear: 1886, colors: { primary: '#8a8d8f', secondary: '#c8102e' }, crest: { shape: 'shield', emblem: 'lion' }, region: 'North' },
        manager: makeManager({ age: 51, nationality: 'Sweden', licence: 'b', playingPast: 'professional', coachingStyle: 'motivator', formation: '4-4-2', style: 'direct-play', pressing: 70 })
    }),
    preset('keeper-factory', 'Goalkeeper Factory', 'For forty years, every great keeper in the land started here.', {
        slotName: 'Keeper Factory', gameMode: 'dynasty', difficulty: 'academy-director', dnaType: 'goalkeeping', startTier: 3,
        clubName: 'Highmoor Town', stadiumName: 'Glove Lane', startingBudget: 1_000_000, academyFocus: 85, attackingStyle: 50,
        managerName: 'Sasha de Vries',
        identity: { shortName: 'HMT', nickname: 'The Keepers', foundedYear: 1910, colors: { primary: '#00843d', secondary: '#ffd100' }, crest: { shape: 'diamond', emblem: 'none' }, region: 'South' },
        manager: makeManager({ age: 47, nationality: 'Denmark', licence: 'a', playingPast: 'semi-pro', coachingStyle: 'talent-spotter', formation: '4-1-2-1-2', style: 'possession', pressing: 45 })
    }),
    preset('university-side', 'University Side', 'Students, sports science and a manager with a laptop.', {
        slotName: 'University Side', gameMode: 'coach', difficulty: 'academy-director', dnaType: 'creativity', startTier: 4,
        clubName: 'Thornbury University', stadiumName: 'Campus Ground', startingBudget: 500_000, academyFocus: 65, attackingStyle: 75,
        managerName: 'Yuki Tanaka',
        identity: { shortName: 'TBU', nickname: 'The Scholars', foundedYear: 1968, colors: { primary: '#0b1f4b', secondary: '#87ceeb' }, crest: { shape: 'round', emblem: 'star' }, region: 'West' },
        manager: makeManager({ age: 31, nationality: 'Japan', licence: 'a', playingPast: 'sunday', coachingStyle: 'tactician', formation: '3-5-2', style: 'gegenpressing', pressing: 85 })
    }),
    preset('mining-town', 'Old Mining Town', 'The pits closed long ago. Football is what the town has left.', {
        slotName: 'Mining Town', gameMode: 'dynasty', difficulty: 'football-genius', dnaType: 'mentality', startTier: 4,
        clubName: 'Stonebridge Colliery', stadiumName: 'Pithead Park', startingBudget: 500_000, academyFocus: 80, attackingStyle: 50,
        managerName: 'Robin Reyes',
        identity: { shortName: 'STC', nickname: 'The Miners', foundedYear: 1897, colors: { primary: '#111111', secondary: '#f2b544' }, crest: { shape: 'shield', emblem: 'stripes' }, region: 'North' },
        manager: makeManager({ age: 58, nationality: 'Wales', licence: 'c', playingPast: 'professional', coachingStyle: 'youth-developer', formation: '4-4-2', style: 'defensive-block', pressing: 50 })
    })
];

/** Validates a whole setup form (from a stored custom preset, or the UI). */
export function normalizeSetupForm(raw: unknown): SetupForm {
    const base = defaultSetupForm();
    const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const clubName = cleanString(src.clubName, base.clubName, 40);
    const gameMode = oneOf(src.gameMode, ['dynasty', 'manager', 'coach', 'founder'], 'dynasty');
    const { name: _name, course: _course, ...manager } = normalizeManager(src.manager ?? base.manager, 'x', { enforceBudget: true });
    if (manager.age > MANAGER_AGE_RANGE.max) manager.age = MANAGER_AGE_RANGE.max;
    return {
        slotName: cleanString(src.slotName, base.slotName, 40),
        gameMode,
        difficulty: oneOf(src.difficulty, Object.keys(DIFFICULTIES), base.difficulty),
        dnaType: oneOf(src.dnaType, Object.keys(DNA_TYPES), base.dnaType),
        clubName,
        stadiumName: cleanString(src.stadiumName, base.stadiumName, 40),
        startingBudget: gameMode === 'founder' ? 0 : oneOfNumber(src.startingBudget, [500_000, 1_000_000, 2_500_000], base.startingBudget),
        startTier: gameMode === 'founder' ? 4 : oneOfNumber(src.startTier, [1, 2, 3, 4], base.startTier),
        academyFocus: clampInt(src.academyFocus, 40, 95, base.academyFocus),
        attackingStyle: clampInt(src.attackingStyle, 30, 95, base.attackingStyle),
        managerName: cleanString(src.managerName, base.managerName, 40),
        identity: normalizeIdentity(src.identity, clubName),
        manager
    };
}

function oneOfNumber(value: unknown, allowed: number[], fallback: number) {
    const n = Number(value);
    return allowed.includes(n) ? n : fallback;
}

// Custom presets live in this browser only; they are a convenience, not game state.
export const CUSTOM_PRESETS_KEY = 'dynasty-academy-setup-presets';
export const MAX_CUSTOM_PRESETS = 20;

export function readCustomPresets(storage: Pick<Storage, 'getItem'> | null = safeStorage()): SetupPreset[] {
    if (!storage) return [];
    try {
        const parsed = JSON.parse(storage.getItem(CUSTOM_PRESETS_KEY) || '[]');
        if (!Array.isArray(parsed)) return [];
        return parsed.slice(0, MAX_CUSTOM_PRESETS).flatMap((entry, index) => {
            if (!entry || typeof entry !== 'object') return [];
            const id = typeof entry.id === 'string' && /^custom-[\w-]{1,40}$/.test(entry.id) ? entry.id : `custom-${index}`;
            return [{
                id,
                name: cleanString(entry.name, 'My preset', 40),
                tagline: cleanString(entry.tagline, 'Saved setup', 80),
                builtIn: false,
                form: normalizeSetupForm(entry.form)
            }];
        });
    } catch {
        return [];
    }
}

export function writeCustomPresets(presets: SetupPreset[], storage: Pick<Storage, 'setItem'> | null = safeStorage()): boolean {
    if (!storage) return false;
    try {
        storage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(presets.filter(p => !p.builtIn).slice(0, MAX_CUSTOM_PRESETS)));
        return true;
    } catch {
        return false;
    }
}

export function makeCustomPreset(name: string, form: SetupForm, now = Date.now()): SetupPreset {
    const cleanName = cleanString(name, form.clubName, 40);
    return {
        id: `custom-${now.toString(36)}`,
        name: cleanName,
        tagline: `${form.clubName} · ${COACHING_STYLES[form.manager.coachingStyle]?.name || 'Manager'}, ${LICENCES[form.manager.licence]?.name || ''}`,
        builtIn: false,
        form: normalizeSetupForm(form)
    };
}

function safeStorage(): Storage | null {
    try {
        return typeof localStorage === 'undefined' ? null : localStorage;
    } catch {
        return null;
    }
}

// ---------------------------------------------------------------- randomiser

const NAME_FIRST = ['Ashford', 'Kingsbridge', 'Fenmoor', 'Harbour', 'Westway', 'Northgate', 'Ravenhill', 'Stonebridge', 'Elmstead', 'Calder', 'Bramley', 'Thornbury', 'Saltash', 'Wycombe Vale', 'Highmoor'];
const NAME_SUFFIX = ['Town', 'United', 'Athletic', 'Rovers', 'City', 'FC', 'Albion', 'Wanderers', 'Borough', 'Rangers'];
const NICKNAMES = ['The Millers', 'The Foxes', 'The Ravens', 'The Mariners', 'The Saints', 'The Blades', 'The Hornets', 'The Owls', 'The Robins', 'The Stags', 'The Larks', 'The Iron'];
const GROUNDS = ['Park', 'Lane', 'Road', 'Stadium', 'Ground', 'Meadow', 'Arena'];
const FIRST_NAMES = ['Sam', 'Alex', 'Jordan', 'Robin', 'Charlie', 'Morgan', 'Jamie', 'Kai', 'Noa', 'Luca', 'Andrea', 'Sasha', 'Rafael', 'Lena', 'Kwame', 'Yuki'];
const LAST_NAMES = ['Whitlock', 'Hale', 'Costa', 'Fischer', 'Mensah', 'Vettori', 'Okafor', 'de Vries', 'Lindqvist', 'Moreau', 'Tanaka', 'Byrne', 'Novak', 'Reyes'];

/** Randomises identity and manager; keeps the rules (mode, difficulty, budget) as they are. */
export function randomizeSetup(form: SetupForm, random: () => number = Math.random): SetupForm {
    const pick = <T,>(list: readonly T[]): T => list[Math.floor(random() * list.length)];
    const town = pick(NAME_FIRST);
    const clubName = `${town} ${pick(NAME_SUFFIX)}`;
    const primary = pick(CLUB_COLOR_SWATCHES);
    const secondary = pick(CLUB_COLOR_SWATCHES.filter(c => c !== primary));
    return normalizeSetupForm({
        ...form,
        clubName,
        slotName: clubName,
        stadiumName: `${town} ${pick(GROUNDS)}`,
        managerName: `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
        identity: {
            shortName: defaultShortName(clubName),
            nickname: pick(NICKNAMES),
            foundedYear: 1870 + Math.floor(random() * 150),
            colors: { primary, secondary },
            crest: { shape: pick(Object.keys(CREST_SHAPES)), emblem: pick(Object.keys(CREST_EMBLEMS)) },
            region: pick(YOUTH_REGIONS as string[])
        },
        manager: makeManager({
            age: MANAGER_AGE_RANGE.min + Math.floor(random() * 35),
            nationality: pick(NATIONALITIES),
            licence: pick(LICENCE_ORDER),
            playingPast: pick(Object.keys(PLAYING_PAST)) as PlayingPastId,
            coachingStyle: pick(Object.keys(COACHING_STYLES)),
            formation: pick(Object.keys(FORMATIONS)),
            style: pick(Object.keys(PLAYING_STYLES)),
            pressing: 30 + Math.floor(random() * 55)
        })
    });
}
