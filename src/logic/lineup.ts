import { MatchEngine, type ElevenSlot } from './match';
import { getFormationSlots } from './formationLayouts';
import { positionFitScore } from './player';
import type { Player } from '../types/game';

export type LineupId = number | string | null;

export const lineupSize = (formationId: string): number => {
    return getFormationSlots(formationId).length;
};

export const roleForSlotIndex = (formationId: string, index: number): string => {
    return getFormationSlots(formationId)[index]?.role || 'CM';
};

// The engine's own best-XI picker, flattened to a plain array of player ids
// (or null for an unfillable slot).
export function buildAutoLineup(squad: Player[], formationId: string): LineupId[] {
    const eleven = MatchEngine.getBestEleven(squad, formationId);
    const size = lineupSize(formationId);
    const ids: LineupId[] = eleven.map(e => e.player.id);
    while (ids.length < size) ids.push(null);
    return ids.slice(0, size);
}

// Carries a manually-built lineup across a formation change by matching each
// new detailed slot with the best compatible player from the previous lineup,
// then filling gaps from the rest of the squad.
export function remapLineupForFormation(
    prevLineupIds: LineupId[] | null | undefined,
    prevFormationId: string,
    newFormationId: string,
    squad: Player[]
): LineupId[] {
    const previousPlayers = (prevLineupIds || [])
        .map((id, index) => ({ id, oldRole: roleForSlotIndex(prevFormationId, index) }))
        .filter((entry): entry is { id: number | string; oldRole: string } => entry.id !== null && entry.id !== undefined && squad.some(p => p.id === entry.id));
    const squadById = new Map(squad.map(p => [p.id, p]));
    const slots = getFormationSlots(newFormationId);
    const size = lineupSize(newFormationId);
    const result: LineupId[] = new Array(size).fill(null);
    const used = new Set<number | string>();

    slots.forEach((slot, index) => {
        const previousMatch = previousPlayers
            .filter(entry => !used.has(entry.id))
            .map(entry => {
                const player = squadById.get(entry.id)!;
                return {
                    ...entry,
                    player,
                    score: positionFitScore(player.position, slot.role),
                    oldSlotScore: entry.oldRole === slot.role ? 1 : 0
                };
            })
            .sort((a, b) => b.score - a.score || b.oldSlotScore - a.oldSlotScore || b.player.skill - a.player.skill)[0];
        if (previousMatch && previousMatch.score > 0) {
            result[index] = previousMatch.id;
            used.add(previousMatch.id);
        }
    });

    slots.forEach((slot, index) => {
        if (result[index]) return;
        const best = squad
            .filter(p => !used.has(p.id))
            .map(player => ({ player, score: positionFitScore(player.position, slot.role) }))
            .sort((a, b) => b.score - a.score || b.player.skill - a.player.skill)[0];
        if (best) {
            result[index] = best.player.id;
            used.add(best.player.id);
        }
    });

    return result;
}

// Places `playerId` into `slotIndex`, swapping with whoever already occupies
// that slot (if `playerId` was elsewhere in the lineup) so nobody appears twice.
export function assignSlot(lineupIds: LineupId[], slotIndex: number, playerId: number | string): LineupId[] {
    const next = [...lineupIds];
    const previousOccupant = next[slotIndex] ?? null;
    const currentIndexOfPlayer = next.indexOf(playerId);
    if (currentIndexOfPlayer !== -1) {
        next[currentIndexOfPlayer] = previousOccupant;
    }
    next[slotIndex] = playerId;
    return next;
}

export function clearSlot(lineupIds: LineupId[], slotIndex: number): LineupId[] {
    const next = [...lineupIds];
    next[slotIndex] = null;
    return next;
}

// Resolves a (possibly empty/stale) lineup into renderable {player, naturalFit}
// entries, falling back to the engine's auto-pick when there's no valid
// manual lineup for this formation yet.
export function resolveLineupEntries(
    squad: Player[],
    formationId: string,
    lineupIds: LineupId[] | null | undefined
): Array<ElevenSlot | null> {
    const size = lineupSize(formationId);
    const hasManualLineup = Array.isArray(lineupIds) && lineupIds.length === size && lineupIds.some(id => id !== null);
    if (!hasManualLineup) {
        return MatchEngine.getBestEleven(squad, formationId);
    }
    return lineupIds.map((id, i) => {
        if (!id) return null;
        const player = squad.find(p => p.id === id);
        if (!player) return null;
        const role = roleForSlotIndex(formationId, i);
        return { player, naturalFit: player.position === role };
    });
}
