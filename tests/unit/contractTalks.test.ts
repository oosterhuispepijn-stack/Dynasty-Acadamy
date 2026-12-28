import { describe, expect, it } from 'vitest';
import { settlingWage, wageFactor } from '../../src/logic/finance';
import {
    counterIncomingBid, evaluateContractOffer, loanOffers, preferredContractYears,
    releaseClauseDiscount, talksOnHold, talksRoundsLeft, TALKS_ROUNDS
} from '../../src/logic/transfers';
import { generateRandomPlayer, marketValue } from '../../src/logic/player';

const world = { playerTier: 2 };
const club = { prestige: 45, staff: {}, staffList: [] };
const factor = wageFactor(world as never);
const players = Array.from({ length: 120 }, (_, i) => ({ ...generateRandomPlayer(i, 18, 33), agent: null }));

describe('contract packages', () => {
    it('accepts exactly the ask the talks screen shows, for any length, fee and clause', () => {
        players.forEach((player, i) => {
            const years = 1 + (i % 5);
            const signingFee = (i % 3) * 20000;
            const releaseClause = i % 2 ? Math.round(marketValue(player) * 1.5) : 0;
            const ask = settlingWage(player as never, club as never, world as never, { years, signingFee, releaseClause });
            const terms = { signingFee: signingFee / factor, releaseClause };
            expect(evaluateContractOffer(player, club, ask / factor, years, terms).verdict).toBe('accept');
            if (ask > 260) expect(evaluateContractOffer(player, club, (ask - 5) / factor, years, terms).verdict).not.toBe('accept');
        });
    });

    it('asks more for a length he does not want, less with a signing-on fee or a release clause', () => {
        const player = players.find(p => preferredContractYears(p) === 4)!;
        const ask = (terms: object) => settlingWage(player as never, club as never, world as never, terms);
        expect(ask({ years: 1 })).toBeGreaterThan(ask({ years: 4 }));
        expect(ask({ years: 4, signingFee: 50000 })).toBeLessThan(ask({ years: 4 }));
        expect(ask({ years: 4, releaseClause: marketValue(player) })).toBeLessThan(ask({ years: 4 }));
        expect(releaseClauseDiscount(player, marketValue(player) * 3)).toBe(0);
    });

    it('veterans want the longest deal', () => {
        expect(preferredContractYears({ age: 32, skill: 70, potential: 70 })).toBeGreaterThanOrEqual(4);
    });

    it('tracks the rounds left and the break in talks', () => {
        expect(talksRoundsLeft({ talks: { season: 2, failed: 1 } }, 2)).toBe(TALKS_ROUNDS - 1);
        expect(talksRoundsLeft({ talks: { season: 1, failed: 2 } }, 2)).toBe(TALKS_ROUNDS);
        expect(talksOnHold({ talks: { season: 2, failed: 0, resumeSeason: 2, resumeWeek: 9 } }, 2, 6)).toBe(9);
        expect(talksOnHold({ talks: { season: 2, failed: 0, resumeSeason: 2, resumeWeek: 9 } }, 2, 9)).toBeNull();
    });
});

describe('countering a bid', () => {
    const offer = { id: 'o', amount: 100000, ceiling: 120000 };
    it('agrees up to the buyer limit', () => {
        const res = counterIncomingBid(offer, 115000);
        expect(res.outcome).toBe('agreed');
        expect(res.offer?.amount).toBe(115000);
    });
    it('makes one final offer, then walks away', () => {
        const first = counterIncomingBid(offer, 150000);
        expect(first.outcome).toBe('final');
        expect(first.offer?.amount).toBe(120000);
        expect(counterIncomingBid(first.offer!, 150000).outcome).toBe('withdrawn');
    });
});

describe('loan offers', () => {
    const aiClubs = [1, 2, 3, 4].flatMap(tier => Array.from({ length: 6 }, (_, i) => ({ name: `T${tier}-${i}`, tier, strength: 90 - tier * 12 })));
    it('gives stable offers with a role and a wage share', () => {
        const player = { id: 7, skill: 55, potential: 75 };
        const a = loanOffers(player, { aiClubs, playerTier: 2 }, 3);
        expect(a).toEqual(loanOffers(player, { aiClubs, playerTier: 2 }, 3));
        expect(a.length).toBe(3);
        const lowest = a.find(o => o.tier === 4)!;
        const same = a.find(o => o.tier === 2)!;
        expect(lowest.wageShare).toBeLessThan(same.wageShare);
        expect(lowest.boost).toBeGreaterThanOrEqual(same.boost);
    });
});
