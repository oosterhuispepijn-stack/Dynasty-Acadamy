import { rand, randInt, chance, pick } from './rng';
import { FORMATIONS, PLAYING_STYLES, TEAM_TALKS, DEFAULT_TACTICS, MATCH_PRESETS, activeDnaTypes, ownLookup, type ClubDna, type TacticsConfig } from './constants';
import { getFormationSlots, FORMATION_LAYOUTS, type FormationSlot } from './formationLayouts';
import { positionFitScore } from './player';
import {
    FATIGUE_INJURY_SCALE,
    FATIGUE_INJURY_THRESHOLD,
    ROTATION_FITNESS_FLOOR
} from './rules';
import type { Player, PlayerInjury } from '../types/game';

const clampSlider = (value: number): number => Math.max(0, Math.min(100, value));
const MAX_SUBS = 5;

// Fitness drain tuning (per on-pitch minute at neutral intensity). Modified by
// tempo, pressing, playing-style fatigue, injury, and the player's stamina.
const BASE_FITNESS_DRAIN = 0.16;
// An injured player who cannot be substituted plays on at a fraction of his
// effectiveness (a substantial, visible strength penalty).
const HOBBLED_STRENGTH_FACTOR = 0.4;
// Sliders/selects a manager can change live (beyond the quick presets).
const LIVE_SLIDER_FIELDS = ['tempo', 'passRisk', 'defensiveLine', 'pressingHeight', 'teamWidth'] as const;
// Yellow cards accumulated across a season before an automatic one-match ban.
export const SEASON_YELLOW_BAN_STEP = 5;

export interface MatchCard {
    playerId: number | string;
    card: 'yellow' | 'red';
    team: 'home' | 'away';
    secondYellow?: boolean;
}

export interface MatchInjury extends PlayerInjury {
    playerId: number | string;
}

export interface MatchEvent {
    minute: number;
    type: 'goal' | 'chance' | 'red-card' | 'yellow-card' | 'injury' | 'sub' | 'tactic';
    team: 'home' | 'away';
    text: string;
}

const SCORER_WEIGHTS: Readonly<Record<string, number>> = {
    ST: 11, CF: 9, RW: 8, LW: 8, CAM: 6, CM: 4, RM: 4, LM: 4,
    CDM: 2, RB: 2, LB: 2, RWB: 2, LWB: 2, CB: 1, GK: 0
};
const ASSISTER_WEIGHTS: Readonly<Record<string, number>> = {
    CAM: 8, CM: 7, RW: 7, LW: 7, RM: 7, LM: 7, CF: 6, ST: 4,
    RWB: 5, LWB: 5, RB: 4, LB: 4, CDM: 4, CB: 1, GK: 0
};

export interface ElevenSlot {
    player: Player;
    naturalFit: boolean;
    enteredMinute?: number;
    pitch?: FormationSlot | null;
    matchFitness?: number;
    hobbled?: boolean;
    /** Cached per-slot power excluding live fitness factor (invalidated on sub/hobble/formation). */
    _basePower?: number;
    /** Cached per-slot stamina drain multiplier (invalidated on sub/hobble). */
    _staminaDrain?: number;
}

export interface TacticalModifiersResult {
    attack: number;
    defense: number;
    control: number;
    tactics: TacticsConfig;
}

export interface ManagerMatchProfile {
    control?: number;
    talk?: number;
}

export interface MatchTeamInput {
    name: string;
    squad: Player[];
    tactics?: Partial<TacticsConfig>;
    dna?: ClubDna | null;
    academyLevel?: number;
    manager?: ManagerMatchProfile | null;
}

export interface MatchOptions {
    aiSides?: Array<'home' | 'away'>;
    bigMatch?: boolean;
    injuryMultiplier?: number;
    homeInjuryMultiplier?: number;
    awayInjuryMultiplier?: number;
    [key: string]: unknown;
}

export interface LiveSideState {
    name: string;
    dna: ClubDna | null;
    academyLevel: number;
    manager: ManagerMatchProfile | null;
    tactics: TacticsConfig;
    baseTactics: TacticsConfig;
    preset: string;
    talkModifier: number;
    halfTimeTalk: string | null;
    eleven: ElevenSlot[];
    bench: Player[];
    subsUsed: number;
    goals: number;
    shots: number;
    onTarget: number;
    xg: number;
    mods?: TacticalModifiersResult;
    strength?: number;
    /** Cached per-minute fitness drain intensity (invalidated in refreshLiveStrengths). */
    _intensity?: number;
    /** Cached strength multiplier from tactical control and talkModifier. */
    _strMult?: number;
    /** Cached chance creation probability when this side attacks. */
    _chanceProb?: number;
    /** Cached conversion base (0.28 + attack * 0.25). */
    _convBase?: number;
    /** Cached card probability when this side defends. */
    _cardProb?: number;
}

export interface LiveMatchState {
    minute: number;
    finished: boolean;
    options: MatchOptions;
    aiSides: Array<'home' | 'away'>;
    home: LiveSideState;
    away: LiveSideState;
    events: MatchEvent[];
    scorers: Array<number | string>;
    assists: Array<number | string>;
    injuries: MatchInjury[];
    cards: MatchCard[];
    momentum: number[];
    segmentSwing: number;
    participants: Array<{ player: Player; side: 'home' | 'away' }>;
    startingLineups: { home: Array<number | string>; away: Array<number | string> };
    minutes: Record<string | number, number>;
    fitnessById: Record<string | number, number>;
    ball: { x: number; y: number };
}

export interface MatchResult {
    homeGoals: number;
    awayGoals: number;
    scorers: Array<number | string>;
    assists: Array<number | string>;
    injuries: MatchInjury[];
    cards: MatchCard[];
    events: MatchEvent[];
    momentum: number[];
    ratings: Record<string | number, number>;
    minutes: Record<string | number, number>;
    fitness: Record<string | number, number>;
    stats: {
        possession: [number, number];
        shots: [number, number];
        onTarget: [number, number];
        xG: [number, number];
    };
    homeLineup: Array<number | string>;
    awayLineup: Array<number | string>;
    playedPlayers: Array<number | string>;
    homeCleanSheet: boolean;
    awayCleanSheet: boolean;
    result: 'H' | 'A' | 'D';
}

// Suspension rules (GDD): a red card (straight or a second yellow) is a
// one-match ban, and every Nth yellow accumulated across the season triggers a
// further one-match ban. Pure + exported so match completion can apply it.
export function cardSuspension({ redCards = 0, yellowCards = 0, priorSeasonYellows = 0 }: {
    redCards?: number;
    yellowCards?: number;
    priorSeasonYellows?: number;
} = {}): number {
    let ban = redCards > 0 ? 1 : 0;
    const totalYellows = priorSeasonYellows + yellowCards;
    if (Math.floor(totalYellows / SEASON_YELLOW_BAN_STEP) > Math.floor(priorSeasonYellows / SEASON_YELLOW_BAN_STEP)) {
        ban += 1;
    }
    return ban;
}

const INJURY_TYPES: Array<{ type: string; weeks: [number, number] }> = [
    { type: 'Bruised ankle', weeks: [1, 2] },
    { type: 'Hamstring strain', weeks: [2, 4] },
    { type: 'Sprained knee', weeks: [3, 6] },
    { type: 'Groin strain', weeks: [2, 5] },
    { type: 'Broken metatarsal', weeks: [6, 10] },
    { type: 'Torn ACL', weeks: [16, 30] }
];

export function rollInjury(susceptibility = 50, multiplier = 1): PlayerInjury | null {
    if (!chance((0.008 + susceptibility / 4000) * multiplier)) return null;
    const injury = pick(INJURY_TYPES);
    return { type: injury.type, weeksOut: randInt(injury.weeks[0], injury.weeks[1]) };
}

export function dnaTacticalBonus(
    tactics: Partial<TacticsConfig> | null | undefined,
    dna: ClubDna | null | undefined,
    academyLevel = 1
): { formation: boolean; style: boolean; attack: number; control: number } {
    if (!dna) return { formation: false, style: false, attack: 0, control: 0 };
    const strands = activeDnaTypes(dna, academyLevel);
    const formation = ownLookup(FORMATIONS, tactics?.formation || DEFAULT_TACTICS.formation);
    const style = ownLookup(PLAYING_STYLES, tactics?.style || DEFAULT_TACTICS.style);
    const formationFit = Boolean(formation?.dnaFit?.some(type => strands.includes(type)));
    const styleFit = Boolean(style?.requires && strands.includes(style.requires));
    return {
        formation: formationFit,
        style: styleFit,
        attack: styleFit ? 0.025 : 0,
        control: (formationFit ? 0.025 : 0) + (styleFit ? 0.015 : 0)
    };
}

export const MatchEngine = {
    // Picks a starting eleven that respects the formation shape. If `lineupIds`
    // (a manager's manual slot assignment, see logic/lineup.js) is provided,
    // each slot uses that pick when the player is actually available; any slot
    // left empty (unassigned, or the assigned player is injured/suspended/
    // loaned out) is auto-filled by best positional fit, same as with no
    // manual lineup at all.
    getBestEleven(
        squad: Player[] | null | undefined,
        formationId = '4-3-3',
        lineupIds: Array<number | string | null> | null | undefined = null
    ): ElevenSlot[] {
        if (!squad || squad.length === 0) return [];
        const available: Player[] = [];
        for (let i = 0; i < squad.length; i++) {
            const p = squad[i];
            if (!(p.injury && p.injury.weeksOut > 0) && !((p.suspension ?? 0) > 0) && !p.loanedTo) {
                available.push(p);
            }
        }
        let pool = available;
        if (available.length < 11) {
            // Depleted-squad fallback: relax the injury rule before ever fielding a
            // suspended player, since suspension is a hard rule, not a fitness call.
            const notSuspendedOrLoaned: Player[] = [];
            for (let i = 0; i < squad.length; i++) {
                const p = squad[i];
                if (!((p.suspension ?? 0) > 0) && !p.loanedTo) notSuspendedOrLoaned.push(p);
            }
            if (notSuspendedOrLoaned.length >= 11) {
                pool = notSuspendedOrLoaned;
            } else {
                const nonLoaned: Player[] = [];
                for (let i = 0; i < squad.length; i++) {
                    if (!squad[i].loanedTo) nonLoaned.push(squad[i]);
                }
                pool = nonLoaned;
            }
        }
        const slots = getFormationSlots(formationId);
        const slotCount = slots.length;
        let hasManualLineup = false;
        if (Array.isArray(lineupIds) && lineupIds.length === slotCount) {
            for (let i = 0; i < slotCount; i++) {
                if (lineupIds[i] !== null) { hasManualLineup = true; break; }
            }
        }
        // Automatic line-ups rest tired players below ROTATION_FITNESS_FLOOR when enough fit ones remain.
        if (!hasManualLineup) {
            const rested: Player[] = [];
            for (let i = 0; i < pool.length; i++) {
                if ((pool[i].fitness ?? 100) >= ROTATION_FITNESS_FLOOR) rested.push(pool[i]);
            }
            if (rested.length >= (slotCount > 11 ? slotCount : 11)) {
                pool = rested;
            }
        }
        const poolLen = pool.length;
        // Track used player IDs (matching Set semantics in case a squad ever contains duplicate IDs).
        const used = new Set<number | string>();
        const eleven = new Array<ElevenSlot | null>(slotCount);
        if (hasManualLineup && lineupIds) {
            const poolById = new Map<number | string, Player>();
            for (let i = 0; i < poolLen; i++) poolById.set(pool[i].id, pool[i]);
            for (let i = 0; i < slotCount; i++) {
                const targetId = lineupIds[i];
                const assigned = targetId !== null && targetId !== undefined ? poolById.get(targetId) : undefined;
                if (assigned && !used.has(assigned.id)) {
                    used.add(assigned.id);
                    eleven[i] = { player: assigned, naturalFit: assigned.position === slots[i].role };
                } else {
                    eleven[i] = null;
                }
            }
        } else {
            for (let i = 0; i < slotCount; i++) eleven[i] = null;
        }

        for (let index = 0; index < slotCount; index++) {
            if (eleven[index]) continue;
            const role = slots[index].role;
            let bestPlayer: Player | null = null;
            let bestScore = -1;
            let bestSkill = -Infinity;
            for (let pi = 0; pi < poolLen; pi++) {
                const player = pool[pi];
                if (used.has(player.id)) continue;
                const score = positionFitScore(player.position, role);
                if (score > bestScore || (score === bestScore && player.skill > bestSkill)) {
                    bestScore = score;
                    bestSkill = player.skill;
                    bestPlayer = player;
                }
            }
            if (bestPlayer) {
                used.add(bestPlayer.id);
                eleven[index] = { player: bestPlayer, naturalFit: bestPlayer.position === role };
            }
        }

        const filled: ElevenSlot[] = [];
        for (let i = 0; i < slotCount; i++) {
            const entry = eleven[i];
            if (entry) filled.push(entry);
        }
        if (filled.length < 11) {
            const remaining: Player[] = [];
            for (let pi = 0; pi < poolLen; pi++) {
                const player = pool[pi];
                if (!used.has(player.id)) remaining.push(player);
            }
            if (remaining.length > 1) remaining.sort((a, b) => b.skill - a.skill);
            for (let i = 0; i < remaining.length && filled.length < 11; i++) {
                filled.push({ player: remaining[i], naturalFit: false });
            }
        }
        return filled;
    },

    // Averages over 11 slots even when fewer players are on the pitch, so a
    // red card (or a depleted squad) genuinely weakens the team. Uses live
    // match fitness (`slot.matchFitness`) when present, and applies a heavy
    // penalty to a player forced to play on injured (`slot.hobbled`).
    calculateStrength(elevenSlots: ElevenSlot[]): number {
        const len = elevenSlots.length;
        if (len === 0) return 10;
        let total = 0;
        for (let i = 0; i < len; i++) {
            const slot = elevenSlots[i];
            const p = slot.player;
            const versatility = p.personality?.versatility ?? 10;
            const fitPenalty = slot.naturalFit ? 1 : Math.min(0.97, 0.88 + Math.max(0, versatility - 10) * 0.008);
            const formFactor = 0.92 + ((p.form ?? 50) / 100) * 0.16;
            const fitnessValue = slot.matchFitness ?? p.fitness ?? 100;
            const fitnessFactor = 0.85 + (fitnessValue / 100) * 0.15;
            const hobbleFactor = slot.hobbled ? HOBBLED_STRENGTH_FACTOR : 1;
            total += p.skill * fitPenalty * formFactor * fitnessFactor * hobbleFactor;
        }
        return total / (len > 11 ? len : 11);
    },

    /** @param manager the side's manager profile (managerMatchProfile) */
    tacticalModifiers(
        tactics: Partial<TacticsConfig> | null | undefined,
        opponentTactics: Partial<TacticsConfig> | null | undefined,
        dna: ClubDna | null | undefined = null,
        academyLevel = 1,
        manager: ManagerMatchProfile | null = null
    ): TacticalModifiersResult {
        const t: TacticsConfig = { ...DEFAULT_TACTICS, ...(tactics || {}) };
        const style = ownLookup(PLAYING_STYLES, t.style) || PLAYING_STYLES['possession'];
        let attack = style.attack;
        let defense = style.defense;
        let control = style.control;

        // Sliders push risk/reward around the style baseline.
        attack += ((t.tempo - 50) / 100) * 0.1 + ((t.passRisk - 50) / 100) * 0.12;
        defense += ((50 - t.defensiveLine) / 100) * 0.1 - ((t.passRisk - 50) / 100) * 0.06;
        control += ((t.teamWidth - 50) / 100) * 0.05 + ((t.pressingHeight - 50) / 100) * 0.08;
        defense -= ((t.pressingHeight - 50) / 100) * 0.06;

        // Formation counter bonus.
        const formation = ownLookup(FORMATIONS, t.formation) || FORMATIONS['4-3-3'];
        const opponentFormation = (opponentTactics && opponentTactics.formation) || '4-3-3';
        if (formation.counters?.includes(opponentFormation)) {
            attack += 0.08;
            control += 0.06;
        }

        const dnaBonus = dnaTacticalBonus(t, dna, academyLevel);
        attack += dnaBonus.attack;
        control += dnaBonus.control;

        // The manager's tactical knowledge reads the game a little better.
        control += manager?.control || 0;

        // Team talk: a motivating manager lifts more and backfires less.
        const talk = TEAM_TALKS[t.teamTalk] || TEAM_TALKS.calm;
        if (talk.boost) {
            const lift = 1 + (manager?.talk || 0);
            if (talk.backfire && chance(talk.backfire * (2 - lift))) {
                attack -= talk.boost;
            } else {
                attack += talk.boost * lift;
            }
        }

        return { attack, defense, control, tactics: t };
    },

    pickScorer(elevenSlots: ElevenSlot[]): Player | null {
        let total = 0;
        const n = elevenSlots.length;
        for (let i = 0; i < n; i++) {
            const p = elevenSlots[i].player;
            const base = SCORER_WEIGHTS[p.position] ?? 1;
            if (base === 0) continue;
            const ability = (p.attributes?.shooting ?? p.skill ?? 50) / 50;
            const w = Math.round(base * ability);
            total += w > 1 ? w : 1;
        }
        if (total === 0) return null;
        let roll = Math.floor(rand() * total);
        for (let i = 0; i < n; i++) {
            const p = elevenSlots[i].player;
            const base = SCORER_WEIGHTS[p.position] ?? 1;
            if (base === 0) continue;
            const ability = (p.attributes?.shooting ?? p.skill ?? 50) / 50;
            const w = Math.round(base * ability);
            roll -= w > 1 ? w : 1;
            if (roll < 0) return p;
        }
        return elevenSlots[n - 1].player;
    },

    pickAssister(elevenSlots: ElevenSlot[], scorerId: number | string): Player | null {
        const n = elevenSlots.length;
        let hasCandidate = false;
        for (let i = 0; i < n; i++) {
            if (elevenSlots[i].player.id !== scorerId) {
                hasCandidate = true;
                break;
            }
        }
        if (!hasCandidate || chance(0.2)) return null; // some goals are unassisted
        let total = 0;
        for (let i = 0; i < n; i++) {
            const p = elevenSlots[i].player;
            if (p.id === scorerId) continue;
            const base = ASSISTER_WEIGHTS[p.position] ?? 1;
            if (base === 0) continue;
            const ability = ((p.attributes?.passing ?? p.skill ?? 50) + (p.attributes?.crossing ?? p.skill ?? 50)) / 100;
            const w = Math.round(base * ability);
            total += w > 1 ? w : 1;
        }
        if (total === 0) return null;
        let roll = Math.floor(rand() * total);
        for (let i = 0; i < n; i++) {
            const p = elevenSlots[i].player;
            if (p.id === scorerId) continue;
            const base = ASSISTER_WEIGHTS[p.position] ?? 1;
            if (base === 0) continue;
            const ability = ((p.attributes?.passing ?? p.skill ?? 50) + (p.attributes?.crossing ?? p.skill ?? 50)) / 100;
            const w = Math.round(base * ability);
            roll -= w > 1 ? w : 1;
            if (roll < 0) return p;
        }
        return null;
    },

    // ---------- Live match engine ----------
    // A match is a mutable state object advanced minute by minute, so the UI
    // can pause it, make substitutions, and change tactics mid-game. The old
    // one-shot simulate() below is now a thin wrapper over these functions.

    createLive(homeTeam: MatchTeamInput, awayTeam: MatchTeamInput, options: MatchOptions = {}): LiveMatchState {
        const homeTactics: Partial<TacticsConfig> = homeTeam.tactics ? { ...homeTeam.tactics } : { ...(homeTeam.dna || {}) };
        const awayTactics: Partial<TacticsConfig> = awayTeam.tactics ? { ...awayTeam.tactics } : { ...(awayTeam.dna || {}) };
        // Back-compat: old dna.attackingStyle maps onto tempo.
        if (homeTeam.dna?.attackingStyle && !homeTeam.tactics) homeTactics.tempo = homeTeam.dna.attackingStyle;
        if (awayTeam.dna?.attackingStyle && !awayTeam.tactics) awayTactics.tempo = awayTeam.dna.attackingStyle;

        const buildSide = (team: MatchTeamInput, tactics: Partial<TacticsConfig>): LiveSideState => {
            const formation = tactics.formation || DEFAULT_TACTICS.formation;
            const layout = getFormationSlots(formation);
            const rawEleven = this.getBestEleven(team.squad, formation, tactics.lineup);
            const elevenLen = rawEleven.length;
            const eleven = new Array<ElevenSlot>(elevenLen);
            for (let i = 0; i < elevenLen; i++) {
                const slot = rawEleven[i];
                eleven[i] = {
                    player: slot.player,
                    naturalFit: slot.naturalFit,
                    enteredMinute: 0,
                    pitch: layout[i] || null,
                    matchFitness: slot.player.fitness ?? 100,
                    hobbled: false
                };
            }
            const squad = team.squad || [];
            const bench: Player[] = [];
            for (let i = 0; i < squad.length; i++) {
                const p = squad[i];
                if ((p.injury && p.injury.weeksOut > 0) || (p.suspension ?? 0) > 0 || p.loanedTo) continue;
                const pid = p.id;
                let onPitch = false;
                for (let j = 0; j < elevenLen; j++) {
                    if (eleven[j].player.id === pid) { onPitch = true; break; }
                }
                if (!onPitch) bench.push(p);
            }
            if (bench.length > 1) bench.sort((a, b) => b.skill - a.skill);
            if (bench.length > 9) bench.length = 9;
            const merged: TacticsConfig = { ...DEFAULT_TACTICS, ...tactics };
            return {
                name: team.name,
                dna: team.dna || null,
                academyLevel: team.academyLevel || 1,
                manager: team.manager || null,
                tactics: merged,
                baseTactics: { ...merged },
                preset: 'balanced',
                talkModifier: 0,
                halfTimeTalk: null,
                eleven,
                bench,
                subsUsed: 0,
                goals: 0, shots: 0, onTarget: 0, xg: 0
            };
        };

        const home = buildSide(homeTeam, homeTactics);
        const away = buildSide(awayTeam, awayTactics);
        const hEleven = home.eleven;
        const aEleven = away.eleven;
        const participants: Array<{ player: Player; side: 'home' | 'away' }> = new Array(hEleven.length + aEleven.length);
        const homeLineup: Array<number | string> = new Array(hEleven.length);
        const awayLineup: Array<number | string> = new Array(aEleven.length);
        for (let i = 0; i < hEleven.length; i++) {
            const p = hEleven[i].player;
            participants[i] = { player: p, side: 'home' };
            homeLineup[i] = p.id;
        }
        const hLen = hEleven.length;
        for (let i = 0; i < aEleven.length; i++) {
            const p = aEleven[i].player;
            participants[hLen + i] = { player: p, side: 'away' };
            awayLineup[i] = p.id;
        }
        const state: LiveMatchState = {
            minute: 0,
            finished: false,
            options,
            aiSides: options.aiSides || [],
            home,
            away,
            events: [], scorers: [], assists: [], injuries: [], cards: [],
            momentum: [], segmentSwing: 0,
            participants,
            startingLineups: { home: homeLineup, away: awayLineup },
            // Per-player accumulated minutes and last-known match fitness. These
            // persist after a player leaves the pitch so the final result can
            // report minutes and fatigue for everyone who featured.
            minutes: {},
            fitnessById: {},
            ball: { x: 50, y: 50 }
        };
        this.refreshLiveStrengths(state);
        return state;
    },

    refreshLiveStrengths(state: LiveMatchState): void {
        // Team talks only apply at kickoff; mid-match recomputes use a calm baseline
        // so repeated tactic changes can't fish for a fresh motivation roll.
        const effective = (t: TacticsConfig): TacticsConfig => (state.minute > 0 ? { ...t, teamTalk: 'calm' } : t);
        state.home.mods = this.tacticalModifiers(effective(state.home.tactics), state.away.tactics, state.home.dna, state.home.academyLevel, state.home.manager);
        state.away.mods = this.tacticalModifiers(effective(state.away.tactics), state.home.tactics, state.away.dna, state.away.academyLevel, state.away.manager);
        const cacheSide = (side: LiveSideState) => {
            const t = side.tactics;
            const style = ownLookup(PLAYING_STYLES, t.style);
            const tempoFactor = 1 + ((t.tempo ?? 50) - 50) / 100 * 0.6;
            const pressFactor = 1 + ((t.pressingHeight ?? 50) - 50) / 100 * 0.6;
            const styleFactor = style?.fatigue ?? 1;
            side._intensity = BASE_FITNESS_DRAIN * (tempoFactor > 0.3 ? tempoFactor : 0.3) * (pressFactor > 0.3 ? pressFactor : 0.3) * styleFactor;
            side._strMult = (1 + side.mods!.control * 0.3) * (1 + (side.talkModifier || 0));
            const eleven = side.eleven;
            for (let i = 0; i < eleven.length; i++) {
                const slot = eleven[i];
                const p = slot.player;
                const versatility = p.personality?.versatility ?? 10;
                const fitPenalty = slot.naturalFit ? 1 : Math.min(0.97, 0.88 + Math.max(0, versatility - 10) * 0.008);
                const formFactor = 0.92 + ((p.form ?? 50) / 100) * 0.16;
                const hobbleFactor = slot.hobbled ? HOBBLED_STRENGTH_FACTOR : 1;
                slot._basePower = p.skill * fitPenalty * formFactor * hobbleFactor;
                const stamina = p.attributes?.stamina ?? 50;
                const staminaFactor = 1 - ((stamina - 50) / 50) * 0.4;
                slot._staminaDrain = (staminaFactor > 0.4 ? staminaFactor : 0.4) * (slot.hobbled ? 1.8 : 1);
            }
        };
        cacheSide(state.home);
        cacheSide(state.away);
        const homeMods = state.home.mods!;
        const awayMods = state.away.mods!;
        state.home._chanceProb = 0.055 * (1 + homeMods.attack) * (1 - awayMods.defense * 0.5);
        state.away._chanceProb = 0.055 * (1 + awayMods.attack) * (1 - homeMods.defense * 0.5);
        state.home._convBase = 0.28 + homeMods.attack * 0.25;
        state.away._convBase = 0.28 + awayMods.attack * 0.25;
        state.home._cardProb = 0.006 + (homeMods.tactics.pressingHeight - 50) / 12000;
        state.away._cardProb = 0.006 + (awayMods.tactics.pressingHeight - 50) / 12000;
        state.home.strength = this.calculateStrength(state.home.eleven) * state.home._strMult! + 2; // home advantage
        state.away.strength = this.calculateStrength(state.away.eleven) * state.away._strMult!;
    },

    _refreshStrengthsFromCache(state: LiveMatchState): void {
        const homeEleven = state.home.eleven;
        const homeLen = homeEleven.length;
        const homeMult = state.home._strMult ?? ((1 + state.home.mods!.control * 0.3) * (1 + (state.home.talkModifier || 0)));
        if (homeLen === 0) {
            state.home.strength = 10 * homeMult + 2;
        } else {
            let total = 0;
            for (let i = 0; i < homeLen; i++) {
                const slot = homeEleven[i];
                const f = slot.matchFitness ?? slot.player.fitness ?? 100;
                total += slot._basePower! * (0.85 + f * 0.0015);
            }
            state.home.strength = (total / (homeLen > 11 ? homeLen : 11)) * homeMult + 2;
        }
        const awayEleven = state.away.eleven;
        const awayLen = awayEleven.length;
        const awayMult = state.away._strMult ?? ((1 + state.away.mods!.control * 0.3) * (1 + (state.away.talkModifier || 0)));
        if (awayLen === 0) {
            state.away.strength = 10 * awayMult;
        } else {
            let total = 0;
            for (let i = 0; i < awayLen; i++) {
                const slot = awayEleven[i];
                const f = slot.matchFitness ?? slot.player.fitness ?? 100;
                total += slot._basePower! * (0.85 + f * 0.0015);
            }
            state.away.strength = (total / (awayLen > 11 ? awayLen : 11)) * awayMult;
        }
    },

    stepLive(state: LiveMatchState, minutes = 1): LiveMatchState {
        const aiSides = state.aiSides;
        const hasAi = aiSides.length > 0;
        const home = state.home;
        const away = state.away;
        for (let i = 0; i < minutes && !state.finished; i++) {
            state.minute++;
            if (hasAi) {
                for (let ai = 0; ai < aiSides.length; ai++) this.aiManage(state, aiSides[ai]);
            }
            this.simulateLiveMinute(state);
            if (state.minute === 1 || home._intensity === undefined || away._intensity === undefined) {
                this.drainFitness(state);
                this.refreshLiveStrengths(state);
            } else {
                // Fused drainFitness + strength recompute in one pass per side.
                const hEleven = home.eleven;
                const hLen = hEleven.length;
                const hInt = home._intensity;
                if (hLen === 0) {
                    home.strength = 10 * home._strMult! + 2;
                } else {
                    let total = 0;
                    for (let j = 0; j < hLen; j++) {
                        const slot = hEleven[j];
                        const next = (slot.matchFitness ?? 100) - hInt * slot._staminaDrain!;
                        const f = next > 0 ? next : 0;
                        slot.matchFitness = f;
                        total += slot._basePower! * (0.85 + f * 0.0015);
                    }
                    home.strength = (total / (hLen > 11 ? hLen : 11)) * home._strMult! + 2;
                }
                const aEleven = away.eleven;
                const aLen = aEleven.length;
                const aInt = away._intensity;
                if (aLen === 0) {
                    away.strength = 10 * away._strMult!;
                } else {
                    let total = 0;
                    for (let j = 0; j < aLen; j++) {
                        const slot = aEleven[j];
                        const next = (slot.matchFitness ?? 100) - aInt * slot._staminaDrain!;
                        const f = next > 0 ? next : 0;
                        slot.matchFitness = f;
                        total += slot._basePower! * (0.85 + f * 0.0015);
                    }
                    away.strength = (total / (aLen > 11 ? aLen : 11)) * away._strMult!;
                }
            }
            if (state.minute % 15 === 0) {
                state.momentum.push(Math.max(-1, Math.min(1, state.segmentSwing)));
                state.segmentSwing = 0;
            }
            if (state.minute >= 90) state.finished = true;
        }
        // Sync fitnessById for on-pitch players once per stepLive call
        // (subbed/sent-off players are already synced via recordMinutes).
        const fitnessById = state.fitnessById;
        for (let j = 0; j < home.eleven.length; j++) {
            const slot = home.eleven[j];
            if (slot.matchFitness !== undefined) fitnessById[slot.player.id] = slot.matchFitness;
        }
        for (let j = 0; j < away.eleven.length; j++) {
            const slot = away.eleven[j];
            if (slot.matchFitness !== undefined) fitnessById[slot.player.id] = slot.matchFitness;
        }
        return state;
    },

    // Fitness drain for every on-pitch player this minute, from minutes played
    // (one minute), tempo, pressing height, the playing style's fatigue factor
    // (e.g. gegenpressing), whether the player is hobbled by injury, and his own
    // stamina. Higher stamina players tire more slowly. Deterministic (no RNG).
    drainFitness(state: LiveMatchState): void {
        const fitnessById = state.fitnessById;
        for (let si = 0; si < 2; si++) {
            const side = si === 0 ? state.home : state.away;
            const t = side.tactics;
            const style = ownLookup(PLAYING_STYLES, t.style);
            const tempoFactor = 1 + ((t.tempo ?? 50) - 50) / 100 * 0.6;
            const pressFactor = 1 + ((t.pressingHeight ?? 50) - 50) / 100 * 0.6;
            const styleFactor = style?.fatigue ?? 1;
            const intensity = BASE_FITNESS_DRAIN * (tempoFactor > 0.3 ? tempoFactor : 0.3) * (pressFactor > 0.3 ? pressFactor : 0.3) * styleFactor;
            const eleven = side.eleven;
            for (let i = 0; i < eleven.length; i++) {
                const slot = eleven[i];
                let drain = slot._staminaDrain;
                if (drain === undefined) {
                    const stamina = slot.player.attributes?.stamina ?? 50;
                    const staminaFactor = 1 - ((stamina - 50) / 50) * 0.4;
                    drain = (staminaFactor > 0.4 ? staminaFactor : 0.4) * (slot.hobbled ? 1.8 : 1);
                }
                const next = (slot.matchFitness ?? 100) - intensity * drain;
                slot.matchFitness = next > 0 ? next : 0;
                fitnessById[slot.player.id] = slot.matchFitness;
            }
        }
    },

    simulateLiveMinute(state: LiveMatchState): void {
        const { home, away } = state;
        const minute = state.minute;
        const homeStrength = home.strength ?? 10;
        const awayStrength = away.strength ?? 10;
        const homeShare = homeStrength / (homeStrength + awayStrength);
        const isHomeAttack = rand() < homeShare;
        const atk = isHomeAttack ? home : away;
        const def = isHomeAttack ? away : home;
        const atkKey: 'home' | 'away' = isHomeAttack ? 'home' : 'away';
        const defKey: 'home' | 'away' = isHomeAttack ? 'away' : 'home';
        const atkMods = atk.mods!;
        const defMods = def.mods!;
        const atkStrength = atk.strength ?? 10;

        // Ball drifts into the attacking half (home attacks right, x > 50).
        const ball = state.ball;
        ball.x = isHomeAttack ? randInt(52, 90) : randInt(10, 48);
        ball.y = randInt(12, 88);

        // Chance creation
        const chanceProb = atk._chanceProb ?? (0.055 * (1 + atkMods.attack) * (1 - defMods.defense * 0.5));
        if (chance(chanceProb)) {
            const shotXg = 0.05 + rand() * 0.35;
            atk.shots++;
            atk.xg += shotXg;
            state.segmentSwing += isHomeAttack ? 0.2 : -0.2;
            ball.x = isHomeAttack ? randInt(78, 95) : randInt(5, 22);
            ball.y = randInt(30, 70);

            const conversion = (atkStrength / 100) * (atk._convBase ?? (0.28 + atkMods.attack * 0.25));
            if (chance(conversion)) {
                const scorer = this.pickScorer(atk.eleven);
                const assister = scorer ? this.pickAssister(atk.eleven, scorer.id) : null;
                atk.goals++;
                atk.onTarget++;
                if (scorer) state.scorers.push(scorer.id);
                if (assister) state.assists.push(assister.id);
                state.events.push({
                    minute,
                    type: 'goal',
                    team: atkKey,
                    text: `GOAL! ${scorer ? scorer.name : 'Unknown'} scores${assister ? ` (assist: ${assister.name})` : ''}`
                });
                state.segmentSwing += isHomeAttack ? 0.6 : -0.6;
                ball.x = isHomeAttack ? 97 : 3;
                ball.y = 50;
            } else if (chance(0.45)) {
                atk.onTarget++;
                if (shotXg > 0.3) {
                    const shooter = this.pickScorer(atk.eleven);
                    state.events.push({
                        minute,
                        type: 'chance',
                        team: atkKey,
                        text: `Big chance! ${shooter ? shooter.name : 'The attack'} forces a save`
                    });
                }
            }
        }

        // Cards - pressing and low discipline increase risk. A second yellow to
        // the same player becomes a red (sent off), just like a straight red.
        const cardProb = def._cardProb ?? (0.006 + (defMods.tactics.pressingHeight - 50) / 12000);
        if (def.eleven.length > 0 && chance(cardProb)) {
            const slot = pick(def.eleven);
            const p = slot.player;
            const discipline = p.personality?.discipline ?? 10;
            const isStraightRed = chance(0.06 + Math.max(0, 10 - discipline) / 200);
            if (isStraightRed) {
                state.cards.push({ playerId: p.id, card: 'red', team: defKey });
                state.events.push({ minute, type: 'red-card', team: defKey, text: `RED CARD for ${p.name}` });
                this.sendOff(state, defKey, slot);
            } else {
                const cards = state.cards;
                cards.push({ playerId: p.id, card: 'yellow', team: defKey });
                let yellowsForPlayer = 0;
                for (let ci = 0; ci < cards.length; ci++) {
                    if (cards[ci].playerId === p.id && cards[ci].card === 'yellow') yellowsForPlayer++;
                }
                if (yellowsForPlayer >= 2) {
                    // Second bookable offence: yellow shown, then a red.
                    cards.push({ playerId: p.id, card: 'red', team: defKey, secondYellow: true });
                    state.events.push({ minute, type: 'red-card', team: defKey, text: `Second yellow! ${p.name} is sent off` });
                    this.sendOff(state, defKey, slot);
                } else {
                    state.events.push({ minute, type: 'yellow-card', team: defKey, text: `Yellow card for ${p.name}` });
                }
            }
        }

        // Injuries - an injured player is subbed off when a substitution is left.
        if (minute % 9 === 0) {
            const sideKey: 'home' | 'away' = chance(0.5) ? 'home' : 'away';
            const side = sideKey === 'home' ? home : away;
            if (side.eleven.length > 0) {
                const slot = pick(side.eleven);
                const optMult = sideKey === 'home' ? state.options.homeInjuryMultiplier : state.options.awayInjuryMultiplier;
                const sideMultiplier = optMult ?? state.options.injuryMultiplier ?? 1;
                const privateLifeRisk = (slot.player.injuryRiskWeeks ?? 0) > 0 ? 1.75 : 1;
                const tired = 1 + Math.max(0, FATIGUE_INJURY_THRESHOLD - (slot.matchFitness ?? 100)) / FATIGUE_INJURY_SCALE;
                const injury = rollInjury(slot.player.hidden?.injurySusceptibility ?? 50, sideMultiplier * privateLifeRisk * tired * 0.6);
                if (injury) {
                    let alreadyInjured = false;
                    const injList = state.injuries;
                    for (let ii = 0; ii < injList.length; ii++) {
                        if (injList[ii].playerId === slot.player.id) { alreadyInjured = true; break; }
                    }
                    if (!alreadyInjured) {
                        injList.push({ playerId: slot.player.id, ...injury });
                        state.events.push({
                            minute,
                            type: 'injury',
                            team: sideKey,
                            text: `${slot.player.name} is injured (${injury.type}, ~${injury.weeksOut}w)`
                        });
                        this.forceInjurySub(state, sideKey, slot);
                    }
                }
            }
        }
    },

    // Accumulate the minutes a player has been on the pitch, up to now.
    recordMinutes(state: LiveMatchState, slot: ElevenSlot): void {
        const played = Math.max(0, state.minute - (slot.enteredMinute || 0));
        state.minutes[slot.player.id] = (state.minutes[slot.player.id] || 0) + played;
        state.fitnessById[slot.player.id] = slot.matchFitness ?? slot.player.fitness ?? 100;
    },

    // Remove a player from the pitch (red card / second yellow), banking his
    // minutes and fitness. The side plays on a man down.
    sendOff(state: LiveMatchState, sideKey: 'home' | 'away', slot: ElevenSlot): void {
        const side = state[sideKey];
        const index = side.eleven.indexOf(slot);
        if (index === -1) return;
        this.recordMinutes(state, slot);
        side.eleven.splice(index, 1);
        this.refreshLiveStrengths(state);
    },

    // An injured player is substituted when a substitution is available;
    // otherwise he stays on but hobbled - a substantial, visible strength
    // penalty (see calculateStrength) rather than pretending he is unaffected.
    forceInjurySub(state: LiveMatchState, sideKey: 'home' | 'away', injuredSlot: ElevenSlot): void {
        const side = state[sideKey];
        if (side.subsUsed < MAX_SUBS && side.bench.length > 0) {
            const replacement = side.bench
                .map(p => ({ player: p, score: positionFitScore(p.position, injuredSlot.player.position) }))
                .sort((a, b) => b.score - a.score || b.player.skill - a.player.skill)[0];
            this.substituteLive(state, sideKey, injuredSlot.player.id, replacement.player.id, { forced: true });
            return;
        }
        // No sub available: play on injured.
        if (!injuredSlot.hobbled) {
            injuredSlot.hobbled = true;
            state.events.push({
                minute: state.minute,
                type: 'injury',
                team: sideKey,
                text: `${injuredSlot.player.name} plays on injured - no substitutions left and clearly hampered`
            });
            this.refreshLiveStrengths(state);
        }
    },

    substituteLive(
        state: LiveMatchState,
        sideKey: 'home' | 'away',
        outId: number | string,
        inId: number | string,
        { forced = false }: { forced?: boolean } = {}
    ): { ok: boolean; message?: string } {
        const side = state[sideKey];
        if (state.finished) return { ok: false, message: 'The match is over.' };
        if (side.subsUsed >= MAX_SUBS) return { ok: false, message: 'No substitutions left.' };
        const outIndex = side.eleven.findIndex(s => s.player.id === outId);
        const inIndex = side.bench.findIndex(p => p.id === inId);
        if (outIndex === -1 || inIndex === -1) return { ok: false, message: 'Invalid substitution.' };
        const outSlot = side.eleven[outIndex];
        const inPlayer = side.bench[inIndex];
        this.recordMinutes(state, outSlot);
        const newSlot: ElevenSlot = {
            player: inPlayer,
            naturalFit: positionFitScore(inPlayer.position, outSlot.player.position) >= 2,
            enteredMinute: state.minute,
            pitch: outSlot.pitch,
            matchFitness: inPlayer.fitness ?? 100,
            hobbled: false
        };
        side.eleven[outIndex] = newSlot;
        side.bench.splice(inIndex, 1);
        side.subsUsed++;
        state.participants.push({ player: inPlayer, side: sideKey });
        state.fitnessById[inPlayer.id] = inPlayer.fitness ?? 100;
        state.events.push({
            minute: state.minute,
            type: 'sub',
            team: sideKey,
            text: `${forced ? 'Forced substitution' : 'Substitution'}: ${inPlayer.name} on for ${outSlot.player.name}`
        });
        if (state.minute > 1 && state.home.mods && state.away.mods && state.home._strMult !== undefined && state.away._strMult !== undefined) {
            const versatility = inPlayer.personality?.versatility ?? 10;
            const fitPenalty = newSlot.naturalFit ? 1 : Math.min(0.97, 0.88 + Math.max(0, versatility - 10) * 0.008);
            const formFactor = 0.92 + ((inPlayer.form ?? 50) / 100) * 0.16;
            newSlot._basePower = inPlayer.skill * fitPenalty * formFactor;
            const stamina = inPlayer.attributes?.stamina ?? 50;
            const staminaFactor = 1 - ((stamina - 50) / 50) * 0.4;
            newSlot._staminaDrain = staminaFactor > 0.4 ? staminaFactor : 0.4;
            this._refreshStrengthsFromCache(state);
        } else {
            this.refreshLiveStrengths(state);
        }
        return { ok: true };
    },

    applyPresetLive(state: LiveMatchState, sideKey: 'home' | 'away', presetId: string): { ok: boolean } {
        const preset = MATCH_PRESETS[presetId];
        if (!preset || state.finished) return { ok: false };
        const side = state[sideKey];
        side.tactics = {
            ...side.tactics,
            tempo: clampSlider(side.baseTactics.tempo + preset.tempo),
            passRisk: clampSlider(side.baseTactics.passRisk + preset.passRisk),
            defensiveLine: clampSlider(side.baseTactics.defensiveLine + preset.defensiveLine),
            pressingHeight: clampSlider(side.baseTactics.pressingHeight + preset.pressingHeight)
        };
        side.preset = presetId;
        if (state.minute > 0) {
            state.events.push({ minute: state.minute, type: 'tactic', team: sideKey, text: `${side.name} switch to ${preset.name}` });
        }
        this.refreshLiveStrengths(state);
        return { ok: true };
    },

    // Direct tactical control mid-match, beyond the quick presets: playing style
    // and the tempo/pressing/defensive-line/team-width/pass-risk sliders.
    setLiveTactic(state: LiveMatchState, sideKey: 'home' | 'away', field: string, value: string | number): { ok: boolean; message?: string } {
        if (state.finished) return { ok: false, message: 'The match is over.' };
        const side = state[sideKey];
        if (field === 'style') {
            const styleVal = String(value);
            if (!ownLookup(PLAYING_STYLES, styleVal)) return { ok: false, message: 'Unknown playing style.' };
            side.tactics = { ...side.tactics, style: styleVal };
            side.baseTactics = { ...side.baseTactics, style: styleVal };
        } else if ((LIVE_SLIDER_FIELDS as readonly string[]).includes(field)) {
            const clamped = clampSlider(Number(value));
            side.tactics = { ...side.tactics, [field]: clamped };
            // Rebase so later presets layer on top of the manual value.
            side.baseTactics = { ...side.baseTactics, [field]: clamped };
        } else {
            return { ok: false, message: 'Unknown tactical control.' };
        }
        side.preset = 'custom';
        if (state.minute > 0) {
            state.events.push({ minute: state.minute, type: 'tactic', team: sideKey, text: `${side.name} adjust ${field}` });
        }
        this.refreshLiveStrengths(state);
        return { ok: true };
    },

    // Change formation mid-match, remapping the players currently on the pitch
    // into the new shape by best positional fit - never duplicating or dropping
    // anyone. Carries each player's minutes, fitness, and injury state across.
    setLiveFormation(state: LiveMatchState, sideKey: 'home' | 'away', formationId: string): { ok: boolean; message?: string } {
        if (state.finished) return { ok: false, message: 'The match is over.' };
        if (!FORMATION_LAYOUTS[formationId]) return { ok: false, message: 'Unknown formation.' };
        const side = state[sideKey];
        const slots = getFormationSlots(formationId);
        const available = [...side.eleven];
        const newEleven: ElevenSlot[] = [];
        slots.forEach(slot => {
            if (available.length === 0) return;
            let bestIndex = 0;
            let bestScore = -Infinity;
            available.forEach((entry, i) => {
                const score = positionFitScore(entry.player.position, slot.role) * 100 + entry.player.skill;
                if (score > bestScore) { bestScore = score; bestIndex = i; }
            });
            const [entry] = available.splice(bestIndex, 1);
            newEleven.push({
                ...entry,
                naturalFit: entry.player.position === slot.role,
                pitch: slot
            });
        });
        // Any leftover players (fewer slots than players should never happen, but
        // guard anyway) keep their place so nobody is silently dropped.
        available.forEach(entry => newEleven.push(entry));
        side.eleven = newEleven;
        side.tactics = { ...side.tactics, formation: formationId };
        side.baseTactics = { ...side.baseTactics, formation: formationId };
        if (state.minute > 0) {
            state.events.push({ minute: state.minute, type: 'tactic', team: sideKey, text: `${side.name} switch to ${formationId}` });
        }
        this.refreshLiveStrengths(state);
        return { ok: true };
    },

    // Half-time team talk. Each player reacts by temperament (composure +
    // professionalism): steady heads respond to a rousing/demanding talk, while
    // hot-heads can down tools when leaned on too hard. Nets to a side-wide
    // strength modifier. Deterministic under setSeed.
    applyHalfTimeTalk(state: LiveMatchState, sideKey: 'home' | 'away', talkId: string): {
        ok: boolean;
        message?: string;
        talkModifier?: number;
        backfires?: number;
    } {
        if (state.finished) return { ok: false, message: 'The match is over.' };
        if (state.minute < 44 || state.minute > 46) return { ok: false, message: 'Team talks are given at half-time.' };
        const talk = TEAM_TALKS[talkId];
        if (!talk) return { ok: false, message: 'Unknown team talk.' };
        const side = state[sideKey];
        if (side.eleven.length === 0) return { ok: false, message: 'No players on the pitch.' };

        let sum = 0;
        let backfires = 0;
        side.eleven.forEach(slot => {
            const composure = slot.player.personality?.composure ?? 10;
            const professionalism = slot.player.personality?.professionalism ?? 10;
            const temperament = (composure + professionalism) / 2; // ~1..20, mid ~10
            const factor = (temperament - 10) / 10; // ~ -0.9 .. +1.0
            if (!talk.boost) {
                // Calm & composed: a small steadying effect, larger for cool heads.
                sum += 0.006 * Math.max(0, factor);
                return;
            }
            const backfireChance = (talk.backfire || 0) * Math.max(0, 1 - factor);
            if (chance(backfireChance)) {
                backfires++;
                sum += -talk.boost * (0.6 + Math.max(0, -factor));
            } else {
                sum += talk.boost * (1 + factor);
            }
        });
        side.talkModifier = sum / side.eleven.length;
        side.halfTimeTalk = talkId;
        const reaction = side.talkModifier > 0.02 ? 'The players respond' : side.talkModifier < -0.02 ? 'It falls flat in the dressing room' : 'A measured response';
        state.events.push({ minute: state.minute, type: 'tactic', team: sideKey, text: `${side.name} half-time talk: ${talk.name} - ${reaction}` });
        this.refreshLiveStrengths(state);
        return { ok: true, talkModifier: side.talkModifier, backfires };
    },

    // Simple opponent brain: react to the scoreline and freshen tired legs.
    aiManage(state: LiveMatchState, sideKey: 'home' | 'away'): void {
        const min = state.minute;
        if (min !== 60 && min !== 68 && min !== 75 && min !== 76 && min !== 78 && min !== 84) return;
        const side = state[sideKey];
        const other = state[sideKey === 'home' ? 'away' : 'home'];
        const diff = side.goals - other.goals;

        if (min === 60 && diff < 0 && side.preset !== 'chase-goal') this.applyPresetLive(state, sideKey, 'chase-goal');
        if (min === 78 && diff < 0 && side.preset !== 'all-out-attack') this.applyPresetLive(state, sideKey, 'all-out-attack');
        if (min === 75 && diff > 0 && side.preset !== 'protect-lead') this.applyPresetLive(state, sideKey, 'protect-lead');

        if ((min === 60 || min === 68 || min === 76 || min === 84) && side.subsUsed < MAX_SUBS && side.bench.length > 0) {
            const eleven = side.eleven;
            let tired: ElevenSlot | null = null;
            let tiredFit = 60;
            let weakest: ElevenSlot | null = null;
            for (let i = 0; i < eleven.length; i++) {
                const s = eleven[i];
                if (s.player.position === 'GK' || s.enteredMinute !== 0) continue;
                const fit = s.matchFitness ?? 100;
                if (fit < tiredFit) {
                    tiredFit = fit;
                    tired = s;
                }
                if (!weakest || s.player.skill < weakest.player.skill) {
                    weakest = s;
                }
            }
            if (!weakest) return;
            const target = tired || weakest;
            const bench = side.bench;
            let bestPlayer: Player | null = null;
            let bestScore = -Infinity;
            const targetPos = target.player.position;
            for (let i = 0; i < bench.length; i++) {
                const p = bench[i];
                const score = positionFitScore(p.position, targetPos);
                if (!bestPlayer || score > bestScore || (score === bestScore && p.skill > bestPlayer.skill)) {
                    bestPlayer = p;
                    bestScore = score;
                }
            }
            const tolerance = tired ? 10 : 4;
            if (bestPlayer && bestPlayer.skill >= target.player.skill - tolerance) {
                this.substituteLive(state, sideKey, target.player.id, bestPlayer.id);
            }
        }
    },

    finalizeLive(state: LiveMatchState): MatchResult {
        const { home, away } = state;
        const homeWin = home.goals > away.goals;
        const awayWin = away.goals > home.goals;

        // Per-player match ratings (6.0 base, goals/assists/results move it).
        const scorers = state.scorers;
        let scorerCounts: Map<number | string, number> | null = null;
        if (scorers.length > 0) {
            scorerCounts = new Map();
            for (let i = 0; i < scorers.length; i++) {
                const id = scorers[i];
                scorerCounts.set(id, (scorerCounts.get(id) || 0) + 1);
            }
        }
        const assists = state.assists;
        let assistCounts: Map<number | string, number> | null = null;
        if (assists.length > 0) {
            assistCounts = new Map();
            for (let i = 0; i < assists.length; i++) {
                const id = assists[i];
                assistCounts.set(id, (assistCounts.get(id) || 0) + 1);
            }
        }
        const cards = state.cards;
        let redCards: Set<number | string> | null = null;
        for (let i = 0; i < cards.length; i++) {
            if (cards[i].card === 'red') {
                if (!redCards) redCards = new Set();
                redCards.add(cards[i].playerId);
            }
        }
        const ratings: Record<string | number, number> = {};
        const bigMatch = Boolean(state.options.bigMatch);
        const participants = state.participants;
        const pLen = participants.length;
        const playedPlayers: Array<number | string> = new Array(pLen);
        for (let i = 0; i < pLen; i++) {
            const { player: p, side } = participants[i];
            const id = p.id;
            playedPlayers[i] = id;
            const isHome = side === 'home';
            const consistency = p.personality?.consistency ?? 10;
            const rawVar = (consistency - 10) / 25;
            const varianceFactor = 1 - (rawVar < -0.4 ? -0.4 : rawVar > 0.4 ? 0.4 : rawVar);
            let rating = 6 + (rand() - 0.4) * varianceFactor;
            if (scorerCounts) {
                const g = scorerCounts.get(id);
                if (g) rating += g * 0.9;
            }
            if (assistCounts) {
                const a = assistCounts.get(id);
                if (a) rating += a * 0.5;
            }
            if ((isHome && homeWin) || (!isHome && awayWin)) rating += 0.4;
            if (redCards && redCards.has(id)) rating -= 1.5;
            if (bigMatch) rating += ((p.hidden?.bigMatchMentality ?? 50) - 50) / 60;
            const rounded = Math.round(rating * 10) / 10;
            ratings[id] = rounded < 3 ? 3 : rounded > 10 ? 10 : rounded;
        }

        const homeStrength = home.strength ?? 10;
        const awayStrength = away.strength ?? 10;
        const homeShare = homeStrength / (homeStrength + awayStrength);
        const possessionHome = Math.round(50 + ((home.mods?.control ?? 0) - (away.mods?.control ?? 0)) * 30 + (homeShare - 0.5) * 40);
        const possClamped = possessionHome < 25 ? 25 : possessionHome > 75 ? 75 : possessionHome;

        // Bank minutes and end-of-match fitness for players still on the pitch,
        // without mutating live state (finalize stays safe to call again).
        const minutes: Record<string | number, number> = { ...state.minutes };
        const fitness: Record<string | number, number> = {};
        const prevFitness = state.fitnessById;
        for (const id in prevFitness) fitness[id] = Math.round(prevFitness[id]);
        const curMin = state.minute;
        const hEleven = home.eleven;
        for (let i = 0; i < hEleven.length; i++) {
            const slot = hEleven[i];
            const id = slot.player.id;
            const played = curMin - (slot.enteredMinute || 0);
            minutes[id] = (minutes[id] || 0) + (played > 0 ? played : 0);
            fitness[id] = Math.round(slot.matchFitness ?? slot.player.fitness ?? 100);
        }
        const aEleven = away.eleven;
        for (let i = 0; i < aEleven.length; i++) {
            const slot = aEleven[i];
            const id = slot.player.id;
            const played = curMin - (slot.enteredMinute || 0);
            minutes[id] = (minutes[id] || 0) + (played > 0 ? played : 0);
            fitness[id] = Math.round(slot.matchFitness ?? slot.player.fitness ?? 100);
        }

        return {
            homeGoals: home.goals,
            awayGoals: away.goals,
            scorers: state.scorers,
            assists: state.assists,
            injuries: state.injuries,
            cards: state.cards,
            events: state.events,
            momentum: state.momentum,
            ratings,
            minutes,
            fitness,
            stats: {
                possession: [possClamped, 100 - possClamped],
                shots: [home.shots, away.shots],
                onTarget: [home.onTarget, away.onTarget],
                xG: [Math.round(home.xg * 100) / 100, Math.round(away.xg * 100) / 100]
            },
            homeLineup: state.startingLineups.home,
            awayLineup: state.startingLineups.away,
            playedPlayers,
            homeCleanSheet: away.goals === 0,
            awayCleanSheet: home.goals === 0,
            result: home.goals > away.goals ? 'H' : (home.goals < away.goals ? 'A' : 'D')
        };
    },

    simulate(homeTeam: MatchTeamInput, awayTeam: MatchTeamInput, options: MatchOptions = {}): MatchResult {
        const state = this.createLive(homeTeam, awayTeam, options);
        this.stepLive(state, 90);
        return this.finalizeLive(state);
    },

    // Cheap simulation for AI vs AI fixtures across the pyramid.
    quickSimulate(homeStrength: number, awayStrength: number): { homeGoals: number; awayGoals: number } {
        const homeProb = (homeStrength + 2) / (homeStrength + 2 + awayStrength);
        const homeConv = (homeStrength / 100) * 0.33;
        const awayConv = (awayStrength / 100) * 0.33;
        let homeGoals = 0;
        let awayGoals = 0;
        for (let i = 0; i < 10; i++) {
            if (rand() < homeProb) {
                if (chance(homeConv)) homeGoals++;
            } else if (chance(awayConv)) {
                awayGoals++;
            }
        }
        return { homeGoals, awayGoals };
    }
};
