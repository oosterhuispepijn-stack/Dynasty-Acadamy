import { rand, randInt, chance, pick, shuffle } from './rng';
import { YOUTH_COMPETITIONS, YOUTH_CUPS, YOUTH_REGIONS, FORMATIONS, toGrade, getAgeGroup } from './constants';
import { MatchEngine } from './match';
import { emptyTable, applyResult, sortTable, pairingsForRound } from './league';
import { resolveLineupEntries } from './lineup';
import { generateRandomPlayer } from './player';

const REGION_TEAM_COUNT = 80;

const REGION_PREFIXES = {
    North: ['Northgate', 'Northbridge', 'Northfield', 'Highland', 'Frostwell', 'Boreal Park', 'Northcliff', 'Arden', 'Blackfell', 'Duskmoor'],
    South: ['Southgate', 'Southport', 'Sunview', 'Palm Coast', 'Meridian', 'Southbank', 'Coral Bay', 'Sandhurst', 'Vale South', 'Amber Shore'],
    East: ['Eastgate', 'Eastwick', 'Riverdawn', 'Sunrise', 'Eastmoor', 'Amberlight', 'Farrow', 'Easthaven', 'Marlowe', 'Thornfield'],
    West: ['Westgate', 'Westbrook', 'Westhaven', 'Ashford West', 'Golden Vale', 'Westmoor', 'Cinderport', 'Ravenswest', 'Fallowmere', 'Westcliff']
};

const YOUTH_CLUB_SUFFIXES = ['Youth', 'Academy', 'Juniors', 'Colts', 'Cadets', 'Prospects', 'Rising', 'Development', 'Elite Youth', 'Foundation'];

// Builds `count` unique regional rival academy names by combining place
// prefixes with youth-club suffixes, so an 80-team division doesn't need
// 79 hand-authored names per region.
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

// Round-robin cycles every 2*(teamCount-1) rounds (one single-leg pass, then
// the reverse-fixture leg). Season length is always far shorter than that for
// an 80-team division, so this just walks forward through the first leg.
function roundIndexForWeek(teamCount, week) {
    const cycle = 2 * Math.max(1, teamCount - 1);
    return (week - 1) % cycle;
}

export function splitAcademyByAgeGroup(academy) {
    const groups = { U13: [], U15: [], U17: [], U19: [], U21: [] };
    (academy || []).forEach(p => {
        const group = getAgeGroup(p.age);
        if (groups[group]) groups[group].push(p);
    });
    return groups;
}

export function competitionForGroup(groupId) {
    return YOUTH_COMPETITIONS.find(c => c.id === groupId.toLowerCase());
}

export function createYouthSeason(clubName, region) {
    const activeRegion = YOUTH_REGIONS.includes(region) ? region : pick(YOUTH_REGIONS);
    const tables = {};
    YOUTH_COMPETITIONS.forEach(comp => {
        const rivals = regionalRivalNames(activeRegion, REGION_TEAM_COUNT - 1);
        const teams = [`${clubName} ${comp.id.toUpperCase()}`, ...rivals];
        tables[comp.id] = {
            name: comp.name,
            region: activeRegion,
            playerTeam: teams[0],
            teams,
            strengths: teams.map((t, i) => (i === 0 ? null : randInt(30, 65))),
            table: emptyTable(teams),
            results: []
        };
    });
    return {
        region: activeRegion,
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

// Uses the manager's chosen formation/lineup for this age group (or falls
// back to an auto best-XI when nothing's been set) so a real tactical setup
// - not just top-11-by-skill - drives youth match strength.
function groupTeamStrength(players, tactics) {
    if (!players || players.length === 0) return 0;
    const formation = tactics?.formation && FORMATIONS[tactics.formation] ? tactics.formation : '4-3-3';
    const eleven = resolveLineupEntries(players, formation, tactics?.lineup).filter(Boolean);
    if (eleven.length === 0) return 0;
    return MatchEngine.calculateStrength(eleven);
}

// GDD #4: per-match development ratings and growth grades.
function developFromMatch(player, teamWon, teamDrew) {
    const base = 5.8 + rand() * 2 + (teamWon ? 0.5 : teamDrew ? 0.1 : -0.3);
    const rating = Math.max(4, Math.min(10, Math.round(base * 10) / 10));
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
            avgRating: 0,
            ratingSum: (player.youthStats?.ratingSum || 0) + rating
        }
    };
    developed.youthStats.avgRating = Math.round((developed.youthStats.ratingSum / developed.youthStats.matches) * 10) / 10;
    // A good performance directly accelerates growth.
    if (rating >= 7.5 && chance(0.5) && developed.skill < developed.dynamicPotential) {
        developed.skill = Math.min(developed.dynamicPotential, developed.skill + 1);
    }
    return developed;
}

// Simulates one round of youth fixtures for every age group. Returns updated
// academy players, updated youth state, and report lines.
export function playYouthRound(academy, youth, week, clubName, youthTactics = {}) {
    if (!youth || week > 28) return { academy, youth, reports: [] };
    const groups = splitAcademyByAgeGroup(academy);
    const reports = [];
    const updatedById = new Map();
    const tables = { ...youth.tables };
    const pendingResults = { ...(youth.pendingResults || {}) };

    YOUTH_COMPETITIONS.forEach(comp => {
        const groupId = comp.id.toUpperCase();
        const players = groups[groupId] ? groups[groupId].filter(p => !p.loanedTo) : [];
        const league = tables[comp.id];
        if (!league) return;
        const table = league.table.map(r => ({ ...r }));
        const pairings = pairingsForRound(league.teams, roundIndexForWeek(league.teams.length, week));
        const cached = pendingResults[comp.id]?.week === week ? pendingResults[comp.id] : null;

        pairings.forEach(({ home, away }) => {
            const playerInvolved = home === league.playerTeam || away === league.playerTeam;
            const strengthOf = (team) => {
                if (team === league.playerTeam) return groupTeamStrength(players, youthTactics[comp.id]);
                const idx = league.teams.indexOf(team);
                return league.strengths[idx] || 45;
            };
            if (playerInvolved && players.length < 5) {
                return; // not enough players registered - fixture skipped
            }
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
                players.forEach(p => {
                    updatedById.set(p.id, developFromMatch(updatedById.get(p.id) || p, won, drew));
                });
                if (cached) {
                    // The manager watched this one - attribute the real scorers from the full sim.
                    cached.report.scorers.forEach(scorerId => {
                        const current = updatedById.get(scorerId);
                        if (current?.youthStats) {
                            updatedById.set(scorerId, {
                                ...current,
                                youthStats: { ...current.youthStats, goals: current.youthStats.goals + 1 }
                            });
                        }
                    });
                } else {
                    // Attribute goals to attacking players.
                    const attackers = players.filter(p => ['ST', 'CF', 'RW', 'LW', 'CAM', 'CM', 'RM', 'LM'].includes(p.position));
                    for (let g = 0; g < ourGoals && attackers.length > 0; g++) {
                        const scorer = pick(attackers);
                        const current = updatedById.get(scorer.id);
                        if (current?.youthStats) {
                            updatedById.set(scorer.id, {
                                ...current,
                                youthStats: { ...current.youthStats, goals: current.youthStats.goals + 1 }
                            });
                        }
                    }
                }
                delete pendingResults[comp.id];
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

// Lets the manager watch this week's fixture for one age group in full
// before the weekly tick auto-resolves it. The result is cached on `youth`
// so playYouthRound reuses it instead of rolling a second, inconsistent one.
export function previewYouthFixture(groupId, academy, youth, week, youthTactics = {}) {
    const league = youth?.tables?.[groupId];
    if (!league) return { error: 'No competition found for this age group.' };
    const pairings = pairingsForRound(league.teams, roundIndexForWeek(league.teams.length, week));
    const fixture = pairings.find(p => p.home === league.playerTeam || p.away === league.playerTeam);
    if (!fixture) return { error: 'No fixture for your team this week.' };

    const groups = splitAcademyByAgeGroup(academy);
    const players = (groups[groupId.toUpperCase()] || []).filter(p => !p.loanedTo);
    if (players.length < 5) return { error: 'Not enough registered players (need at least 5).' };

    const isHome = fixture.home === league.playerTeam;
    const opponentName = isHome ? fixture.away : fixture.home;
    const opponentIdx = league.teams.indexOf(opponentName);
    const opponentStrength = league.strengths[opponentIdx] || 45;
    const comp = competitionForGroup(groupId);
    const maxAge = comp?.maxAge ?? 19;
    const opponentSquad = Array(14).fill(null).map((_, i) =>
        generateRandomPlayer(-(i + 1), Math.max(13, maxAge - 2), maxAge, true, { qualityBonus: opponentStrength - 45 })
    );

    const tactics = youthTactics[groupId] || {};
    const formation = tactics.formation && FORMATIONS[tactics.formation] ? tactics.formation : '4-3-3';
    const startingXI = resolveLineupEntries(players, formation, tactics.lineup).filter(Boolean).map(e => e.player);
    const playerSquad = startingXI.length >= 7 ? startingXI : players;

    const playerTeamObj = { name: league.playerTeam, squad: playerSquad, tactics: { formation } };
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
export function playYouthCups(academy, youth, week, club) {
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
            const result = MatchEngine.quickSimulate(strength, randInt(38, 62) + round * 4);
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

// GDD #4: end-of-season youth awards.
export function computeYouthAwards(academy) {
    const candidates = (academy || []).filter(p => (p.youthStats?.matches || 0) > 0);
    if (candidates.length === 0) return null;
    const byAvgRating = [...candidates].sort((a, b) => (b.youthStats?.avgRating || 0) - (a.youthStats?.avgRating || 0));
    const byPotential = [...candidates].sort((a, b) => (b.dynamicPotential || b.potential) - (a.dynamicPotential || a.potential));
    const byImprovement = [...candidates].sort((a, b) => ((b.development?.trend || []).length ? avgTail(b) : 0) - ((a.development?.trend || []).length ? avgTail(a) : 0));
    const readiest = [...candidates].filter(p => p.age >= 17).sort((a, b) => b.skill - a.skill);
    return {
        'Best Prospect': byPotential[0]?.name || null,
        'Most Improved': byImprovement[0]?.name || null,
        'Academy Star': byAvgRating[0]?.name || null,
        'Academy Player of the Year': byAvgRating[0]?.name || null,
        'First Team Ready Award': readiest[0]?.name || null
    };
}

function avgTail(player) {
    const trend = player.development?.trend || [];
    if (trend.length === 0) return 0;
    return trend.slice(-5).reduce((a, b) => a + b, 0) / Math.min(5, trend.length);
}

// GDD #6: promotion readiness rules per age stage.
export function promotionCheck(player) {
    if (player.age < 17) return { allowed: false, reason: 'Too young - players must be 17+ (U19 stage) for first-team promotion.' };
    if (player.contract?.type !== 'professional') return { allowed: false, reason: 'Needs a professional contract first (Contracts screen).' };
    if (player.skill < 45) return { allowed: false, reason: 'Not first-team ready yet - develop him to 45+ rating.' };
    return { allowed: true };
}
