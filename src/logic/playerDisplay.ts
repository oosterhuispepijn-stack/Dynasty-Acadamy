// Shared display helpers for player attribute/personality rendering,
// used by both the single-player profile and the comparison view so the
// two stay visually and numerically consistent.

import { toTwentyScale } from './constants';
import { positionGroup, visibilityForAge } from './player';
import type { Player, PlayerPersonality } from '../types/game';

export const GROUP_LABELS: Record<string, string> = { technical: 'Technical', physical: 'Physical', mental: 'Mental', goalkeeping: 'Goalkeeping' };

export const ATTRIBUTE_LABELS: Record<string, string> = {
    pace: 'Pace', shooting: 'Shooting', passing: 'Passing', dribbling: 'Dribbling', defending: 'Defending',
    physical: 'Physicality', goalkeeping: 'Goalkeeping', mentality: 'Mentality', ballControl: 'Ball Control',
    crossing: 'Crossing', stamina: 'Stamina', strength: 'Strength', agility: 'Agility', decisions: 'Decisions',
    concentration: 'Concentration', bravery: 'Bravery', teamwork: 'Teamwork'
};

export const PERSONALITY_LABELS: Record<string, string> = {
    professionalism: 'Professionalism', ambition: 'Ambition', loyalty: 'Loyalty',
    discipline: 'Discipline', leadership: 'Leadership', composure: 'Composure',
    consistency: 'Consistency', adaptability: 'Adaptability', versatility: 'Versatility'
};

export const attrColor = (score: number): string => (score >= 15 ? 'var(--success-color)' : score >= 10 ? 'var(--text-color)' : 'var(--danger-color)');

export const getRatingBadgeClass = (rating: number | null | undefined): string => {
    if (typeof rating !== 'number' || isNaN(rating)) return 'rating-gray';
    if (rating >= 80) return 'rating-gold';
    if (rating >= 75) return 'rating-green';
    if (rating >= 70) return 'rating-cyan';
    if (rating >= 60) return 'rating-yellow';
    return 'rating-gray';
};

// The handful of attributes that actually define a role, FM-style - only
// these are eligible to become a pro/con, so a striker's poor tackling
// never shows up as a weakness.
const KEY_ATTRIBUTES_BY_GROUP: Record<string, string[]> = {
    GK: ['goalkeeping', 'concentration', 'agility', 'decisions'],
    DEF: ['defending', 'strength', 'bravery', 'concentration', 'pace'],
    MID: ['passing', 'dribbling', 'decisions', 'stamina', 'teamwork'],
    FWD: ['shooting', 'pace', 'dribbling', 'agility', 'ballControl']
};

const ATTRIBUTE_PHRASES: Record<string, { pro: string; con: string }> = {
    pace: { pro: 'Electric Pace', con: 'Lacks Pace' },
    shooting: { pro: 'Clinical Finisher', con: 'Wasteful in Front of Goal' },
    passing: { pro: 'Superb Passer', con: 'Sloppy in Possession' },
    dribbling: { pro: 'Excellent Dribbler', con: 'Easily Dispossessed' },
    defending: { pro: 'Rock-Solid Defender', con: 'Defensively Suspect' },
    goalkeeping: { pro: 'Shot-Stopping Specialist', con: 'Shaky Between the Sticks' },
    ballControl: { pro: 'Silky First Touch', con: 'Loose First Touch' },
    crossing: { pro: 'Pinpoint Crosser', con: 'Wayward Crosser' },
    stamina: { pro: 'Engine That Never Stops', con: 'Tires Quickly' },
    strength: { pro: 'Powerfully Built', con: 'Easily Bullied Off the Ball' },
    agility: { pro: 'Superb Agility', con: 'Stiff Mover' },
    decisions: { pro: 'Sharp Decision-Maker', con: 'Poor Decision-Making' },
    concentration: { pro: 'Never Switches Off', con: 'Prone to Lapses in Concentration' },
    bravery: { pro: 'Fearless', con: 'Shies Away from Physical Battles' },
    teamwork: { pro: 'Ultimate Team Player', con: 'Individualistic' }
};

interface Candidate {
    text: string;
    strength: number;
    type: 'pro' | 'con';
}

// score is already 1-20 here (personality traits, unlike core attributes,
// aren't stored on the 1-99 engine scale).
const personalityCandidate = (
    personality: PlayerPersonality,
    key: string,
    proText: string | null,
    conText: string | null
): Candidate | null => {
    const score = personality?.[key] ?? 12;
    if (proText && score >= 15) return { text: proText, strength: score, type: 'pro' };
    if (conText && score <= 6) return { text: conText, strength: 21 - score, type: 'con' };
    return null;
};

export interface ProsAndConsResult {
    pros: string[];
    cons: string[];
    note?: string;
}

// FM-style pros/cons summary: a quick "should I sign/keep him" read that sits
// alongside (not instead of) the full attribute breakdown and personal story.
// Respects the same age-based scouting visibility as the rest of the modal -
// a U13 grades-only prospect gets a note instead of fabricated detail.
export function deriveProsAndCons(player: Player): ProsAndConsResult {
    const visibility = visibilityForAge(player.age);
    if (!visibility.showRating) {
        return { pros: [], cons: [], note: 'Too young for a full scouting read — only broad development grades are visible.' };
    }

    const candidates: Candidate[] = [];
    const attributes: Record<string, number> = player.attributes || {};
    const keyAttributes = KEY_ATTRIBUTES_BY_GROUP[positionGroup(player.position)] || KEY_ATTRIBUTES_BY_GROUP.MID;
    keyAttributes.forEach(key => {
        const phrase = ATTRIBUTE_PHRASES[key];
        if (!phrase) return;
        const score = toTwentyScale(attributes[key] || 1);
        if (score >= 15) candidates.push({ text: phrase.pro, strength: score, type: 'pro' });
        else if (score <= 7) candidates.push({ text: phrase.con, strength: 21 - score, type: 'con' });
    });

    const personality = player.personality || {};
    [
        personalityCandidate(personality, 'professionalism', 'Model Professional', 'Lacks Professionalism'),
        personalityCandidate(personality, 'leadership', 'Natural Leader', null),
        personalityCandidate(personality, 'composure', 'Ice in His Veins', 'Wilts Under Pressure'),
        personalityCandidate(personality, 'consistency', 'Model of Consistency', 'Wildly Inconsistent'),
        personalityCandidate(personality, 'adaptability', 'Settles in Fast', 'Slow to Settle'),
        personalityCandidate(personality, 'versatility', 'Fits Any System', 'One-Trick Player'),
        personalityCandidate(personality, 'loyalty', 'Fiercely Loyal', 'Likely to Push for a Move'),
        personalityCandidate(personality, 'discipline', null, 'Disciplinary Concern'),
        personalityCandidate(personality, 'ambition', 'Hungry for the Big Time', null)
    ].forEach(c => c && candidates.push(c));

    const hidden = player.hidden || {};
    const scoutLevel = player.scoutedLevel ?? 3;
    if (scoutLevel >= 1) {
        if ((hidden.workRate ?? 0) >= 75) candidates.push({ text: 'Tireless Work Rate', strength: hidden.workRate!, type: 'pro' });
        else if (hidden.workRate !== undefined && hidden.workRate <= 30) candidates.push({ text: 'Questionable Work Rate', strength: 100 - hidden.workRate, type: 'con' });
    }
    if (scoutLevel >= 2) {
        if ((hidden.bigMatchMentality ?? 0) >= 70) candidates.push({ text: 'Thrives in Big Games', strength: hidden.bigMatchMentality!, type: 'pro' });
        else if (hidden.bigMatchMentality !== undefined && hidden.bigMatchMentality <= 30) candidates.push({ text: 'Shrinks on the Big Occasion', strength: 100 - hidden.bigMatchMentality, type: 'con' });
        if ((hidden.injurySusceptibility ?? 0) >= 65) candidates.push({ text: 'Injury Prone', strength: hidden.injurySusceptibility!, type: 'con' });
        else if (hidden.injurySusceptibility !== undefined && hidden.injurySusceptibility <= 20) candidates.push({ text: 'Rarely Injured', strength: 100 - hidden.injurySusceptibility, type: 'pro' });
    }
    if (scoutLevel >= 3) {
        if ((hidden.teamChemistry ?? 0) >= 70) candidates.push({ text: 'Dressing Room Favourite', strength: hidden.teamChemistry!, type: 'pro' });
        else if (hidden.teamChemistry !== undefined && hidden.teamChemistry <= 30) candidates.push({ text: 'Dressing Room Discord', strength: 100 - hidden.teamChemistry, type: 'con' });
        if ((hidden.controversy ?? 0) >= 45) candidates.push({ text: 'Media Liability', strength: hidden.controversy!, type: 'con' });
    }

    const potential = player.dynamicPotential ?? player.potential;
    const growthGap = potential - player.skill;
    if (player.age <= 21 && growthGap >= 18) candidates.push({ text: 'Huge Room Left to Grow', strength: growthGap, type: 'pro' });
    if (player.age >= 29 && growthGap <= 3) candidates.push({ text: 'Fully Developed — Little Growth Left', strength: 30 - growthGap, type: 'con' });

    const byStrength = (a: Candidate, b: Candidate) => b.strength - a.strength;
    const pros = candidates.filter(c => c.type === 'pro').sort(byStrength).slice(0, 5).map(c => c.text);
    const cons = candidates.filter(c => c.type === 'con').sort(byStrength).slice(0, 5).map(c => c.text);
    return { pros, cons };
}
