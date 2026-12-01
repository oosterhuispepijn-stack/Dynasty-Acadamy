// Transfer compensation and clauses (Priority 1, Phase H).
//
// - Training compensation: per season trained (aged 15-21 at the club, at least one) by academy
//   level, 10k/20k/40k/70k/100k. Paid when a club takes an academy player: a raid or walkout.
//   A player is compensated for once (`trainingCompPaid`).
// - Graduate departures (sold, poached, walked out) leave an appearance clause: 25k/50k/100k at
//   10, 25, and 50 senior appearances at the buyer.
// - Every sale with fee > 0 carries a performance add-on (10% at 25 apps); a graduate sale also
//   carries a buy-back (2x fee for 3 seasons).
// - Illegal approaches are fined and logged in `world.disciplinary`.

import { isTransferWindowOpen, money } from './constants.js';
import { makeInboxItem } from './events.js';
import { marketValue } from './player.js';
import { pick, randInt } from './rng.js';
import {
    ADDON_APPEARANCES,
    ADDON_SHARE,
    APPEARANCE_CLAUSE_SEASONS,
    APPEARANCE_MILESTONES,
    BUY_BACK_MULTIPLIER,
    BUY_BACK_SEASONS,
    DEPARTED_APPS_REGULAR,
    DEPARTED_APPS_SQUAD,
    ILLEGAL_APPROACH_COMPENSATION,
    ILLEGAL_APPROACH_FINE,
    SCHOLARSHIP_AGE,
    SIGNING_COMP_ACADEMY_LEVEL,
    SIGNING_COMP_MAX_AGE,
    TRAINING_COMP_PER_SEASON
} from './rules.ts';
import type { Club, DisciplinaryEntry, Player, TransferClause, World } from '../types/game.ts';

/** Seasons a player trained at the club aged 15-21 (at least 1). */
export function seasonsTrained(player: Partial<Player>): number {
    return Math.max(1, player.clubHistory?.clubSeasons15to21 ?? 0);
}

/** Training compensation owed for an academy graduate leaving this club. */
export function trainingCompensation(club: Partial<Club>, player: Partial<Player>): number {
    const level = Math.max(1, Math.min(5, Math.trunc(club.academyLevel ?? 1)));
    return TRAINING_COMP_PER_SEASON[level - 1] * seasonsTrained(player);
}

/**
 * Training compensation owed by this club when signing a young player (age <= 23):
 * seasons trained aged 15-21 elsewhere (1..7) at a level-3 academy rate.
 */
export function signingCompensation(player: Partial<Player>): number {
    const age = player.age ?? 99;
    if (age > SIGNING_COMP_MAX_AGE) return 0;
    const seasons = Math.max(1, Math.min(7, Math.min(age, 21) - 15 + 1));
    return TRAINING_COMP_PER_SEASON[SIGNING_COMP_ACADEMY_LEVEL - 1] * seasons;
}

/** Whether the player was developed by the club (homegrown, intake, or trained aged 15-21). */
export function isGraduate(player: Partial<Player>): boolean {
    return Boolean(
        player.homegrown ||
        player.intakeClass ||
        (player.clubHistory?.clubSeasons15to21 ?? 0) >= 1
    );
}

/** A raid's payment: `{ training, development }`. */
export function poachingPayment(
    club: Partial<Club>,
    player: Player
): { training: number; development: number } {
    const development = Math.round(marketValue(player) * 0.35 * 0.4);
    const training = player.trainingCompPaid ? 0 : trainingCompensation(club, player);
    return { training, development };
}

function clauseId(kind: string, player: Partial<Player>, season: number): string {
    return `${kind}-${player.id}-${season}-${randInt(1000, 9999)}`;
}

/** Records appearance, add-on, and buy-back clauses left behind by a departure. */
export function recordDepartureClauses(
    world: World,
    season: number,
    player: Player,
    buyer: string,
    fee: number,
    kind: 'sale' | 'poached' | 'walkout'
): World {
    const list: TransferClause[] = [...(world.transferClauses || [])];
    const snapshot: Partial<Player> = {
        id: player.id,
        name: player.name,
        skill: player.skill,
        age: player.age
    };

    if (isGraduate(player)) {
        list.push({
            id: clauseId('apps', player, season),
            type: 'appearances',
            playerId: player.id,
            playerName: player.name,
            club: buyer,
            season,
            expiresSeason: season + APPEARANCE_CLAUSE_SEASONS,
            milestones: APPEARANCE_MILESTONES.map(([apps, amount]) => ({ apps, amount })),
            paid: [],
            apps: 0,
            player: snapshot,
            reason: kind
        });
    }

    if (kind === 'sale' && fee > 0) {
        list.push({
            id: clauseId('addon', player, season),
            type: 'addon',
            playerId: player.id,
            playerName: player.name,
            club: buyer,
            season,
            expiresSeason: season + APPEARANCE_CLAUSE_SEASONS,
            milestones: [{ apps: ADDON_APPEARANCES, amount: Math.round(fee * ADDON_SHARE) }],
            paid: [],
            apps: 0,
            player: snapshot
        });
        if (isGraduate(player)) {
            list.push({
                id: clauseId('buyback', player, season),
                type: 'buyBack',
                playerId: player.id,
                playerName: player.name,
                club: buyer,
                season,
                expiresSeason: season + BUY_BACK_SEASONS,
                price: Math.round(fee * BUY_BACK_MULTIPLIER),
                player: { ...player }
            });
        }
    }

    return { ...world, transferClauses: list };
}

/** Settles training compensation & appearance clause when an academy player walks out. */
export function settleWalkoutCompensation(
    club: Club,
    world: World,
    season: number,
    player: Player
): { club: Club; world: World; line: string | null } {
    if (player.trainingCompPaid || (player.age ?? 0) < SCHOLARSHIP_AGE) {
        return { club, world, line: null };
    }
    const amount = trainingCompensation(club, player);
    const aiPick = pick(world.aiClubs || []);
    const buyer = player.approachedBy || aiPick?.name || 'Another club';
    const nextClub: Club = { ...club, balance: club.balance + amount };
    const nextWorld = recordDepartureClauses(world, season, player, buyer, 0, 'walkout');
    const line = `${player.name} joined ${buyer}: training compensation ${money(amount)} (${seasonsTrained(player)} season(s) trained).`;
    return { club: nextClub, world: nextWorld, line };
}

/** Season end: advances departed players' appearances, pays milestone bonuses once, and expires old clauses. */
export function processTransferClauses(
    club: Club,
    world: World,
    season: number
): { club: Club; world: World; lines: string[] } {
    const lines: string[] = [];
    let income = 0;
    const kept: TransferClause[] = [];

    for (const c of world.transferClauses || []) {
        if (c.type === 'buyBack') {
            if (season < c.expiresSeason && !c.used) {
                kept.push(c);
            }
            continue;
        }
        const buyerClub = (world.aiClubs || []).find((x) => x.name === c.club);
        const strength = buyerClub?.strength ?? 60;
        const skill = c.player?.skill ?? 50;
        const [lo, hi] = skill >= strength - 5 ? DEPARTED_APPS_REGULAR : DEPARTED_APPS_SQUAD;
        const apps = (c.apps ?? 0) + randInt(lo, hi);
        const paid = [...(c.paid || [])];

        for (const m of c.milestones || []) {
            if (apps >= m.apps && !paid.includes(m.apps)) {
                income += m.amount;
                paid.push(m.apps);
                const what = c.type === 'addon' ? 'performance add-on' : 'appearance payment';
                lines.push(`${c.playerName} reached ${m.apps} appearances at ${c.club}: ${what} of ${money(m.amount)}.`);
            }
        }

        const allPaid = paid.length >= (c.milestones || []).length;
        const expired = season >= c.expiresSeason;
        if (!allPaid && !expired) {
            kept.push({ ...c, apps, paid });
        }
    }

    const nextClub = income > 0 ? { ...club, balance: club.balance + income } : club;
    return {
        club: nextClub,
        world: { ...world, transferClauses: kept },
        lines
    };
}

/** Re-signs a graduate via his buy-back clause if open window, affordable, and unblocked. */
export function activateBuyBackClause(params: {
    club: Club;
    world: World;
    week: number;
    season: number;
    clauseId: string;
    spendingBlockFn: (kind: 'transfer' | 'upgrade', amount: number) => string | null;
}): { club: Club; world: World; playerId: number | string | null; message: string } {
    const { club, world, week, season, clauseId: id, spendingBlockFn } = params;
    const clause = (world.transferClauses || []).find((c) => c.id === id);
    if (!clause) {
        return { club, world, playerId: null, message: '' };
    }
    if (!isTransferWindowOpen(week)) {
        return { club, world, playerId: null, message: 'Buy-backs can only be used in a transfer window.' };
    }
    const price = clause.price ?? 0;
    if (club.balance < price) {
        return { club, world, playerId: null, message: `The buy-back costs ${money(price)}.` };
    }
    const block = spendingBlockFn('transfer', price);
    if (block) {
        return { club, world, playerId: null, message: block };
    }

    const snapshot = clause.player as Player;
    const yearsAway = Math.max(0, season - clause.season);
    const player: Player = {
        ...snapshot,
        age: (snapshot.age ?? 18) + yearsAway,
        transferListed: false,
        loanedTo: null
    };

    const nextClub: Club = {
        ...club,
        balance: club.balance - price,
        squad: [...(club.squad || []), player]
    };
    const nextClauses = (world.transferClauses || []).filter(
        (x) => !(x.playerId === clause.playerId && x.type !== 'buyBack') && x.id !== id
    );
    const msg = `${player.name} is back: bought back from ${clause.club} for ${money(price)}.`;
    const inboxItem = makeInboxItem(week, season, 'result', 'Buy-back', msg);

    return {
        club: nextClub,
        world: {
            ...world,
            transferClauses: nextClauses,
            inbox: [inboxItem, ...(world.inbox || [])].slice(0, 120)
        },
        playerId: player.id,
        message: msg
    };
}

/** Logs an illegal approach fine and compensation paid to the club (keeps last 30). */
export function appendIllegalApproachLog(
    world: World,
    season: number,
    week: number,
    offender: string,
    playerName: string
): World {
    const entry: DisciplinaryEntry = {
        season,
        week,
        offender,
        player: playerName,
        fine: ILLEGAL_APPROACH_FINE,
        compensation: ILLEGAL_APPROACH_COMPENSATION
    };
    const next = [...(world.disciplinary || []), entry].slice(-30);
    return { ...world, disciplinary: next };
}

/** Settles the weekly tick's pending raids and illegal approaches into clauses & disciplinary logs. */
export function settlePendingDeparturesState(world: World, season: number, week: number): World {
    let nextWorld = world;
    for (const raid of world.pendingDepartures || []) {
        const player = raid.player as Player | undefined;
        const buyer = typeof raid.buyer === 'string' ? raid.buyer : 'A rival club';
        if (player) {
            nextWorld = recordDepartureClauses(nextWorld, season, player, buyer, 0, 'poached');
        }
    }
    for (const inc of world.pendingIllegal || []) {
        const offender = typeof inc.offender === 'string' ? inc.offender : 'A rival club';
        const player = typeof inc.player === 'string' ? inc.player : 'Academy prospect';
        nextWorld = appendIllegalApproachLog(nextWorld, season, week, offender, player);
    }
    return {
        ...nextWorld,
        pendingDepartures: [],
        pendingIllegal: []
    };
}
