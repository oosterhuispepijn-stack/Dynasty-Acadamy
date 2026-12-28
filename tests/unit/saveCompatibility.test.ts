import { describe, expect, it, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { setSeed } from '../../src/logic/rng';
import { processWeeklyTick, processSeasonEnd } from '../../src/logic/engine';
import {
    SAVE_SCHEMA_VERSION, PLAYER_CLUB_ID, comparablePlayers, migrateSaveData,
    renamePlayerClub, validateImportedSave,
    normalizeSaveList, normalizeSaveRecord, MAX_SLOT_NAME_LENGTH
} from '../../src/logic/saveCompatibility';

const fixture = (name: string) => JSON.parse(readFileSync(fileURLToPath(new URL(`../fixtures/saves/${name}`, import.meta.url)), 'utf8'));

beforeEach(() => setSeed(2468));

describe('historical save compatibility', () => {
    for (const name of ['pre-schema-save.json', 'schema-v1-partial-save.json']) {
        it(`${name} migrates, advances a week, and rolls over a season`, () => {
            const migrated = migrateSaveData(fixture(name));
            expect(migrated.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
            expect(migrated.club.id).toBe(PLAYER_CLUB_ID);
            expect(migrated.world.legacy.records).toBeDefined();
            expect((migrated.world.youth.tables as Record<string, { table: unknown[] }>).u13.table).toBeInstanceOf(Array);
            expect((migrated.world.cups.nationalCup as { playerClubId: string }).playerClubId).toBe(PLAYER_CLUB_ID);
            expect(migrated.world.staffMarket).toBeInstanceOf(Array);
            expect(migrated.settings.compactTables).toBe(false);
            expect(migrated.world.inbox).toBeInstanceOf(Array);
            expect(migrated.world.academyUpgrade === null || (migrated.world.academyUpgrade?.weeksLeft ?? 0) > 0).toBe(true);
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
            expect((rollover.world.legacy.seasonHistory as Array<{ season: number }>).at(-1)!.season).toBe(migrated.season);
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
        expect((renamed.world.cups.nationalCup as { alive: string[] }).alive).toContain('Future Athletic');
        expect((renamed.world.youth.tables as Record<string, { playerTeam: string }>).u13.playerTeam).toBe('Future Athletic U13');
        expect((renamed.world.leagueTables as Record<number, Array<Record<string, unknown>>>)[2][0]).toMatchObject({ name: 'Future Athletic', clubId: PLAYER_CLUB_ID });
        expect(String(renamed.world.inbox[0].title)).toContain('Future Athletic');
        expect((renamed.club.history as Array<{ clubName: string }>)[0].clubName).toBe('Future Athletic');
    });

    it('resolves and safely deduplicates every comparison source', () => {
        const migrated = migrateSaveData(fixture('schema-v1-partial-save.json'));
        const duplicate = (migrated.world.agentOffer as { player: NonNullable<Parameters<typeof comparablePlayers>[0]['scoutReports']>[number] }).player;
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

describe('save-slot record hardening', () => {
    it('normalizes hostile record metadata so the load screen can never render an object', () => {
        const [record] = normalizeSaveList([{
            id: 'x1',
            slotName: { evil: true },
            clubName: ['not', 'a', 'string'],
            managerName: 42,
            savedAt: { not: 'a date' },
            summary: { season: { a: 1 }, week: '3', balance: 1200, tier: 2, mode: { m: 1 } },
            data: { club: { name: 'Real Club FC' } }
        }]);
        expect(record.slotName).toBe('Real Club FC');
        expect(record.clubName).toBe('Real Club FC');
        expect(record.managerName).toBe('Academy Director');
        expect(typeof record.savedAt).toBe('string');
        expect(record.summary).toEqual({ balance: 1200, tier: 2 });
    });

    it('drops entries without data or id and de-duplicates ids', () => {
        const list = normalizeSaveList([
            null, 'junk', { id: 'a' }, { data: { club: {} } },
            { id: 'a', data: { club: { name: 'One' } } },
            { id: 'a', data: { club: { name: 'Two' } } }
        ]);
        expect(list.map(r => r.clubName)).toEqual(['One']);
        expect(normalizeSaveList({ not: 'an array' })).toEqual([]);
    });

    it('caps slot names to a sane length', () => {
        const record = normalizeSaveRecord({ id: 'b', slotName: 'x'.repeat(500), data: { club: { name: 'C' } } });
        expect(record!.slotName.length).toBe(MAX_SLOT_NAME_LENGTH);
    });
});

describe('club rename safety', () => {
    const world = { aiClubs: [{ name: 'Steelworks United' }, { name: 'United FC' }], inbox: [{ title: 'United won; Steelworks United lost' }] };
    const club = { id: PLAYER_CLUB_ID, name: 'United', squad: [], academy: [] };
    const schedule = [{ matches: [{ home: 'United', away: 'Steelworks United' }, { home: 'United FC', away: 'Steelworks United' }] }];

    it('never rewrites other clubs whose names contain the old name', () => {
        const renamed = renamePlayerClub(club as unknown as Parameters<typeof renamePlayerClub>[0], world as unknown as Parameters<typeof renamePlayerClub>[1], schedule as unknown as Parameters<typeof renamePlayerClub>[2], 'Wanderers');
        expect(renamed.error).toBeUndefined();
        expect(renamed.world.aiClubs.map((c: { name: string }) => c.name)).toEqual(['Steelworks United', 'United FC']);
        expect(renamed.world.inbox[0].title).toBe('Wanderers won; Steelworks United lost');
        expect(renamed.schedule[0].matches[0]).toEqual({ home: 'Wanderers', away: 'Steelworks United' });
        expect(renamed.schedule[0].matches[1]).toEqual({ home: 'United FC', away: 'Steelworks United' });
    });

    it('reports why a rename was refused instead of failing silently', () => {
        expect(renamePlayerClub(club as unknown as Parameters<typeof renamePlayerClub>[0], world as unknown as Parameters<typeof renamePlayerClub>[1], schedule as unknown as Parameters<typeof renamePlayerClub>[2], 'united fc').error).toMatch(/another club/);
        expect(renamePlayerClub(club as unknown as Parameters<typeof renamePlayerClub>[0], world as unknown as Parameters<typeof renamePlayerClub>[1], schedule as unknown as Parameters<typeof renamePlayerClub>[2], '   ').error).toMatch(/Enter a club name/);
        expect(renamePlayerClub(club as unknown as Parameters<typeof renamePlayerClub>[0], world as unknown as Parameters<typeof renamePlayerClub>[1], schedule as unknown as Parameters<typeof renamePlayerClub>[2], 'x'.repeat(200)).error).toMatch(/at most/);
    });
});
