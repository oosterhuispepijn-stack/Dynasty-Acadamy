import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { getAgeBand, isEligibleForAgeBand, isLoanEligible, getAwardsForAgeBand, REGIONAL_YOUTH_STRUCTURE } from '../src/logic/youth.js';
import { MatchEngine } from '../src/logic/match.js';
import { agePlayer, generateRandomPlayer } from '../src/logic/player.js';

describe('Youth System & Age Bands', () => {
    test('canonical age band definitions and boundaries', () => {
        assert.equal(getAgeBand(14), 'U18');
        assert.equal(getAgeBand(18), 'U18');
        assert.equal(getAgeBand(19), 'U21');
        assert.equal(getAgeBand(21), 'U21');
        assert.equal(getAgeBand(22), 'SENIOR');
        assert.equal(getAgeBand(30), 'SENIOR');
    });

    test('isEligibleForAgeBand checks', () => {
        const u18Player = { age: 17 };
        const u21Player = { age: 20 };
        const seniorPlayer = { age: 25 };

        assert.equal(isEligibleForAgeBand(u18Player, 'U18'), true);
        assert.equal(isEligibleForAgeBand(u21Player, 'U18'), false);
        assert.equal(isEligibleForAgeBand(u18Player, 'U21'), true);
        assert.equal(isEligibleForAgeBand(seniorPlayer, 'U21'), false);
    });

    test('loan eligibility for youth players', () => {
        const youthPlayer = { age: 18, contract: { years: 2 } };
        const seniorPlayer = { age: 26, contract: { years: 2 } };

        assert.equal(isLoanEligible(youthPlayer), true);
        assert.equal(isLoanEligible(seniorPlayer), false);
    });

    test('age-group-specific awards strictly filter candidates', () => {
        const players = [
            { id: 1, name: 'U18 Wonderkid', age: 17, skill: 70, potential: 90, stats: { appearances: 10, goals: 8 } },
            { id: 2, name: 'U21 Star', age: 20, skill: 85, potential: 92, stats: { appearances: 20, goals: 15 } },
            { id: 3, name: 'Senior Veteran', age: 28, skill: 90, potential: 90, stats: { appearances: 30, goals: 22 } }
        ];

        const u18Awards = getAwardsForAgeBand('U18', players);
        assert.equal(u18Awards.length, 3);
        assert.equal(u18Awards[0].winnerName, 'U18 Wonderkid');

        const u21Awards = getAwardsForAgeBand('U21', players);
        assert.equal(u21Awards.length, 3);
        // U21 includes U18 eligible players or top U21 candidate
        assert.ok(u21Awards[0].winnerName === 'U21 Star' || u21Awards[0].winnerName === 'U18 Wonderkid');
        assert.notEqual(u21Awards[0].winnerName, 'Senior Veteran');
    });
});

describe('Match Engine & Manual Lineups', () => {
    test('only participating players receive stats and ratings, unused subs do not', () => {
        const starters = Array(11).fill(null).map((_, i) => ({ id: i + 1, name: `Starter ${i + 1}`, skill: 60, position: 'MID' }));
        const substitutes = Array(5).fill(null).map((_, i) => ({ id: i + 12, name: `Sub ${i + 1}`, skill: 55, position: 'FWD' }));

        const homeTeam = { squad: [...starters, ...substitutes], dna: { attackingStyle: 60 } };
        const awayTeam = { squad: Array(11).fill(null).map((_, i) => ({ id: i + 100, name: `Rival ${i + 1}`, skill: 50 })), dna: { attackingStyle: 50 } };

        const manualLineup = {
            starters: starters,
            substitutes: substitutes
        };

        const result = MatchEngine.simulate(homeTeam, awayTeam, { homeLineup: manualLineup });

        assert.equal(result.homeLineup.starterIds.length, 11);
        assert.ok(result.homeLineup.participatingPlayerIds.length >= 11);

        // Verify unused subs did NOT participate
        const unusedSubIds = result.homeLineup.unusedSubIds;
        unusedSubIds.forEach(unusedId => {
            assert.equal(result.homeLineup.participatingPlayerIds.includes(unusedId), false);
            assert.equal(result.scorers.includes(unusedId), false);
        });
    });
});

describe('Player Aging & Season Reset', () => {
    test('agePlayer increments age and decrements contract length', () => {
        const p = { id: 1, name: 'John Doe', age: 17, contract: { wage: 1000, years: 3 } };
        const aged = agePlayer(p);

        assert.equal(aged.age, 18);
        assert.equal(aged.contract.years, 2);
    });
});
