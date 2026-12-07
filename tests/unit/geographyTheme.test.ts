import { describe, expect, it } from 'vitest';
import { buildLocalMap, playerOrigin, playersByCountry, summarizeTowns } from '../../src/logic/geography';
import { accentSource, clubThemeVars, contrast, hexToRgb } from '../../src/logic/clubTheme';
import { CLUB_COLOR_SWATCHES } from '../../src/logic/clubCreation';

describe('local map and player origins', () => {
    const rivals = ['Northgate Youth U13', 'Highland Colts U15', 'Arden Academy U17'];

    it('is deterministic, puts the club at home and rival academies in their towns', () => {
        const a = buildLocalMap('North', 'Ashford Town', rivals);
        const b = buildLocalMap('North', 'Ashford Town', rivals);
        expect(a).toEqual(b);
        expect(a.home).toMatchObject({ name: 'Ashford', isHome: true, x: 50, y: 50 });
        expect(a.towns.length).toBeGreaterThan(8);
        expect(a.towns.find(t => t.name === 'Northgate')?.rivalAcademy).toBe('Northgate Youth');
        for (const t of a.towns) {
            expect(t.talent).toBeGreaterThanOrEqual(1);
            expect(t.talent).toBeLessThanOrEqual(5);
            expect(t.x).toBeGreaterThan(0);
            expect(t.x).toBeLessThan(100);
        }
        expect(buildLocalMap('South', 'Ashford Town').towns.map(t => t.name)).not.toEqual(a.towns.map(t => t.name));
    });

    it('gives every player a stable origin from data the game already has', () => {
        const map = buildLocalMap('East', 'Harbour City');
        const academyKid = { id: 42, potential: 80 };
        expect(playerOrigin(academyKid, map, true)).toEqual(playerOrigin(academyKid, map, true));
        expect(playerOrigin(academyKid, map, true).kind).toBe('local');
        expect(playerOrigin({ id: 7, scoutCountry: 'Brazil' }, map)).toEqual({ kind: 'abroad', countryId: 'brazil' });
        expect(playerOrigin({ id: 8, scoutCountry: 'England' }, map)).toEqual({ kind: 'domestic' });
        expect(playerOrigin({ id: 9, homegrown: false }, map)).toEqual({ kind: 'domestic' });
    });

    it('better prospects come mostly from better football towns', () => {
        const map = buildLocalMap('West', 'Westway Rovers');
        const avgTalent = (potential: number) => {
            let sum = 0;
            for (let id = 1; id <= 400; id += 1) {
                const o = playerOrigin({ id, potential }, map, true);
                sum += map.towns.find(t => o.kind === 'local' && t.id === o.townId)!.talent;
            }
            return sum / 400;
        };
        expect(avgTalent(92)).toBeGreaterThan(avgTalent(55));
    });

    it('summaries count academy kids per town and players per country', () => {
        const map = buildLocalMap('North', 'Ashford Town');
        const academy = Array.from({ length: 30 }, (_, i) => ({ id: i + 1, name: `P${i}`, potential: 60 + i }));
        const towns = summarizeTowns(map, academy, []);
        const total = [...towns.values()].reduce((n, t) => n + t.players.length, 0);
        expect(total).toBe(30);
        const byCountry = playersByCountry(map, [{ id: 1, scoutCountry: 'Japan' }, { id: 2 }]);
        expect(byCountry.get('japan')).toHaveLength(1);
        expect(byCountry.get('england')).toHaveLength(1);
    });
});

describe('club colour theme', () => {
    it('keeps the accent readable on the dark ground for every swatch pair', () => {
        for (const primary of CLUB_COLOR_SWATCHES) {
            for (const secondary of CLUB_COLOR_SWATCHES) {
                const vars = clubThemeVars({ colors: { primary, secondary } });
                expect(contrast(hexToRgb(vars['--spot']), [10, 10, 10]), `${primary}/${secondary}`).toBeGreaterThanOrEqual(6);
            }
        }
    });

    it('prefers a real colour over white or black for the accent', () => {
        expect(accentSource('#ffffff', '#c8102e')).toEqual(hexToRgb('#c8102e'));
        expect(accentSource('#111111', '#ffd100')).toEqual(hexToRgb('#ffd100'));
        expect(accentSource('#003da5', '#ffffff')).toEqual(hexToRgb('#003da5'));
    });

    it('a blue club gets a blue accent, a red club a red one', () => {
        const [r1, , b1] = hexToRgb(clubThemeVars({ colors: { primary: '#003da5', secondary: '#ffffff' } })['--spot']);
        expect(b1).toBeGreaterThan(r1);
        const [r2, , b2] = hexToRgb(clubThemeVars({ colors: { primary: '#c8102e', secondary: '#111111' } })['--spot']);
        expect(r2).toBeGreaterThan(b2);
    });
});

describe('origin labels', () => {
    it('describes local, foreign and domestic players', async () => {
        const { originLabel } = await import('../../src/logic/geography');
        const club = { name: 'Ashford Town', identity: { region: 'North' }, academy: [{ id: 5 }] };
        expect(originLabel({ id: 5, potential: 70 }, club, {})).toMatch(/^From .+/);
        expect(originLabel({ id: 6, scoutCountry: 'Ghana' }, club, {})).toBe('From Ghana');
        expect(originLabel({ id: 7 }, club, {})).toBe('From England');
        expect(originLabel(null, club, {})).toBeNull();
    });
});
