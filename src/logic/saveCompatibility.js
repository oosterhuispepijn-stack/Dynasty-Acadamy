import { migrateGameState } from './engine';

export const SAVE_SCHEMA_VERSION = 4;
export const PLAYER_CLUB_ID = 'player-club';

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const finitePositiveInteger = value => Number.isInteger(value) && value > 0;

export function derivePlayerIdCounter(saveData) {
    const candidates = [
        ...(saveData?.club?.squad || []),
        ...(saveData?.club?.academy || []),
        ...(saveData?.scoutReports || []),
        ...(saveData?.transferTargets || []),
        ...((saveData?.world?.recruitmentTargets || []).map(target => target?.player)),
        saveData?.world?.agentOffer?.player,
        ...((saveData?.world?.incomingOffers || []).map(offer => offer?.player))
    ].filter(Boolean);
    const highestId = candidates.reduce((highest, player) => {
        const numericId = typeof player.id === 'number'
            ? player.id
            : (/^\d+$/.test(String(player.id ?? '')) ? Number(player.id) : NaN);
        return Number.isSafeInteger(numericId) && numericId >= 0 ? Math.max(highest, numericId) : highest;
    }, 0);
    return highestId + 1;
}

export function migrateSaveData(rawData) {
    if (!isObject(rawData) || !isObject(rawData.club)) {
        throw new Error('Save data must contain a club object.');
    }
    if (rawData.schemaVersion !== undefined
        && (!finitePositiveInteger(rawData.schemaVersion) || rawData.schemaVersion > SAVE_SCHEMA_VERSION)) {
        throw new Error('This save uses an unsupported schema version.');
    }

    const migrated = migrateGameState(rawData.club, rawData.world, rawData);
    const playerIdCounter = finitePositiveInteger(rawData.playerIdCounter)
        ? rawData.playerIdCounter
        : derivePlayerIdCounter(migrated);
    return { ...migrated, schemaVersion: SAVE_SCHEMA_VERSION, playerIdCounter };
}

export function validateImportedSave(parsed) {
    if (!isObject(parsed)) throw new Error('The selected file is not a save object.');
    if (parsed.schemaVersion !== undefined
        && (!finitePositiveInteger(parsed.schemaVersion) || parsed.schemaVersion > SAVE_SCHEMA_VERSION)) {
        throw new Error('This save uses an unsupported schema version.');
    }
    const data = isObject(parsed.data) ? parsed.data : parsed;
    if (!isObject(data.club)) throw new Error('The selected file does not contain club data.');
    if (typeof data.club.name !== 'string' || !data.club.name.trim()) {
        throw new Error('The selected save has no valid club name.');
    }
    ['squad', 'academy'].forEach(field => {
        if (data.club[field] !== undefined && !Array.isArray(data.club[field])) {
            throw new Error(`Invalid club ${field} data.`);
        }
    });
    ['schedule', 'scoutReports', 'transferTargets', 'completedTaskIds'].forEach(field => {
        if (data[field] !== undefined && !Array.isArray(data[field])) {
            throw new Error(`Invalid ${field} data.`);
        }
    });
    if (data.world !== undefined && !isObject(data.world)) throw new Error('Invalid world data.');
    if (data.week !== undefined && !finitePositiveInteger(data.week)) throw new Error('Invalid week value.');
    if (data.season !== undefined && !finitePositiveInteger(data.season)) throw new Error('Invalid season value.');
    if (data.day !== undefined && (!finitePositiveInteger(data.day) || data.day > 7)) throw new Error('Invalid day value.');

    return migrateSaveData(data);
}

function replaceClubName(value, oldName, newName) {
    if (typeof value !== 'string' || !oldName || oldName === newName) return value;
    return value.split(oldName).join(newName);
}

function renameNestedReferences(value, oldName, newName) {
    if (Array.isArray(value)) return value.map(item => renameNestedReferences(item, oldName, newName));
    if (!isObject(value)) return replaceClubName(value, oldName, newName);
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, renameNestedReferences(item, oldName, newName)]));
}

export function renamePlayerClub(club, world, schedule, requestedName) {
    const newName = requestedName?.trim();
    if (!newName || newName === club.name) return { club, world, schedule };
    if ((world?.aiClubs || []).some(aiClub => aiClub.name.toLocaleLowerCase() === newName.toLocaleLowerCase())) {
        return { club, world, schedule };
    }
    const oldName = club.name;
    const clubId = club.id || PLAYER_CLUB_ID;
    return {
        club: { ...renameNestedReferences(club, oldName, newName), id: clubId, name: newName },
        world: { ...renameNestedReferences(world, oldName, newName), playerClubId: clubId },
        schedule: renameNestedReferences(schedule || [], oldName, newName)
    };
}

export function isPlayerFixtureTeam(match, side, club) {
    const idKey = side === 'home' ? 'homeClubId' : 'awayClubId';
    const nameKey = side === 'home' ? 'home' : 'away';
    return match?.[idKey] === club?.id || (!match?.[idKey] && match?.[nameKey] === club?.name);
}

export function comparablePlayers({ club, scoutReports, transferTargets, world }) {
    const sources = [
        ...(club?.squad || []),
        ...(club?.academy || []),
        ...(scoutReports || []),
        ...(transferTargets || []),
        world?.agentOffer?.player,
        ...((world?.recruitmentTargets || []).map(target => target?.player))
    ].filter(Boolean);
    const seen = new Set();
    return sources.filter(player => {
        const key = String(player.id);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}
