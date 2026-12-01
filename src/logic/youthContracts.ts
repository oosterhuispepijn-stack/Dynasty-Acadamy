import type {
    Club,
    FormerPlayerRecord,
    Player,
    PlayerClubHistory,
    PlayerContract,
    World
} from '../types/game';
import {
    ACADEMY_RETAIN_POTENTIAL,
    FIRST_PRO_AGE,
    MAX_CONTRACT_YEARS,
    MAX_CONTRACT_YEARS_UNDER_18,
    OFFER_ACCEPT_BASE,
    OFFER_ACCEPT_RANGE,
    OFFER_AGENT_WEIGHT,
    OFFER_AMBITION_PENALTY,
    OFFER_AMBITION_PRESTIGE,
    OFFER_APPROACH_PENALTY,
    OFFER_FAMILY_TRUST_WEIGHT,
    OFFER_LOYALTY_WEIGHT,
    OFFER_PATHWAY_BONUS,
    REGISTRATION_MAX_AGE,
    RELEASE_PRESTIGE_COST,
    RETAIN_DEADLINE_WEEK,
    RETAIN_PRO_YEARS,
    RETAIN_REMINDER_WEEKS,
    RETAIN_SCHOLARSHIP_YEARS,
    RIVAL_APPROACH_BASE,
    RIVAL_APPROACH_FROM_WEEK,
    RIVAL_APPROACH_PER_POTENTIAL,
    SCHOLARSHIP_AGE,
    SCHOLARSHIP_WAGE,
    SCHOLARSHIP_YEARS,
    TRAINING_AGE_WINDOW
} from './rules';
import { makeInboxItem } from './events';
import { wageDemand } from './player';
import { chance, pick } from './rng';

export function ladderType(age: number): 'registration' | 'scholarship' | 'professional' {
    if (age <= REGISTRATION_MAX_AGE) return 'registration';
    if (age < FIRST_PRO_AGE) return 'scholarship';
    return 'professional';
}

export function maxYears(age: number): number {
    if (age <= REGISTRATION_MAX_AGE) return 1;
    if (age < FIRST_PRO_AGE) return SCHOLARSHIP_YEARS[1];
    if (age < 18) return MAX_CONTRACT_YEARS_UNDER_18;
    return MAX_CONTRACT_YEARS;
}

export function offerRefusal(age: number, kind: string, years: number): string | null {
    if (kind === 'professional' && age < FIRST_PRO_AGE) {
        return `Players under ${FIRST_PRO_AGE} cannot sign a professional contract.`;
    }
    const maxAllowed = maxYears(age);
    if (years > maxAllowed) {
        return `At ${age} the longest contract allowed is ${maxAllowed} year(s).`;
    }
    return null;
}

export function historyOf(p: Player, season: number, estimate: boolean): PlayerClubHistory {
    if (p.clubHistory) return p.clubHistory;
    const age = p.age;
    const [lo, hi] = TRAINING_AGE_WINDOW;
    const past = Math.max(0, Math.min(age, hi + 1) - lo);
    const homegrown = Boolean(p.homegrown);
    const [clubSeasons, countrySeasons, joinedAge] = estimate && homegrown
        ? [past, past, Math.min(age, age - past)]
        : [0, 0, age];
    return {
        joinedSeason: season - (age - joinedAge),
        joinedAge,
        clubSeasons15to21: clubSeasons,
        countrySeasons15to21: countrySeasons,
        estimated: estimate
    };
}

export function migrateClubYouthContracts(club: Club, season: number): Club {
    const mapList = (list: Player[], isAcademy: boolean): Player[] =>
        (list || []).map(p => {
            const clubHistory = historyOf(p, season, true);
            const age = p.age;
            const prev = p.contract || { wage: SCHOLARSHIP_WAGE, years: 1, type: ladderType(age) };
            const years = prev.years ?? 1;
            let contract: PlayerContract;
            if (isAcademy) {
                const kind = prev.type === 'professional' && age >= FIRST_PRO_AGE
                    ? 'professional'
                    : ladderType(age);
                contract = {
                    ...prev,
                    type: kind,
                    years: Math.max(1, Math.min(maxYears(age), years))
                };
            } else {
                contract = {
                    ...prev,
                    years: Math.min(MAX_CONTRACT_YEARS, years)
                };
            }
            return { ...p, clubHistory, contract };
        });

    return {
        ...club,
        squad: mapList(club.squad, false),
        academy: mapList(club.academy, true)
    };
}

export function needsDecision(p: Player): boolean {
    const years = p.contract?.years ?? 1;
    return years <= 1 && p.age >= REGISTRATION_MAX_AGE && p.age <= 21;
}

export function retainContract(
    p: Player,
    club: Club,
    marketWageFn?: (player: Player, club: Club) => number
): PlayerContract {
    const nextAge = p.age + 1;
    const kind = ladderType(nextAge);
    if (kind === 'registration') {
        return { ...(p.contract || {}), type: 'registration', years: 1, wage: SCHOLARSHIP_WAGE };
    }
    if (kind === 'scholarship') {
        return {
            ...(p.contract || {}),
            type: 'scholarship',
            years: Math.min(RETAIN_SCHOLARSHIP_YEARS, maxYears(nextAge)),
            wage: SCHOLARSHIP_WAGE
        };
    }
    const wage = marketWageFn ? marketWageFn(p, club) : wageDemand(p, club.prestige ?? 50);
    return {
        ...(p.contract || {}),
        type: 'professional',
        years: Math.min(RETAIN_PRO_YEARS, maxYears(nextAge)),
        wage
    };
}

export function acceptChance(p: Player, club: Club): number {
    const trust = p.familyTrust ?? 60;
    const loyalty = p.personality?.loyalty ?? 10;
    const ambition = p.personality?.ambition ?? 10;
    const agent = p.agent?.aggression ?? 0;
    const skills = (club.squad || []).map(x => x.skill).sort((a, b) => a - b);
    const median = skills.length > 0 ? skills[Math.floor(skills.length / 2)] : 100;

    let prob = OFFER_ACCEPT_BASE
        + (trust - 50) * OFFER_FAMILY_TRUST_WEIGHT
        + (loyalty - 10) * OFFER_LOYALTY_WEIGHT
        - agent * OFFER_AGENT_WEIGHT;
    if (ambition >= 15 && (club.prestige ?? 50) < OFFER_AMBITION_PRESTIGE) {
        prob -= OFFER_AMBITION_PENALTY;
    }
    if (p.skill >= median) {
        prob += OFFER_PATHWAY_BONUS;
    }
    if (p.approachedBy) {
        prob -= OFFER_APPROACH_PENALTY;
    }
    return Math.max(OFFER_ACCEPT_RANGE[0], Math.min(OFFER_ACCEPT_RANGE[1], prob));
}

export function releaseCost(potential: number): number {
    const found = RELEASE_PRESTIGE_COST.find(([min]) => potential >= min);
    return found ? found[1] : 0;
}

export function pendingYouthDecisions(club: Club): Player[] {
    return (club.academy || []).filter(
        p => needsDecision(p) && !p.pendingContract && !p.releaseAtSeasonEnd
    );
}

function prependInbox(world: World, week: number, season: number, title: string, body: string): World {
    const item = makeInboxItem(week, season, 'board', title, body, {});
    const inbox = [item, ...(world.inbox || [])].slice(0, 120);
    return { ...world, inbox };
}

export function decideYouthContract(
    club: Club,
    id: number | string,
    retain: boolean,
    marketWageFn?: (player: Player, club: Club) => number
): { club: Club; message: string } {
    const player = (club.academy || []).find(p => p.id === id);
    if (!player) return { club, message: '' };

    if (!retain) {
        const academy = club.academy.map(p => (
            p.id === id
                ? { ...p, releaseAtSeasonEnd: true, releaseReason: 'released', pendingContract: null }
                : p
        ));
        return {
            club: { ...club, academy },
            message: `${player.name} will be released at the end of the season.`
        };
    }

    const contract = retainContract(player, club, marketWageFn);
    const kind = contract.type || 'professional';
    const accepts = kind === 'registration' || chance(acceptChance(player, club));
    if (accepts) {
        const academy = club.academy.map(p => (
            p.id === id
                ? { ...p, pendingContract: { type: kind, years: contract.years, wage: contract.wage }, releaseAtSeasonEnd: false }
                : p
        ));
        return {
            club: { ...club, academy },
            message: `${player.name} accepted a ${contract.years}-year ${kind} for next season.`
        };
    }

    const academy = club.academy.map(p => (
        p.id === id
            ? { ...p, releaseAtSeasonEnd: true, releaseReason: 'rejected' }
            : p
    ));
    return {
        club: { ...club, academy },
        message: `${player.name} turned down the ${kind} and will leave at the end of the season.`
    };
}

export function applyDefaultYouthDecisions(
    club: Club,
    world: World,
    week: number,
    season: number,
    marketWageFn?: (player: Player, club: Club) => number
): { club: Club; world: World } {
    let nextClub = club;
    let nextWorld = world;
    const lines: string[] = [];
    for (const p of pendingYouthDecisions(nextClub)) {
        const retain = p.potential >= ACADEMY_RETAIN_POTENTIAL;
        const res = decideYouthContract(nextClub, p.id, retain, marketWageFn);
        nextClub = res.club;
        if (res.message) lines.push(res.message);
    }
    if (lines.length > 0) {
        nextWorld = prependInbox(nextWorld, week, season, 'Retain-or-release deadline', lines.join(' '));
    }
    return { club: nextClub, world: nextWorld };
}

export function processYouthContractWeek(
    club: Club,
    world: World,
    week: number,
    season: number,
    marketWageFn?: (player: Player, club: Club) => number
): { club: Club; world: World } {
    let nextClub = club;
    let nextWorld = world;

    if (week >= RIVAL_APPROACH_FROM_WEEK && week <= RETAIN_DEADLINE_WEEK) {
        for (const p of pendingYouthDecisions(nextClub)) {
            if (p.age < SCHOLARSHIP_AGE || p.approachedBy) continue;
            const approachChance = RIVAL_APPROACH_BASE
                + Math.max(0, p.potential - 60) * RIVAL_APPROACH_PER_POTENTIAL;
            if (chance(approachChance)) {
                const rivalClub = pick(nextWorld.aiClubs || []);
                const rival = rivalClub?.name || 'A rival club';
                nextClub = {
                    ...nextClub,
                    academy: nextClub.academy.map(x => (x.id === p.id ? { ...x, approachedBy: rival } : x))
                };
                nextWorld = prependInbox(
                    nextWorld,
                    week,
                    season,
                    'Rival approach',
                    `${rival} have approached ${p.name}, whose deal ends this season. Decide on his future before week ${RETAIN_DEADLINE_WEEK}.`
                );
            }
        }
    }

    if ((RETAIN_REMINDER_WEEKS as readonly number[]).includes(week)) {
        const pending = pendingYouthDecisions(nextClub);
        if (pending.length > 0) {
            const names = pending.map(p => p.name);
            nextWorld = prependInbox(
                nextWorld,
                week,
                season,
                'Retain or release',
                `${pending.length} academy deal(s) end this season: ${names.join(', ')}. Decide in the Academy by the end of week ${RETAIN_DEADLINE_WEEK}; undecided players are retained at potential ${ACADEMY_RETAIN_POTENTIAL}+ and released otherwise.`
            );
        }
    }

    if (week === RETAIN_DEADLINE_WEEK) {
        const defaults = applyDefaultYouthDecisions(nextClub, nextWorld, week, season, marketWageFn);
        nextClub = defaults.club;
        nextWorld = defaults.world;
    }

    return { club: nextClub, world: nextWorld };
}

export function processYouthContractsSeasonEnd(
    club: Club,
    world: World,
    week: number,
    season: number,
    marketWageFn?: (player: Player, club: Club) => number,
    walkoutCompFn?: (club: Club, world: World, player: Player) => { club: Club; world: World; line: string | null }
): { club: Club; world: World; events: string[] } {
    const defaults = applyDefaultYouthDecisions(club, world, week, season, marketWageFn);
    let nextClub = defaults.club;
    let nextWorld = defaults.world;

    const events: string[] = [];
    const former: FormerPlayerRecord[] = [...(nextWorld.formerPlayers || [])];
    let prestige = nextClub.prestige ?? 0;
    const kept: Player[] = [];
    const walkouts: Player[] = [];

    for (const p of nextClub.academy || []) {
        if (p.releaseAtSeasonEnd) {
            const cost = releaseCost(p.potential);
            prestige -= cost;
            const reason = p.releaseReason || 'released';
            former.push({
                id: p.id,
                name: p.name,
                position: p.position,
                age: p.age,
                skill: p.skill,
                potential: p.potential,
                season,
                reason,
                careerStats: p.careerStats,
                clubHistory: p.clubHistory
            });
            const costText = cost > 0 ? ` (academy prestige -${cost})` : '';
            if (reason === 'rejected') {
                walkouts.push(p);
                events.push(`${p.name} left the academy after turning down a new deal${costText}.`);
            } else {
                events.push(`${p.name} was released by the academy (potential ${p.potential})${costText}.`);
            }
            continue;
        }
        kept.push(p);
    }

    nextClub = { ...nextClub, academy: kept, prestige: Math.max(0, Math.min(100, prestige)) };
    nextWorld = { ...nextWorld, formerPlayers: former };

    if (walkoutCompFn) {
        for (const p of walkouts) {
            const res = walkoutCompFn(nextClub, nextWorld, p);
            nextClub = res.club;
            nextWorld = res.world;
            if (res.line) events.push(res.line);
        }
    }

    const [lo, hi] = TRAINING_AGE_WINDOW;
    const incrementHistory = (list: Player[]): Player[] =>
        (list || []).map(p => {
            const h = historyOf(p, season, false);
            if (p.age >= lo && p.age <= hi) {
                return {
                    ...p,
                    clubHistory: {
                        ...h,
                        clubSeasons15to21: (h.clubSeasons15to21 || 0) + 1,
                        countrySeasons15to21: (h.countrySeasons15to21 || 0) + 1
                    }
                };
            }
            return { ...p, clubHistory: h };
        });

    nextClub = {
        ...nextClub,
        squad: incrementHistory(nextClub.squad),
        academy: incrementHistory(nextClub.academy)
    };

    return { club: nextClub, world: nextWorld, events };
}

export function applyYouthContractsNewSeason(club: Club, season: number): Club {
    const academy = (club.academy || []).map(p => {
        const clubHistory = historyOf(p, season, false);
        let contract = p.contract;
        if (p.pendingContract) {
            contract = { ...p.pendingContract };
        } else if (p.contract?.type === 'registration' || p.age <= REGISTRATION_MAX_AGE) {
            contract = { ...(p.contract || {}), type: 'registration', years: 1, wage: SCHOLARSHIP_WAGE };
        }
        return {
            ...p,
            clubHistory,
            contract,
            pendingContract: null,
            approachedBy: null,
            releaseAtSeasonEnd: false
        };
    });

    const squad = (club.squad || []).map(p => ({
        ...p,
        clubHistory: historyOf(p, season, false)
    }));

    return { ...club, academy, squad };
}
