import { rand, randInt, chance, pick, shuffle } from './rng';
import {
    YOUTH_COMPETITIONS, YOUTH_CUPS, YOUTH_REGIONS, FORMATIONS, ownLookup, toGrade,
    getAgeGroup, AGE_GROUPS, ageGroupMinAge
} from './constants';
import { MatchEngine, type MatchResult } from './match';
import { emptyTable, applyResult, pairingsForRound, type TableRow } from './league';
import { generateRandomPlayer } from './player';
import type { Club, Player } from '../types/game';

// Regional youth format (GDD #6): the national pyramid is abstracted to a
// single, practically-sized regional division that the player's academy
// competes in. A 12-team division plays a 22-round home-and-away season, which
// fits comfortably inside the 34-week senior calendar (unlike a literal
// 80-team division, whose 158-round schedule could never complete in a season).
export const REGION_DIVISION_SIZE = 12;

// One home-and-away pass = 2 * (teams - 1) rounds. This is the full youth
// season length; fixtures stop once it completes so tables never double-count.
export const youthSeasonRounds = (teamCount: number): number => 2 * Math.max(1, teamCount - 1);

export const REGION_PREFIXES: Record<string, string[]> = {
    North: ['Northgate', 'Northbridge', 'Northfield', 'Highland', 'Frostwell', 'Boreal Park', 'Northcliff', 'Arden', 'Blackfell', 'Duskmoor'],
    South: ['Southgate', 'Southport', 'Sunview', 'Palm Coast', 'Meridian', 'Southbank', 'Coral Bay', 'Sandhurst', 'Vale South', 'Amber Shore'],
    East: ['Eastgate', 'Eastwick', 'Riverdawn', 'Sunrise', 'Eastmoor', 'Amberlight', 'Farrow', 'Easthaven', 'Marlowe', 'Thornfield'],
    West: ['Westgate', 'Westbrook', 'Westhaven', 'Ashford West', 'Golden Vale', 'Westmoor', 'Cinderport', 'Ravenswest', 'Fallowmere', 'Westcliff']
};

const YOUTH_CLUB_SUFFIXES = ['Youth', 'Academy', 'Juniors', 'Colts', 'Cadets', 'Prospects', 'Rising', 'Development', 'Elite Youth', 'Foundation'];

export interface YouthLeagueTable {
    name: string;
    region: string;
    playerTeam: string;
    playerClubId: string;
    teams: string[];
    strengths: Array<number | null>;
    table: TableRow[];
    results: unknown[];
}

export interface YouthCupState {
    id: string;
    name: string;
    maxAge: number | undefined;
    week: number;
    prestige: number;
    minAcademyLevel?: number;
    minPrestige?: number;
    played: boolean;
    won: boolean;
    roundsWon: number;
}

export interface YouthPendingResult {
    week: number;
    opponent: string;
    isHome: boolean;
    report: MatchResult;
}

export interface YouthSeasonState {
    region: string;
    playerClubId: string;
    tables: Record<string, YouthLeagueTable>;
    cups: YouthCupState[];
    pendingResults: Record<string, YouthPendingResult>;
    awards: Record<string, string | null> | null;
    [key: string]: unknown;
}

export interface YouthReportEntry {
    competition: string;
    text: string;
    won: boolean;
    drew?: boolean;
}

// Builds `count` unique regional rival academy names by combining place
// prefixes with youth-club suffixes.
function regionalRivalNames(region: string, count: number): string[] {
    const prefixes = REGION_PREFIXES[region] || REGION_PREFIXES.North;
    const combos = shuffle(prefixes.flatMap(prefix => YOUTH_CLUB_SUFFIXES.map(suffix => `${prefix} ${suffix}`)));
    const names = combos.slice(0, count);
    let extra = 1;
    while (names.length < count) {
        names.push(`${pick(prefixes)} FC ${++extra}`);
    }
    return names;
}

// Walks forward through the double round-robin. Once the season's rounds are
// exhausted there are no more fixtures (see youthRoundForWeek returning null).
function roundIndexForWeek(teamCount: number, week: number): number | null {
    const rounds = youthSeasonRounds(teamCount);
    if (week < 1 || week > rounds) return null;
    return week - 1;
}

export function splitAcademyByAgeGroup(academy: Player[] | null | undefined): Record<string, Player[]> {
    const groups: Record<string, Player[]> = {};
    AGE_GROUPS.forEach(g => { groups[g.id] = []; });
    (academy || []).forEach(p => {
        const group = getAgeGroup(p.age);
        if (groups[group]) groups[group].push(p);
    });
    return groups;
}

export function competitionForGroup(groupId: string) {
    return YOUTH_COMPETITIONS.find(c => c.id === groupId.toLowerCase());
}

export function createYouthSeason(clubName: string, region?: string, playerClubId = 'player-club'): YouthSeasonState {
    const activeRegion = region && YOUTH_REGIONS.includes(region) ? region : pick(YOUTH_REGIONS);
    const tables: Record<string, YouthLeagueTable> = {};
    YOUTH_COMPETITIONS.forEach(comp => {
        const rivals = regionalRivalNames(activeRegion, REGION_DIVISION_SIZE - 1);
        const teams = [`${clubName} ${comp.id.toUpperCase()}`, ...rivals];
        tables[comp.id] = {
            name: comp.name,
            region: activeRegion,
            playerTeam: teams[0],
            playerClubId,
            teams,
            strengths: teams.map((_t, i) => (i === 0 ? null : randInt(30, 65))),
            table: emptyTable(teams),
            results: []
        };
    });
    return {
        region: activeRegion,
        playerClubId,
        tables,
        cups: YOUTH_CUPS.map(cup => ({ ...cup, played: false, won: false, roundsWon: 0 })),
        pendingResults: {},
        awards: null
    };
}

function groupStrength(players: Player[] | null | undefined): number {
    if (!players || players.length === 0) return 0;
    const top = [...players].sort((a, b) => b.skill - a.skill).slice(0, 11);
    return top.reduce((sum, p) => sum + p.skill, 0) / top.length;
}

function youthMatchTactics(tactics: { formation?: string; lineup?: Array<number | string | null> } | undefined) {
    const formation = tactics?.formation && ownLookup(FORMATIONS, tactics.formation) ? tactics.formation : '4-3-3';
    return { formation, lineup: tactics?.lineup };
}

const ATTACKER_POS_SET = new Set(['ST', 'CF', 'RW', 'LW', 'CAM', 'CM', 'RM', 'LM']);

function availableYouthPlayers(players: Player[]): Player[] {
    const out: Player[] = [];
    for (let i = 0; i < players.length; i++) {
        const p = players[i];
        if (!p.loanedTo && !((p.suspension ?? 0) > 0) && !((p.injury?.weeksOut ?? 0) > 0)) {
            out.push(p);
        }
    }
    return out;
}

// GDD #4: per-match development ratings and growth grades. `rating` may be a
// real match rating (watched fixtures) or a synthesised one (auto-resolved).
function applyMatchDevelopment(player: Player, rating: number, teamWon: boolean, teamDrew: boolean, goals = 0, assists = 0, inPlace = false): Player {
    const tacticalScore = randInt(30, 95) + ((player.personality?.professionalism ?? 10) - 10);
    const mentalScore = randInt(30, 95) + ((player.personality?.composure ?? 10) - 10);
    const prevTrend = player.development?.trend;
    let trend: number[];
    if (inPlace && prevTrend) {
        if (prevTrend.length >= 10) prevTrend.shift();
        prevTrend.push(rating);
        trend = prevTrend;
    } else if (!prevTrend || prevTrend.length === 0) {
        trend = [rating];
    } else if (prevTrend.length < 10) {
        trend = prevTrend.slice();
        trend.push(rating);
    } else {
        trend = prevTrend.slice(prevTrend.length - 9);
        trend.push(rating);
    }
    const prevStats = player.youthStats;
    const matches = (prevStats?.matches || 0) + 1;
    const ratingSum = (prevStats?.ratingSum || 0) + rating;
    const avgRating = Math.round((ratingSum / matches) * 10) / 10;
    const tacticalGrade = toGrade(tacticalScore);
    const mentalGrade = toGrade(mentalScore);
    let developed: Player;
    if (inPlace) {
        if (player.development) {
            player.development.lastMatchRating = rating;
            player.development.tacticalGrade = tacticalGrade;
            player.development.mentalGrade = mentalGrade;
            player.development.trend = trend;
        } else {
            player.development = { lastMatchRating: rating, tacticalGrade, mentalGrade, trend };
        }
        if (prevStats) {
            prevStats.matches = matches;
            prevStats.goals = (prevStats.goals || 0) + goals;
            prevStats.assists = (prevStats.assists || 0) + assists;
            prevStats.avgRating = avgRating;
            prevStats.ratingSum = ratingSum;
        } else {
            player.youthStats = { matches, goals, assists, avgRating, ratingSum };
        }
        developed = player;
    } else {
        developed = {
            ...player,
            development: {
                ...player.development,
                lastMatchRating: rating,
                tacticalGrade,
                mentalGrade,
                trend
            },
            youthStats: {
                matches,
                goals: (prevStats?.goals || 0) + goals,
                assists: (prevStats?.assists || 0) + assists,
                avgRating,
                ratingSum
            }
        };
    }
    // A good performance directly accelerates growth; a win helps a little too.
    const growthChance = 0.5 + (teamWon ? 0.1 : teamDrew ? 0 : -0.1);
    const cap = developed.dynamicPotential ?? developed.potential;
    if (rating >= 7.5 && chance(growthChance) && developed.skill < cap) {
        developed.skill = Math.min(cap, developed.skill + 1);
    }
    return developed;
}

// A synthetic per-match rating for an auto-resolved (unwatched) fixture.
function syntheticRating(teamWon: boolean, teamDrew: boolean): number {
    const base = 5.8 + rand() * 2 + (teamWon ? 0.5 : teamDrew ? 0.1 : -0.3);
    return Math.max(4, Math.min(10, Math.round(base * 10) / 10));
}

// Records one youth appearance for a participant, crediting goals/assists.
function creditParticipant(
    map: Map<number | string, Player>,
    player: Player,
    { rating, teamWon, teamDrew, goals = 0, assists = 0 }: {
        rating: number;
        teamWon: boolean;
        teamDrew: boolean;
        goals?: number;
        assists?: number;
    },
    inPlace = false
): void {
    map.set(player.id, applyMatchDevelopment(map.get(player.id) || player, rating, teamWon, teamDrew, goals, assists, inPlace));
}

// Simulates one round of youth fixtures for every age group. Only the players
// who actually take the field (the fielded XI, or the watched-match
// participants) earn appearances, ratings, goals, and development.
export function playYouthRound(
    academy: Player[],
    youth: YouthSeasonState | null | undefined,
    week: number,
    _clubName: string,
    youthTactics: Record<string, { formation?: string; lineup?: Array<number | string | null> }> = {},
    aiStrengthModifier = 0,
    inPlace = false
): { academy: Player[]; youth: YouthSeasonState | null | undefined; reports: YouthReportEntry[] } {
    if (!youth) return { academy, youth, reports: [] };
    const groups = splitAcademyByAgeGroup(academy);
    const reports: YouthReportEntry[] = [];
    const updatedById = new Map<number | string, Player>();
    const tables = inPlace ? youth.tables : { ...youth.tables };
    const pendingResults = inPlace ? (youth.pendingResults || {}) : { ...(youth.pendingResults || {}) };

    YOUTH_COMPETITIONS.forEach(comp => {
        const groupId = comp.id.toUpperCase();
        const players = groups[groupId] || [];
        const available = availableYouthPlayers(players);
        const league = tables[comp.id];
        if (!league) return;
        const round = roundIndexForWeek(league.teams.length, week);
        if (round === null) return; // youth season already complete
        const table = inPlace ? league.table : league.table.map(r => ({ ...r }));
        const pairings = pairingsForRound(league.teams, round);
        const cached = pendingResults[comp.id]?.week === week ? pendingResults[comp.id] : null;

        const { formation, lineup } = youthMatchTactics(youthTactics[comp.id]);
        const eleven = MatchEngine.getBestEleven(available, formation, lineup);
        const playerStrength = MatchEngine.calculateStrength(eleven);
        const teamIdxMap = new Map<string, number>();
        for (let ti = 0; ti < league.teams.length; ti++) teamIdxMap.set(league.teams[ti], ti);
        const strengthOf = (team: string) => {
            if (team === league.playerTeam) return playerStrength;
            const idx = teamIdxMap.get(team) ?? -1;
            const raw = (league.strengths[idx] || 45) + aiStrengthModifier;
            return raw < 1 ? 1 : raw > 99 ? 99 : raw;
        };
        for (let pi = 0; pi < pairings.length; pi++) {
            const { home, away } = pairings[pi];
            const playerInvolved = home === league.playerTeam || away === league.playerTeam;
            if (playerInvolved && !cached && eleven.length < 5) continue;
            // Preserve a watched result exactly; only auto-resolve unwatched ties.
            const result = (playerInvolved && cached)
                ? { homeGoals: cached.report.homeGoals, awayGoals: cached.report.awayGoals }
                : MatchEngine.quickSimulate(strengthOf(home), strengthOf(away));
            applyResult(table, home, away, result.homeGoals, result.awayGoals);

            if (playerInvolved) {
                const isHome = home === league.playerTeam;
                const ourGoals = isHome ? result.homeGoals : result.awayGoals;
                const theirGoals = isHome ? result.awayGoals : result.homeGoals;
                const won = ourGoals > theirGoals;
                const drew = ourGoals === theirGoals;

                if (cached) {
                    // Watched: credit the real participants with their real ratings,
                    // goals, and assists from the full match sim.
                    const report = cached.report;
                    const playerIds = new Set<number | string>((isHome ? report.homeLineup : report.awayLineup) || []);
                    // Substitutes also count as participants.
                    (report.playedPlayers || []).forEach(id => {
                        if (players.some(p => p.id === id)) playerIds.add(id);
                    });
                    const goalCount: Record<string | number, number> = {};
                    const assistCount: Record<string | number, number> = {};
                    const injuries = new Map((report.injuries || []).map(injury => [injury.playerId, injury]));
                    (report.scorers || []).forEach(id => { goalCount[id] = (goalCount[id] || 0) + 1; });
                    (report.assists || []).forEach(id => { assistCount[id] = (assistCount[id] || 0) + 1; });
                    players.forEach(p => {
                        if (!playerIds.has(p.id)) return;
                        const rating = report.ratings?.[p.id] ?? syntheticRating(won, drew);
                        creditParticipant(updatedById, p, {
                            rating, teamWon: won, teamDrew: drew,
                            goals: goalCount[p.id] || 0, assists: assistCount[p.id] || 0
                        }, inPlace);
                        const injury = injuries.get(p.id);
                        const updated = updatedById.get(p.id);
                        if (updated && injury && injury.weeksOut > (updated.injury?.weeksOut ?? 0)) {
                            if (inPlace) {
                                updated.injury = { type: injury.type, weeksOut: injury.weeksOut };
                            } else {
                                updatedById.set(p.id, { ...updated, injury: { type: injury.type, weeksOut: injury.weeksOut } });
                            }
                        }
                    });
                    delete pendingResults[comp.id];
                } else {
                    // Auto-resolved: only the fielded XI participates.
                    const participants = new Array<Player>(eleven.length);
                    const attackers: Player[] = [];
                    for (let ei = 0; ei < eleven.length; ei++) {
                        const p = eleven[ei].player;
                        participants[ei] = p;
                        creditParticipant(updatedById, p, { rating: syntheticRating(won, drew), teamWon: won, teamDrew: drew }, inPlace);
                        if (ATTACKER_POS_SET.has(p.position)) attackers.push(p);
                    }
                    // Attribute goals to fielded attacking players.
                    const scorerPool = attackers.length ? attackers : participants;
                    for (let g = 0; g < ourGoals && scorerPool.length > 0; g++) {
                        const scorer = pick(scorerPool);
                        const current = updatedById.get(scorer.id);
                        if (current?.youthStats) {
                            current.youthStats.goals += 1;
                        }
                    }
                }

                reports.push({
                    competition: comp.name,
                    text: `${comp.name}: ${home} ${result.homeGoals} - ${result.awayGoals} ${away}`,
                    won, drew
                });
            }
        }

        if (!inPlace) tables[comp.id] = { ...league, table };
    });

    if (inPlace) {
        return { academy, youth, reports };
    }
    const updatedAcademy = academy.map(p => updatedById.get(p.id) || p);
    return { academy: updatedAcademy, youth: { ...youth, tables, pendingResults }, reports };
}

// Lets the manager watch this week's fixture for one age group in full before
// the weekly tick auto-resolves it. The manual lineup is authoritative: the
// engine fields it (subs come off the rest of the age group). The result is
// cached on `youth` so playYouthRound reuses it verbatim rather than rolling a
// second, inconsistent one.
export function previewYouthFixture(
    groupId: string,
    academy: Player[],
    youth: YouthSeasonState | null | undefined,
    week: number,
    youthTactics: Record<string, { formation?: string; lineup?: Array<number | string | null> }> = {},
    aiStrengthModifier = 0
): { error: string } | { youth: YouthSeasonState; report: MatchResult; opponent: string; isHome: boolean } {
    const league = youth?.tables?.[groupId];
    if (!youth || !league) return { error: 'No competition found for this age group.' };
    const cached = youth.pendingResults?.[groupId];
    if (cached?.week === week && cached.report) {
        return { youth, report: cached.report, opponent: cached.opponent, isHome: cached.isHome };
    }
    const round = roundIndexForWeek(league.teams.length, week);
    if (round === null) return { error: 'The youth season for this age group has finished.' };
    const pairings = pairingsForRound(league.teams, round);
    const fixture = pairings.find(p => p.home === league.playerTeam || p.away === league.playerTeam);
    if (!fixture) return { error: 'No fixture for your team this week.' };

    const groups = splitAcademyByAgeGroup(academy);
    const players = availableYouthPlayers(groups[groupId.toUpperCase()] || []);
    if (players.length < 5) return { error: 'Not enough available players (need at least 5).' };

    const isHome = fixture.home === league.playerTeam;
    const opponentName = isHome ? fixture.away : fixture.home;
    const opponentIdx = league.teams.indexOf(opponentName);
    const opponentStrength = Math.max(1, Math.min(99, (league.strengths[opponentIdx] || 45) + aiStrengthModifier));
    const comp = competitionForGroup(groupId);
    const minAge = comp?.minAge ?? 13;
    const maxAge = comp?.maxAge ?? 19;
    const opponentSquad = Array(14).fill(null).map((_, i) =>
        generateRandomPlayer(-(i + 1), minAge, maxAge, true, { qualityBonus: opponentStrength - 45 })
    );

    // Pass all available players in the age group plus the manual lineup, so the
    // engine honours the chosen XI and draws substitutes from the rest.
    const playerTeamObj = { name: league.playerTeam, squad: players, tactics: youthMatchTactics(youthTactics[groupId]) };
    const opponentTeamObj = { name: opponentName, squad: opponentSquad, tactics: { formation: pick(Object.keys(FORMATIONS)) } };
    const homeTeamObj = isHome ? playerTeamObj : opponentTeamObj;
    const awayTeamObj = isHome ? opponentTeamObj : playerTeamObj;

    const report = MatchEngine.simulate(homeTeamObj, awayTeamObj, {});
    const pendingResults = { ...(youth.pendingResults || {}), [groupId]: { week, opponent: opponentName, isHome, report } };
    return {
        youth: { ...youth, pendingResults },
        report,
        opponent: opponentName,
        isHome
    };
}

// Youth cup ties on their scheduled weeks (single showcase tie per cup).
export function playYouthCups(
    academy: Player[],
    youth: YouthSeasonState | null | undefined,
    week: number,
    club: Pick<Club, 'academyLevel' | 'prestige'>,
    aiStrengthModifier = 0
): { youth: YouthSeasonState | null | undefined; reports: YouthReportEntry[]; prestigeGain: number } {
    if (!youth) return { youth, reports: [], prestigeGain: 0 };
    const reports: YouthReportEntry[] = [];
    let prestigeGain = 0;
    const cups = youth.cups.map(cup => {
        if (cup.played || cup.week !== week) return cup;
        if (cup.minAcademyLevel && (club.academyLevel || 1) < cup.minAcademyLevel) return { ...cup, played: true };
        if (cup.minPrestige && (club.prestige || 0) < cup.minPrestige) return { ...cup, played: true };
        const eligible = (academy || []).filter(p => p.age <= (cup.maxAge ?? 19) && !p.loanedTo);
        if (eligible.length < 5) return { ...cup, played: true };
        const strength = groupStrength(eligible);
        let roundsWon = 0;
        for (let round = 0; round < 3; round++) {
            const opponentStrength = Math.max(1, Math.min(99, randInt(38, 62) + round * 4 + aiStrengthModifier));
            const result = MatchEngine.quickSimulate(strength, opponentStrength);
            if (result.homeGoals > result.awayGoals || (result.homeGoals === result.awayGoals && chance(0.5))) {
                roundsWon++;
            } else break;
        }
        const won = roundsWon === 3;
        if (won) prestigeGain += cup.prestige;
        reports.push({
            competition: cup.name,
            text: won
                ? `Your academy WON the ${cup.name}! (+${cup.prestige} prestige)`
                : `Your academy exited the ${cup.name} after ${roundsWon} round${roundsWon === 1 ? '' : 's'}.`,
            won
        });
        return { ...cup, played: true, won, roundsWon };
    });
    return { youth: { ...youth, cups }, reports, prestigeGain };
}

const ATTACK_POSITIONS = ['ST', 'CF', 'RW', 'LW', 'CAM'];
const MIDFIELD_POSITIONS = ['CM', 'CDM', 'CAM', 'RM', 'LM'];
const DEFENCE_POSITIONS = ['CB', 'RB', 'LB', 'RWB', 'LWB', 'GK'];

function avgTail(player: Player): number {
    const trend = player.development?.trend || [];
    if (trend.length === 0) return 0;
    return trend.slice(-5).reduce((a, b) => a + b, 0) / Math.min(5, trend.length);
}

// GDD #4 / youth doc: end-of-season awards, each drawn from the specific age
// band it belongs to rather than one academy-wide pool.
//   U13: Best Prospect, Most Improved
//   U15: Best Defender, Best Midfielder, Best Forward
//   U17: Academy Star
//   U19: Academy Player of the Year
//   U21: First Team Ready Award
export function computeYouthAwards(academy: Player[]): Record<string, string | null> | null {
    const groups = splitAcademyByAgeGroup(academy);
    const played = (list: Player[] | undefined) => (list || []).filter(p => (p.youthStats?.matches || 0) > 0);

    const topBy = (list: Player[] | undefined, scorer: (p: Player) => number): string | null => {
        const ranked = played(list).slice().sort((a, b) => scorer(b) - scorer(a));
        return ranked[0]?.name || null;
    };
    const topPositional = (list: Player[] | undefined, positions: string[]): string | null => topBy(
        played(list).filter(p => positions.includes(p.position)),
        p => p.youthStats?.avgRating || 0
    );

    const awards: Record<string, string | null> = {
        'Best Prospect': topBy(groups.U13, p => p.dynamicPotential || p.potential || 0),
        'Most Improved': topBy(groups.U13, avgTail),
        'Best Defender': topPositional(groups.U15, DEFENCE_POSITIONS),
        'Best Midfielder': topPositional(groups.U15, MIDFIELD_POSITIONS),
        'Best Forward': topPositional(groups.U15, ATTACK_POSITIONS),
        'Academy Star': topBy(groups.U17, p => p.youthStats?.avgRating || 0),
        'Academy Player of the Year': topBy(groups.U19, p => p.youthStats?.avgRating || 0),
        'First Team Ready Award': topBy(groups.U21, p => p.skill || 0)
    };

    // Only surface awards that actually have a winner.
    const anyWinner = Object.values(awards).some(Boolean);
    if (!anyWinner) return null;
    return awards;
}

// GDD #6: promotion readiness rules per age stage.
export function promotionCheck(player: Player): { allowed: boolean; reason?: string } {
    const minAge = ageGroupMinAge('U17') ?? 17;
    if (player.age < minAge) return { allowed: false, reason: `Too young - players must reach the U17 age group (${minAge}+) for first-team promotion.` };
    if (player.contract?.type !== 'professional') return { allowed: false, reason: 'Needs a professional contract first (Contracts screen).' };
    if (player.skill < 45) return { allowed: false, reason: 'Not first-team ready yet - develop him to 45+ rating.' };
    return { allowed: true };
}
