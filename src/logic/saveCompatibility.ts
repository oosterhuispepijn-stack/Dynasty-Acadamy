import { migrateGameState } from './engine';
import { LEAGUE_TIERS } from './constants';
import type { Club, Player, SaveData, SaveRecord, SaveSummary, ScheduleMatch, ScheduleWeek, World } from '../types/game';

export const SAVE_SCHEMA_VERSION = 5;
export const PLAYER_CLUB_ID = 'player-club';
export const MAX_IMPORT_BYTES = 10 * 1024 * 1024;
export const MAX_SLOT_NAME_LENGTH = 80;

const isObject = (value: unknown): value is Record<string, unknown> =>
    value !== null && typeof value === 'object' && !Array.isArray(value);
const finitePositiveInteger = (value: unknown): value is number =>
    typeof value === 'number' && Number.isInteger(value) && value > 0;
const cleanText = (value: unknown, fallback: string): string => {
    if (typeof value !== 'string') return fallback;
    const trimmed = value.trim();
    return trimmed ? trimmed.slice(0, MAX_SLOT_NAME_LENGTH) : fallback;
};
const finiteOrUndefined = (value: unknown): number | undefined =>
    typeof value === 'number' && Number.isFinite(value) ? value : undefined;
const positiveIntOrUndefined = (value: unknown): number | undefined =>
    finitePositiveInteger(value) ? value : undefined;
const boundedIntOrUndefined = (value: unknown, min: number, max: number): number | undefined =>
    typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : undefined;

function sanitizeSaveSummary(summary: unknown, rawData?: Record<string, unknown>): SaveSummary | undefined {
    const hasSummaryObj = isObject(summary);
    const s = hasSummaryObj ? summary : {};
    const d = isObject(rawData) ? rawData : undefined;
    const dClub = d && isObject(d.club) ? d.club : undefined;
    const dWorld = d && isObject(d.world) ? d.world : undefined;

    const clean: SaveSummary = {
        season: positiveIntOrUndefined(s.season) ?? (!hasSummaryObj ? positiveIntOrUndefined(d?.season) : undefined),
        week: positiveIntOrUndefined(s.week) ?? (!hasSummaryObj ? positiveIntOrUndefined(d?.week) : undefined),
        day: boundedIntOrUndefined(s.day, 1, 7) ?? (!hasSummaryObj ? boundedIntOrUndefined(d?.day, 1, 7) : undefined),
        tier: boundedIntOrUndefined(s.tier, 1, LEAGUE_TIERS.length) ?? (!hasSummaryObj ? boundedIntOrUndefined(dWorld?.playerTier, 1, LEAGUE_TIERS.length) : undefined),
        balance: finiteOrUndefined(s.balance) ?? (!hasSummaryObj ? finiteOrUndefined(dClub?.balance) : undefined),
        academyLevel: positiveIntOrUndefined(s.academyLevel) ?? (!hasSummaryObj ? positiveIntOrUndefined(dClub?.academyLevel) : undefined),
        leaguePosition: positiveIntOrUndefined(s.leaguePosition),
        managerRep: (() => {
            const rawRep = finiteOrUndefined(s.managerRep) ?? (!hasSummaryObj ? finiteOrUndefined(dWorld?.managerRep) : undefined);
            return rawRep !== undefined && rawRep >= 0 && rawRep <= 100 ? Math.round(rawRep) : undefined;
        })(),
        mode: typeof s.mode === 'string' ? s.mode : (!hasSummaryObj && typeof dClub?.gameMode === 'string' ? dClub.gameMode : undefined),
        difficulty: typeof s.difficulty === 'string' ? s.difficulty : (!hasSummaryObj && typeof dWorld?.difficulty === 'string' ? dWorld.difficulty : undefined)
    };
    const entries = Object.entries(clean).filter(([, value]) => value !== undefined);
    if (!hasSummaryObj && entries.length === 0) return undefined;
    return Object.fromEntries(entries) as SaveSummary;
}

export function normalizeSaveRecord(record: unknown): SaveRecord | null {
    if (!isObject(record) || !isObject(record.data)) return null;
    const id = typeof record.id === 'string' || typeof record.id === 'number' ? String(record.id) : null;
    if (!id) return null;
    const rawClub = isObject(record.data.club) ? record.data.club : undefined;
    const clubName = cleanText(record.clubName, cleanText(rawClub?.name, 'Unknown Club'));
    const savedAt = typeof record.savedAt === 'string' && !Number.isNaN(Date.parse(record.savedAt))
        ? record.savedAt
        : new Date(0).toISOString();
    return {
        ...(record as unknown as SaveRecord),
        id,
        slotName: cleanText(record.slotName, clubName),
        clubName,
        managerName: cleanText(record.managerName, 'Academy Director'),
        savedAt,
        summary: sanitizeSaveSummary(record.summary, record.data)
    };
}

export function normalizeSaveList(list: unknown): SaveRecord[] {
    if (!Array.isArray(list)) return [];
    const seen = new Set<string>();
    return list
        .map(normalizeSaveRecord)
        .filter((record): record is SaveRecord => {
            if (!record || seen.has(record.id)) return false;
            seen.add(record.id);
            return true;
        });
}

export function derivePlayerIdCounter(saveData: Partial<SaveData> | null | undefined): number {
    const candidates: Array<{ id?: number | string } | null | undefined> = [
        ...(saveData?.club?.squad || []),
        ...(saveData?.club?.academy || []),
        ...(saveData?.scoutReports || []),
        ...(saveData?.transferTargets || []),
        ...((saveData?.world?.recruitmentTargets || []).map(target => target?.player as Player | undefined)),
        saveData?.world?.agentOffer?.player as Player | undefined,
        ...((saveData?.world?.incomingOffers || []).map(offer => offer?.player as Player | undefined))
    ];
    const highestId = candidates.reduce((highest, player) => {
        if (!player) return highest;
        const numericId = typeof player.id === 'number'
            ? player.id
            : (/^\d+$/.test(String(player.id ?? '')) ? Number(player.id) : NaN);
        return Number.isSafeInteger(numericId) && numericId >= 0 ? Math.max(highest, numericId) : highest;
    }, 0);
    return highestId + 1;
}

export function migrateSaveData(rawData: unknown): SaveData {
    if (!isObject(rawData) || !isObject(rawData.club)) {
        throw new Error('Save data must contain a club object.');
    }
    if (rawData.schemaVersion !== undefined
        && (!finitePositiveInteger(rawData.schemaVersion) || rawData.schemaVersion > SAVE_SCHEMA_VERSION)) {
        throw new Error('This save uses an unsupported schema version.');
    }

    const migrated = migrateGameState(rawData.club, rawData.world as Record<string, unknown> | undefined, rawData);
    const playerIdCounter = finitePositiveInteger(rawData.playerIdCounter)
        ? rawData.playerIdCounter
        : derivePlayerIdCounter(migrated);
    return { ...migrated, schemaVersion: SAVE_SCHEMA_VERSION, playerIdCounter };
}

export function validateImportedSave(parsed: unknown): SaveData {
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
        if ((data.club as Record<string, unknown>)[field] !== undefined && !Array.isArray((data.club as Record<string, unknown>)[field])) {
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

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const SKIP_RENAME_KEYS = new Set([
    'id', 'clubId', 'playerId', 'homeClubId', 'awayClubId', 'homeId', 'awayId', 'playerClubId', 'mentorId',
    'position', 'positions', 'role', 'type', 'kind', 'status', 'stage', 'competition', 'category', 'severity',
    'gameMode', 'mode', 'difficulty', 'formation', 'style', 'tacticalProfile', 'teamTalk', 'archetype', 'dna',
    'careerGoal', 'trainingFocus', 'loanRole', 'licence', 'coachingStyle', 'region', 'academyRegion', 'country',
    'nationality', 'key', 'facilityKey', 'view', 'action', 'chosen', 'color', 'primary', 'secondary', 'pattern',
    'crest', 'icon', 'tactics', 'youthTactics', 'facilities', 'identity', 'hardcoreRules', 'attributes',
    'personality', 'aiClubs', 'registration', 'contract', 'promises', 'finance', 'disciplinary'
]);

// Replaces the old club name inside display text, never inside another club's
// name or as a substring of an unrelated word (e.g. "ST" inside "FIRST").
function makeNameReplacer(oldName: string, newName: string, protectedNames: string[]): (value: unknown) => unknown {
    const guards = [...new Set(protectedNames)]
        .filter(name => typeof name === 'string' && name.includes(oldName) && name !== oldName)
        .sort((a, b) => b.length - a.length);
    const startsWithWord = /^[A-Za-z0-9]/.test(oldName);
    const endsWithWord = /[A-Za-z0-9]$/.test(oldName);
    const oldPattern = `${startsWithWord ? '(?<![A-Za-z0-9])' : ''}${escapeRegExp(oldName)}${endsWithWord ? '(?![A-Za-z0-9])' : ''}`;
    const pattern = new RegExp([...guards.map(escapeRegExp), oldPattern].join('|'), 'g');
    return value => {
        if (typeof value !== 'string' || !value.includes(oldName)) return value;
        return value.replace(pattern, match => (match === oldName ? newName : match));
    };
}

function renameNestedReferences<T>(value: T, replace: (value: unknown) => unknown): T {
    if (Array.isArray(value)) return value.map(item => renameNestedReferences(item, replace)) as unknown as T;
    if (!isObject(value)) return replace(value) as T;
    return Object.fromEntries(
        Object.entries(value).map(([key, item]) => (
            SKIP_RENAME_KEYS.has(key) ? [key, item] : [key, renameNestedReferences(item, replace)]
        ))
    ) as T;
}

export function renamePlayerClub(
    club: Club,
    world: World,
    schedule: ScheduleWeek[],
    requestedName: string | undefined
): { club: Club; world: World; schedule: ScheduleWeek[]; error?: string } {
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

export function isPlayerFixtureTeam(
    match: Partial<ScheduleMatch> | null | undefined,
    side: 'home' | 'away',
    club: Pick<Club, 'id' | 'name'> | null | undefined
): boolean {
    const idKey = side === 'home' ? 'homeClubId' : 'awayClubId';
    const nameKey = side === 'home' ? 'home' : 'away';
    return match?.[idKey] === club?.id || (!match?.[idKey] && match?.[nameKey] === club?.name);
}

export function comparablePlayers({ club, scoutReports, transferTargets, world }: {
    club?: Partial<Club> | null;
    scoutReports?: Player[] | null;
    transferTargets?: Player[] | null;
    world?: Partial<World> | null;
}): Player[] {
    const sources: Array<Player | undefined | null> = [
        ...(club?.squad || []),
        ...(club?.academy || []),
        ...(scoutReports || []),
        ...(transferTargets || []),
        world?.agentOffer?.player as Player | undefined,
        ...((world?.recruitmentTargets || []).map(target => target?.player as Player | undefined))
    ];
    const seen = new Set<string>();
    return sources.filter((player): player is Player => {
        if (!player) return false;
        const key = String(player.id);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}
