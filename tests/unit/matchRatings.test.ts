import { expect, test } from 'vitest';
import { applyResultToSquad } from '../../src/logic/matchFlow';

test('season ratings accumulate without rounding drift after loading an older save', () => {
    let squad: Array<{ id: number; position: string; form: number; stats: { appearances: number; avgRating: number; goals: number; ratingSum?: number } }> = [
        { id: 1, position: 'ST', form: 70, stats: { appearances: 2, avgRating: 6, goals: 0 } }
    ];
    const result = {
        result: 'D', playedPlayers: [1], scorers: [], assists: [], cards: [], injuries: [], ratings: { 1: 6.1 }
    };

    for (let match = 0; match < 4; match++) {
        squad = applyResultToSquad(squad, result, true);
    }

    expect(squad[0].stats.appearances).toBe(6);
    expect(squad[0].stats.ratingSum).toBeCloseTo(36.4);
    expect(squad[0].stats.avgRating).toBe(6.1);
});
