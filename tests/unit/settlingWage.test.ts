import { describe, expect, it } from 'vitest';
import { settlingWage, wageFactor } from '../../src/logic/finance';
import { evaluateContractOffer } from '../../src/logic/transfers';
import { generateRandomPlayer } from '../../src/logic/player';

describe('settling wage shown on the Contracts screen', () => {
    it('is exactly what the negotiation accepts', () => {
        const world = { playerTier: 2 };
        const club = { prestige: 45, staff: {}, staffList: [] };
        for (let i = 0; i < 200; i++) {
            const player = { ...generateRandomPlayer(i, 18, 33), agent: null };
            const wage = settlingWage(player as never, club as never, world as never);
            const factor = wageFactor(world as never);
            expect(evaluateContractOffer(player, club, wage / factor).verdict).toBe('accept');
            if (wage > 250) expect(evaluateContractOffer(player, club, (wage - 2) / factor).verdict).not.toBe('accept');
        }
    });
});
