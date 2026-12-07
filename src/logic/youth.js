import { rand, randInt, chance, pick, shuffle } from './rng';
import {
    YOUTH_COMPETITIONS, YOUTH_CUPS, YOUTH_REGIONS, FORMATIONS, toGrade,
    getAgeGroup, AGE_GROUPS, ageGroupMinAge
} from './constants';
import { MatchEngine } from './match';
import { emptyTable, applyResult, pairingsForRound } from './league';
import { generateRandomPlayer } from './player';

// Regional youth format (GDD #6): the national pyramid is abstracted to a
// single, practically-sized regional division that the player's academy
// competes in. A 12-team division plays a 22-round home-and-away season, which
// fits comfortably inside the 34-week senior calendar (unlike a literal
// 80-team division, whose 158-round schedule could never complete in a season).
export const REGION_DIVISION_SIZE = 12;

// One home-and-away pass = 2 * (teams - 1) rounds. This is the full youth
// season length; fixtures stop once it completes so tables never double-count.
export const youthSeasonRounds = (teamCount) => 2 * Math.max(1, teamCount - 1);

export const REGION_PREFIXES = {
    North: ['Northgate', 'Northbridge', 'Northfield', 'Highland', 'Frostwell', 'Boreal Park', 'Northcliff', 'Arden', 'Blackfell', 'Duskmoor'],
    South: ['Southgate', 'Southport', 'Sunview', 'Palm Coast', 'Meridian', 'Southbank', 'Coral Bay', 'Sandhurst', 'Vale South', 'Amber Shore'],
    East: ['Eastgate', 'Eastwick', 'Riverdawn', 'Sunrise', 'Eastmoor', 'Amberlight', 'Farrow', 'Easthaven', 'Marlowe', 'Thornfield'],
    West: ['Westgate', 'Westbrook', 'Westhaven', 'Ashford West', 'Golden Vale', 'Westmoor', 'Cinderport', 'Ravenswest', 'Fallowmere', 'Westcliff']
};

const YOUTH_CLUB_SUFFIXES = ['Youth', 'Academy', 'Juniors', 'Colts', 'Cadets', 'Prospects', 'Rising', 'Development', 'Elite Youth', 'Foundation'];

// Builds `count` unique regional rival academy names by combining place
// prefixes with youth-club suffixes.
function regionalRivalNames(region, count) {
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
function roundIndexForWeek(teamCount, week) {
    const rounds = youthSeasonRounds(teamCount);
    if (week < 1 || week > rounds) return null;
    return week - 1;
}

export function splitAcademyByAgeGroup(academy) {
    const groups = {};
    AGE_GROUPS.forEach(g => { groups[g.id] = []; });
    (academy || []).forEach(p => {
        const group = getAgeGroup(p.age);
        if (groups[group]) groups[group].push(p);
    });
    return groups;
}

export function competitionForGroup(groupId) {
    return YOUTH_COMPETITIONS.find(c => c.id === groupId.toLowerCase());
}

export function createYouthSeason(clubName, region, playerClubId = 'player-club') {
    const activeRegion = YOUTH_REGIONS.includes(region) ? region : pick(YOUTH_REGIONS);
    const tables = {};
    YOUTH_COMPETITIONS.forEach(comp => {
        const rivals = regionalRivalNames(activeRegion, REGION_DIVISION_SIZE - 1);
        const teams = [`${clubName} ${comp.id.toUpperCase()}`, ...rivals];
        tables[comp.id] = {
            name: comp.name,
            region: activeRegion,
            playerTeam: teams[0],
            playerClubId,
            teams,
            strengths: teams.map((t, i) => (i === 0 ? null : randInt(30, 65))),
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

function groupStrength(players) {
    if (!players || players.length === 0) return 0;
    const top = [...players].sort((a, b) => b.skill - a.skill).slice(0, 11);
    return top.reduce((sum, p) => sum + p.skill, 0) / top.length;
}

function youthMatchTactics(tactics) {
    const formation = tactics?.formation && FORMATIONS[tactics.formation] ? tactics.formation : '4-3-3';
    return { formation, lineup: tactics?.lineup };
}

function availableYouthPlayers(players) {
    return players.filter(p => !p.loanedTo && !(p.suspension > 0) && !(p.injury?.weeksOut > 0));
}

// GDD #4: per-match development ratings and growth grades. `rating` may be a
// real match rating (watched fixtures) or a synthesised one (auto-resolved).
function applyMatchDevelopment(player, rating, teamWon, teamDrew) {
    const tacticalScore = randInt(30, 95) + ((player.personality?.professionalism ?? 10) - 10);
    const mentalScore = randInt(30, 95) + ((player.personality?.composure ?? 10) - 10);
    const trend = [...(player.development?.trend || []), rating].slice(-10);
    const developed = {
        ...player,
        development: {
            ...player.development,
            lastMatchRating: rating,
            tacticalGrade: toGrade(tacticalScore),
            mentalGrade: toGrade(mentalScore),
            trend
        },
        youthStats: {
            matches: (player.youthStats?.matches || 0) + 1,
            goals: (player.youthStats?.goals || 0),
            assists: (player.youthStats?.assists || 0),
            avgRating: 0,
            ratingSum: (player.youthStats?.ratingSum || 0) + rating
        }
    };
    developed.youthStats.avgRating = Math.round((developed.youthStats.ratingSum / developed.youthStats.matches) * 10) / 10;
    // A good performance directly accelerates growth; a win helps a little too.
    const growthChance = 0.5 + (teamWon ? 0.1 : teamDrew ? 0 : -0.1);
    if (rating >= 7.5 && chance(growthChance) && developed.skill < developed.dynamicPotential) {
        developed.skill = Math.min(developed.dynamicPotential, developed.skill + 1);
    }
    return developed;
}

// A synthetic per-match rating for an auto-resolved (unwatched) fixture.
function syntheticRating(teamWon, teamDrew) {
    const base = 5.8 + rand() * 2 + (teamWon ? 0.5 : teamDrew ? 0.1 : -0.3);
    return Math.max(4, Math.min(10, Math.round(base * 10) / 10));
}

// Records one youth appearance for a participant, crediting goals/assists.
function creditParticipant(map, player, { rating, teamWon, teamDrew, goals = 0, assists = 0 }) {
    let updated = applyMatchDevelopment(map.get(player.id) || player, rating, teamWon, teamDrew);
    if (goals || assists) {
        updated = {
            ...updated,
            youthStats: {
                ...updated.youthStats,
                goals: (updated.youthStats.goals || 0) + goals,
                assists: (updated.youthStats.assists || 0) + assists
            }
        };
    }
    map.set(player.id, updated);
}

// Simulates one round of youth fixtures for every age group. Only the players
// who actually take the field (the fielded XI, or the watched-match
// participants) earn appearances, ratings, goals, and development.
export function playYouthRound(academy, youth, week, clubName, youthTactics = {}, aiStrengthModifier = 0) {
    if (!youth) return { academy, youth, reports: [] };
    const groups = splitAcademyByAgeGroup(academy);
    const reports = [];
    const updatedById = new Map();
    const tables = { ...youth.tables };
    const pendingResults = { ...(youth.pendingResults || {}) };

    YOUTH_COMPETITIONS.forEach(comp => {
        const groupId = comp.id.toUpperCase();
        const players = groups[groupId] || [];
        const available = availableYouthPlayers(players);
        const league = tables[comp.id];
        if (!league) return;
        const round = roundIndexForWeek(league.teams.length, week);
        if (round === null) return; // youth season already complete
        const table = league.table.map(r => ({ ...r }));
        const pairings = pairingsForRound(league.teams, round);
        const cached = pendingResults[comp.id]?.week === week ? pendingResults[comp.id] : null;

        const { formation, lineup } = youthMatchTactics(youthTactics[comp.id]);
        const eleven = MatchEngine.getBestEleven(available, formation, lineup);
        pairings.forEach(({ home, away }) => {
            const playerInvolved = home === league.playerTeam || away === league.playerTeam;
            if (playerInvolved && !cached && eleven.length < 5) return;
            const strengthOf = (team) => {
                if (team === league.playerTeam) return MatchEngine.calculateStrength(eleven);
                const idx = league.teams.indexOf(team);
                return Math.max(1, Math.min(99, (league.strengths[idx] || 45) + aiStrengthModifier));
            };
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
                    const playerIds = new Set((isHome ? report.homeLineup : report.awayLineup) || []);
                    // Substitutes also count as participants.
                    (report.playedPlayers || []).forEach(id => {
                        if (players.some(p => p.id === id)) playerIds.add(id);
                    });
                    const goalCount = {};
                    const assistCount = {};
                    const injuries = new Map((report.injuries || []).map(injury => [injury.playerId, injury]));
                    (report.scorers || []).forEach(id => { goalCount[id] = (goalCount[id] || 0) + 1; });
                    (report.assists || []).forEach(id => { assistCount[id] = (assistCount[id] || 0) + 1; });
                    players.forEach(p => {
                        if (!playerIds.has(p.id)) return;
                        const rating = report.ratings?.[p.id] ?? syntheticRating(won, drew);
                        creditParticipant(updatedById, p, {
                            rating, teamWon: won, teamDrew: drew,
                            goals: goalCount[p.id] || 0, assists: assistCount[p.id] || 0
                        });
                        const injury = injuries.get(p.id);
                        const updated = updatedById.get(p.id);
                        if (injury && injury.weeksOut > (updated.injury?.weeksOut ?? 0)) {
                            updatedById.set(p.id, { ...updated, injury: { type: injury.type, weeksOut: injury.weeksOut } });
                        }
                    });
                    delete pendingResults[comp.id];
                } else {
                    // Auto-resolved: only the fielded XI participates.
                    const participants = eleven.map(slot => slot.player);
                    participants.forEach(p => {
                        creditParticipant(updatedById, p, { rating: syntheticRating(won, drew), teamWon: won, teamDrew: drew });
                    });
                    // Attribute goals to fielded attacking players.
                    const attackers = participants.filter(p => ['ST', 'CF', 'RW', 'LW', 'CAM', 'CM', 'RM', 'LM'].includes(p.position));
                    const scorerPool = attackers.length ? attackers : participants;
                    for (let g = 0; g < ourGoals && scorerPool.length > 0; g++) {
                        const scorer = pick(scorerPool);
                        const current = updatedById.get(scorer.id);
                        if (current?.youthStats) {
                            updatedById.set(scorer.id, {
                                ...current,
                                youthStats: { ...current.youthStats, goals: current.youthStats.goals + 1 }
                            });
                        }
                    }
                }

                reports.push({
                    competition: comp.name,
                    text: `${comp.name}: ${home} ${result.homeGoals} - ${result.awayGoals} ${away}`,
                    won, drew
                });
            }
        });

        tables[comp.id] = { ...league, table };
    });

    const updatedAcademy = academy.map(p => updatedById.get(p.id) || p);
    return { academy: updatedAcademy, youth: { ...youth, tables, pendingResults }, reports };
}

// Lets the manager watch this week's fixture for one age group in full before
// the weekly tick auto-resolves it. The manual lineup is authoritative: the
// engine fields it (subs come off the rest of the age group). The result is
// cached on `youth` so playYouthRound reuses it verbatim rather than rolling a
// second, inconsistent one.
export function previewYouthFixture(groupId, academy, youth, week, youthTactics = {}, aiStrengthModifier = 0) {
    const league = youth?.tables?.[groupId];
    if (!league) return { error: 'No competition found for this age group.' };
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
export function playYouthCups(academy, youth, week, club, aiStrengthModifier = 0) {
    if (!youth) return { youth, reports: [], prestigeGain: 0 };
    const reports = [];
    let prestigeGain = 0;
    const cups = youth.cups.map(cup => {
        if (cup.played || cup.week !== week) return cup;
        if (cup.minAcademyLevel && (club.academyLevel || 1) < cup.minAcademyLevel) return { ...cup, played: true };
        if (cup.minPrestige && (club.prestige || 0) < cup.minPrestige) return { ...cup, played: true };
        const eligible = (academy || []).filter(p => p.age <= cup.maxAge && !p.loanedTo);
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

function avgTail(player) {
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
export function computeYouthAwards(academy) {
    const groups = splitAcademyByAgeGroup(academy);
    const played = list => (list || []).filter(p => (p.youthStats?.matches || 0) > 0);

    const topBy = (list, scorer) => {
        const ranked = played(list).slice().sort((a, b) => scorer(b) - scorer(a));
        return ranked[0]?.name || null;
    };
    const topPositional = (list, positions) => topBy(
        played(list).filter(p => positions.includes(p.position)),
        p => p.youthStats?.avgRating || 0
    );

    const awards = {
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
export function promotionCheck(player) {
    const minAge = ageGroupMinAge('U17');
    if (player.age < minAge) return { allowed: false, reason: `Too young - players must reach the U17 age group (${minAge}+) for first-team promotion.` };
    if (player.contract?.type !== 'professional') return { allowed: false, reason: 'Needs a professional contract first (Contracts screen).' };
    if (player.skill < 45) return { allowed: false, reason: 'Not first-team ready yet - develop him to 45+ rating.' };
    return { allowed: true };
}
