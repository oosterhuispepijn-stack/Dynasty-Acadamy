import { randInt, chance, pick, shuffle } from './rng';
import { LEAGUE_TIERS, CUPS, CONTINENTAL, PLAYING_STYLES } from './constants';
import { MatchEngine } from './match';

const TIER_TEAM_NAMES = [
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

function createAiClub(name, tier) {
    const band = TIER_STRENGTH[tier - 1];
    return {
        name,
        tier,
        strength: randInt(band.min, band.max),
        prestige: randInt(Math.max(5, 90 - tier * 20), Math.min(95, 110 - tier * 20)),
        academyQuality: randInt(20, 90),
        tacticalProfile: pick(Object.keys(PLAYING_STYLES)),
        balance: randInt(2, 40) * 500000 * (5 - tier),
        aggression: randInt(1, 10) // transfer/poaching appetite
    };
}

// GDD #3 + #33: a persistent four-tier universe of AI clubs.
export function createPyramid(playerClubName, playerTier) {
    const aiClubs = [];
    LEAGUE_TIERS.forEach(({ tier }) => {
        let names = TIER_TEAM_NAMES[tier - 1];
        if (tier === playerTier) names = names.slice(0, 17); // player takes the 18th slot
        names.forEach(name => aiClubs.push(createAiClub(name, tier)));
    });
    return aiClubs;
}

export function teamsForTier(aiClubs, tier, playerClubName, playerTier) {
    const names = aiClubs.filter(c => c.tier === tier).map(c => c.name);
    if (tier === playerTier) return [playerClubName, ...names];
    return names;
}

export function clubStrength(aiClubs, name, fallback = 60) {
    const club = aiClubs.find(c => c.name === name);
    return club ? club.strength : fallback;
}

// Deterministic round-robin pairings so non-player tiers need no stored schedule.
export function pairingsForRound(teams, round) {
    const n = teams.length;
    const rotating = [...teams];
    const fixed = rotating.shift();
    const r = round % (n - 1);
    for (let i = 0; i < r; i++) rotating.unshift(rotating.pop());
    const matches = [{ home: fixed, away: rotating[0] }];
    for (let i = 1; i < n / 2; i++) {
        matches.push({ home: rotating[i], away: rotating[n - 1 - i] });
    }
    const secondLeg = round >= n - 1;
    return matches.map(m => (secondLeg ? { home: m.away, away: m.home } : m));
}

export function emptyTable(teams) {
    return teams.map(name => ({ name, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0 }));
}

export function applyResult(table, home, away, homeGoals, awayGoals) {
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

export function sortTable(table) {
    return [...table].sort((a, b) =>
        b.points - a.points || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || a.name.localeCompare(b.name)
    );
}

// Simulate one round for every non-player tier.
export function simulateOtherTiers(world, week) {
    if (week > 34) return world;
    const tables = { ...world.leagueTables };
    LEAGUE_TIERS.forEach(({ tier }) => {
        if (tier === world.playerTier) return;
        const teams = teamsForTier(world.aiClubs, tier, null, -1);
        const table = tables[tier] ? tables[tier].map(r => ({ ...r })) : emptyTable(teams);
        pairingsForRound(teams, week - 1).forEach(({ home, away }) => {
            const result = MatchEngine.quickSimulate(
                clubStrength(world.aiClubs, home),
                clubStrength(world.aiClubs, away)
            );
            applyResult(table, home, away, result.homeGoals, result.awayGoals);
        });
        tables[tier] = table;
    });
    return { ...world, leagueTables: tables };
}

export function tableFromSchedule(schedule, teams) {
    const table = emptyTable(teams);
    schedule.forEach(weekEntry => {
        (weekEntry.matches || []).forEach(m => {
            if (m.played) applyResult(table, m.home, m.away, m.homeGoals, m.awayGoals);
        });
    });
    return table;
}

export function leaguePrizeMoney(tier, position) {
    const config = LEAGUE_TIERS[tier - 1];
    return Math.max(0, config.prizeBase - (position - 1) * config.prizeStep);
}

// GDD #3: promotion & relegation at season end. Returns movement info for the player club.
export function processPromotionRelegation(world, playerTable, playerClubName) {
    const finalTables = { ...world.leagueTables, [world.playerTier]: playerTable };
    const sorted = {};
    LEAGUE_TIERS.forEach(({ tier }) => { sorted[tier] = sortTable(finalTables[tier] || []); });

    const moves = []; // { name, from, to }
    LEAGUE_TIERS.forEach(({ tier, relegated }) => {
        if (tier < 4 && relegated > 0) {
            sorted[tier].slice(-relegated).forEach(row => moves.push({ name: row.name, from: tier, to: tier + 1 }));
        }
        if (tier > 1) {
            sorted[tier].slice(0, 3).forEach(row => moves.push({ name: row.name, from: tier, to: tier - 1 }));
        }
    });

    const aiClubs = world.aiClubs.map(club => {
        const move = moves.find(m => m.name === club.name);
        const drift = randInt(-3, 3);
        return move
            ? { ...club, tier: move.to, strength: Math.max(35, Math.min(92, club.strength + (move.to < move.from ? 2 : -2) + drift)) }
            : { ...club, strength: Math.max(35, Math.min(92, club.strength + drift)) };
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
        promoted: playerMove && playerMove.to < playerMove.from,
        relegated: playerMove && playerMove.to > playerMove.from,
        champions: sorted[1][0]?.name,
        playerChampion: playerPosition === 1
    };
}

// ---------- Cups (GDD #3) ----------

export function createCup(cupId, world, playerClubName) {
    const config = CUPS[cupId];
    const entrants = shuffle(world.aiClubs.map(c => c.name));
    const size = cupId === 'nationalCup' ? 32 : 16;
    const field = [playerClubName, ...entrants.slice(0, size - 1)];
    return {
        id: cupId,
        name: config.name,
        roundIndex: 0,
        alive: shuffle(field),
        playerAlive: true,
        playerResults: [],
        winner: null
    };
}

export function createSuperCup(leagueWinner, cupWinner, world, playerClubName) {
    if (!leagueWinner || !cupWinner || leagueWinner === cupWinner) return null;
    const field = shuffle([leagueWinner, cupWinner]);
    return {
        id: 'superCup',
        name: CUPS.superCup.name,
        roundIndex: 0,
        alive: field,
        playerAlive: field.includes(playerClubName),
        playerResults: [],
        winner: null
    };
}

export function playerCupTie(cup, playerClubName) {
    if (!cup || cup.winner || !cup.playerAlive || !cup.alive?.includes(playerClubName)) return null;
    for (let i = 0; i < cup.alive.length; i += 2) {
        const home = cup.alive[i];
        const away = cup.alive[i + 1];
        if (!away) continue;
        if (home === playerClubName || away === playerClubName) {
            return {
                cupId: cup.id,
                cupName: cup.name,
                roundIndex: cup.roundIndex,
                roundName: CUPS[cup.id]?.rounds[cup.roundIndex] || 'Cup Tie',
                home: home === playerClubName,
                opponent: home === playerClubName ? away : home,
                matchDay: 6
            };
        }
    }
    return null;
}

export function cupRoundThisWeek(week) {
    const due = [];
    Object.entries(CUPS).forEach(([cupId, config]) => {
        const roundIndex = config.weeks.indexOf(week);
        if (roundIndex !== -1) due.push({ cupId, roundIndex });
    });
    return due;
}

// Simulates a full cup round. The player's tie uses the full match engine.
export function simulateCupRound(cup, world, playerClub, buildOpponent, simulatePlayerTie) {
    const config = CUPS[cup.id];
    if (cup.winner || cup.roundIndex >= config.rounds.length) return { cup, playerTie: null, prize: 0 };
    const roundName = config.rounds[cup.roundIndex];
    const prize = config.prize[cup.roundIndex];
    const alive = [...cup.alive];
    const winners = [];
    let playerTie = null;
    let earned = 0;

    for (let i = 0; i < alive.length; i += 2) {
        const home = alive[i];
        const away = alive[i + 1];
        if (!away) { winners.push(home); continue; }
        const playerInvolved = home === playerClub.name || away === playerClub.name;
        if (playerInvolved) {
            const opponentName = home === playerClub.name ? away : home;
            const result = simulatePlayerTie(opponentName, home === playerClub.name);
            let playerWon = home === playerClub.name
                ? result.homeGoals > result.awayGoals
                : result.awayGoals > result.homeGoals;
            if (result.homeGoals === result.awayGoals) playerWon = chance(0.5); // penalties
            winners.push(playerWon ? playerClub.name : opponentName);
            if (playerWon) earned += prize;
            playerTie = {
                round: roundName,
                opponent: opponentName,
                home: home === playerClub.name,
                score: `${result.homeGoals} - ${result.awayGoals}`,
                won: playerWon,
                penalties: result.homeGoals === result.awayGoals
            };
        } else {
            const result = MatchEngine.quickSimulate(
                clubStrength(world.aiClubs, home),
                clubStrength(world.aiClubs, away)
            );
            let winner = result.homeGoals >= result.awayGoals ? home : away;
            if (result.homeGoals === result.awayGoals) winner = chance(0.5) ? home : away;
            winners.push(winner);
        }
    }

    const nextCup = {
        ...cup,
        roundIndex: cup.roundIndex + 1,
        alive: winners,
        playerAlive: winners.includes(playerClub.name),
        playerResults: playerTie ? [...cup.playerResults, playerTie] : cup.playerResults,
        winner: winners.length === 1 ? winners[0] : null
    };
    return { cup: nextCup, playerTie, prize: earned, roundName };
}

// ---------- Continental football (simplified group + knockout) ----------

export function continentalQualification(position) {
    if (position === 1) return 'champions';
    if (position <= 3) return 'europa';
    if (position <= 5) return 'conference';
    return null;
}

export function createContinentalCampaign(competitionId) {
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

export function simulateContinentalWeek(campaign, week, playerStrength) {
    if (!campaign || campaign.eliminated || campaign.winner) return { campaign, event: null };
    const groupWeekIndex = CONTINENTAL_WEEKS.group.indexOf(week);
    const koWeekIndex = CONTINENTAL_WEEKS.knockout.indexOf(week);

    if (campaign.stage === 'group' && groupWeekIndex !== -1) {
        const opponentStrength = randInt(68, 90);
        const result = MatchEngine.quickSimulate(playerStrength, opponentStrength);
        const won = result.homeGoals > result.awayGoals;
        const groupResults = [...campaign.groupResults, { won, score: `${result.homeGoals} - ${result.awayGoals}` }];
        let stage = campaign.stage;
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
        const opponentStrength = randInt(72, 92);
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
