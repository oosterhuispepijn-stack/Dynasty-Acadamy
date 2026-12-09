import { managerEdge } from './manager.ts';
import { rand, randInt, chance, pick } from './rng';
import { isTransferWindowOpen, ageGroupMinAge } from './constants';
import { displayPositionForAge, marketValue, wageDemand, generateRandomPlayer } from './player';
import { staffSystemAbility, staffTraitBonus } from './staff';
import { maxYears } from './youthContracts.ts';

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
/**
 * The share of his wage demand a player settles for: loyal players take less,
 * and a good recruiter or a negotiating manager talks the price down.
 */
export function contractSettleFactor(player, club) {
    const loyaltyBonus = ((player.personality?.loyalty ?? 10) - 10) * 0.02;
    const recruiterAbility = staffSystemAbility(club, 'recruiter', ['negotiation', 'manManagement']);
    const negotiationBonus = recruiterAbility * 0.0012 + staffTraitBonus(club, 'recruiter', 'negotiation') * 0.015
        + managerEdge(club, 'negotiation') * 0.05;
    return 1 - loyaltyBonus - negotiationBonus;
}

// ---- Contract talks, modelled on how renewals are negotiated in real football ----
// A deal is a package, not just a wage: the length, a signing-on fee (paid in
// equal yearly instalments, as Premier League rule T.17 requires) and an
// optional release clause all move what the player's agent asks for. Agents
// give a club a few rounds; after that, talks break down for a while.
export const TALKS_ROUNDS = 3;
export const TALKS_COOLDOWN_WEEKS = 4;
const LENGTH_MISMATCH = 0.03;     // per year away from the length he wants
const FINAL_YEAR_LEVERAGE = 0.05; // in his last year he can walk away for free
const SIGNING_FEE_VALUE = 1.1;    // guaranteed money is worth a little more to him
const MAX_CLAUSE_DISCOUNT = 0.1;  // a cheap release clause is worth up to 10% of the wage

/** The contract length the player wants: veterans want security, rising talents a short deal to renegotiate. */
export function preferredContractYears(player) {
    const longest = Math.max(1, maxYears(player.age));
    let wanted = 4;
    if (player.age >= 30) wanted = longest;
    else if (player.age <= 23 && (player.potential ?? 0) - (player.skill ?? 0) >= 8) wanted = 3;
    return Math.min(longest, wanted);
}

/** The lowest release clause a club may write in: 75% of his market value. */
export function minReleaseClause(player) {
    return Math.max(10000, Math.round((marketValue(player) * 0.75) / 10000) * 10000);
}

/** How much of his wage a player gives up for a release clause: the full 10% at market value, nothing at 3x value. */
export function releaseClauseDiscount(player, clause) {
    if (!clause || clause <= 0) return 0;
    const ratio = clause / Math.max(1, marketValue(player));
    return MAX_CLAUSE_DISCOUNT * Math.max(0, Math.min(1, (3 - ratio) / 2));
}

/** What the agent asks per week for these terms, before a signing-on fee and before league wage scaling. */
export function contractAskRaw(player, club, terms = {}) {
    const preferred = preferredContractYears(player);
    const years = terms.years ?? preferred;
    let multiplier = 1 + LENGTH_MISMATCH * Math.abs(years - preferred);
    if (player.contract?.type === 'professional' && (player.contract?.years ?? 0) <= 1) multiplier += FINAL_YEAR_LEVERAGE;
    multiplier -= releaseClauseDiscount(player, terms.releaseClause);
    return wageDemand(player, club.prestige || 50) * contractSettleFactor(player, club) * multiplier;
}

/** The weekly value of a signing-on fee spread over the contract, as the player sees it. */
export function signingFeeWeekly(signingFee, years) {
    if (!signingFee || signingFee <= 0) return 0;
    return (signingFee * SIGNING_FEE_VALUE) / (52 * Math.max(1, years));
}

/** The week talks with this player reopen, or null when you can talk now. */
export function talksOnHold(player, season, week) {
    const t = player.talks;
    if (!t || t.resumeSeason !== season || week >= t.resumeWeek) return null;
    return t.resumeWeek;
}

/** Offers left before the agent walks away from the table. */
export function talksRoundsLeft(player, season) {
    const t = player.talks;
    if (!t || t.season !== season) return TALKS_ROUNDS;
    return Math.max(0, TALKS_ROUNDS - (t.failed ?? 0));
}

/**
 * The agent's answer to a package. `wageOffer` and `terms.signingFee` are in
 * raw units (before league wage scaling); the release clause is in money.
 */
export function evaluateContractOffer(player, club, wageOffer, years, terms = {}) {
    const length = years ?? preferredContractYears(player);
    const demand = wageDemand(player, club.prestige || 50);
    const agentBlocks = player.agent && player.agent.aggression >= 8 && chance(0.25);
    if (agentBlocks) {
        return { verdict: 'agent-block', demand, message: `${player.agent.name} is blocking the renewal - he wants a bigger club or a bigger fee.` };
    }
    const threshold = contractAskRaw(player, club, { years: length, releaseClause: terms.releaseClause });
    const feeWeekly = signingFeeWeekly(terms.signingFee, length);
    const counterWage = Math.max(0, threshold - feeWeekly);
    if (wageOffer + feeWeekly >= threshold) {
        return { verdict: 'accept', demand, agentFee: player.agent ? player.agent.fee : 0 };
    }
    if (wageOffer + feeWeekly >= threshold * 0.85) {
        return { verdict: 'counter', demand: Math.round(threshold), counterWage, message: 'Close - he wants a little more.' };
    }
    return { verdict: 'reject', demand: Math.round(threshold), counterWage, message: 'The offer was dismissed as far too low.' };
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
        const amount = Math.round(value * (listed ? (0.9 + randInt(0, 25) / 100) : (0.7 + randInt(0, 30) / 100)));
        offers.push({
            id: `offer-${week}-${player.id}-${randInt(1, 9999)}`,
            playerId: player.id,
            playerName: player.name,
            from: buyer.name,
            amount,
            // The most the buyer will pay if you counter; never shown to you.
            ceiling: Math.max(amount, Math.round(Math.min(amount * (1.08 + rand() * 0.22), value * 1.35))),
            sellOn: chance(0.4) ? 10 : 0,
            expiresWeek: week + 2
        });
    });
    // A release clause below what he is worth now gets paid, and the club cannot refuse it.
    (club.squad || []).forEach(player => {
        const clause = player.contract?.releaseClause;
        if (!clause || offers.some(o => o.playerId === player.id)) return;
        if (marketValue(player) < clause * 0.9 || !chance(0.25)) return;
        const buyers = (world.aiClubs || []).filter(c => c.tier <= (world.playerTier || 2));
        const buyer = pick(buyers.length ? buyers : world.aiClubs || []);
        if (!buyer) return;
        offers.push({
            id: `offer-${week}-${player.id}-clause`,
            playerId: player.id,
            playerName: player.name,
            from: buyer.name,
            amount: clause,
            ceiling: clause,
            sellOn: 0,
            releaseClause: true,
            expiresWeek: week + 1
        });
    });
    return offers;
}

/**
 * Your counter to a bid for one of your players. The buyer agrees to any price
 * up to its private ceiling. Above it, they come back once with a final offer
 * at their ceiling, and walk away if you push again.
 */
export function counterIncomingBid(offer, ask) {
    const ceiling = offer.ceiling ?? Math.round(offer.amount * 1.12);
    if (ask <= ceiling) return { outcome: 'agreed', offer: { ...offer, amount: Math.max(offer.amount, Math.round(ask)), agreed: true } };
    if (!offer.finalOffer) return { outcome: 'final', offer: { ...offer, amount: ceiling, finalOffer: true } };
    return { outcome: 'withdrawn', offer: null };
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

// Real loans are about minutes: a club promises a role and pays part of the
// wage, and the parent club can recall him in the winter window.
export const LOAN_ROLES = {
    starter: { label: 'Starter', boost: 1.4, note: 'Plays most weeks' },
    rotation: { label: 'Rotation', boost: 1.25, note: 'Shares the position' },
    squad: { label: 'Squad player', boost: 1.1, note: 'Mostly on the bench' }
};

function hashString(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
}

/**
 * Up to three loan offers for a player this season: lower-league clubs that
 * would start him, and a club nearer your level that offers fewer minutes but
 * pays more of his wage. The same for a player all season.
 */
export function loanOffers(player, world, season = 1) {
    const clubs = (world?.aiClubs || []).filter(c => c && c.name);
    if (clubs.length === 0) return [];
    const myTier = world.playerTier || 2;
    const seed = hashString(`${player.id}-${season}`);
    const lowest = Math.max(...clubs.map(c => c.tier ?? myTier));
    const pickTier = (t, salt) => {
        const list = clubs.filter(c => (c.tier ?? myTier) === Math.min(lowest, t));
        return list.length ? list[(seed + salt * 7919) % list.length] : null;
    };
    const seen = new Set();
    return [pickTier(myTier + 2, 1), pickTier(myTier + 1, 2), pickTier(myTier, 3)]
        .filter(c => c && !seen.has(c.name) && seen.add(c.name))
        .map(c => {
            const gap = (player.skill ?? 50) - (c.strength ?? 60);
            const role = gap >= -4 ? 'starter' : gap >= -12 ? 'rotation' : 'squad';
            const tierGap = Math.max(0, (c.tier ?? myTier) - myTier);
            const wageShare = tierGap === 0 ? 100 : tierGap === 1 ? 50 : 25;
            return { club: c.name, tier: c.tier ?? myTier, strength: c.strength ?? 60, role, wageShare, boost: LOAN_ROLES[role].boost };
        });
}

// Training/development compensation when an academy player is poached (GDD #14).
export function poachingCompensation(player) {
    const base = marketValue(player) * 0.35;
    const trainingComp = Math.round(base * 0.6);
    const developmentComp = Math.round(base * 0.4);
    return { trainingComp, developmentComp, sellOn: 15, total: trainingComp + developmentComp };
}
