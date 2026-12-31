import { chance, pick, rand } from './rng';
import { DNA_TYPES, STORY_ARCHETYPES, ownLookup } from './constants';
import type { Player } from '../types/game';

let inboxCounter = 1;

export interface InboxAction {
    id: string;
    label: string;
}

export interface InboxItem {
    id: string;
    week: number;
    season: number;
    type: string;
    title: string;
    body: string;
    read: boolean;
    resolved: boolean;
    actions?: InboxAction[];
    playerId?: number | string;
    eventId?: string;
    pressOptions?: Array<{ id: string; label: string; effect: PressEffect }>;
    [key: string]: unknown;
}

export function makeInboxItem(
    week: number,
    season: number,
    type: string,
    title: string,
    body: string,
    extra: Record<string, unknown> = {}
): InboxItem {
    return {
        id: `msg-${Date.now()}-${inboxCounter++}`,
        week,
        season,
        type, // 'media' | 'private-life' | 'poaching' | 'transfer' | 'board' | 'award' | 'result' | 'press'
        title,
        body,
        read: false,
        resolved: !extra.actions,
        ...extra
    };
}

// ---------- School & private life (GDD #11) ----------

export interface PrivateLifeEffect {
    morale?: number;
    needsPsychologist?: boolean;
    attachment?: number;
    potential?: number;
    academics?: number;
    skipTraining?: boolean;
    cost?: number;
    professionalism?: number;
    reputation?: number;
    promise?: boolean;
    fitness?: number;
    injuryRisk?: boolean;
}

interface PrivateLifeEventDef {
    id: string;
    title: string;
    body: (p: Player) => string;
    weight: (p: Player) => number;
    actions: Array<{ id: string; label: string; effect: PrivateLifeEffect }>;
}

const PRIVATE_LIFE_EVENTS: PrivateLifeEventDef[] = [
    {
        id: 'homesick',
        title: 'Homesickness',
        body: (p) => `${p.name} is struggling being away from home. His focus in training has dipped.`,
        weight: (p) => ((p.archetype && ownLookup(STORY_ARCHETYPES, p.archetype)?.homesick) || 1) * (p.age <= 16 ? 2 : 1),
        actions: [
            { id: 'psychologist', label: 'Club psychologist sessions', effect: { morale: 12, needsPsychologist: true } },
            { id: 'family-contact', label: 'Arrange family visits', effect: { morale: 8, attachment: 5 } },
            { id: 'ignore', label: 'He needs to toughen up', effect: { morale: -8, potential: -1 } }
        ]
    },
    {
        id: 'academics',
        title: 'Failing at school',
        body: (p) => `${p.name}'s academic results have collapsed. His school is threatening to pull him from training.`,
        weight: (p) => (p.age <= 16 && (p.academics ?? 60) < 50 ? 3 : 0.3),
        actions: [
            { id: 'study-leave', label: 'Grant study leave (misses a week)', effect: { academics: 20, skipTraining: true } },
            { id: 'tutor', label: 'Hire a private tutor ($3,000)', effect: { academics: 25, cost: 3000 } },
            { id: 'ignore', label: 'Football comes first', effect: { academics: -10, morale: -5 } }
        ]
    },
    {
        id: 'social-media',
        title: 'Social media controversy',
        body: (p) => `${p.name} posted something he shouldn't have. The local press has picked it up.`,
        weight: (p) => ((p.personality?.professionalism ?? 10) < 8 ? 2.5 : 0.5) * (1 + Math.max(0, (p.hidden?.controversy ?? 20) - 20) / 40),
        actions: [
            { id: 'discipline', label: 'Disciplinary action + media training', effect: { morale: -5, professionalism: 2 } },
            { id: 'defend', label: 'Defend him publicly', effect: { morale: 10, reputation: -2 } },
            { id: 'ignore', label: 'Let it blow over', effect: { reputation: -1 } }
        ]
    },
    {
        id: 'family-dispute',
        title: 'Family dispute',
        body: (p) => `${p.name}'s family is unhappy about his playing time and hinting at a move elsewhere.`,
        weight: (p) => ((p.stats?.appearances || 0) === 0 && p.age >= 16 ? 2 : 0.6),
        actions: [
            { id: 'meeting', label: 'Personal manager meeting', effect: { morale: 8, attachment: 8 } },
            { id: 'promise', label: 'Promise more opportunities', effect: { attachment: 12, promise: true } },
            { id: 'ignore', label: 'The team comes first', effect: { attachment: -10 } }
        ]
    },
    {
        id: 'burnout',
        title: 'Burnout warning',
        body: (p) => `The sports science team reports ${p.name} is mentally and physically exhausted.`,
        weight: (p) => ((p.fitness ?? 100) < 60 ? 3 : 0.4),
        actions: [
            { id: 'rest', label: 'Full week of rest', effect: { fitness: 25, skipTraining: true } },
            { id: 'psychologist', label: 'Psychologist support', effect: { morale: 10, fitness: 10, needsPsychologist: true } },
            { id: 'push', label: 'Push through it', effect: { fitness: -10, injuryRisk: true } }
        ]
    }
];

export function maybeGeneratePrivateLifeEvent(academy: Player[], week: number, season: number): InboxItem | null {
    if (!chance(0.35) || academy.length === 0) return null;
    const player = pick(academy);
    const n = PRIVATE_LIFE_EVENTS.length;
    const weights = new Int32Array(n);
    let totalWeight = 0;
    for (let i = 0; i < n; i++) {
        const w = Math.ceil(PRIVATE_LIFE_EVENTS[i].weight(player) * 10);
        const clamped = w > 0 ? w : 0;
        weights[i] = clamped;
        totalWeight += clamped;
    }
    if (totalWeight === 0) return null;
    // Exact same index roll as weighted[Math.floor(rand() * weighted.length)] with zero array expansion.
    let target = Math.floor(rand() * totalWeight);
    let event = PRIVATE_LIFE_EVENTS[n - 1];
    for (let i = 0; i < n; i++) {
        const w = weights[i];
        if (target < w) {
            event = PRIVATE_LIFE_EVENTS[i];
            break;
        }
        target -= w;
    }
    return makeInboxItem(week, season, 'private-life', `${event.title}: ${player.name}`, event.body(player), {
        playerId: player.id,
        eventId: event.id,
        actions: event.actions.map(a => ({ id: a.id, label: a.label }))
    });
}

export function resolvePrivateLifeAction(item: Pick<InboxItem, 'eventId'>, actionId: string): PrivateLifeEffect {
    const event = PRIVATE_LIFE_EVENTS.find(e => e.id === item.eventId);
    const action = event?.actions.find(a => a.id === actionId);
    return action?.effect || {};
}

// ---------- Wonderkid story engine (GDD #12) ----------

export interface StoryEventDef {
    text: string;
    morale?: number;
    form?: number;
    potential?: number;
    ambition?: number;
}

const STORY_EVENTS: Record<string, StoryEventDef[]> = {
    'son-of-legend': [
        { text: 'The press compares him to his father after every match. The pressure is visible.', morale: -6 },
        { text: 'His father visited training and gave him priceless advice.', potential: 2, morale: 6 }
    ],
    'refugee': [
        { text: 'His family was finally granted permanent residence. A weight lifts off his shoulders.', morale: 12, potential: 1 },
        { text: 'News from his home country has left him distracted.', morale: -8 }
    ],
    'street-footballer': [
        { text: 'He nutmegged three seniors in training. The academy is buzzing.', morale: 8, form: 8 },
        { text: 'He clashed with a coach over tactical discipline.', morale: -5 }
    ],
    'village-prodigy': [
        { text: 'His whole village travelled to watch him play. He was immense.', morale: 10, form: 6 },
        { text: 'He is desperately homesick for village life.', morale: -8 }
    ],
    'late-developer': [
        { text: 'A growth spurt! The sports scientists are stunned by his new physical data.', potential: 4 },
        { text: 'He worries he has permanently fallen behind his age group.', morale: -6 }
    ],
    'sibling-of-pro': [
        { text: 'His professional sibling trained with the academy this week. Everyone raised their level.', morale: 6, potential: 1 },
        { text: 'His sibling just signed a huge contract. He feels the gap growing.', morale: -5, ambition: 1 }
    ]
};

export function maybeGenerateStoryEvent(
    academy: Player[],
    week: number,
    season: number
): { item: InboxItem; playerId: number | string; effect: StoryEventDef } | null {
    const candidates: Player[] = [];
    for (let i = 0; i < academy.length; i++) {
        const p = academy[i];
        if (p.archetype && STORY_EVENTS[p.archetype]) candidates.push(p);
    }
    if (candidates.length === 0 || !chance(0.25)) return null;
    const player = pick(candidates);
    const archetype = player.archetype!;
    const archetypeDef = ownLookup(STORY_ARCHETYPES, archetype);
    if (!archetypeDef) return null;
    const event = pick(STORY_EVENTS[archetype]);
    return {
        item: makeInboxItem(week, season, 'story', `${archetypeDef.name}: ${player.name}`, event.text),
        playerId: player.id,
        effect: event
    };
}

export function applyStoryEffect<T extends Pick<Player, 'skill' | 'potential'> & Partial<Player>>(
    player: T,
    effect: Partial<StoryEventDef> = {},
    storyText = ''
): T {
    const clampValue = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
    const prevLog = (player.storyLog as Array<string | Record<string, unknown>> | undefined) || [];
    return {
        ...player,
        morale: clampValue((player.morale ?? 75) + (effect.morale || 0), 5, 100),
        form: clampValue((player.form ?? 50) + (effect.form || 0), 1, 100),
        dynamicPotential: clampValue((player.dynamicPotential ?? player.potential) + (effect.potential || 0), player.skill, 99),
        personality: effect.ambition
            ? { ...player.personality, ambition: clampValue((player.personality?.ambition ?? 10) + effect.ambition, 1, 20) }
            : player.personality,
        storyLog: storyText ? [...prevLog, storyText] : prevLog
    };
}

// ---------- Golden generation (GDD #13) ----------

function dnaReputationLine(dnaTypes: string[] = []): string {
    const labels = dnaTypes
        .map(id => DNA_TYPES[id]?.mediaLine)
        .filter((x): x is string => Boolean(x));
    if (labels.length === 0) return '';
    if (labels.length === 1) return ` Reporters now describe the academy as ${labels[0]}.`;
    return ` Reporters now describe the academy as ${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}.`;
}

export function goldenGenerationNews(
    classification: string,
    season: number,
    week: number,
    intakeNames: string[],
    dnaTypes: string[] = []
): InboxItem {
    const reputationLine = dnaReputationLine(dnaTypes);
    if (classification === 'golden') {
        return makeInboxItem(week, season, 'media',
            '🌟 GOLDEN GENERATION!',
            `The football world is talking about your academy intake: ${intakeNames.join(', ')}. Scouts from every major club are booking flights. Protect these boys.${reputationLine} (+6 prestige)`);
    }
    if (classification === 'strong') {
        return makeInboxItem(week, season, 'media',
            'Strong intake year',
            `The head of youth is pleased: ${intakeNames.join(', ')} look above average.${reputationLine} (+2 prestige)`);
    }
    return makeInboxItem(week, season, 'media',
        'Standard intake year',
        `A steady group of prospects joined the academy: ${intakeNames.join(', ')}.${reputationLine}`);
}

// ---------- Press conferences (GDD #2/#32) ----------

export interface PressEffect {
    prestige?: number;
    squadMorale?: number;
    attachmentAll?: number;
    reputation?: number;
    form?: number;
}

interface PressQuestionDef {
    question: string;
    options: Array<{ id: string; label: string; effect: PressEffect }>;
}

const PRESS_QUESTIONS: PressQuestionDef[] = [
    {
        question: 'Your youth policy is getting attention. Is the academy your real project here?',
        options: [
            { id: 'yes', label: 'Absolutely - we build from within.', effect: { prestige: 1, squadMorale: 0 } },
            { id: 'balanced', label: 'We balance youth with experience.', effect: { squadMorale: 2 } },
            { id: 'deflect', label: 'I only care about the next match.', effect: {} }
        ]
    },
    {
        question: 'Rival clubs are circling your best prospects. Are you worried?',
        options: [
            { id: 'defiant', label: 'Nobody leaves unless we say so.', effect: { attachmentAll: 3, reputation: 1 } },
            { id: 'realistic', label: 'Football is a market; we are prepared.', effect: {} },
            { id: 'nervous', label: 'We cannot compete with the big clubs financially.', effect: { attachmentAll: -3 } }
        ]
    },
    {
        question: 'How do you rate the team\'s form right now?',
        options: [
            { id: 'praise', label: 'The players have been magnificent.', effect: { squadMorale: 3 } },
            { id: 'demand', label: 'We must demand more from everyone.', effect: { squadMorale: -2, form: 2 } },
            { id: 'calm', label: 'Form is temporary; the project is long-term.', effect: { squadMorale: 1 } }
        ]
    }
];

export function generatePressConference(week: number, season: number): InboxItem {
    const q = pick(PRESS_QUESTIONS);
    return makeInboxItem(week, season, 'press', 'Press Conference', q.question, {
        actions: q.options.map(o => ({ id: o.id, label: o.label })),
        pressOptions: q.options
    });
}

export function resolvePressAction(item: Pick<InboxItem, 'pressOptions'>, actionId: string): PressEffect {
    const option = (item.pressOptions || []).find(o => o.id === actionId);
    return option?.effect || {};
}
