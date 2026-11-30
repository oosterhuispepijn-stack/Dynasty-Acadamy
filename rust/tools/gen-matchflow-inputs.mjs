// Real matchFlow calls from one played season (league and cup), as record inputs.
//   node rust/tools/gen-matchflow-inputs.mjs > rust/matchflow-rs/inputs/extra.jsonl
// AI squads are dropped from the world passed to matchFlow (it never reads them) to keep
// the cases small; opponents are rebuilt from their strength for the match itself.
import { setSeed } from '../../src/logic/rng.js';
import { generateRandomPlayer } from '../../src/logic/player.js';
import { MatchEngine } from '../../src/logic/match.js';
import { DEFAULT_TACTICS } from '../../src/logic/constants.js';
import { createWorld } from '../../src/logic/engine.js';
import { teamsForTier, createAiSquad, clubStrength, cupRoundThisWeek, playerCupTie } from '../../src/logic/league.js';
import { applyLeagueResult, applyCupResult, applyResultToSquad, getDueUnplayedFixture } from '../../src/logic/matchFlow.js';

setSeed(11);
const out = [];
const emit = (fn, ...args) => out.push(JSON.stringify({ fn, args }));

let id = 1;
let club = {
    id: 'player-club', name: 'Flow FC', balance: 250000, reputation: 55, prestige: 30, academyLevel: 2,
    squad: Array.from({ length: 18 }, () => generateRandomPlayer(id++, 19, 31)),
    academy: [], tactics: { ...DEFAULT_TACTICS }, dna: { academyFocus: 60, attackingStyle: 50, type: 'technique' }
};
let world = createWorld(club.name, { tier: 2 });
world = { ...world, aiClubs: world.aiClubs.map(({ squad, ...rest }) => rest), youth: null, staffMarket: [] };

const teams = teamsForTier(world.aiClubs, world.playerTier, club.name, world.playerTier);
const n = teams.length;
const order = [...teams];
const rounds = [];
for (let r = 0; r < n - 1; r++) {
    rounds.push(Array.from({ length: n / 2 }, (_, i) => (r + i) % 2 === 0
        ? { home: order[i], away: order[n - 1 - i] }
        : { home: order[n - 1 - i], away: order[i] }));
    order.splice(1, 0, order.pop());
}
const legs = [...rounds, ...rounds.map(rm => rm.map(m => ({ home: m.away, away: m.home })))];
let schedule = legs.map((matches, i) => ({
    week: i + 1,
    matches: matches.map((m, j) => ({
        ...m,
        ...(m.home === club.name ? { homeClubId: club.id } : {}),
        ...(m.away === club.name ? { awayClubId: club.id } : {}),
        played: false, matchDay: 6 - (j % 2)
    }))
}));

const opponent = name => ({ name, squad: createAiSquad(name, clubStrength(world.aiClubs, name)), tactics: DEFAULT_TACTICS });
const playerTeam = () => ({ name: club.name, squad: club.squad, tactics: club.tactics, dna: club.dna, academyLevel: club.academyLevel });

for (let week = 1; week <= legs.length; week++) {
    for (const day of [1, 5, 7]) emit('getDueUnplayedFixture', { schedule, world, club, week, day });

    const due = cupRoundThisWeek(week).map(({ cupId, roundIndex }) => {
        const cup = world.cups?.[cupId];
        if (!cup || cup.roundIndex !== roundIndex) return null;
        const tie = playerCupTie(cup, club.name, club.id);
        return tie ? { ...tie, cupId } : null;
    }).find(Boolean);
    if (due) {
        const cupMatch = {
            competition: due.cupName, cupId: due.cupId, roundName: due.roundName, matchDay: due.matchDay,
            opponent: due.opponent, home: due.home ? club.name : due.opponent, away: due.home ? due.opponent : club.name,
            ...(due.home ? { homeClubId: club.id } : { awayClubId: club.id }), played: false, isCup: true
        };
        const isPlayerHome = !!due.home;
        const result = isPlayerHome
            ? MatchEngine.simulate(playerTeam(), opponent(due.opponent), { bigMatch: true })
            : MatchEngine.simulate(opponent(due.opponent), playerTeam(), { bigMatch: true });
        const prep = { cupMatch, isPlayerHome };
        emit('applyCupResult', { club, world, week, season: 1, result, prep });
        emit('applyResultToSquad', club.squad, result, isPlayerHome);
        const applied = applyCupResult({ club, world, week, season: 1, result, prep });
        if (applied.ok) {
            // Replaying the same tie: the round has moved on, or the player is out.
            emit('applyCupResult', { club: applied.club, world: applied.world, week, season: 1, result, prep });
            club = applied.club; world = applied.world;
        }
        continue;
    }

    const currentWeekSchedule = schedule.find(w => w.week === week);
    const playerMatch = currentWeekSchedule.matches.find(m => m.home === club.name || m.away === club.name);
    const isPlayerHome = playerMatch.home === club.name;
    const result = isPlayerHome
        ? MatchEngine.simulate(playerTeam(), opponent(playerMatch.away), {})
        : MatchEngine.simulate(opponent(playerMatch.home), playerTeam(), {});
    const prep = { playerMatch, currentWeekSchedule, isPlayerHome };
    if (week % 3 === 1) emit('applyResultToSquad', club.squad, result, isPlayerHome);
    emit('applyLeagueResult', { club, world, schedule, week, result, prep });
    const applied = applyLeagueResult({ club, world, schedule, week, result, prep });
    club = applied.club; world = applied.world; schedule = applied.schedule;
    emit('getDueUnplayedFixture', { schedule, world, club, week, day: 7 });
}

// A cup already won, and a result without per-player fitness (the legacy path).
const cupId = Object.keys(world.cups)[0];
const wonCup = { ...world, cups: { ...world.cups, [cupId]: { ...world.cups[cupId], winner: 'Someone' } } };
emit('applyCupResult', { club, world: wonCup, week: 1, season: 1, result: {}, prep: { cupMatch: { cupId }, isPlayerHome: true } });
emit('applyResultToSquad', club.squad.slice(0, 3), {
    result: 'D', playedPlayers: club.squad.slice(0, 3).map(p => p.id), scorers: [], assists: [],
    cards: [{ playerId: club.squad[0].id, card: 'red' }], injuries: [], ratings: {}, homeCleanSheet: true
}, true);
console.log(out.join('\n'));
