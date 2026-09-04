import { randInt, chance, pick } from './rng';
import { isTransferWindowOpen } from './constants';
import { displayPositionForAge, marketValue, wageDemand, generateRandomPlayer } from './player';
import { staffTraitBonus } from './staff';

export { isTransferWindowOpen };

// GDD #16: whether a player would accept a move to the buying club.
export function playerAcceptsMove(player, club, context = {}) {
    const prestige = club.prestige || 50;
    const tier = context.tier || 2;
    let score = 50;

    switch (player.decisionProfile) {
        case 'ambitious':
            score += (prestige - 55) * 0.8 + (2 - tier) * 12;
            break;
        case 'loyal':
            score -= 15;
            score += (player.morale < 45 ? 25 : 0);
            break;
        case 'financial':
            score += context.wageOffer && context.wageOffer >= wageDemand(player, prestige) ? 30 : -20;
            break;
        default: // professional
            score += (prestige - 50) * 0.4 + (context.playingTime ? 15 : 0);
    }

    if (player.careerGoal === 'Champions League football' && tier > 1) score -= 15;
    if (player.careerGoal === 'First-team playing time') score += context.playingTime ? 20 : -10;
    if (player.careerGoal === 'Financial security' && context.wageOffer >= wageDemand(player, prestige) * 1.1) score += 20;
    if (player.careerGoal === 'Become a club legend') score -= 20;

    return { accepts: score >= 50 || chance(Math.max(0.05, score / 100)), score };
}

// Adaptability softens (or worsens) the settling-in dip for a new signing.
export function settlingInMorale(player) {
    const adaptability = player.personality?.adaptability ?? 10;
    return Math.max(30, Math.min(90, Math.round(55 + (adaptability - 10) * 2.5)));
}

// Selling-club response to a bid (GDD #19 negotiation stages).
export function evaluateBid(player, bidAmount) {
    const value = marketValue(player);
    if (bidAmount >= value * 1.1) return { verdict: 'accept' };
    if (bidAmount >= value * 0.85) return { verdict: 'counter', counter: Math.round(value * 1.12) };
    return { verdict: 'reject', counter: Math.round(value * 1.25) };
}

// Wage negotiation for a renewal or new contract (GDD #30).
export function evaluateContractOffer(player, club, wageOffer, years) {
    const demand = wageDemand(player, club.prestige || 50);
    const agentBlocks = player.agent && player.agent.aggression >= 8 && chance(0.25);
    if (agentBlocks) {
        return { verdict: 'agent-block', demand, message: `${player.agent.name} is blocking the renewal - he wants a bigger club or a bigger fee.` };
    }
    const loyaltyBonus = ((player.personality?.loyalty ?? 10) - 10) * 0.02;
    const negotiationBonus = staffTraitBonus(club, 'recruiter', 'negotiation') * 0.015;
    const threshold = demand * (1 - loyaltyBonus - negotiationBonus);
    if (wageOffer >= threshold) {
        return { verdict: 'accept', demand, agentFee: player.agent ? player.agent.fee : 0 };
    }
    if (wageOffer >= threshold * 0.85) {
        return { verdict: 'counter', demand: Math.round(threshold), message: 'Close - he wants a little more.' };
    }
    return { verdict: 'reject', demand: Math.round(threshold), message: 'The offer was dismissed as far too low.' };
}

// Weekly AI interest in your players (GDD #19/#20).
export function generateIncomingOffers(club, world, week) {
    if (!isTransferWindowOpen(week)) return [];
    const offers = [];
    const rankedSquad = [...(club.squad || [])].sort((a, b) => b.skill - a.skill);
    const listedIds = new Set(club.transferList || []);
    const candidates = [...new Map([
        ...rankedSquad.slice(0, 8),
        ...rankedSquad.filter(player => listedIds.has(player.id))
    ].map(player => [player.id, player])).values()];
    candidates.forEach(player => {
        const listed = listedIds.has(player.id);
        const probability = (listed ? 0.35 : 0.06) + (player.skill > 75 ? 0.08 : 0);
        if (!chance(probability)) return;
        const eligibleBuyers = world.aiClubs.filter(c => c.tier <= (world.playerTier || 2));
        const buyer = pick(eligibleBuyers.length ? eligibleBuyers : world.aiClubs);
        if (!buyer) return;
        const value = marketValue(player);
        offers.push({
            id: `offer-${week}-${player.id}-${randInt(1, 9999)}`,
            playerId: player.id,
            playerName: player.name,
            from: buyer.name,
            amount: Math.round(value * (listed ? (0.9 + randInt(0, 25) / 100) : (0.7 + randInt(0, 30) / 100))),
            sellOn: chance(0.4) ? 10 : 0,
            expiresWeek: week + 2
        });
    });
    return offers;
}

// Unsolicited agent offers pushing their clients at you (GDD #20).
export function generateAgentOffer(playerIdCounter, week) {
    if (!isTransferWindowOpen(week) || !chance(0.25)) return null;
    const player = generateRandomPlayer(playerIdCounter, 18, 29, false, { scoutedLevel: 1 });
    return {
        player,
        askingPrice: Math.round(marketValue(player) * 0.85),
        message: `${player.agent?.name || 'An agent'} is offering ${player.name} (${displayPositionForAge(player.position, player.age)}, ${player.age}) around the market.`
    };
}

// Loans (GDD #31): loaned players develop faster and return at season end.
export function canLoanOut(player) {
    if (player.age < 17) return { allowed: false, reason: 'U17 players cannot go on loan yet.' };
    if (player.loanedTo) return { allowed: false, reason: 'Already out on loan.' };
    return { allowed: true };
}

export function loanDestination(world) {
    const lowerTier = world.aiClubs.filter(c => c.tier >= (world.playerTier || 2));
    return pick(lowerTier.length ? lowerTier : world.aiClubs)?.name || 'Harbor Town';
}

// Training/development compensation when an academy player is poached (GDD #14).
export function poachingCompensation(player) {
    const base = marketValue(player) * 0.35;
    const trainingComp = Math.round(base * 0.6);
    const developmentComp = Math.round(base * 0.4);
    return { trainingComp, developmentComp, sellOn: 15, total: trainingComp + developmentComp };
}
