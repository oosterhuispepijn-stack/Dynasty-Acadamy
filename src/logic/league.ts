import { randInt, chance, pick, shuffle } from './rng';
import { LEAGUE_TIERS, CUPS, CONTINENTAL, PLAYING_STYLES, FORMATIONS, getLeagueTier, ownLookup } from './constants';
import { AI_SQUAD_SIZE_RANGE } from './rules';
import { MatchEngine, type MatchResult } from './match';
import { generateRandomPlayer } from './player';
import type { Club, ContinentalCampaign, Player, ScheduleWeek, World } from '../types/game';

export interface AiClub {
    id?: string;
    name: string;
    tier: number;
    strength: number;
    squad?: Player[];
    squadTarget?: number;
    formation?: string;
    prestige?: number;
    academyQuality?: number;
    tacticalProfile?: string;
    balance?: number;
    aggression?: number;
    [key: string]: unknown;
}

export interface TableRow {
    name: string;
    played: number;
    won: number;
    drawn: number;
    lost: number;
    gf: number;
    ga: number;
    points: number;
    deduction?: number;
}

export interface CupPlayerTieResult {
    round: string;
    opponent: string;
    home: boolean;
    score: string;
    won: boolean;
    penalties: boolean;
}

export interface CupState {
    id: string;
    name: string;
    playerClubId: string;
    playerClubName: string;
    roundIndex: number;
    alive: string[];
    playerAlive: boolean;
    playerResults: CupPlayerTieResult[];
    winner: string | null;
    [key: string]: unknown;
}

export interface CupTieInfo {
    cupId: string;
    cupName: string;
    roundIndex: number;
    roundName: string;
    home: boolean;
    opponent: string;
    matchDay: number;
}

const TIER_TEAM_NAMES: string[][] = [
    // Tier 1
    ['Capital City', 'Riverport FC', 'Kings Athletic', 'Northbridge', 'Steelworks United', 'Lakeside FC', 'Victoria Park', 'Grand Union', 'Highfield FC', 'Portside Rovers', 'Imperial FC', 'Saint Amber', 'Westgate City', 'Royal Oak', 'Silverton FC', 'Danemoor', 'Eastcliff United', 'Falcon Town'],
    // Tier 2
    ['United FC', 'City United', 'Town Rovers', 'Athletic Park', 'Empire FC', 'Westside FC', 'North End', 'Southside Albion', 'Eastgate United', 'Forest Green', 'Coastal FC', 'Riverside Ath', 'Valley Rovers', 'Summit City', 'Metro FC', 'Crown Rovers', 'Apex United', 'Harborview'],
    // Tier 3
    ['Milltown FC', 'Greyfriars', 'Longford Athletic', 'Bridgewater', 'Copperfield', 'Newhaven Town', 'Oakwell Rangers', 'Saltmarsh FC', 'Denton County', 'Fairview United', 'Hollowbrook', 'Wrenfield', 'Marsh End', 'Tanner Vale', 'Quarry Lane', 'Birchgrove', 'Loxley Town', 'Sable Park'],
    // Tier 4
    ['Harbor Town', 'Ironbridge FC', 'Old Mill Athletic', 'Redbrick County', 'Canal Rovers', 'Stonefield United', 'Market Town', 'Ashford Vale', 'Borough Rangers', 'Northgate FC', 'Southport Borough', 'Eastmoor Athletic', 'Westhaven FC', 'Foundry United', 'Meadow Park', 'Riverside Borough', 'Kingswell Town', 'Pitfield Colliery']
];

const TIER_STRENGTH = [
    { min: 74, max: 88 },
    { min: 62, max: 76 },
    { min: 52, max: 66 },
    { min: 42, max: 56 }
];

const AI_SQUAD_SIZE = 16;

// AI players carry only what match simulation and season progression need, so
// a save with ~1,100 of them stays small enough for localStorage.
function createAiPlayer(id: string, minAge: number, maxAge: number, qualityBonus: number): Player {
    const full = generateRandomPlayer(id, minAge, maxAge, false, { qualityBonus });
    return {
        id: full.id,
        name: full.name,
        age: full.age,
        position: full.position,
        skill: full.skill,
        potential: full.potential,
        form: 50,
        fitness: 100,
        stats: { ...full.stats },
        personality: {
            versatility: full.personality.versatility,
            consistency: full.personality.consistency,
            discipline: full.personality.discipline
        },
        hidden: {
            injurySusceptibility: full.hidden.injurySusceptibility ?? 50,
            bigMatchMentality: full.hidden.bigMatchMentality ?? 50
        }
    };
}

function aiPlayerId(clubName: string): string {
    return `ai-${clubName.replace(/\s+/g, '-').toLowerCase()}-${randInt(1, 999999999)}`;
}

export function createAiSquad(clubName: string, strength: number): Player[] {
    return Array.from({ length: AI_SQUAD_SIZE }, () =>
        createAiPlayer(aiPlayerId(clubName), 18, 33, strength - 60)
    );
}

// An AI squad topped up to its size (22-28, Phase E; drawn once and kept as
// `squadTarget`) with young players from the club's academy.
export function topUpAiSquad<T extends AiClub>(club: T): T & { squadTarget: number; squad: Player[] } {
    const [lo, hi] = AI_SQUAD_SIZE_RANGE;
    const target = club.squadTarget || randInt(lo, hi);
    const squad = [...(club.squad || [])];
    const bonus = Math.round((club.academyQuality || 50) / 3) - 20;
    const base = (club.strength || 60) - 60;
    while (squad.length < target) {
        const quality = squad.length === 0 ? base : Math.max(bonus, base - 6);
        squad.push(createAiPlayer(aiPlayerId(club.name), 17, 30, quality));
    }
    return { ...club, squadTarget: target, squad };
}

const FORMATION_KEYS = Object.keys(FORMATIONS);
const STYLE_KEYS = Object.keys(PLAYING_STYLES);

export function aiSquadStrength(squad: Array<{ skill: number }> | undefined): number {
    if (!squad || squad.length === 0) return 50;
    const len = squad.length;
    if (len <= 11) {
        let sum = 0;
        for (let i = 0; i < len; i++) sum += squad[i].skill;
        return Math.round(sum / len);
    }
    // Find top 11 without allocating/sorting the full squad array.
    const top = new Float64Array(11);
    let minIdx = 0;
    for (let i = 0; i < 11; i++) {
        top[i] = squad[i].skill;
        if (top[i] < top[minIdx]) minIdx = i;
    }
    for (let i = 11; i < len; i++) {
        const s = squad[i].skill;
        if (s > top[minIdx]) {
            top[minIdx] = s;
            minIdx = 0;
            for (let j = 1; j < 11; j++) {
                if (top[j] < top[minIdx]) minIdx = j;
            }
        }
    }
    let sum = 0;
    for (let i = 0; i < 11; i++) sum += top[i];
    return Math.round(sum / 11);
}

function createAiClub(name: string, tier: number): AiClub {
    const band = TIER_STRENGTH[tier - 1];
    const targetStrength = randInt(band.min, band.max);
    const squad = createAiSquad(name, targetStrength);
    return {
        name,
        tier,
        strength: aiSquadStrength(squad),
        squad,
        formation: pick(FORMATION_KEYS),
        prestige: randInt(Math.max(5, 90 - tier * 20), Math.min(95, 110 - tier * 20)),
        academyQuality: randInt(20, 90),
        tacticalProfile: pick(STYLE_KEYS),
        balance: randInt(2, 40) * 500000 * (5 - tier),
        aggression: randInt(1, 10) // transfer/poaching appetite
    };
}

// Save migration: older saves stored AI clubs as a bare strength number.
export function ensureAiSquads<T extends AiClub>(aiClubs: T[] | undefined): T[] {
    return (aiClubs || []).map(club => {
        if (club.squad && club.squad.length > 0 && club.formation) return club;
        return {
            ...club,
            formation: club.formation || pick(Object.keys(FORMATIONS)),
            squad: club.squad && club.squad.length > 0 ? club.squad : createAiSquad(club.name, club.strength)
        };
    });
}

// Once per season: age, develop, retire, and regenerate every AI squad, then
// re-derive club strength from the squad. A light transfer churn moves a few
// standout players up a tier so the world keeps evolving.
export function progressAiClubs<T extends AiClub>(aiClubs: T[]): T[] {
    let clubs = aiClubs.map(club => {
        const squad = (club.squad && club.squad.length > 0 ? club.squad : createAiSquad(club.name, club.strength))
            .map(p => {
                const age = p.age + 1;
                let skill = p.skill;
                if (age <= 23) skill = Math.min(p.potential, skill + randInt(1, 4));
                else if (age <= 29) skill += randInt(-1, 1);
                else skill -= randInt(1, 3);
                return { ...p, age, skill: Math.max(30, Math.min(95, skill)) };
            })
            .filter(p => !(p.age >= 34 && chance((p.age - 33) * 0.35)));
        const target = club.squadTarget || AI_SQUAD_SIZE;
        while (squad.length < target) {
            // Regens come through the club's own academy; better academies produce better youth.
            squad.push(createAiPlayer(aiPlayerId(club.name), 17, 21, Math.round((club.academyQuality || 50) / 3) - 20));
        }
        return { ...club, squad };
    });

    // Transfer churn: the best player at some lower-tier clubs moves to a club
    // one tier up, swapping for that club's weakest player.
    const clubsByTier: Record<number, typeof clubs> = { 1: [], 2: [], 3: [], 4: [] };
    for (let i = 0; i < clubs.length; i++) {
        clubs[i].squad = clubs[i].squad.slice();
        const t = clubs[i].tier;
        if (clubsByTier[t]) clubsByTier[t].push(clubs[i]);
    }
    for (let si = 0; si < clubs.length; si++) {
        const seller = clubs[si];
        if (seller.tier === 1 || !chance(0.2)) continue;
        const buyers = clubsByTier[seller.tier - 1];
        if (!buyers || buyers.length === 0) continue;
        const buyer = pick(buyers);
        const sSquad = seller.squad;
        const bSquad = buyer.squad;
        let starIndex = 0;
        for (let i = 1; i < sSquad.length; i++) {
            if (sSquad[i].skill > sSquad[starIndex].skill) starIndex = i;
        }
        let weakIndex = 0;
        for (let i = 1; i < bSquad.length; i++) {
            if (bSquad[i].skill < bSquad[weakIndex].skill) weakIndex = i;
        }
        if (sSquad[starIndex].skill <= bSquad[weakIndex].skill) continue;
        const star = sSquad[starIndex];
        sSquad[starIndex] = bSquad[weakIndex];
        bSquad[weakIndex] = star;
    }

    for (let i = 0; i < clubs.length; i++) {
        clubs[i] = { ...clubs[i], strength: aiSquadStrength(clubs[i].squad) };
    }
    return clubs;
}

// GDD #3 + #33: a persistent four-tier universe of AI clubs.
export function createPyramid(playerClubName: string, playerTier: number): AiClub[] {
    const aiClubs: AiClub[] = [];
    LEAGUE_TIERS.forEach(({ tier }) => {
        let names = TIER_TEAM_NAMES[tier - 1];
        // An AI club that happens to share the player's name gets a different suffix.
        const taken = String(playerClubName || '').trim().toLowerCase();
        names = names.map(name => (name.toLowerCase() === taken ? `${name.replace(/ (FC|United|Town|City|Athletic|Rovers)$/, '')} Wanderers` : name));
        if (tier === playerTier) names = names.slice(0, 17); // player takes the 18th slot
        names.forEach(name => aiClubs.push(createAiClub(name, tier)));
    });
    return aiClubs;
}

export function teamsForTier(
    aiClubs: Array<{ name: string; tier: number }>,
    tier: number,
    playerClubName?: string | null,
    playerTier?: number
): string[] {
    const names = aiClubs.filter(c => c.tier === tier).map(c => c.name);
    if (tier === playerTier && playerClubName) return [playerClubName, ...names];
    return names;
}

export function clubStrength(aiClubs: Array<{ name: string; strength: number }>, name: string, fallback = 60): number {
    const club = aiClubs.find(c => c.name === name);
    return club ? club.strength : fallback;
}

// Deterministic round-robin pairings so non-player tiers need no stored schedule.
// Uses O(N) modular indexing matching repeated `rotating.unshift(rotating.pop()!)`.
export function pairingsForRound(teams: string[], round: number): Array<{ home: string; away: string }> {
    const n = teams.length;
    if (n < 2) return [];
    const m = n - 1;
    const r = round % m;
    const secondLeg = round >= m;
    const half = n / 2;
    const rotAt = (pos: number) => teams[1 + ((pos - r + m) % m)];
    const matches = new Array<{ home: string; away: string }>(half);
    const fixed = teams[0];
    const opp0 = rotAt(0);
    matches[0] = secondLeg ? { home: opp0, away: fixed } : { home: fixed, away: opp0 };
    for (let i = 1; i < half; i++) {
        const a = rotAt(i);
        const b = rotAt(m - i);
        matches[i] = secondLeg ? { home: b, away: a } : { home: a, away: b };
    }
    return matches;
}

export function emptyTable(teams: string[]): TableRow[] {
    return teams.map(name => ({ name, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0 }));
}

export function applyResult(table: TableRow[], home: string, away: string, homeGoals: number, awayGoals: number): void {
    const homeRow = table.find(r => r.name === home);
    const awayRow = table.find(r => r.name === away);
    if (!homeRow || !awayRow) return;
    homeRow.played++; awayRow.played++;
    homeRow.gf += homeGoals; homeRow.ga += awayGoals;
    awayRow.gf += awayGoals; awayRow.ga += homeGoals;
    if (homeGoals > awayGoals) { homeRow.won++; awayRow.lost++; homeRow.points += 3; }
    else if (homeGoals < awayGoals) { awayRow.won++; homeRow.lost++; awayRow.points += 3; }
    else { homeRow.drawn++; awayRow.drawn++; homeRow.points++; awayRow.points++; }
}

export function sortTable(table: TableRow[]): TableRow[] {
    return [...table].sort((a, b) =>
        b.points - a.points || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || a.name.localeCompare(b.name)
    );
}

// Simulate one round for every non-player tier.
export function simulateOtherTiers<T extends World>(world: T, week: number, inPlace = false): T {
    if (week > 34) return world;
    const prevTables = (world.leagueTables as Record<number, TableRow[]> | undefined) || {};
    const tables: Record<number, TableRow[]> = inPlace ? prevTables : { ...prevTables };
    const strengthMap = new Map<string, number>();
    const aiClubs = world.aiClubs;
    for (let i = 0; i < aiClubs.length; i++) {
        strengthMap.set(aiClubs[i].name, aiClubs[i].strength);
    }
    for (let ti = 0; ti < LEAGUE_TIERS.length; ti++) {
        const tier = LEAGUE_TIERS[ti].tier;
        if (tier === world.playerTier) continue;
        const teams: string[] = [];
        for (let i = 0; i < aiClubs.length; i++) {
            if (aiClubs[i].tier === tier) teams.push(aiClubs[i].name);
        }
        const existing = tables[tier];
        const table = existing ? (inPlace ? existing : existing.map(r => ({ ...r }))) : emptyTable(teams);
        const rowMap = new Map<string, TableRow>();
        for (let i = 0; i < table.length; i++) rowMap.set(table[i].name, table[i]);
        const pairings = pairingsForRound(teams, week - 1);
        for (let i = 0; i < pairings.length; i++) {
            const { home, away } = pairings[i];
            const result = MatchEngine.quickSimulate(
                strengthMap.get(home) ?? 60,
                strengthMap.get(away) ?? 60
            );
            const homeRow = rowMap.get(home);
            const awayRow = rowMap.get(away);
            if (!homeRow || !awayRow) continue;
            homeRow.played++; awayRow.played++;
            homeRow.gf += result.homeGoals; homeRow.ga += result.awayGoals;
            awayRow.gf += result.awayGoals; awayRow.ga += result.homeGoals;
            if (result.homeGoals > result.awayGoals) { homeRow.won++; awayRow.lost++; homeRow.points += 3; }
            else if (result.homeGoals < result.awayGoals) { awayRow.won++; homeRow.lost++; awayRow.points += 3; }
            else { homeRow.drawn++; awayRow.drawn++; homeRow.points++; awayRow.points++; }
        }
        tables[tier] = table;
    }
    if (inPlace) {
        (world as World).leagueTables = tables;
        return world;
    }
    return { ...world, leagueTables: tables };
}

export function tableFromSchedule(schedule: ScheduleWeek[], teams: string[]): TableRow[] {
    const table = emptyTable(teams);
    const rowMap = new Map<string, TableRow>();
    for (let i = 0; i < table.length; i++) rowMap.set(table[i].name, table[i]);
    for (let wi = 0; wi < schedule.length; wi++) {
        const matches = schedule[wi].matches;
        if (!matches) continue;
        for (let mi = 0; mi < matches.length; mi++) {
            const m = matches[mi];
            if (!m.played) continue;
            const homeRow = rowMap.get(m.home);
            const awayRow = rowMap.get(m.away);
            if (!homeRow || !awayRow) continue;
            const hg = m.homeGoals ?? 0;
            const ag = m.awayGoals ?? 0;
            homeRow.played++; awayRow.played++;
            homeRow.gf += hg; homeRow.ga += ag;
            awayRow.gf += ag; awayRow.ga += hg;
            if (hg > ag) { homeRow.won++; awayRow.lost++; homeRow.points += 3; }
            else if (hg < ag) { awayRow.won++; homeRow.lost++; awayRow.points += 3; }
            else { homeRow.drawn++; awayRow.drawn++; homeRow.points++; awayRow.points++; }
        }
    }
    return table;
}

export function leaguePrizeMoney(tier: number, position: number): number {
    const config = getLeagueTier(tier);
    return Math.max(0, config.prizeBase - (position - 1) * config.prizeStep);
}

// GDD #3: promotion & relegation at season end. Returns movement info for the player club.
export function processPromotionRelegation(world: World, playerTable: TableRow[], playerClubName: string) {
    const prevTables = (world.leagueTables as Record<number, TableRow[]> | undefined) || {};
    const finalTables: Record<number, TableRow[]> = { ...prevTables, [world.playerTier]: playerTable };
    const sorted: Record<number, TableRow[]> = {};
    LEAGUE_TIERS.forEach(({ tier }) => { sorted[tier] = sortTable(finalTables[tier] || []); });

    const moves: Array<{ name: string; from: number; to: number }> = [];
    LEAGUE_TIERS.forEach(({ tier, relegated }) => {
        if (tier < 4 && relegated > 0) {
            sorted[tier].slice(-relegated).forEach(row => moves.push({ name: row.name, from: tier, to: tier + 1 }));
        }
        if (tier > 1) {
            sorted[tier].slice(0, 3).forEach(row => moves.push({ name: row.name, from: tier, to: tier - 1 }));
        }
    });

    // Strength evolution now lives in progressAiClubs (derived from squads);
    // here we only move clubs between tiers.
    const aiClubs = world.aiClubs.map(club => {
        const move = moves.find(m => m.name === club.name);
        return move ? { ...club, tier: move.to } : club;
    });

    const playerMove = moves.find(m => m.name === playerClubName);
    const playerPosition = sorted[world.playerTier].findIndex(r => r.name === playerClubName) + 1;
    const newPlayerTier = playerMove ? playerMove.to : world.playerTier;

    // Keep every tier at 18 teams: if the player moved, an AI club swaps the other way.
    if (playerMove) {
        const overfull = newPlayerTier;
        const candidates = aiClubs.filter(c => c.tier === overfull);
        if (candidates.length >= 18) {
            const bumped = candidates.sort((a, b) => a.strength - b.strength)[playerMove.to < playerMove.from ? 0 : candidates.length - 1];
            bumped.tier = world.playerTier;
        }
    }

    return {
        aiClubs,
        newPlayerTier,
        playerPosition,
        promoted: Boolean(playerMove && playerMove.to < playerMove.from),
        relegated: Boolean(playerMove && playerMove.to > playerMove.from),
        champions: sorted[1][0]?.name,
        playerChampion: playerPosition === 1
    };
}

// ---------- Cups (GDD #3) ----------

export function createCup(cupId: string, world: Pick<World, 'aiClubs'>, playerClubName: string, playerClubId = 'player-club'): CupState {
    const config = ownLookup(CUPS, cupId);
    if (!config) {
        throw new Error(`Unknown cup id: ${cupId}`);
    }
    const entrants = shuffle(world.aiClubs.map(c => c.name));
    const size = cupId === 'nationalCup' ? 32 : 16;
    const field = [playerClubName, ...entrants.slice(0, size - 1)];
    return {
        id: cupId,
        name: config.name,
        playerClubId,
        playerClubName,
        roundIndex: 0,
        alive: shuffle(field),
        playerAlive: true,
        playerResults: [],
        winner: null
    };
}

export function createSuperCup(
    leagueWinner: string | null | undefined,
    cupWinner: string | null | undefined,
    _world: unknown,
    playerClubName: string,
    playerClubId = 'player-club'
): CupState | null {
    if (!leagueWinner || !cupWinner || leagueWinner === cupWinner) return null;
    const field = shuffle([leagueWinner, cupWinner]);
    return {
        id: 'superCup',
        name: CUPS.superCup.name,
        playerClubId,
        playerClubName,
        roundIndex: 0,
        alive: field,
        playerAlive: field.includes(playerClubName),
        playerResults: [],
        winner: null
    };
}

export function playerCupTie(cup: CupState | Record<string, unknown> | null | undefined, playerClubName: string, playerClubId = 'player-club'): CupTieInfo | null {
    const c = cup as CupState | null | undefined;
    if (!c) return null;
    const identityName = c.playerClubId === playerClubId && c.playerClubName ? c.playerClubName : playerClubName;
    if (c.winner || !c.playerAlive || !c.alive?.includes(identityName)) return null;
    for (let i = 0; i < c.alive.length; i += 2) {
        const home = c.alive[i];
        const away = c.alive[i + 1];
        if (!away) continue;
        if (home === identityName || away === identityName) {
            return {
                cupId: c.id,
                cupName: c.name,
                roundIndex: c.roundIndex,
                roundName: ownLookup(CUPS, c.id)?.rounds[c.roundIndex] || 'Cup Tie',
                home: home === identityName,
                opponent: home === identityName ? away : home,
                matchDay: 6
            };
        }
    }
    return null;
}

const CUP_ROUNDS_BY_WEEK: Readonly<Record<number, ReadonlyArray<{ cupId: string; roundIndex: number }>>> = (() => {
    const map: Record<number, Array<{ cupId: string; roundIndex: number }>> = {};
    for (const cupId in CUPS) {
        const weeks = CUPS[cupId].weeks;
        for (let ri = 0; ri < weeks.length; ri++) {
            const w = weeks[ri];
            if (!map[w]) map[w] = [];
            map[w].push({ cupId, roundIndex: ri });
        }
    }
    return map;
})();
const EMPTY_CUP_ROUNDS: ReadonlyArray<{ cupId: string; roundIndex: number }> = [];

export function cupRoundThisWeek(week: number): Array<{ cupId: string; roundIndex: number }> {
    const list = CUP_ROUNDS_BY_WEEK[week];
    return list ? (list as Array<{ cupId: string; roundIndex: number }>) : (EMPTY_CUP_ROUNDS as Array<{ cupId: string; roundIndex: number }>);
}

// Simulates a full cup round. The player's tie uses the full match engine.
export function simulateCupRound(
    cup: CupState,
    world: Pick<World, 'aiClubs'>,
    playerClub: Pick<Club, 'id' | 'name'>,
    _buildOpponent: unknown,
    simulatePlayerTie: (opponentName: string, isPlayerHome: boolean) => Pick<MatchResult, 'homeGoals' | 'awayGoals'>
): { cup: CupState; playerTie: CupPlayerTieResult | null; prize: number; roundName?: string } {
    const config = ownLookup(CUPS, cup.id);
    if (!config || cup.winner || cup.roundIndex >= config.rounds.length) return { cup, playerTie: null, prize: 0 };
    const roundName = config.rounds[cup.roundIndex];
    const prize = config.prize[cup.roundIndex];
    const alive = cup.alive;
    const winners: string[] = [];
    let playerTie: CupPlayerTieResult | null = null;
    let earned = 0;
    const identityName = cup.playerClubId === playerClub.id && cup.playerClubName ? cup.playerClubName : playerClub.name;
    const strengthMap = new Map<string, number>();
    const aiClubs = world.aiClubs;
    for (let j = 0; j < aiClubs.length; j++) {
        strengthMap.set(aiClubs[j].name, aiClubs[j].strength);
    }

    for (let i = 0; i < alive.length; i += 2) {
        const home = alive[i];
        const away = alive[i + 1];
        if (!away) { winners.push(home); continue; }
        const playerInvolved = home === identityName || away === identityName;
        if (playerInvolved) {
            const opponentName = home === identityName ? away : home;
            const result = simulatePlayerTie(opponentName, home === identityName);
            let playerWon = home === identityName
                ? result.homeGoals > result.awayGoals
                : result.awayGoals > result.homeGoals;
            if (result.homeGoals === result.awayGoals) playerWon = chance(0.5); // penalties
            winners.push(playerWon ? playerClub.name : opponentName);
            if (playerWon) earned += prize;
            playerTie = {
                round: roundName,
                opponent: opponentName,
                home: home === identityName,
                score: `${result.homeGoals} - ${result.awayGoals}`,
                won: playerWon,
                penalties: result.homeGoals === result.awayGoals
            };
        } else {
            const result = MatchEngine.quickSimulate(
                strengthMap.get(home) ?? 60,
                strengthMap.get(away) ?? 60
            );
            let winner = result.homeGoals >= result.awayGoals ? home : away;
            if (result.homeGoals === result.awayGoals) winner = chance(0.5) ? home : away;
            winners.push(winner);
        }
    }

    const nextCup: CupState = {
        ...cup,
        playerClubId: playerClub.id || cup.playerClubId || 'player-club',
        playerClubName: playerClub.name,
        roundIndex: cup.roundIndex + 1,
        alive: winners,
        playerAlive: winners.includes(playerClub.name),
        playerResults: playerTie ? [...cup.playerResults, playerTie] : cup.playerResults,
        winner: winners.length === 1 ? winners[0] : null
    };
    return { cup: nextCup, playerTie, prize: earned, roundName };
}

// ---------- Continental football (simplified group + knockout) ----------

export function continentalQualification(position: number): 'champions' | 'europa' | 'conference' | null {
    if (position === 1) return 'champions';
    if (position <= 3) return 'europa';
    if (position <= 5) return 'conference';
    return null;
}

export function createContinentalCampaign(competitionId: string): ContinentalCampaign {
    const config = CONTINENTAL[competitionId];
    return {
        id: competitionId,
        name: config.name,
        prize: config.prize,
        stage: 'group',
        groupResults: [],
        knockoutResults: [],
        eliminated: false,
        winner: false
    };
}

export const CONTINENTAL_WEEKS = { group: [8, 11, 14], knockout: [22, 26, 30, 33] };

export function simulateContinentalWeek(
    campaign: ContinentalCampaign | null | undefined,
    week: number,
    playerStrength: number,
    aiStrengthModifier = 0
): {
    campaign: ContinentalCampaign | null | undefined;
    event: { type: 'group' | 'knockout'; round?: string; score: string; won: boolean; advanced?: boolean; eliminated?: boolean; isFinal?: boolean } | null;
} {
    if (!campaign || campaign.eliminated || campaign.winner) return { campaign, event: null };
    const groupWeekIndex = CONTINENTAL_WEEKS.group.indexOf(week);
    const koWeekIndex = CONTINENTAL_WEEKS.knockout.indexOf(week);

    if (campaign.stage === 'group' && groupWeekIndex !== -1) {
        const opponentStrength = Math.max(1, Math.min(99, randInt(68, 90) + aiStrengthModifier));
        const result = MatchEngine.quickSimulate(playerStrength, opponentStrength);
        const won = result.homeGoals > result.awayGoals;
        const groupResults = [...campaign.groupResults, { won, score: `${result.homeGoals} - ${result.awayGoals}` }];
        let stage: 'group' | 'knockout' = campaign.stage;
        let eliminated = false;
        if (groupResults.length >= 3) {
            const wins = groupResults.filter(r => r.won).length;
            if (wins >= 2) stage = 'knockout';
            else eliminated = true;
        }
        return {
            campaign: { ...campaign, groupResults, stage, eliminated },
            event: { type: 'group', score: `${result.homeGoals} - ${result.awayGoals}`, won, advanced: stage === 'knockout', eliminated }
        };
    }

    if (campaign.stage === 'knockout' && koWeekIndex !== -1) {
        const opponentStrength = Math.max(1, Math.min(99, randInt(72, 92) + aiStrengthModifier));
        const result = MatchEngine.quickSimulate(playerStrength, opponentStrength);
        let won = result.homeGoals > result.awayGoals;
        if (result.homeGoals === result.awayGoals) won = chance(0.5);
        const knockoutResults = [...campaign.knockoutResults, { won, score: `${result.homeGoals} - ${result.awayGoals}` }];
        const isFinal = knockoutResults.length >= 4;
        return {
            campaign: { ...campaign, knockoutResults, eliminated: !won, winner: won && isFinal },
            event: { type: 'knockout', round: ['Round of 16', 'Quarter-Final', 'Semi-Final', 'Final'][knockoutResults.length - 1], score: `${result.homeGoals} - ${result.awayGoals}`, won, isFinal }
        };
    }

    return { campaign, event: null };
}
