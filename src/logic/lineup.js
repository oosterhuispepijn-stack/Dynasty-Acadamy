import { FORMATIONS } from './constants';
import { MatchEngine } from './match';
import { positionGroup } from './player';

const ROLE_ORDER = ['GK', 'DEF', 'MID', 'FWD'];

const roleCounts = (formationId) => {
    const shape = FORMATIONS[formationId] || FORMATIONS['4-3-3'];
    return { GK: 1, DEF: shape.DEF, MID: shape.MID, FWD: shape.FWD };
};

// Start index of each role band within the flat 11-slot lineup array, given
// GK -> DEF -> MID -> FWD ordering (matches getFormationSlots and
// MatchEngine.getBestEleven).
const roleBands = (formationId) => {
    const counts = roleCounts(formationId);
    let cursor = 0;
    const bands = {};
    ROLE_ORDER.forEach(role => {
        bands[role] = { start: cursor, count: counts[role] };
        cursor += counts[role];
    });
    return bands;
};

export const lineupSize = (formationId) => {
    const counts = roleCounts(formationId);
    return counts.GK + counts.DEF + counts.MID + counts.FWD;
};

export const roleForSlotIndex = (formationId, index) => {
    const bands = roleBands(formationId);
    return ROLE_ORDER.find(role => index >= bands[role].start && index < bands[role].start + bands[role].count) || 'MID';
};

// The engine's own best-XI picker, flattened to a plain array of player ids
// (or null for an unfillable slot).
export function buildAutoLineup(squad, formationId) {
    const eleven = MatchEngine.getBestEleven(squad, formationId);
    const size = lineupSize(formationId);
    const ids = eleven.map(e => e.player.id);
    while (ids.length < size) ids.push(null);
    return ids.slice(0, size);
}

// Carries a manually-built lineup across a formation change: players keep
// their role band where possible (your back four stays your back four),
// and any newly-opened slots are auto-filled with the best available player
// for that band.
export function remapLineupForFormation(prevLineupIds, prevFormationId, newFormationId, squad) {
    const prevBands = roleBands(prevFormationId);
    const byBand = { GK: [], DEF: [], MID: [], FWD: [] };
    (prevLineupIds || []).forEach((id, i) => {
        if (!id) return;
        const role = ROLE_ORDER.find(r => i >= prevBands[r].start && i < prevBands[r].start + prevBands[r].count);
        if (role) byBand[role].push(id);
    });

    const newBands = roleBands(newFormationId);
    const size = lineupSize(newFormationId);
    const result = new Array(size).fill(null);
    const used = new Set();

    ROLE_ORDER.forEach(role => {
        const { start, count } = newBands[role];
        let filled = 0;
        for (const id of byBand[role]) {
            if (filled >= count) break;
            if (used.has(id) || !squad.some(p => p.id === id)) continue;
            result[start + filled] = id;
            used.add(id);
            filled++;
        }
        if (filled < count) {
            const matching = squad.filter(p => !used.has(p.id) && positionGroup(p.position) === role).sort((a, b) => b.skill - a.skill);
            for (const p of matching) {
                if (filled >= count) break;
                result[start + filled] = p.id;
                used.add(p.id);
                filled++;
            }
        }
        if (filled < count) {
            const rest = squad.filter(p => !used.has(p.id)).sort((a, b) => b.skill - a.skill);
            for (const p of rest) {
                if (filled >= count) break;
                result[start + filled] = p.id;
                used.add(p.id);
                filled++;
            }
        }
    });

    return result;
}

// Places `playerId` into `slotIndex`, swapping with whoever already occupies
// that slot (if `playerId` was elsewhere in the lineup) so nobody appears twice.
export function assignSlot(lineupIds, slotIndex, playerId) {
    const next = [...lineupIds];
    const previousOccupant = next[slotIndex] ?? null;
    const currentIndexOfPlayer = next.indexOf(playerId);
    if (currentIndexOfPlayer !== -1) {
        next[currentIndexOfPlayer] = previousOccupant;
    }
    next[slotIndex] = playerId;
    return next;
}

export function clearSlot(lineupIds, slotIndex) {
    const next = [...lineupIds];
    next[slotIndex] = null;
    return next;
}

// Resolves a (possibly empty/stale) lineup into renderable {player, naturalFit}
// entries, falling back to the engine's auto-pick when there's no valid
// manual lineup for this formation yet.
export function resolveLineupEntries(squad, formationId, lineupIds) {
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
        return { player, naturalFit: positionGroup(player.position) === role };
    });
}
