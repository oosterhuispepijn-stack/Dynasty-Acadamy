import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MatchEngine } from '../../src/logic/match';
import { evaluateFounderObjective } from '../../src/logic/objectives';
import { generateRandomPlayer } from '../../src/logic/player';
import {
    autoList,
    capacity,
    eligibleSquad,
    isClubTrained,
    isExempt,
    isHomegrown,
    validateRegistration
} from '../../src/logic/registration';
import { Session } from '../../src/logic/session';
import type { Player } from '../../src/types/game';

function newSave(seed: number): Session {
    return Session.createNew({ clubName: 'List Rovers', gameMode: 'dynasty', seed });
}

function makeSenior(id: number, skill: number, club: number, country: number): Player {
    const p = generateRandomPlayer(id, 25, 25, false, {}) as Player;
    return {
        ...p,
        skill,
        clubHistory: { clubSeasons15to21: club, countrySeasons15to21: country, hgStatusSet: true }
    };
}

function stepDayAuto(s: Session): void {
    for (const p of s.pendingYouthDecisions()) {
        s.decideYouth(p.id, true);
    }
    s.advanceDay();
}

describe('Phase E: squad registration and homegrown rules', () => {
    it('shrinks places when homegrown players are missing', () => {
        const ct = Array.from({ length: 8 }, (_, i) => makeSenior(i, 60, 3, 3));
        const assoc = Array.from({ length: 8 }, (_, i) => makeSenior(10 + i, 60, 0, 3));

        expect(capacity(ct)).toBe(25);
        expect(capacity([...ct.slice(0, 4), ...assoc.slice(0, 4)])).toBe(25);
        // Only 4 association-trained count: 2 + 4 = 6 of 8 -> 23 places.
        expect(capacity([...ct.slice(0, 2), ...assoc])).toBe(23);
        expect(capacity([])).toBe(17);
    });

    it('builds the strongest legal automatic list', () => {
        const squad: Player[] = [
            ...Array.from({ length: 30 }, (_, i) => makeSenior(i, 50 + i, 0, 0)),
            ...Array.from({ length: 5 }, (_, i) => makeSenior(100 + i, 40, 3, 3))
        ];
        const ids = autoList(squad);
        expect(validateRegistration(squad, ids)).toBeNull();
        // 5 club-trained -> 5 counted -> 22 places; 17 best non-HG fill the rest.
        expect(ids.length).toBe(22);
        expect(ids).toContain(29);
        expect(validateRegistration(squad, [...ids, 0])).not.toBeNull();
    });

    it('prevents unregistered players from playing even in a manual line-up', () => {
        const s = newSave(51);
        const nonExempt = s.club.squad.filter((p) => !isExempt(p));
        const star = nonExempt.reduce((best, p) => (p.skill > best.skill ? p : best), nonExempt[0]);
        const res = s.setRegistered(star.id, false, false);
        expect(res.ok).toBe(true);
        expect(eligibleSquad(s.club, false).some((p) => p.id === star.id)).toBe(false);

        const auto = MatchEngine.getBestEleven(s.club.squad, '4-3-3', null) as Array<{ player: Player }>;
        const lineup = auto.map((slot) => slot.player.id);
        lineup[10] = star.id;
        s.club = {
            ...s.club,
            tactics: { ...s.club.tactics, formation: '4-3-3', lineup }
        };

        let played = false;
        for (let i = 0; i < 3; i++) {
            while (!s.dueFixture()) {
                stepDayAuto(s);
            }
            const prep = s.prepareMatch();
            expect(prep.ok).toBe(true);
            if (!prep.ok) throw new Error(prep.message);
            const team = (prep.isPlayerHome ? prep.homeTeam : prep.awayTeam) as { squad: Player[] };
            expect(team.squad.some((p) => p.id === star.id)).toBe(false);
            const matchRes = s.playInstant();
            expect(matchRes.ok).toBe(true);
            const updated = s.club.squad.find((p) => p.id === star.id);
            if ((updated?.stats?.appearances ?? 0) > 0) played = true;
        }
        expect(played).toBe(false);
    });

    it('exempts under-22s and uses academy 16+ as emergency cover', () => {
        const s = newSave(52);
        s.club = {
            ...s.club,
            registration: { domestic: [], continental: [], confirmedWindow: null }
        };
        const eligible = eligibleSquad(s.club, false);
        expect(eligible.every((p) => isExempt(p) || (p.age >= 16 && p.age <= 21))).toBe(true);
        const seniorsExempt = s.club.squad.filter((p) => isExempt(p)).length;
        if (seniorsExempt < 14) {
            const academyCover = s.club.academy.filter((p) => p.age >= 16).length;
            expect(eligible.length).toBe(seniorsExempt + academyCover);
        }
    });

    it('locks lists outside transfer windows and auto-registers unconfirmed deadlines', () => {
        const s1 = newSave(53);
        const listed = s1.club.registration?.domestic || [];
        expect(validateRegistration(s1.club.squad, listed)).toBeNull();
        s1.week = 10;
        expect(s1.setRegistered(listed[0], false, false).ok).toBe(false);

        s1.week = 5;
        s1.day = 7;
        s1.club = {
            ...s1.club,
            registration: { domestic: [], continental: [], confirmedWindow: null }
        };
        stepDayAuto(s1);
        const titles = (s1.world.inbox || []).map((item) => String(item.title));
        expect(titles).toContain('Squad registered automatically');
        expect((s1.club.registration?.domestic || []).length).toBeGreaterThan(0);

        const s2 = newSave(54);
        s2.week = 20;
        expect(s2.confirmRegistration().ok).toBe(true);
        s2.day = 7;
        stepDayAuto(s2);
        const titles2 = (s2.world.inbox || []).map((item) => String(item.title));
        expect(titles2).not.toContain('Squad registered automatically');
    });

    it('migrates legacy fixtures, marks homegrown players, and tops up AI squads', () => {
        let hg = 0;
        let total = 0;
        for (const name of ['pre-priority1-v5.json', 'pre-priority1-founder-v5.json']) {
            const raw = JSON.parse(
                fs.readFileSync(path.resolve('tests/fixtures/saves', name), 'utf8')
            ) as Record<string, unknown>;
            const s = Session.fromSave(raw);
            for (const p of [...s.club.squad, ...s.club.academy]) {
                if (p.homegrown) {
                    expect(isClubTrained(p)).toBe(true);
                }
            }
            for (const c of s.world.aiClubs) {
                const len = (c.squad || []).length;
                expect(len).toBeGreaterThanOrEqual(22);
                expect(len).toBeLessThanOrEqual(28);
                for (const p of c.squad || []) {
                    total += 1;
                    if (isHomegrown(p)) hg += 1;
                }
            }
            expect(s.club.registration).toBeTruthy();
        }
        const share = hg / total;
        expect(share).toBeGreaterThanOrEqual(0.62);
        expect(share).toBeLessThanOrEqual(0.78);
    });

    it('counts club-trained starters in the Founder Champions League final XI', () => {
        const xi = Array.from({ length: 11 }, (_, i) => makeSenior(i, 70, i < 9 ? 3 : 0, 3));
        const club = { gameMode: 'founder', squad: xi, tactics: { formation: '4-3-3', lineup: [] } };
        const done = evaluateFounderObjective({
            club,
            competitionId: 'champions',
            won: true,
            season: 4,
            week: 33,
            xi
        });
        expect(done.completed).toBe(true);

        const weaker = xi.map((p, i) =>
            i < 7 ? p : { ...p, clubHistory: { clubSeasons15to21: 0, countrySeasons15to21: 3 } }
        );
        const notDone = evaluateFounderObjective({
            club,
            competitionId: 'champions',
            won: true,
            season: 4,
            week: 33,
            xi: weaker
        });
        expect(notDone.completed).toBe(false);
    });

    it('keeps registration lists legal across multi-season play', () => {
        for (const seed of [1, 2, 3, 4]) {
            const s = newSave(seed);
            while (s.season < 3) {
                stepDayAuto(s);
                if (s.day === 1) {
                    const ids = s.club.registration?.domestic || [];
                    expect(validateRegistration(s.club.squad, ids)).toBeNull();
                }
            }
        }
    }, 30000);
});
