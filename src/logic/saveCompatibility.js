import { migrateGameState } from './engine';

export const SAVE_SCHEMA_VERSION = 5;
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

// ---------- Save-slot records (the list stored in localStorage) ----------

export const MAX_SLOT_NAME_LENGTH = 80;
// localStorage holds ~5 MB per origin, so a larger file can never be stored.
export const MAX_IMPORT_BYTES = 10 * 1024 * 1024;

const cleanText = (value, fallback = '') => (
    typeof value === 'string' && value.trim() ? value.trim().slice(0, MAX_SLOT_NAME_LENGTH) : fallback
);
const finiteOrUndefined = value => (typeof value === 'number' && Number.isFinite(value) ? value : undefined);

// The load screen renders a record's metadata directly, so anything that is not
// a plain string/number (e.g. from a hand-edited import) must never reach JSX:
// React throws on an object child and the menu would crash on every start.
export function sanitizeSaveSummary(summary) {
    if (!isObject(summary)) return undefined;
    const clean = {
        season: finiteOrUndefined(summary.season),
        week: finiteOrUndefined(summary.week),
        day: finiteOrUndefined(summary.day),
        tier: finiteOrUndefined(summary.tier),
        balance: finiteOrUndefined(summary.balance),
        academyLevel: finiteOrUndefined(summary.academyLevel),
        mode: typeof summary.mode === 'string' ? summary.mode : undefined,
        difficulty: typeof summary.difficulty === 'string' ? summary.difficulty : undefined
    };
    return Object.fromEntries(Object.entries(clean).filter(([, value]) => value !== undefined));
}

export function normalizeSaveRecord(record) {
    if (!isObject(record) || !isObject(record.data)) return null;
    const id = typeof record.id === 'string' || typeof record.id === 'number' ? String(record.id) : null;
    if (!id) return null;
    const clubName = cleanText(record.clubName, cleanText(record.data.club?.name, 'Unknown Club'));
    const savedAt = typeof record.savedAt === 'string' && !Number.isNaN(Date.parse(record.savedAt))
        ? record.savedAt
        : new Date(0).toISOString();
    return {
        ...record,
        id,
        slotName: cleanText(record.slotName, clubName),
        clubName,
        managerName: cleanText(record.managerName, 'Academy Director'),
        savedAt,
        summary: sanitizeSaveSummary(record.summary)
    };
}

export function normalizeSaveList(list) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    return list.map(normalizeSaveRecord).filter(record => {
        if (!record || seen.has(record.id)) return false;
        seen.add(record.id);
        return true;
    });
}

// ---------- Club rename ----------

const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Replaces the old club name inside free text, but never inside another club's
// name: renaming "United" must not turn "Steelworks United" into "Steelworks Rovers".
function makeNameReplacer(oldName, newName, protectedNames) {
    const guards = [...new Set(protectedNames)]
        .filter(name => typeof name === 'string' && name.includes(oldName) && name !== oldName)
        .sort((a, b) => b.length - a.length);
    const pattern = new RegExp([...guards, oldName].map(escapeRegExp).join('|'), 'g');
    return value => {
        if (typeof value !== 'string' || !value.includes(oldName)) return value;
        return value.replace(pattern, match => (match === oldName ? newName : match));
    };
}

function renameNestedReferences(value, replace) {
    if (Array.isArray(value)) return value.map(item => renameNestedReferences(item, replace));
    if (!isObject(value)) return replace(value);
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, renameNestedReferences(item, replace)]));
}

export function renamePlayerClub(club, world, schedule, requestedName) {
    const newName = requestedName?.trim();
    if (!newName) return { club, world, schedule, error: 'Enter a club name.' };
    if (newName === club.name) return { club, world, schedule };
    if (newName.length > MAX_SLOT_NAME_LENGTH) {
        return { club, world, schedule, error: `Club names can be at most ${MAX_SLOT_NAME_LENGTH} characters.` };
    }
    const aiNames = (world?.aiClubs || []).map(aiClub => aiClub.name);
    if (aiNames.some(name => name.toLocaleLowerCase() === newName.toLocaleLowerCase())) {
        return { club, world, schedule, error: `${newName} is already the name of another club.` };
    }
    const oldName = club.name;
    const clubId = club.id || PLAYER_CLUB_ID;
    const replace = makeNameReplacer(oldName, newName, aiNames);
    return {
        club: { ...renameNestedReferences(club, replace), id: clubId, name: newName },
        world: { ...renameNestedReferences(world, replace), playerClubId: clubId },
        schedule: renameNestedReferences(schedule || [], replace)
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
