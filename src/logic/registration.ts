// Squad registration and homegrown rules (Priority 1, Phase E).
//
// - A senior list (`club.registration.domestic`, ids) holds at most 25 players. A full list
//   needs 8 homegrown players, at least 4 of them club-trained; each missing one removes one of
//   the 25 places (at most 4 association-trained players count towards the 8).
// - Players 21 or younger at the season's start (their age during the season) need no place
//   and may always play.
// - Club-trained: 3 seasons at this club aged 15-21; homegrown: 3 seasons in the country aged
//   15-21 (club-trained counts), from `clubHistory` (Phase D).
// - Lists are set at the end of each transfer window (weeks 5 and 20); a list the manager did not
//   confirm is registered automatically. Between windows a player may only be added if a legal
//   place is free. Continental matches use their own list (`continental`), same rules.
// - Only eligible players are in the team the match engine gets, so manual line-ups, the best
//   XI, the AI and live substitutions all respect it. Below 14 eligible seniors, academy players
//   aged 16+ may play as emergency cover.

import { TRANSFER_WINDOWS } from './constants';
import { makeInboxItem } from './events';
import { topUpAiSquad } from './league';
import { chance } from './rng';
import {
    AI_CLUB_TRAINED_SHARE,
    AI_SQUAD_SIZE_RANGE,
    EMERGENCY_ACADEMY_MIN_AGE,
    EMERGENCY_ELIGIBLE_MIN,
    LIST_CLUB_TRAINED_MIN,
    LIST_EXEMPT_MAX_AGE,
    LIST_HOMEGROWN_MIN,
    MIGRATION_HOMEGROWN_SHARE,
    SQUAD_LIST_PLACES,
    TRAINED_SEASONS
} from './rules.ts';
import { migrateClubYouthContracts } from './youthContracts.ts';
import type { Club, ClubRegistration, Player, PlayerClubHistory, World } from '../types/game.ts';

export type RegistrationCompetition = 'domestic' | 'continental';

/** 3 seasons at the club aged 15-21 (falls back to `homegrown` if clubHistory is absent). */
export function isClubTrained(player: Player): boolean {
    if (player.clubHistory) {
        return (player.clubHistory.clubSeasons15to21 ?? 0) >= TRAINED_SEASONS;
    }
    return player.homegrown === true;
}

/** 3 seasons in the country aged 15-21 (club-trained players are homegrown too). */
export function isHomegrown(player: Player): boolean {
    if (isClubTrained(player)) return true;
    return (player.clubHistory?.countrySeasons15to21 ?? 0) >= TRAINED_SEASONS;
}

/** 21 or younger at the season's start: no registration place needed. */
export function isExempt(player: Player): boolean {
    return (player.age ?? 0) <= LIST_EXEMPT_MAX_AGE;
}

/** How many of the 25 places a list of (non-exempt) players opens, given its homegrown mix. */
export function capacity(listedPlayers: Player[]): number {
    const ct = listedPlayers.filter((p) => isClubTrained(p)).length;
    const assoc = listedPlayers.filter((p) => isHomegrown(p) && !isClubTrained(p)).length;
    const counted = Math.min(
        LIST_HOMEGROWN_MIN,
        Math.min(ct, LIST_HOMEGROWN_MIN) + Math.min(assoc, LIST_HOMEGROWN_MIN - LIST_CLUB_TRAINED_MIN)
    );
    return SQUAD_LIST_PLACES - (LIST_HOMEGROWN_MIN - counted);
}

function listedSeniors(squad: Player[], ids: Array<number | string>): Player[] {
    return squad.filter((p) => !isExempt(p) && ids.includes(p.id));
}

/** Returns an error message when a list violates registration rules, or `null` when legal. */
export function validateRegistration(squad: Player[], ids: Array<number | string>): string | null {
    const onList = listedSeniors(squad, ids);
    const cap = capacity(onList);
    if (onList.length > cap) {
        const ct = onList.filter((p) => isClubTrained(p)).length;
        const hg = onList.filter((p) => isHomegrown(p)).length;
        return `${onList.length} players need a place but only ${cap} are open (${hg} homegrown, ${ct} club-trained on the list).`;
    }
    return null;
}

function bySkillDesc(list: Player[]): Player[] {
    return [...list].sort((a, b) => (b.skill ?? 0) - (a.skill ?? 0));
}

/**
 * The strongest legal list: club-trained first (up to 8), association-trained to fill the
 * homegrown places (up to 4), then the best of the rest while places are open.
 */
export function autoList(squad: Player[]): Array<number | string> {
    const need = squad.filter((p) => !isExempt(p));
    const ct = bySkillDesc(need.filter((p) => isClubTrained(p)));
    const assoc = bySkillDesc(need.filter((p) => isHomegrown(p) && !isClubTrained(p)));
    const chosen: Player[] = ct.slice(0, LIST_HOMEGROWN_MIN);
    const room = Math.min(LIST_HOMEGROWN_MIN - chosen.length, LIST_HOMEGROWN_MIN - LIST_CLUB_TRAINED_MIN);
    if (room > 0) {
        chosen.push(...assoc.slice(0, room));
    }
    const cap = capacity(chosen);
    const chosenIds = new Set(chosen.map((p) => p.id));
    const rest = bySkillDesc(need.filter((p) => !chosenIds.has(p.id)));
    for (const p of rest) {
        if (chosen.length >= cap) break;
        chosen.push(p);
    }
    return chosen.map((p) => p.id);
}

function availableForMatch(player: Player): boolean {
    const weeksOut = player.injury?.weeksOut ?? 0;
    return !(player.injury && weeksOut > 0) && (player.suspension ?? 0) <= 0 && !player.loanedTo;
}

/**
 * The players allowed to play a competition: exempt or listed seniors, plus academy players
 * 16+ as emergency cover when fewer than 14 eligible seniors are available.
 */
export function eligibleSquad(club: Club, continental = false): Player[] {
    const squad = club.squad || [];
    const reg = club.registration;
    if (!reg) return squad;
    const key: RegistrationCompetition = continental ? 'continental' : 'domestic';
    const ids = reg[key] || [];
    const out = squad.filter((p) => isExempt(p) || ids.includes(p.id));
    if (out.filter(availableForMatch).length < EMERGENCY_ELIGIBLE_MIN) {
        const cover = (club.academy || []).filter(
            (p) => (p.age ?? 0) >= EMERGENCY_ACADEMY_MIN_AGE && !p.loanedTo
        );
        out.push(...cover);
    }
    return out;
}

/** An AI club's eligible squad (AI clubs register automatically under the same rules). */
export function aiEligible(squad: Player[]): Player[] {
    const list = squad || [];
    const len = list.length;
    // Fast path: if at most 17 non-exempt seniors (minimum legal capacity), every player is eligible.
    let needCount = 0;
    for (let i = 0; i < len; i++) {
        if ((list[i].age ?? 0) > LIST_EXEMPT_MAX_AGE) needCount++;
    }
    if (needCount <= SQUAD_LIST_PLACES - LIST_HOMEGROWN_MIN) {
        return list;
    }
    const ids = new Set(autoList(list));
    const out: Player[] = [];
    for (let i = 0; i < len; i++) {
        const p = list[i];
        if ((p.age ?? 0) <= LIST_EXEMPT_MAX_AGE || ids.has(p.id)) out.push(p);
    }
    return out;
}

/** The open window's key (`<season>-<window>`) or `null` outside the transfer windows. */
export function windowKey(season: number, week: number): string | null {
    const win = TRANSFER_WINDOWS.find((w) => week >= w.from && week <= w.to);
    return win ? `${season}-${win.name}` : null;
}

/** The window whose deadline is the end of this week, or `null`. */
export function deadlineWindow(week: number): string | null {
    return TRANSFER_WINDOWS.find((w) => week === w.to)?.name ?? null;
}

function rollHistory(player: Player, clubTrainedShare: number): Player {
    const h: PlayerClubHistory = {
        ...(player.clubHistory || { clubSeasons15to21: 0, countrySeasons15to21: 0 })
    };
    if (chance(MIGRATION_HOMEGROWN_SHARE)) {
        h.countrySeasons15to21 = Math.max(h.countrySeasons15to21 ?? 0, TRAINED_SEASONS);
        if (clubTrainedShare > 0 && chance(clubTrainedShare)) {
            h.clubSeasons15to21 = Math.max(h.clubSeasons15to21 ?? 0, TRAINED_SEASONS);
        }
    }
    h.hgStatusSet = true;
    return { ...player, clubHistory: h };
}

function markPlayerHistory(player: Player, firstMigration: boolean, academy: boolean): Player {
    if (player.clubHistory?.hgStatusSet) return player;
    if (player.homegrown && firstMigration) {
        const h: PlayerClubHistory = {
            ...(player.clubHistory || { clubSeasons15to21: 0, countrySeasons15to21: 0 })
        };
        h.clubSeasons15to21 = Math.max(h.clubSeasons15to21 ?? 0, TRAINED_SEASONS);
        h.countrySeasons15to21 = Math.max(h.countrySeasons15to21 ?? 0, TRAINED_SEASONS);
        h.hgStatusSet = true;
        return { ...player, clubHistory: h };
    }
    if (academy || player.homegrown) {
        const h: PlayerClubHistory = {
            ...(player.clubHistory || { clubSeasons15to21: 0, countrySeasons15to21: 0 }),
            hgStatusSet: true
        };
        return { ...player, clubHistory: h };
    }
    return rollHistory(player, 0);
}

/**
 * Homegrown statuses, AI squads at 22-28 with their statuses, a registration list for a club
 * without one, and dropped players pruned from the lists. Safe to run at any time.
 */
export function syncClubRegistration(
    club: Club,
    world: World,
    season: number
): { club: Club; world: World } {
    let nextClub = migrateClubYouthContracts(club, season);
    let nextWorld = { ...world };
    const first = !nextWorld.registrationMigrated;

    nextClub = {
        ...nextClub,
        squad: (nextClub.squad || []).map((p) => markPlayerHistory(p, first, false)),
        academy: (nextClub.academy || []).map((p) => markPlayerHistory(p, first, true))
    };

    const aiClubs = nextWorld.aiClubs || [];
    const needsAiTopUp = first || aiClubs.some((c) => (c.squad || []).length < AI_SQUAD_SIZE_RANGE[0]);
    if (needsAiTopUp) {
        nextWorld = {
            ...nextWorld,
            aiClubs: aiClubs.map((c) => {
                const topped = topUpAiSquad(c);
                const squad = (topped.squad || []).map((p: Player) =>
                    p.clubHistory?.hgStatusSet ? p : rollHistory(p, AI_CLUB_TRAINED_SHARE)
                );
                return { ...topped, squad };
            })
        };
    }

    nextWorld.registrationMigrated = true;

    const squad = nextClub.squad || [];
    const squadIds = new Set(squad.map((p) => p.id));
    const currentReg = nextClub.registration;
    let nextReg: ClubRegistration;
    if (!currentReg) {
        const ids = autoList(squad);
        nextReg = { domestic: ids, continental: [...ids], confirmedWindow: null };
    } else {
        nextReg = {
            ...currentReg,
            domestic: (currentReg.domestic || []).filter((id) => squadIds.has(id)),
            continental: (currentReg.continental || []).filter((id) => squadIds.has(id))
        };
    }

    return {
        club: { ...nextClub, registration: nextReg },
        world: nextWorld
    };
}

/** Puts a player on or off a registration list; returns updated club or error string. */
export function setPlayerRegistered(
    club: Club,
    playerId: number | string,
    on: boolean,
    continental: boolean,
    season: number,
    week: number
): { club: Club; error: string | null } {
    const squad = club.squad || [];
    const key: RegistrationCompetition = continental ? 'continental' : 'domestic';
    const currentReg = club.registration || { domestic: [], continental: [], confirmedWindow: null };
    const ids = [...(currentReg[key] || [])];
    const open = windowKey(season, week) !== null;

    if (!on) {
        if (!open) {
            return { club, error: 'Registration is locked until the next transfer window.' };
        }
        return {
            club: {
                ...club,
                registration: { ...currentReg, [key]: ids.filter((id) => id !== playerId) }
            },
            error: null
        };
    }

    if (ids.includes(playerId)) {
        return { club, error: null };
    }

    ids.push(playerId);
    const err = validateRegistration(squad, ids);
    if (err) {
        return { club, error: err };
    }
    return {
        club: {
            ...club,
            registration: { ...currentReg, [key]: ids }
        },
        error: null
    };
}

/** Registers the strongest legal domestic and continental lists. */
export function autoRegisterClub(club: Club): Club {
    const ids = autoList(club.squad || []);
    const currentReg = club.registration || { domestic: [], continental: [], confirmedWindow: null };
    return {
        ...club,
        registration: {
            ...currentReg,
            domestic: ids,
            continental: [...ids]
        }
    };
}

/** Confirms this window's domestic and continental lists after validating both. */
export function confirmClubRegistration(
    club: Club,
    season: number,
    week: number
): { club: Club; ok: boolean; message: string } {
    const key = windowKey(season, week);
    if (!key) {
        return { club, ok: false, message: 'Lists can only be confirmed during a transfer window.' };
    }
    const squad = club.squad || [];
    const reg = club.registration || { domestic: [], continental: [], confirmedWindow: null };
    const domErr = validateRegistration(squad, reg.domestic || []);
    if (domErr) return { club, ok: false, message: domErr };
    const contErr = validateRegistration(squad, reg.continental || []);
    if (contErr) return { club, ok: false, message: contErr };
    return {
        club: {
            ...club,
            registration: { ...reg, confirmedWindow: key }
        },
        ok: true,
        message: 'Squad lists registered.'
    };
}

/** Adds a new senior (signing or promotion) to both lists if a legal place is free. */
export function registerPlayerIfFree(
    club: Club,
    playerId: number | string,
    season: number,
    week: number
): Club {
    const afterDom = setPlayerRegistered(club, playerId, true, false, season, week).club;
    return setPlayerRegistered(afterDom, playerId, true, true, season, week).club;
}

/** End of week check: at a window deadline, unconfirmed or illegal lists are registered automatically. */
export function processRegistrationWeek(
    club: Club,
    world: World,
    season: number,
    week: number
): { club: Club; world: World } {
    const name = deadlineWindow(week);
    if (!name) return { club, world };
    const key = `${season}-${name}`;
    const squad = club.squad || [];
    const reg = club.registration || { domestic: [], continental: [], confirmedWindow: null };
    const confirmed = reg.confirmedWindow === key;
    const legal =
        validateRegistration(squad, reg.domestic || []) === null &&
        validateRegistration(squad, reg.continental || []) === null;
    if (confirmed && legal) {
        return { club, world };
    }
    const nextClub = autoRegisterClub(club);
    const item = makeInboxItem(
        week,
        season,
        'board',
        'Squad registered automatically',
        `The ${name} deadline passed without confirmed lists, so the strongest legal lists were registered for you.`
    );
    return {
        club: nextClub,
        world: {
            ...world,
            inbox: [item, ...(world.inbox || [])].slice(0, 120)
        }
    };
}
