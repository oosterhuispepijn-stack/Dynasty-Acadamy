import { describe, expect, it } from 'vitest';
import { Session } from '../../src/logic/session';
import { ACADEMY_LEVELS, LEAGUE_TIERS, getLeagueTier, ownLookup } from '../../src/logic/constants';
import { getDateForWeekAndDay } from '../../src/logic/dateUtils';
import { promiseLabel } from '../../src/logic/promises';
import {
    PLAYER_CLUB_ID,
    migrateSaveData,
    normalizeSaveRecord,
    renamePlayerClub
} from '../../src/logic/saveCompatibility';
import type { Player, World } from '../../src/types/game';

function newSave(seed: number): Session {
    return Session.createNew({ clubName: 'Hardening FC', gameMode: 'dynasty', seed });
}

describe('security and save hardening regressions', () => {
    it('SEC-1: derives a safe primitive summary when summary is omitted and data is hostile', () => {
        const record = normalizeSaveRecord({
            id: 'hostile-no-summary',
            data: {
                season: { evil: true },
                week: -5,
                day: 99,
                club: {
                    name: 'Hostile FC',
                    academyLevel: { evil: 1 },
                    balance: Number.NaN,
                    gameMode: 'dynasty'
                },
                world: {
                    playerTier: 999,
                    difficulty: 'academy-director'
                }
            }
        });
        expect(record).not.toBeNull();
        expect(record!.summary).toEqual({
            mode: 'dynasty',
            difficulty: 'academy-director'
        });
    });

    it('SEC-1: migrateSaveData clamps out-of-range playerTier and invalid academyLevel', () => {
        const base = newSave(41).toSave() as unknown as Record<string, unknown>;
        const baseWorld = base.world as Record<string, unknown>;
        const baseClub = base.club as Record<string, unknown>;

        const high = migrateSaveData({
            ...base,
            club: { ...baseClub, academyLevel: 999, balance: Number.NaN },
            world: { ...baseWorld, playerTier: 999 }
        });
        expect(high.world.playerTier).toBe(LEAGUE_TIERS.length);
        expect(high.club.academyLevel).toBe(ACADEMY_LEVELS.length);
        expect(high.club.balance).toBe(0);

        const low = migrateSaveData({
            ...base,
            club: { ...baseClub, academyLevel: { bad: true } },
            world: { ...baseWorld, playerTier: -2 }
        });
        expect(low.world.playerTier).toBe(1);
        expect(low.club.academyLevel).toBe(1);
    });

    it('SEC-2: renaming a short club name like "ST" preserves enums, ids, and substrings', () => {
        const club = {
            id: PLAYER_CLUB_ID,
            name: 'ST',
            squad: [{ id: 1, name: 'Test Striker', position: 'ST', contract: { type: 'ST-style' } }],
            academy: [],
            tactics: { formation: '4-3-3', style: 'ST' }
        };
        const world = {
            aiClubs: [{ name: 'ST United' }],
            inbox: [{ title: 'ST won their FIRST match; ST United lost', type: 'result' }],
            youth: { tables: { u13: { playerTeam: 'ST U13' } } }
        };
        const schedule = [{ week: 1, matches: [{ home: 'ST', away: 'ST United', homeClubId: PLAYER_CLUB_ID }] }];

        const renamed = renamePlayerClub(
            club as unknown as Parameters<typeof renamePlayerClub>[0],
            world as unknown as Parameters<typeof renamePlayerClub>[1],
            schedule as unknown as Parameters<typeof renamePlayerClub>[2],
            'Northern FC'
        );

        expect(renamed.error).toBeUndefined();
        expect(renamed.club.name).toBe('Northern FC');
        expect(renamed.club.squad[0].position).toBe('ST');
        expect((renamed.club.squad[0].contract as { type: string }).type).toBe('ST-style');
        expect(renamed.club.tactics.style).toBe('ST');
        expect(renamed.world.aiClubs[0].name).toBe('ST United');
        expect(renamed.world.inbox[0].title).toBe('Northern FC won their FIRST match; ST United lost');
        expect(((renamed.world.youth.tables as Record<string, { playerTeam: string }>).u13).playerTeam).toBe('Northern FC U13');
        expect(renamed.schedule[0].matches[0]).toMatchObject({ home: 'Northern FC', away: 'ST United' });
    });

    it('SEC-3: ownLookup and getLeagueTier resist prototype collisions and bad bounds', () => {
        const table: Record<string, { label: string }> = { safe: { label: 'OK' } };
        expect(ownLookup(table, 'safe')).toEqual({ label: 'OK' });
        expect(ownLookup(table, 'constructor')).toBeUndefined();
        expect(ownLookup(table, 'toString')).toBeUndefined();
        expect(ownLookup(table, '__proto__')).toBeUndefined();
        expect(promiseLabel('constructor')).toBe('Promise');

        expect(getLeagueTier(0).tier).toBe(1);
        expect(getLeagueTier(-10).tier).toBe(1);
        expect(getLeagueTier(99).tier).toBe(LEAGUE_TIERS.length);
        expect(getLeagueTier(Number.NaN).tier).toBe(1);
        expect(getLeagueTier(undefined).tier).toBe(1);
    });
});

describe('transfer logic bug fixes', () => {
    it('respondToAgentOffer preserves the offer and reports clear reasons on failure', () => {
        const s = newSave(51);
        const candidate: Player = { ...s.club.squad[0], id: 999001, name: 'Agent Prospect' };
        const offer = { askingPrice: 500_000, player: candidate };

        // Closed transfer window (week 8)
        s.week = 8;
        s.club = { ...s.club, balance: 5_000_000 };
        s.world = { ...s.world, agentOffer: offer } as unknown as World;
        expect(s.respondToAgentOffer(true)).toMatch(/window is closed/i);
        expect(s.world.agentOffer).not.toBeNull();

        // Open window, insufficient funds
        s.week = 2;
        s.club = { ...s.club, balance: 100 };
        expect(s.respondToAgentOffer(true)).toMatch(/not enough funds/i);
        expect(s.world.agentOffer).not.toBeNull();

        // Declining clears the offer with explicit message
        expect(s.respondToAgentOffer(false)).toMatch(/declined/i);
        expect(s.world.agentOffer).toBeNull();
    });

    it('bidOnTarget checks window before funds and reports insufficient funds explicitly', () => {
        const s = newSave(52);
        const target: Player = { ...s.club.squad[0], id: 999002, name: 'Scout Target', age: 25, askingPrice: 1_000_000 };
        s.transferTargets = [target];
        s.club = { ...s.club, balance: 0 };

        s.week = 8; // closed window
        expect(s.bidOnTarget(target.id, 1_000_000)).toEqual({
            signed: false,
            message: 'The transfer window is closed.'
        });

        s.week = 2; // open window
        const res = s.bidOnTarget(target.id, 1_000_000);
        expect(res.signed).toBe(false);
        expect(res.message).toMatch(/not enough funds/i);
    });

    it('respondToOffer enforces the 11-player minimum except for release clauses', () => {
        const s = newSave(53);
        const minimalSquad = s.club.squad.slice(0, 11);
        const target = minimalSquad[0];
        s.club = { ...s.club, squad: minimalSquad };

        s.world = {
            ...s.world,
            incomingOffers: [{
                id: 'normal-11',
                playerId: target.id,
                playerName: target.name,
                from: 'Rival FC',
                amount: 1_000_000
            }]
        } as unknown as World;
        expect(s.respondToOffer('normal-11', true)).toMatch(/minimum squad of 11/i);
        expect(s.club.squad).toHaveLength(11);
        expect(s.world.incomingOffers).toHaveLength(1);

        s.world = {
            ...s.world,
            incomingOffers: [{
                id: 'clause-11',
                playerId: target.id,
                playerName: target.name,
                from: 'Rival FC',
                amount: 1_000_000,
                releaseClause: true
            }]
        } as unknown as World;
        expect(s.respondToOffer('clause-11', true)).toMatch(/sold to Rival FC/i);
        expect(s.club.squad).toHaveLength(10);
    });
});

describe('multi-season calendar dates', () => {
    it('keeps Day 1 on Monday and advances the year for each season', () => {
        const s1 = getDateForWeekAndDay(1, 1, 1);
        const s2 = getDateForWeekAndDay(1, 1, 2);
        const s3 = getDateForWeekAndDay(1, 1, 3);

        expect(s1.getFullYear()).toBe(2026);
        expect(s1.getMonth()).toBe(7); // August
        expect(s1.getDate()).toBe(31);
        expect(s1.getDay()).toBe(1); // Monday

        expect(s2.getFullYear()).toBe(2027);
        expect(s2.getDay()).toBe(1); // Monday
        expect([7, 8]).toContain(s2.getMonth()); // Aug or Sep

        expect(s3.getFullYear()).toBe(2028);
        expect(s3.getDay()).toBe(1); // Monday
        expect([7, 8]).toContain(s3.getMonth());
    });
});

describe('wave 2 summary, MatchPrep union, and advisory checklist regressions', () => {
    it('sanitizes leaguePosition and managerRep in SaveSummary', () => {
        const clean = normalizeSaveRecord({
            id: 'sum-ok',
            summary: { season: 2, week: 10, tier: 1, leaguePosition: 3, managerRep: 64 },
            data: { club: { name: 'Top FC' } }
        });
        expect(clean!.summary).toEqual({
            season: 2, week: 10, tier: 1, leaguePosition: 3, managerRep: 64
        });

        const hostile = normalizeSaveRecord({
            id: 'sum-bad',
            summary: { season: 2, leaguePosition: -1, managerRep: 250 },
            data: { club: { name: 'Bad FC' } }
        });
        expect(hostile!.summary).toEqual({ season: 2 });

        const fallback = normalizeSaveRecord({
            id: 'sum-fallback',
            data: { club: { name: 'Legacy FC' }, world: { managerRep: 55, playerTier: 2 } }
        });
        expect(fallback!.summary).toEqual({ tier: 2, managerRep: 55 });
    });

    it('MatchPrep discriminated union narrows cleanly on ok and type', () => {
        const s = newSave(61);
        const earlyPrep = s.prepareMatch();
        expect(earlyPrep.ok).toBe(false);
        if (!earlyPrep.ok) {
            expect(earlyPrep.message.length).toBeGreaterThan(0);
        }

        s.day = 6;
        const duePrep = s.prepareMatch();
        expect(duePrep.ok).toBe(true);
        if (duePrep.ok) {
            expect(['league', 'cup', 'continental']).toContain(duePrep.type);
            if (duePrep.type === 'league') {
                expect(duePrep.playerMatch).toBeDefined();
                expect(duePrep.currentWeekSchedule).toBeDefined();
            }
        }
    });

    it('preserves advisoryTasks setting across save/load round-trip', () => {
        const s = newSave(62);
        s.settings = { ...s.settings, advisoryTasks: true };
        const roundTripped = Session.fromSave(JSON.parse(JSON.stringify(s.toSave())) as Record<string, unknown>);
        expect(roundTripped.settings.advisoryTasks).toBe(true);
    });
});
