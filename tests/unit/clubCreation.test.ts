import { describe, expect, it } from 'vitest';
import { Session } from '../../src/logic/session';
import {
    BUILT_IN_PRESETS,
    CUSTOM_PRESETS_KEY,
    defaultShortName,
    makeCustomPreset,
    makeManager,
    normalizeIdentity,
    normalizeSetupForm,
    randomizeSetup,
    readCustomPresets,
    startingBudgetFor,
    writeCustomPresets
} from '../../src/logic/clubCreation';
import {
    ATTRIBUTE_KEYS,
    COACHING_STYLES,
    distribute,
    growManagerAtSeasonEnd,
    managerEdge,
    pointsBudget,
    pointsSpent
} from '../../src/logic/manager';
import { coachTrainingBonus, headOfYouthDevelopmentBonus, opponentAnalysisMargin } from '../../src/logic/clubSystems';
import { MatchEngine } from '../../src/logic/match';

function memoryStorage(initial: Record<string, string> = {}) {
    const data = { ...initial };
    return {
        data,
        getItem: (k: string) => (k in data ? data[k] : null),
        setItem: (k: string, v: string) => { data[k] = v; }
    };
}

describe('club creation', () => {
    it('derives short names from club names', () => {
        expect(defaultShortName('Ashford Town')).toBe('AST');
        expect(defaultShortName('Royal Kingsbridge Rovers')).toBe('RKR');
        expect(defaultShortName('FC Twente')).toBe('TWE');
    });

    it('rejects unsafe or invalid identity values', () => {
        const id = normalizeIdentity({
            shortName: 'toolongname',
            colors: { primary: 'red; background:url(x)', secondary: '#ABCDEF' },
            crest: { shape: 'hexagon', emblem: 'star' },
            region: 'Mars',
            foundedYear: 99999
        }, 'Test FC');
        expect(id.shortName).toBe('TOOL');
        expect(id.colors.primary).toMatch(/^#[0-9a-f]{6}$/i);
        expect(id.colors.secondary).toBe('#ABCDEF');
        expect(id.crest.shape).toBe('shield');
        expect(id.region).toBe('North');
        expect(id.foundedYear).toBe(2026);
    });

    it('every built-in preset is already a valid, normalized form that spends its budget exactly', () => {
        for (const preset of BUILT_IN_PRESETS) {
            expect(normalizeSetupForm(preset.form), preset.id).toEqual(preset.form);
            const m = preset.form.manager;
            expect(pointsSpent(m.attributes), preset.id).toBe(pointsBudget(m.licence, m.playingPast));
        }
    });

    it('a new save carries the identity, manager profile and philosophy', () => {
        const preset = BUILT_IN_PRESETS.find(p => p.id === 'fallen-giant')!;
        const s = Session.createNew({ ...preset.form, seed: 7 });
        expect(s.club.identity).toMatchObject({ shortName: 'RKB', region: 'South' });
        expect(s.world.academyRegion).toBe('South');
        for (const table of Object.values((s.world.youth as { tables: Record<string, { region: string }> }).tables)) {
            expect(table.region).toBe('South');
        }
        expect(s.club.manager).toMatchObject({ name: 'Marco Vettori', licence: 'a', playingPast: 'international', nationality: 'Italy' });
        expect(s.club.tactics).toMatchObject({ formation: '4-4-2', style: 'counter-attack', pressingHeight: 45 });
        // A licence (+7) and an international career (+14) on top of the base 40.
        expect(s.world.managerRep).toBe(61);
    });

    it('creating without a manager profile keeps the old starting state and neutral effects', () => {
        const s = Session.createNew({ clubName: 'Plain', seed: 5 });
        expect(s.club.staff.headOfYouth.skill).toBe(75);
        expect(s.club.balance).toBe(5_000_000); // Championship, Standard budget
        expect(s.club.tactics.formation).toBe('4-3-3');
        expect(s.world.managerRep).toBe(40);
        for (const key of ATTRIBUTE_KEYS) expect(managerEdge(s.club, key)).toBe(0);
    });

    it('scales the starting budget by league and choice; Founder starts with nothing', () => {
        expect(startingBudgetFor(1, 1_000_000)).toBe(10_000_000);
        expect(startingBudgetFor(4, 1_000_000)).toBe(2_000_000);
        expect(startingBudgetFor(1, 500_000)).toBe(5_000_000);
        expect(startingBudgetFor(4, 2_500_000)).toBe(4_000_000);
        expect(startingBudgetFor(2, 0)).toBe(0);
        expect(Session.createNew({ clubName: 'Rich', seed: 5, startTier: 1, startingBudget: 2_500_000 }).club.balance).toBe(20_000_000);
        expect(Session.createNew({ clubName: 'Poor', seed: 5, startTier: 4, startingBudget: 500_000 }).club.balance).toBe(1_000_000);
        expect(Session.createNew({ clubName: 'Founder', seed: 5, gameMode: 'founder', startingBudget: 2_500_000 }).club.balance).toBe(0);
    });

    it('identity and manager survive a save round trip; old saves get neutral defaults', () => {
        const s = Session.createNew({ ...BUILT_IN_PRESETS[0].form, seed: 11 });
        const loaded = Session.fromSave(JSON.parse(JSON.stringify(s.toSave())));
        expect(loaded.club.identity).toEqual(s.club.identity);
        expect(loaded.club.manager).toEqual(s.club.manager);

        const old = JSON.parse(JSON.stringify(s.toSave()));
        delete old.club.identity;
        delete old.club.manager;
        old.world.academyRegion = 'West';
        const migrated = Session.fromSave(old);
        expect(migrated.club.identity?.region).toBe('West');
        expect(migrated.club.manager?.name).toBe(s.club.managerName);
        for (const key of ATTRIBUTE_KEYS) expect(managerEdge(migrated.club, key)).toBe(0);
    });

    it('custom presets are stored, re-validated on read and capped', () => {
        const storage = memoryStorage();
        const form = randomizeSetup(normalizeSetupForm({}), () => 0.42);
        const preset = makeCustomPreset('Mine', form, 1000);
        expect(writeCustomPresets([preset], storage)).toBe(true);
        const read = readCustomPresets(storage);
        expect(read).toHaveLength(1);
        expect(read[0]).toMatchObject({ name: 'Mine', builtIn: false });
        expect(read[0].form).toEqual(normalizeSetupForm(form));

        const tampered = memoryStorage({
            [CUSTOM_PRESETS_KEY]: JSON.stringify([{
                id: '../../x', name: 5,
                form: { gameMode: 'god', startingBudget: 9e9, identity: { colors: { primary: 'javascript:1' } }, manager: { licence: 'none', playingPast: 'sunday', attributes: Object.fromEntries(ATTRIBUTE_KEYS.map(k => [k, 20])) } }
            }, null, 'x'])
        });
        const cleaned = readCustomPresets(tampered);
        expect(cleaned).toHaveLength(1);
        expect(cleaned[0].id).toBe('custom-0');
        expect(cleaned[0].form.gameMode).toBe('dynasty');
        expect(cleaned[0].form.startingBudget).toBe(1_000_000);
        expect(cleaned[0].form.identity.colors.primary).toMatch(/^#/);
        // All-20s on a no-licence, Sunday-league budget is impossible: re-spread to the budget.
        expect(pointsSpent(cleaned[0].form.manager.attributes)).toBe(pointsBudget('none', 'sunday'));
        expect(readCustomPresets(memoryStorage({ [CUSTOM_PRESETS_KEY]: '{not json' }))).toEqual([]);
    });
});

describe('manager attributes', () => {
    it('distribute spends exactly the budget within 1-20, in the style shape', () => {
        for (const budget of [64, 80, 104]) {
            for (const style of Object.values(COACHING_STYLES)) {
                const attrs = distribute(budget, style.weights);
                expect(pointsSpent(attrs)).toBe(budget);
                expect(Math.min(...Object.values(attrs))).toBeGreaterThanOrEqual(1);
                expect(Math.max(...Object.values(attrs))).toBeLessThanOrEqual(20);
            }
        }
        const youth = distribute(96, COACHING_STYLES['youth-developer'].weights);
        expect(youth.youthDevelopment).toBeGreaterThan(youth.negotiation);
    });

    it('better licence and playing past mean more points', () => {
        expect(pointsBudget('none', 'sunday')).toBe(64);
        expect(pointsBudget('pro', 'international')).toBe(104);
        expect(pointsBudget('b', 'semi-pro')).toBeGreaterThan(pointsBudget('c', 'semi-pro'));
    });

    it('attributes move the systems they claim to, and 10 changes nothing', () => {
        const base = Session.createNew({ clubName: 'X', seed: 2 }).club;
        const strong = { ...base, manager: { attributes: { coaching: 20, youthDevelopment: 20, judgingAbility: 20 } } };
        const weak = { ...base, manager: { attributes: { coaching: 1, youthDevelopment: 1, judgingAbility: 1 } } };
        expect(coachTrainingBonus(strong)).toBeGreaterThan(coachTrainingBonus(base));
        expect(coachTrainingBonus(weak)).toBeLessThan(coachTrainingBonus(base));
        expect(headOfYouthDevelopmentBonus(strong)).toBeGreaterThan(headOfYouthDevelopmentBonus(base));
        expect(opponentAnalysisMargin(strong)).toBeLessThanOrEqual(opponentAnalysisMargin(base));
        expect(coachTrainingBonus(strong) - coachTrainingBonus(base)).toBeCloseTo(0.004, 5);
    });

    it('tactical knowledge adds match control', () => {
        const tactics = { formation: '4-3-3', style: 'possession', teamTalk: 'calm' };
        const neutral = MatchEngine.tacticalModifiers(tactics, null, null, 1, null);
        const sharp = MatchEngine.tacticalModifiers(tactics, null, null, 1, { control: 0.03, talk: 0 });
        expect(sharp.control - neutral.control).toBeCloseTo(0.03, 5);
    });

    it('a season of experience grows the job-relevant attributes and finishes a licence course', () => {
        const manager = { ...makeManager({ coachingStyle: 'all-rounder', licence: 'c', playingPast: 'sunday' }), age: 40, course: { target: 'b', season: 1 } };
        const before = manager.attributes;
        const grown = growManagerAtSeasonEnd(manager, 'dynasty', 1);
        const after = grown.manager.attributes as typeof before;
        expect(grown.manager.age).toBe(41);
        expect(grown.manager.licence).toBe('b');
        expect(grown.manager.course).toBeNull();
        expect(after.youthDevelopment).toBe(before.youthDevelopment + 1);
        expect(after.judgingPotential).toBe(before.judgingPotential + 1);
        expect(after.tacticalKnowledge).toBe(before.tacticalKnowledge + 2);
        expect(grown.reputationGain).toBe(3);

        const old = growManagerAtSeasonEnd({ ...manager, age: 66, course: null }, 'dynasty', 1);
        expect(old.manager.attributes).toEqual(before);
    });
});

describe('starting league', () => {
    it('starts the club in the chosen league with a matching profile', () => {
        const top = Session.createNew({ clubName: 'Top FC', startTier: 1, seed: 4 });
        const bottom = Session.createNew({ clubName: 'Bottom FC', startTier: 4, seed: 4 });
        expect(top.world.playerTier).toBe(1);
        expect(top.club.leagueName).toBe('Premier Division');
        expect(bottom.world.playerTier).toBe(4);
        expect(top.club.reputation).toBeGreaterThan(bottom.club.reputation);
        const xi = (s: Session) => [...s.club.squad].sort((a, b) => b.skill - a.skill).slice(0, 11).reduce((n, p) => n + p.skill, 0) / 11;
        expect(xi(top)).toBeGreaterThan(xi(bottom) + 15);
        // The player's league has exactly 18 clubs, with the player in it.
        expect(top.world.aiClubs.filter(c => c.tier === 1)).toHaveLength(17);
    });

    it('Founder mode always starts in League Two; bad values fall back to the Championship', () => {
        expect(Session.createNew({ clubName: 'F', gameMode: 'founder', startTier: 1, seed: 2 }).world.playerTier).toBe(4);
        expect(Session.createNew({ clubName: 'G', startTier: 9, seed: 2 }).world.playerTier).toBe(2);
        expect(Session.createNew({ clubName: 'H', seed: 2 }).world.playerTier).toBe(2);
    });

    it('presets cover every league, have unique ids and never clash with an AI club name', () => {
        expect(BUILT_IN_PRESETS.length).toBeGreaterThanOrEqual(14);
        expect(new Set(BUILT_IN_PRESETS.map(p => p.id)).size).toBe(BUILT_IN_PRESETS.length);
        expect(new Set(BUILT_IN_PRESETS.map(p => p.form.startTier))).toEqual(new Set([1, 2, 3, 4]));
        const aiNames = new Set(Session.createNew({ clubName: 'Probe', seed: 1 }).world.aiClubs.map(c => c.name.toLowerCase()));
        for (const p of BUILT_IN_PRESETS) expect(aiNames.has(p.form.clubName.toLowerCase()), p.form.clubName).toBe(false);
    });

    it('an AI club with the same name as yours is renamed', () => {
        const s = Session.createNew({ clubName: 'Apex United', seed: 3 });
        expect(s.world.aiClubs.filter(c => c.name === 'Apex United')).toHaveLength(0);
    });
});
