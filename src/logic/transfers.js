import { managerEdge } from './manager.ts';
import { rand, randInt, chance, pick } from './rng';
import { isTransferWindowOpen, ageGroupMinAge } from './constants';
import { displayPositionForAge, marketValue, wageDemand, generateRandomPlayer } from './player';
import { staffSystemAbility, staffTraitBonus } from './staff';

export { isTransferWindowOpen };

// ---- Manual sale with a negotiable sell-on clause (GDD #21) ----
// The up-front fee for selling a squad player "now" to a found buyer. Demanding
// a larger sell-on % trades immediate cash for a share of a future resale.
export const MAX_SELL_ON_PCT = 30;
const SELL_NOW_DISCOUNT = 0.9;   // "sell now" fee vs. holding out for a bidding war
const SELL_ON_FEE_TRADEOFF = 0.6; // how hard the up-front fee drops per sell-on point

export function pickSaleBuyer(world, player) {
    const clubs = (world?.aiClubs || []).filter(Boolean);
    if (clubs.length === 0) return 'a rival club';
    // Better players attract stronger clubs.
    const sorted = [...clubs].sort((a, b) => (b.strength || 60) - (a.strength || 60));
    const pool = (player?.skill ?? 50) >= 70 ? sorted.slice(0, Math.max(1, Math.ceil(sorted.length / 4))) : sorted;
    return pick(pool)?.name || clubs[0].name;
}

// Returns { fee, sellOnPct, base, buyer } for selling `player` with `sellOnPct`.
export function computeSaleValuation(player, sellOnPct = 0, world = null) {
    const pct = Math.max(0, Math.min(MAX_SELL_ON_PCT, Math.round(sellOnPct || 0)));
    const base = Math.round(marketValue(player) * SELL_NOW_DISCOUNT);
    const fee = Math.max(1000, Math.round(base * (1 - (pct / 100) * SELL_ON_FEE_TRADEOFF)));
    return { fee, sellOnPct: pct, base, buyer: pickSaleBuyer(world, player) };
}

export function createSellOnClause({ player, buyer, sellOnPct, fee, season }) {
    return {
        id: `soc-${player.id}-${season}-${randInt(1000, 9999)}`,
        playerId: player.id,
        playerName: player.name,
        buyer,
        sellOnPct,
        originalFee: fee,
        season
    };
}

// Season-end resolution of outstanding sell-on clauses. Each active clause has a
// chance the buying club resells the player (once) at a marked-up fee, paying us
// our percentage; unresolved clauses expire after a few seasons. Pure +
// deterministic under setSeed.
export function processSellOnClauses(clauses, season, { resaleChance = 0.35, maxAgeSeasons = 4 } = {}) {
    const survivors = [];
    const payouts = [];
    (clauses || []).forEach(clause => {
        const age = season - clause.season;
        if (clause.sellOnPct > 0 && age >= 1 && chance(resaleChance)) {
            const resaleFee = Math.round(clause.originalFee * (1.2 + rand() * 1.3)); // 1.2x - 2.5x
            const amount = Math.round(resaleFee * clause.sellOnPct / 100);
            payouts.push({ playerName: clause.playerName, buyer: clause.buyer, resaleFee, amount, sellOnPct: clause.sellOnPct });
            // clause consumed on resale
        } else if (age < maxAgeSeasons) {
            survivors.push(clause);
        }
        // else: expired unused
    });
    return { clauses: survivors, payouts };
}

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
    const recruiterAbility = staffSystemAbility(club, 'recruiter', ['negotiation', 'manManagement']);
    const negotiationBonus = recruiterAbility * 0.0012 + staffTraitBonus(club, 'recruiter', 'negotiation') * 0.015
        + managerEdge(club, 'negotiation') * 0.05;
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
    // Loans unlock once a prospect reaches the U17 band (GDD: "loans begin").
    if (player.age < ageGroupMinAge('U17')) return { allowed: false, reason: 'Players must reach the U17 age group before going on loan.' };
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
