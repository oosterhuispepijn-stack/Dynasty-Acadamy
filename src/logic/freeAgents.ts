// Free agents: unattached players who sign for wages only (no transfer fee).
// A fresh pool appears when each transfer window opens (weeks 1 and 17), priced just below
// the club's league level. Signing requires an open window and respects administration wage limits.

import { TRANSFER_WINDOWS, isTransferWindowOpen, money } from './constants.js';
import { marketWage } from './finance.ts';
import { generateRandomPlayer } from './player.js';
import { FREE_AGENT_AGE, FREE_AGENT_COUNT, FREE_AGENT_QUALITY_GAP, FREE_AGENT_YEARS } from './rules.ts';
import { registerPlayerIfFree, syncClubRegistration, isExempt } from './registration.ts';
import { settlingInMorale } from './transfers.js';
import type { Club, Player, World } from '../types/game.ts';

/** Refreshes the free agent pool when a transfer window opens or when missing during a window. */
export function refreshFreeAgentsState(
    club: Club,
    world: World,
    week: number,
    playerIdCounter: number
): { world: World; playerIdCounter: number } {
    const opens = TRANSFER_WINDOWS.some((w) => w.from === week);
    if (!opens && Array.isArray(world.freeAgents)) {
        return { world, playerIdCounter };
    }
    if (!opens && !isTransferWindowOpen(week)) {
        return { world, playerIdCounter };
    }

    const tier = world.playerTier ?? 2;
    const tierClubs = (world.aiClubs || []).filter((c) => c.tier === tier);
    const level =
        tierClubs.length > 0
            ? tierClubs.reduce((sum, c) => sum + (c.strength ?? 60), 0) / tierClubs.length
            : 60;

    let nextId = playerIdCounter;
    const pool: Player[] = Array.from({ length: FREE_AGENT_COUNT }, (_, i) => {
        const id = nextId + i;
        const draw = () =>
            generateRandomPlayer(id, FREE_AGENT_AGE[0], FREE_AGENT_AGE[1], false, {
                qualityBonus: level - FREE_AGENT_QUALITY_GAP - 60 - 10
            }) as Player;
        let candidate = draw();
        for (let attempt = 0; attempt < 20; attempt++) {
            if ((candidate.skill ?? 0) <= level) break;
            candidate = draw();
        }
        const askingWage = marketWage(candidate, club, world);
        return { ...candidate, freeAgent: true, askingWage };
    });

    nextId += FREE_AGENT_COUNT;
    return {
        world: { ...world, freeAgents: pool },
        playerIdCounter: nextId
    };
}

/** Signs a free agent at his asking wage during an open window. */
export function signFreeAgentPlayer(
    club: Club,
    world: World,
    week: number,
    season: number,
    id: number | string
): { club: Club; world: World; message: string } {
    const pool = world.freeAgents || [];
    const target = pool.find((p) => p.id === id);
    if (!target) {
        return { club, world, message: '' };
    }
    if (!isTransferWindowOpen(week)) {
        return { club, world, message: 'Free agents can only be signed in a transfer window.' };
    }

    const wage = target.askingWage ?? marketWage(target, club, world);
    if (world.finance?.administration) {
        const wages = (club.squad || []).map((x) => x.contract?.wage ?? 0).sort((a, b) => a - b);
        const median = wages[Math.floor(wages.length / 2)] ?? 0;
        if (wage > median) {
            return {
                club,
                world,
                message: `The club is in administration: only free agents on up to ${money(median)}/week (the squad's median wage).`
            };
        }
    }

    const years = (target.age ?? 25) >= 30 ? FREE_AGENT_YEARS[1] : FREE_AGENT_YEARS[0];
    const morale = settlingInMorale(target);
    const signed: Player = {
        ...target,
        freeAgent: false,
        morale,
        contract: { ...target.contract, wage, years, type: 'professional' }
    };

    let nextClub: Club = { ...club, squad: [...(club.squad || []), signed] };
    let nextWorld: World = { ...world, freeAgents: pool.filter((p) => p.id !== id) };

    const synced = syncClubRegistration(nextClub, nextWorld, season);
    nextClub = synced.club;
    nextWorld = synced.world;
    nextClub = registerPlayerIfFree(nextClub, id, season, week);

    const listed = (nextClub.registration?.domestic || []).includes(id) || isExempt(target);
    const note = listed ? '' : ' (no registration place free: he cannot play until one opens)';
    const message = `${target.name} signs as a free agent on ${money(wage)}/week for ${years} year(s)${note}.`;

    return { club: nextClub, world: nextWorld, message };
}
