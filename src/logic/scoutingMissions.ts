import { generateRandomPlayer, positions, marketValue, type Player as GeneratedPlayer } from './player';
import { pick, rand } from './rng';
import { scoutingProspectQualityBonus } from './clubSystems';
import { scoutRevealLevel } from './staff';
import type { Club } from '../types/game';

// ---------- Overseas youth scouting missions (club-story roadmap) ----------
//
// Send scouts to a country with a budget and a position brief; four weeks later
// they file a scouting report — a batch of young prospects that drops into the
// Scouting screen's report list, ready to shortlist and sign. Budget drives how
// many and how good; the country biases what kind of talent turns up and how far
// the money stretches.

export const MISSION_DURATION_WEEKS = 4;
export const MIN_SCOUT_BUDGET = 5000;
export const MAX_SCOUT_BUDGET = 500000;

export interface ScoutCountry {
    id: string;
    name: string;
    region: string;
    costMultiplier: number;
    qualityBias: number;
    positionBias: string[];
}

export interface ScoutMission {
    id: string;
    country: string;
    budget: number;
    positions: string[];
    startedWeek: number;
    startedSeason: number;
    weeksRemaining: number;
    [key: string]: unknown;
}

// costMultiplier > 1 means a talent-rich/expensive market (your money buys less);
// < 1 means the budget stretches further. positionBias nudges what turns up when
// the brief is left open.
export const SCOUT_COUNTRIES: ScoutCountry[] = [
    { id: 'brazil', name: 'Brazil', region: 'South America', costMultiplier: 1.35, qualityBias: 2, positionBias: ['RW', 'LW', 'CAM', 'ST', 'CM'] },
    { id: 'argentina', name: 'Argentina', region: 'South America', costMultiplier: 1.3, qualityBias: 2, positionBias: ['CAM', 'ST', 'CM', 'RW'] },
    { id: 'spain', name: 'Spain', region: 'Europe', costMultiplier: 1.2, qualityBias: 1, positionBias: ['CM', 'CAM', 'CDM'] },
    { id: 'france', name: 'France', region: 'Europe', costMultiplier: 1.3, qualityBias: 2, positionBias: ['CB', 'CDM', 'ST', 'RW'] },
    { id: 'germany', name: 'Germany', region: 'Europe', costMultiplier: 1.25, qualityBias: 1, positionBias: ['CB', 'CDM', 'CM', 'GK'] },
    { id: 'netherlands', name: 'Netherlands', region: 'Europe', costMultiplier: 1.15, qualityBias: 1, positionBias: ['CB', 'CM', 'LW', 'RW'] },
    { id: 'portugal', name: 'Portugal', region: 'Europe', costMultiplier: 1.2, qualityBias: 2, positionBias: ['LW', 'RW', 'CAM'] },
    { id: 'england', name: 'England', region: 'Europe', costMultiplier: 1.2, qualityBias: 0, positionBias: ['ST', 'CM', 'CB'] },
    { id: 'nigeria', name: 'Nigeria', region: 'Africa', costMultiplier: 0.9, qualityBias: 1, positionBias: ['ST', 'CDM', 'CB'] },
    { id: 'ghana', name: 'Ghana', region: 'Africa', costMultiplier: 0.85, qualityBias: 1, positionBias: ['CDM', 'CM', 'CB'] },
    { id: 'japan', name: 'Japan', region: 'Asia', costMultiplier: 1.0, qualityBias: 0, positionBias: ['CM', 'RM', 'LM'] },
    { id: 'usa', name: 'United States', region: 'North America', costMultiplier: 1.05, qualityBias: 0, positionBias: ['GK', 'CB', 'ST'] }
];

export const scoutCountry = (id: string): ScoutCountry => SCOUT_COUNTRIES.find(c => c.id === id) || SCOUT_COUNTRIES[0];
export const scoutCountryName = (id: string): string => scoutCountry(id).name;

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

export interface ScoutMissionQuote {
    count: number;
    qualityBonus: number;
    qualityLabel: string;
}

// Budget → how many prospects and how strong, adjusted for how far the money
// goes in that market. Pure so the UI can preview it before committing.
export function scoutMissionQuote(budget: number, countryId: string): ScoutMissionQuote {
    const country = scoutCountry(countryId);
    const effective = Math.max(0, budget) / (country.costMultiplier || 1);
    const count = clamp(1 + Math.floor(effective / 12000), 1, 6);
    const qualityBonus = clamp(Math.floor(effective / 9000) + (country.qualityBias || 0), 0, 14);
    const qualityLabel = qualityBonus >= 11 ? 'Elite'
        : qualityBonus >= 8 ? 'Excellent'
        : qualityBonus >= 5 ? 'Good'
        : qualityBonus >= 2 ? 'Modest'
        : 'Raw';
    return { count, qualityBonus, qualityLabel };
}

export function createScoutMission({ country, budget, positions: brief = [], week = 1, season = 1 }: {
    country: string;
    budget: number;
    positions?: string[];
    week?: number;
    season?: number;
}): ScoutMission {
    return {
        id: `mission-${Date.now()}-${Math.floor(rand() * 1e6)}`,
        country,
        budget,
        positions: Array.isArray(brief) ? brief : [],
        startedWeek: week,
        startedSeason: season,
        weeksRemaining: MISSION_DURATION_WEEKS
    };
}

// Decrement every active mission by a week; the engine resolves the ones that
// come due.
export function tickScoutMissions(missions: ScoutMission[] = []): { active: ScoutMission[]; due: ScoutMission[] } {
    const active: ScoutMission[] = [];
    const due: ScoutMission[] = [];
    missions.forEach(mission => {
        const weeksRemaining = (mission.weeksRemaining ?? MISSION_DURATION_WEEKS) - 1;
        if (weeksRemaining > 0) active.push({ ...mission, weeksRemaining });
        else due.push({ ...mission, weeksRemaining: 0 });
    });
    return { active, due };
}

export interface ScoutMissionReportPlayer extends GeneratedPlayer {
    askingPrice: number;
    scoutGrade: number;
    watched: number;
    scoutCountry: string;
    fromScoutMission: boolean;
}

// Turn a completed mission into a batch of scouting-report prospects. `idCounter`
// is the next free player id; the returned `nextId` accounts for the ones used.
export function resolveScoutMission(
    mission: ScoutMission,
    { idCounter, club = {} }: { idCounter: number; club?: Partial<Club> } = { idCounter: 1 }
): {
    reports: ScoutMissionReportPlayer[];
    nextId: number;
    countryName: string;
    summary: string;
} {
    const country = scoutCountry(mission.country);
    const { count, qualityBonus } = scoutMissionQuote(mission.budget, mission.country);
    const totalQuality = clamp(qualityBonus + scoutingProspectQualityBonus(club), 0, 18);
    const reveal = Math.max(1, scoutRevealLevel(club));

    const brief = (mission.positions && mission.positions.length)
        ? mission.positions
        : (country.positionBias && country.positionBias.length ? country.positionBias : positions);

    const reports: ScoutMissionReportPlayer[] = Array.from({ length: count }, (_, i) => {
        const position = brief.length ? pick(brief) : pick(positions);
        const player = generateRandomPlayer(idCounter + i, 15, 20, true, {
            position,
            qualityBonus: totalQuality,
            scoutedLevel: reveal
        });
        return {
            ...player,
            askingPrice: Math.max(20000, Math.round(marketValue(player) * 0.9)),
            scoutGrade: Math.min(99, Math.floor((player.potential * 0.65) + (player.skill * 0.35))),
            watched: 3, // a month of focused scouting starts the report fairly sharp
            scoutCountry: country.name,
            fromScoutMission: true
        };
    });

    const names = reports.map(p => p.name).join(', ');
    return {
        reports,
        nextId: idCounter + count,
        countryName: country.name,
        summary: `Your scouts in ${country.name} filed their report: ${reports.length} prospect${reports.length === 1 ? '' : 's'} identified — ${names}. They're on your Scouting shortlist.`
    };
}
