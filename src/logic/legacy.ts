import { chance, randInt } from './rng';
import type { Club, Player } from '../types/game';

export interface LegacyRecordEntry {
    name: string;
    value: number;
}

export interface LegacyTrophy {
    name: string;
    season: number;
}

export interface HallOfFameEntry {
    name: string;
    position: string;
    reason: string;
    season: number;
}

export interface BestIntakeEntry {
    season: number;
    classification: string;
    names: string[];
}

export interface SeasonHistoryEntry {
    season: number;
    tier: number;
    position: number;
    points: number;
    trophies: string[];
    managerRep: number;
    [key: string]: unknown;
}

export interface LegacyState {
    trophies: LegacyTrophy[];
    hallOfFame: HallOfFameEntry[];
    clubLegends: unknown[];
    records: {
        topScorer: LegacyRecordEntry | null;
        mostAppearances: LegacyRecordEntry | null;
        mostAssists: LegacyRecordEntry | null;
        mostCleanSheets: LegacyRecordEntry | null;
    };
    ballonDorWinners: Array<{ name: string; season: number }>;
    bestIntakes: BestIntakeEntry[];
    seasonHistory: SeasonHistoryEntry[];
    academyGraduates: number;
    internationals: number;
    [key: string]: unknown;
}

// GDD #27: permanent cumulative history across eras.
export function createLegacy(): LegacyState {
    return {
        trophies: [], // { name, season }
        hallOfFame: [], // { name, position, reason, season }
        clubLegends: [],
        records: {
            topScorer: null, // { name, goals }
            mostAppearances: null,
            mostAssists: null,
            mostCleanSheets: null
        },
        ballonDorWinners: [],
        bestIntakes: [], // { season, classification, names }
        seasonHistory: [], // { season, tier, position, points, trophies: [], managerRep }
        academyGraduates: 0,
        internationals: 0
    };
}

export function updateRecords(legacy: LegacyState, players: Player[]): LegacyState {
    const records = { ...legacy.records };
    players.forEach(p => {
        const career = p.careerStats || { appearances: 0, goals: 0, assists: 0, cleanSheets: 0 };
        if (!records.topScorer || career.goals > records.topScorer.value) {
            if (career.goals > 0) records.topScorer = { name: p.name, value: career.goals };
        }
        if (!records.mostAppearances || career.appearances > records.mostAppearances.value) {
            if (career.appearances > 0) records.mostAppearances = { name: p.name, value: career.appearances };
        }
        if (!records.mostAssists || career.assists > records.mostAssists.value) {
            if (career.assists > 0) records.mostAssists = { name: p.name, value: career.assists };
        }
        if (!records.mostCleanSheets || career.cleanSheets > records.mostCleanSheets.value) {
            if (career.cleanSheets > 0) records.mostCleanSheets = { name: p.name, value: career.cleanSheets };
        }
    });
    return { ...legacy, records };
}

// Retirements at season end; greats enter the Hall of Fame.
export function processRetirements(squad: Player[], season: number): {
    remaining: Player[];
    retirees: Player[];
    hallOfFameEntries: HallOfFameEntry[];
} {
    const retirees: Player[] = [];
    const remaining = squad.filter(p => {
        const retireChance = p.age >= 37 ? 0.9 : p.age >= 34 ? 0.35 : p.age >= 32 ? 0.1 : 0;
        if (chance(retireChance)) {
            retirees.push(p);
            return false;
        }
        return true;
    });
    const hallOfFameEntries: HallOfFameEntry[] = retirees
        .filter(p => (p.careerStats?.appearances || 0) >= 150 || (p.careerStats?.goals || 0) >= 60)
        .map(p => ({
            name: p.name,
            position: p.position,
            season,
            reason: `${p.careerStats?.appearances || 0} apps, ${p.careerStats?.goals || 0} goals for the club`
        }));
    return { remaining, retirees, hallOfFameEntries };
}

// Season-end world awards (GDD #27): your superstars can win the Ballon d'Or.
export function ballonDorCheck(squad: Player[], season: number): { name: string; season: number } | null {
    const star = [...squad].sort((a, b) => b.skill - a.skill)[0];
    if (star && star.skill >= 92 && chance(0.3 + (star.skill - 92) * 0.08)) {
        return { name: star.name, season };
    }
    return null;
}

// GDD #25: manager reputation is the long-term success measure.
export function managerRepDelta({ position, tier, promoted, relegated, trophies = 0, homegrownDebuts = 0, debt = 0 }: {
    position: number;
    tier: number;
    promoted?: boolean;
    relegated?: boolean;
    trophies?: number;
    homegrownDebuts?: number;
    debt?: number;
}): number {
    let delta = 0;
    if (promoted) delta += 6;
    if (relegated) delta -= 8;
    if (position === 1) delta += 5;
    else if (position <= 4) delta += 2;
    else if (position >= 16) delta -= 3;
    delta += trophies * 4;
    delta += Math.min(4, homegrownDebuts);
    if (tier === 1) delta += 1;
    if (debt > 500000) delta -= 3;
    return delta;
}

// GDD #27: the 100-season legacy score.
export function legacyScore(legacy: Partial<LegacyState> | Record<string, unknown>, club: Pick<Club, 'prestige'>): number {
    const l = legacy as Partial<LegacyState>;
    const trophies = l.trophies || [];
    const hallOfFame = l.hallOfFame || [];
    const ballonDorWinners = l.ballonDorWinners || [];
    const seasonHistory = l.seasonHistory || [];
    const bestIntakes = l.bestIntakes || [];
    return Math.round(
        trophies.length * 100 +
        hallOfFame.length * 50 +
        ballonDorWinners.length * 250 +
        (l.academyGraduates || 0) * 15 +
        (l.internationals || 0) * 25 +
        (club.prestige || 0) * 5 +
        seasonHistory.length * 10 +
        bestIntakes.filter(i => i.classification === 'golden').length * 120
    );
}

export function randomInternationalCallUps(academyGraduatesInSquad: Player[]): Player[] {
    return academyGraduatesInSquad.filter(p => p.skill >= 78 && chance(0.15 + randInt(0, 10) / 100));
}
