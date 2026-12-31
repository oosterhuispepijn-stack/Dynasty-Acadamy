import { chance } from './rng';
import { LEAGUE_TIERS } from './constants';
import { FACILITY_UPKEEP_BY_TIER } from './rules';
import type { Club, World } from '../types/game';

export interface WeeklyFinancesBreakdown {
    income: {
        tickets: number;
        merchandise: number;
        broadcast: number;
        sponsorship: number;
        total: number;
    };
    expenses: {
        squadWages: number;
        academyWages: number;
        staffWages: number;
        maintenance: number;
        academyCosts: number;
        scoutingCosts: number;
        debtInterest: number;
        total: number;
    };
    net: number;
}

export interface SponsorOffer {
    id: string;
    name: string;
    weekly: number;
    seasons: number;
    description: string;
}

// GDD #21: full weekly balance sheet.
export function computeWeeklyFinances(
    club: Club,
    world: Partial<World> | null | undefined,
    options: { incomeMultiplier?: number } = {}
): WeeklyFinancesBreakdown {
    const incomeMultiplier = options.incomeMultiplier ?? 1;
    const tier = world?.playerTier || 2;
    const tierConfig = LEAGUE_TIERS[tier - 1];
    const hardcore = club.hardcoreRules;

    const attendanceRate = 0.5 + (club.reputation || 50) / 200; // 0.5 - 1.0
    const ticketYield = hardcore?.reducedTicketYield ? 15 : 25;
    const tickets = Math.round(club.stadium.capacity * attendanceRate * ticketYield * incomeMultiplier);
    const merchandise = Math.round((club.reputation || 50) * 360 * incomeMultiplier);
    const broadcast = Math.round(tierConfig.broadcast * incomeMultiplier);
    // Baseline (un-signed) sponsorship floor. A negotiated `sponsorDeal.weekly`
    // scales higher with reputation/prestige (see generateSponsorOffers).
    const sponsorship = Math.round((club.sponsorDeal?.weekly ?? (hardcore?.reducedSponsorIncome ? 4000 : 22000)) * incomeMultiplier);

    const squad = club.squad;
    let squadWages = 0;
    if (squad) {
        for (let i = 0; i < squad.length; i++) {
            squadWages += squad[i].contract?.wage || 0;
        }
    }
    // A loan club pays its agreed share of a loaned player's wage.
    const academy = club.academy;
    let academyWages = 0;
    if (academy) {
        for (let i = 0; i < academy.length; i++) {
            const p = academy[i];
            const wage = p.contract?.type === 'professional' ? p.contract.wage : 250;
            const share = p.loanedTo ? (p.loanWageShare ?? 0) / 100 : 0;
            academyWages += Math.round(wage * (1 - share));
        }
    }
    let staffWages = 0;
    let scoutCount = 0;
    const staffList = club.staffList;
    if (staffList) {
        for (let i = 0; i < staffList.length; i++) {
            const s = staffList[i];
            staffWages += s.wage || 0;
            if (s.role === 'youthScout' || s.role === 'recruiter') scoutCount++;
        }
    }
    const legacyStaff = club.staff;
    if (legacyStaff) {
        for (const k in legacyStaff) {
            const s = legacyStaff[k];
            if (s) staffWages += s.wage || 0;
        }
    }

    let facilityLevels = 0;
    const facilities = club.facilities;
    if (facilities) {
        for (const k in facilities) facilityLevels += facilities[k];
    }
    const upkeepFactor = FACILITY_UPKEEP_BY_TIER[Math.max(1, Math.min(4, Math.trunc(tier))) - 1];
    const maintenance = Math.round(club.stadium.capacity * 1.2 + facilityLevels * 1500 * upkeepFactor);
    const academyCosts = (club.academyLevel || 1) * 2000;
    const scoutingCosts = scoutCount * 800 + 500;
    const debtInterest = club.debt > 0 ? Math.round(club.debt * 0.005) : 0;

    const income = tickets + merchandise + broadcast + sponsorship;
    const expenses = squadWages + academyWages + staffWages + maintenance + academyCosts + scoutingCosts + debtInterest;

    return {
        income: { tickets, merchandise, broadcast, sponsorship, total: income },
        expenses: { squadWages, academyWages, staffWages, maintenance, academyCosts, scoutingCosts, debtInterest, total: expenses },
        net: income - expenses
    };
}

// Negative balances become tracked debt with interest (GDD #21).
export function settleBalance(club: Pick<Club, 'balance' | 'debt'>, net: number): { balance: number; debt: number } {
    let balance = club.balance + net;
    let debt = club.debt || 0;
    if (balance < 0) {
        debt += -balance;
        balance = 0;
    } else if (debt > 0 && balance > 0) {
        const repayment = Math.min(debt, Math.round(balance * 0.25));
        debt -= repayment;
        balance -= repayment;
    }
    return { balance, debt };
}

// Sponsorship negotiation (GDD #21): offers scale with reputation & prestige.
export function generateSponsorOffers(club: Pick<Club, 'reputation' | 'prestige'>): SponsorOffer[] {
    const base = 8000 + (club.reputation || 50) * 250 + (club.prestige || 50) * 150;
    return [
        { id: 'safe', name: 'SteadyCorp', weekly: Math.round(base * 0.9), seasons: 3, description: 'Reliable long-term partner.' },
        { id: 'bold', name: 'ApexWear', weekly: Math.round(base * 1.15), seasons: 2, description: 'Higher money, shorter deal.' },
        { id: 'gamble', name: 'NovaBet', weekly: Math.round(base * (chance(0.5) ? 1.45 : 1.05)), seasons: 1, description: 'Big one-season punt.' }
    ];
}

export function stadiumExpansionCost(capacity: number): number {
    return Math.round(capacity * 180 + 250000);
}

export function stadiumExpansionSeats(capacity: number): number {
    return Math.min(8000, Math.max(1000, Math.round(capacity * 0.4)));
}

export function boardConfidenceDelta(result: string, position: number, tier: number): number {
    let delta = result === 'W' ? 2 : result === 'D' ? 0 : -2;
    if (position <= 4) delta += 1;
    if (position >= 15) delta -= 1;
    if (tier === 1 && position <= 6) delta += 1;
    return delta;
}
