import { chance, randInt } from './rng';

// GDD #27: permanent cumulative history across eras.
export function createLegacy() {
    return {
        trophies: [], // { name, season }
        hallOfFame: [], // { name, position, reason, season }
        clubLegends: [],
        records: {
            topScorer: null, // { name, goals }
            mostAppearances: null,
            mostAssists: null,
            mostCleanSheets: null
        },
        ballonDorWinners: [],
        bestIntakes: [], // { season, classification, names }
        seasonHistory: [], // { season, tier, position, points, trophies: [], managerRep }
        academyGraduates: 0,
        internationals: 0
    };
}

export function updateRecords(legacy, players) {
    const records = { ...legacy.records };
    players.forEach(p => {
        const career = p.careerStats || {};
        if (!records.topScorer || career.goals > records.topScorer.value) {
            if (career.goals > 0) records.topScorer = { name: p.name, value: career.goals };
        }
        if (!records.mostAppearances || career.appearances > records.mostAppearances.value) {
            if (career.appearances > 0) records.mostAppearances = { name: p.name, value: career.appearances };
        }
        if (!records.mostAssists || career.assists > records.mostAssists.value) {
            if (career.assists > 0) records.mostAssists = { name: p.name, value: career.assists };
        }
        if (!records.mostCleanSheets || career.cleanSheets > records.mostCleanSheets.value) {
            if (career.cleanSheets > 0) records.mostCleanSheets = { name: p.name, value: career.cleanSheets };
        }
    });
    return { ...legacy, records };
}

// Retirements at season end; greats enter the Hall of Fame.
export function processRetirements(squad, season) {
    const retirees = [];
    const remaining = squad.filter(p => {
        const retireChance = p.age >= 37 ? 0.9 : p.age >= 34 ? 0.35 : p.age >= 32 ? 0.1 : 0;
        if (chance(retireChance)) {
            retirees.push(p);
            return false;
        }
        return true;
    });
    const hallOfFameEntries = retirees
        .filter(p => (p.careerStats?.appearances || 0) >= 150 || (p.careerStats?.goals || 0) >= 60)
        .map(p => ({
            name: p.name,
            position: p.position,
            season,
            reason: `${p.careerStats.appearances} apps, ${p.careerStats.goals} goals for the club`
        }));
    return { remaining, retirees, hallOfFameEntries };
}

// Season-end world awards (GDD #27): your superstars can win the Ballon d'Or.
export function ballonDorCheck(squad, season) {
    const star = [...squad].sort((a, b) => b.skill - a.skill)[0];
    if (star && star.skill >= 92 && chance(0.3 + (star.skill - 92) * 0.08)) {
        return { name: star.name, season };
    }
    if (chance(0.9)) return null;
    return null;
}

// GDD #25: manager reputation is the long-term success measure.
export function managerRepDelta({ position, tier, promoted, relegated, trophies = 0, homegrownDebuts = 0, debt = 0 }) {
    let delta = 0;
    if (promoted) delta += 6;
    if (relegated) delta -= 8;
    if (position === 1) delta += 5;
    else if (position <= 4) delta += 2;
    else if (position >= 16) delta -= 3;
    delta += trophies * 4;
    delta += Math.min(4, homegrownDebuts);
    if (tier === 1) delta += 1;
    if (debt > 500000) delta -= 3;
    return delta;
}

// GDD #27: the 100-season legacy score.
export function legacyScore(legacy, club) {
    return Math.round(
        legacy.trophies.length * 100 +
        legacy.hallOfFame.length * 50 +
        legacy.ballonDorWinners.length * 250 +
        legacy.academyGraduates * 15 +
        legacy.internationals * 25 +
        (club.prestige || 0) * 5 +
        legacy.seasonHistory.length * 10 +
        legacy.bestIntakes.filter(i => i.classification === 'golden').length * 120
    );
}

export function randomInternationalCallUps(academyGraduatesInSquad) {
    return academyGraduatesInSquad.filter(p => p.skill >= 78 && chance(0.15 + randInt(0, 10) / 100));
}
