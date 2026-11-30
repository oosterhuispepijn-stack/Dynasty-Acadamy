import { describe, expect, it, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { setSeed } from '../../src/logic/rng';
import { processWeeklyTick, processSeasonEnd } from '../../src/logic/engine';
import {
    SAVE_SCHEMA_VERSION, PLAYER_CLUB_ID, comparablePlayers, migrateSaveData,
    renamePlayerClub, validateImportedSave
} from '../../src/logic/saveCompatibility';

const fixture = name => JSON.parse(readFileSync(fileURLToPath(new URL(`../fixtures/saves/${name}`, import.meta.url)), 'utf8'));

beforeEach(() => setSeed(2468));

describe('historical save compatibility', () => {
    for (const name of ['pre-schema-save.json', 'schema-v1-partial-save.json']) {
        it(`${name} migrates, advances a week, and rolls over a season`, () => {
            const migrated = migrateSaveData(fixture(name));
            expect(migrated.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
            expect(migrated.club.id).toBe(PLAYER_CLUB_ID);
            expect(migrated.world.legacy.records).toBeDefined();
            expect(migrated.world.youth.tables.u13.table).toBeInstanceOf(Array);
            expect(migrated.world.cups.nationalCup.playerClubId).toBe(PLAYER_CLUB_ID);
            expect(migrated.world.staffMarket).toBeInstanceOf(Array);
            expect(migrated.settings.compactTables).toBe(false);
            expect(migrated.world.inbox).toBeInstanceOf(Array);
            expect(migrated.world.academyUpgrade === null || migrated.world.academyUpgrade.weeksLeft > 0).toBe(true);
            if (name === 'schema-v1-partial-save.json') {
                expect(migrated.completedTaskIds).toEqual(['weekly-report']);
                expect(migrated.world.founderObjective).toMatchObject({ target: 0.8, completed: false });
            }

            const tick = processWeeklyTick({
                club: migrated.club,
                world: migrated.world,
                week: Math.min(migrated.week, 33),
                season: migrated.season,
                playerIdCounter: migrated.playerIdCounter,
                settings: migrated.settings
            });
            expect(tick.world.weeklyReport).toBeDefined();

            const rollover = processSeasonEnd({
                club: tick.club,
                world: tick.world,
                season: migrated.season,
                schedule: migrated.schedule,
                playerIdCounter: tick.playerIdCounter
            });
            expect(rollover.world.legacy.seasonHistory.at(-1).season).toBe(migrated.season);
            expect(rollover.playerIdCounter).toBeGreaterThan(tick.playerIdCounter);
        });
    }

    it('derives the next player ID across every persisted player source', () => {
        const migrated = migrateSaveData(fixture('schema-v1-partial-save.json'));
        expect(migrated.playerIdCounter).toBe(106);
    });

    it('renames every identity-bearing competition without changing the club ID', () => {
        const migrated = migrateSaveData(fixture('schema-v1-partial-save.json'));
        const renamed = renamePlayerClub(migrated.club, migrated.world, migrated.schedule, 'Future Athletic');
        expect(renamed.club.id).toBe(PLAYER_CLUB_ID);
        expect(renamed.schedule[0].matches[0]).toMatchObject({ home: 'Future Athletic', homeClubId: PLAYER_CLUB_ID });
        expect(renamed.world.cups.nationalCup.alive).toContain('Future Athletic');
        expect(renamed.world.youth.tables.u13.playerTeam).toBe('Future Athletic U13');
        expect(renamed.world.leagueTables[2][0]).toMatchObject({ name: 'Future Athletic', clubId: PLAYER_CLUB_ID });
        expect(renamed.world.inbox[0].title).toContain('Future Athletic');
        expect(renamed.club.history[0].clubName).toBe('Future Athletic');
    });

    it('resolves and safely deduplicates every comparison source', () => {
        const migrated = migrateSaveData(fixture('schema-v1-partial-save.json'));
        const duplicate = migrated.world.agentOffer.player;
        const players = comparablePlayers({
            club: migrated.club,
            scoutReports: [duplicate],
            transferTargets: [duplicate],
            world: migrated.world
        });
        expect(players.some(player => player.id === 8)).toBe(true);
        expect(players.some(player => player.id === 99)).toBe(true);
        expect(players.filter(player => player.id === 105)).toHaveLength(1);
    });

    it('rejects invalid imports without needing to mutate storage', () => {
        expect(() => validateImportedSave({ data: { club: { name: '', squad: {} } } })).toThrow();
        expect(() => validateImportedSave({ schemaVersion: SAVE_SCHEMA_VERSION + 1, club: { name: 'Future FC' } })).toThrow(/unsupported/i);
    });
});
