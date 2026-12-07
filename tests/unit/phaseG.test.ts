import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { Session } from '../../src/logic/session';

function newSave(seed: number, difficulty = 'academy-director'): Session {
    return Session.createNew({
        clubName: 'Board United',
        gameMode: 'dynasty',
        difficulty,
        seed
    });
}

function reviewAt(s: Session, week: number): void {
    s.week = week;
    s.boardWeek(week);
}

function inboxTitles(s: Session): string[] {
    return (s.world.inbox || []).map((i) => String(i.title));
}

function stepDayAuto(s: Session): void {
    for (const p of s.pendingYouthDecisions()) {
        s.decideYouth(p.id, true);
    }
    s.advanceDay();
}

describe('Phase G: board objectives, reviews, warnings, and spending limits', () => {
    it('initializes season and long-term objectives on a new save', () => {
        const s = newSave(61);
        const board = s.world.board!;
        const ids = board.objectives.map((o) => o.id);
        for (const id of ['league', 'cup', 'finances', 'debuts', 'youth', 'infrastructure']) {
            expect(ids).toContain(id);
        }
        expect(board.multi?.id).toBe('promotion');
        expect(board.warning).toBe('none');
    });

    it('scales objectives with club tier', () => {
        const s2 = newSave(62);
        const s4 = newSave(62);
        s4.world = { ...s4.world, playerTier: 4, board: undefined };
        s4.ensureBoard();
        const youthTarget = (s: Session) =>
            s.world.board!.objectives.find((o) => o.id === 'youth')!.target;
        expect(youthTarget(s4)).toBeGreaterThan(youthTarget(s2));
    });

    it('holds reviews in weeks 12, 24, and 34', () => {
        const s = newSave(63);
        reviewAt(s, 11);
        expect(s.world.board?.reviews || []).toHaveLength(0);
        reviewAt(s, 12);
        reviewAt(s, 24);
        const reviews = s.world.board?.reviews || [];
        expect(reviews).toHaveLength(2);
        expect(reviews[0].week).toBe(12);
        expect(inboxTitles(s)).toContain('Board review');
    });

    it('issues warning below 35 and final warning below 20', () => {
        const s = newSave(64);
        s.world = { ...s.world, boardConfidence: 25 };
        reviewAt(s, 12);
        const warning = s.world.board?.warning;
        expect(['warning', 'final']).toContain(warning);
        s.world = { ...s.world, boardConfidence: 12 };
        reviewAt(s, 24);
        expect(s.world.board?.warning).toBe('final');
    });

    it('only dismisses in Legend Mode and only after an earlier final warning', () => {
        for (const [difficulty, canDismiss] of [
            ['legend', true],
            ['academy-director', false],
            ['youth-coach', false]
        ] as const) {
            const s = newSave(65, difficulty);
            s.world = { ...s.world, boardConfidence: 3 };
            reviewAt(s, 12);
            expect(s.world.gameOver).toBeFalsy();
            expect(s.world.board?.warning).toBe('final');

            s.world = { ...s.world, boardConfidence: 2 };
            reviewAt(s, 24);
            expect(Boolean(s.world.gameOver)).toBe(canDismiss);
        }
    });

    it('restricts spending when board confidence is low', () => {
        const s = newSave(66);
        s.club = { ...s.club, balance: 1_000_000 };
        s.world = { ...s.world, boardConfidence: 60 };
        expect(s.spendingBlock('upgrade', 0)).toBeNull();
        expect(s.spendingBlock('transfer', 900_000)).toBeNull();

        s.world = { ...s.world, boardConfidence: 30 };
        expect(s.spendingBlock('upgrade', 0)).not.toBeNull();
        expect(s.spendingBlock('transfer', 150_000)).toBeNull();
        expect(s.spendingBlock('transfer', 300_000)).not.toBeNull();

        s.world = { ...s.world, boardConfidence: 15 };
        expect(s.spendingBlock('transfer', 10_000)).not.toBeNull();

        s.generateScoutReports();
        const target = s.scoutReports[0];
        s.addScoutTarget(target.id);
        const res = s.bidOnTarget(target.id, target.askingPrice ?? 100_000);
        expect(res.signed).toBe(false);
        expect(res.message).toContain('board');
    });

    it('moves board confidence after cup results', () => {
        const s = newSave(67);
        const before = s.world.boardConfidence;
        s.boardCupResult(true);
        expect(s.world.boardConfidence).toBe(before + 1);
        s.boardCupResult(false);
        expect(s.world.boardConfidence).toBe(before);
    });

    it('adds a board on load for legacy pre-Priority-1 saves', () => {
        const raw = JSON.parse(
            fs.readFileSync(path.resolve('tests/fixtures/saves/pre-priority1-v5.json'), 'utf8')
        ) as Record<string, unknown>;
        expect((raw.world as { board?: unknown }).board).toBeFalsy();
        const s = Session.fromSave(raw);
        expect(s.world.board?.objectives).toHaveLength(6);
    });

    it('runs season review and long-term objective through rollover', () => {
        const s = newSave(68);
        while (s.season < 2) {
            stepDayAuto(s);
        }
        expect(s.world.board?.season).toBe(2);
        expect(s.world.board?.reviews).toHaveLength(3);
        expect(inboxTitles(s)).toContain('Board: season review');
        expect(s.world.board?.multi).toBeTruthy();
    }, 30000);
});
