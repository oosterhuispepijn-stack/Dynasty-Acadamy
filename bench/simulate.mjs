// Workload for profiling: the engine paths "Advance Day" runs, at scale.
// 5 seasons of weekly ticks for one club, plus a batch of full 90-minute matches.
// Run: node bench/simulate.mjs [seasons] [matches]
import { setSeed } from '../src/logic/rng.js';
import { generateRandomPlayer } from '../src/logic/player.js';
import { MatchEngine } from '../src/logic/match.js';
import { DEFAULT_TACTICS } from '../src/logic/constants.js';
import { createWorld, processWeeklyTick, processSeasonEnd, applyInboxAction } from '../src/logic/engine.js';
import { teamsForTier } from '../src/logic/league.js';

const seasons = Number(process.argv[2] ?? 5);
const matches = Number(process.argv[3] ?? 400);

setSeed(2024);
let id = 1;
let club = {
    name: 'Bench FC', balance: 500000, reputation: 60, level: 8, prestige: 55, academyLevel: 2, debt: 0,
    squad: Array.from({ length: 20 }, () => generateRandomPlayer(id++, 22, 28)),
    academy: Array.from({ length: 8 }, () => generateRandomPlayer(id++, 14, 18, true)),
    transferList: [], sponsorDeal: null, staffList: [],
    stadium: { name: 'Bench Arena', capacity: 2500 },
    facilities: { trainingGround: 1, youthCampus: 1, medicalCenter: 1, dataHub: 1 },
    staff: { headOfYouth: { name: 'A', skill: 75, wage: 5000 }, coach: { name: 'B', skill: 82, wage: 8000 } },
    tactics: { ...DEFAULT_TACTICS },
    dna: { academyFocus: 80, attackingStyle: 65, type: 'technique' }
};
let world = createWorld(club.name, { tier: 2 });
let idc = 6000;

const t0 = performance.now();
for (let s = 1; s <= seasons; s++) {
    for (let w = 1; w <= 34; w++) {
        const tick = processWeeklyTick({ club, world, week: w, season: s, playerIdCounter: idc, settings: {} });
        club = tick.club; world = tick.world; idc = tick.playerIdCounter;
        (world.inbox || []).filter(i => i.actions && !i.resolved).forEach(item => {
            const out = applyInboxAction(club, world, item, item.actions[0].id);
            club = out.club; world = out.world;
        });
    }
    const teams = teamsForTier(world.aiClubs, world.playerTier, club.name, world.playerTier);
    const schedule = [{ week: 1, season: s, matches: [{ home: club.name, away: teams[1], played: true, homeGoals: 2, awayGoals: 1, matchDay: 6 }] }];
    const roll = processSeasonEnd({ club, world, season: s, schedule, playerIdCounter: idc });
    club = roll.club; world = roll.world; idc = roll.playerIdCounter;
    while (club.squad.length < 18) club = { ...club, squad: [...club.squad, generateRandomPlayer(idc++, 22, 27)] };
}
const t1 = performance.now();

let goals = 0;
for (let m = 0; m < matches; m++) {
    const home = { name: 'H', squad: Array.from({ length: 16 }, () => generateRandomPlayer(id++, 19, 31)), tactics: DEFAULT_TACTICS };
    const away = { name: 'A', squad: Array.from({ length: 16 }, () => generateRandomPlayer(id++, 19, 31)), tactics: { ...DEFAULT_TACTICS, formation: '4-4-2' } };
    const r = MatchEngine.simulate(home, away, {});
    goals += r.homeGoals + r.awayGoals;
}
const t2 = performance.now();

console.log(`seasons ${seasons}: ${(t1 - t0).toFixed(0)} ms | matches ${matches}: ${(t2 - t1).toFixed(0)} ms (${goals} goals) | balance ${club.balance}`);
