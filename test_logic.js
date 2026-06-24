import { generateRandomPlayer, generateAcademyIntake } from './src/logic/player.js';
import { MatchEngine } from './src/logic/match.js';

console.log('--- Starting React Logic Tests ---');

// Test Player Generation
console.log('Testing Player Generation...');
const player = generateRandomPlayer(1, 16, 20, true);
if (player.id === 1 && player.age >= 16 && player.age <= 20) {
    console.log('PASSED: Player generation');
} else {
    console.log('FAILED: Player generation', player);
}

// Test Match Simulation
console.log('Testing Match Simulation...');
const club = {
    squad: Array(20).fill(null).map((_, i) => generateRandomPlayer(i + 2, 20, 30)),
    dna: { attackingStyle: 50 }
};
const rival = {
    squad: Array(11).fill(null).map((_, i) => generateRandomPlayer(1000 + i, 20, 30))
};
const result = MatchEngine.simulate(club, rival);
if (result && typeof result.homeGoals === 'number') {
    console.log('PASSED: Match simulation');
} else {
    console.log('FAILED: Match simulation');
}

console.log('--- Tests Complete ---');
