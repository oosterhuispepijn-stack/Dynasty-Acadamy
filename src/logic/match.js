import { rand, randInt, chance, pick } from './rng';
import { FORMATIONS, PLAYING_STYLES, TEAM_TALKS, DEFAULT_TACTICS } from './constants';
import { positionGroup } from './player';

const INJURY_TYPES = [
    { type: 'Bruised ankle', weeks: [1, 2] },
    { type: 'Hamstring strain', weeks: [2, 4] },
    { type: 'Sprained knee', weeks: [3, 6] },
    { type: 'Groin strain', weeks: [2, 5] },
    { type: 'Broken metatarsal', weeks: [6, 10] },
    { type: 'Torn ACL', weeks: [16, 30] }
];

export function rollInjury(susceptibility = 50, multiplier = 1) {
    if (!chance((0.008 + susceptibility / 4000) * multiplier)) return null;
    const injury = pick(INJURY_TYPES);
    return { type: injury.type, weeksOut: randInt(injury.weeks[0], injury.weeks[1]) };
}

export const MatchEngine = {
    // Picks a starting eleven that respects the formation shape.
    getBestEleven(squad, formationId = '4-3-3') {
        if (!squad || squad.length === 0) return [];
        const available = squad.filter(p => !(p.injury && p.injury.weeksOut > 0) && !(p.suspension > 0) && !p.loanedTo);
        const pool = available.length >= 11 ? available : squad.filter(p => !p.loanedTo);
        const shape = FORMATIONS[formationId] || FORMATIONS['4-3-3'];
        const byPosition = { GK: [], DEF: [], MID: [], FWD: [] };
        [...pool].sort((a, b) => b.skill - a.skill).forEach(p => {
            (byPosition[positionGroup(p.position)] || byPosition.MID).push(p);
        });

        const eleven = [];
        const need = { GK: 1, DEF: shape.DEF, MID: shape.MID, FWD: shape.FWD };
        Object.entries(need).forEach(([position, count]) => {
            for (let i = 0; i < count; i++) {
                const player = byPosition[position].shift();
                if (player) {
                    eleven.push({ player, naturalFit: true });
                }
            }
        });
        // Fill gaps with the best remaining players out of position.
        const remaining = [...byPosition.GK, ...byPosition.DEF, ...byPosition.MID, ...byPosition.FWD]
            .sort((a, b) => b.skill - a.skill);
        while (eleven.length < 11 && remaining.length > 0) {
            eleven.push({ player: remaining.shift(), naturalFit: false });
        }
        return eleven;
    },

    calculateStrength(elevenSlots) {
        if (elevenSlots.length === 0) return 10;
        const total = elevenSlots.reduce((sum, slot) => {
            const fitPenalty = slot.naturalFit ? 1 : 0.88;
            const formFactor = 0.92 + ((slot.player.form ?? 50) / 100) * 0.16;
            const fitnessFactor = 0.85 + ((slot.player.fitness ?? 100) / 100) * 0.15;
            return sum + slot.player.skill * fitPenalty * formFactor * fitnessFactor;
        }, 0);
        return total / elevenSlots.length;
    },

    tacticalModifiers(tactics, opponentTactics) {
        const t = { ...DEFAULT_TACTICS, ...(tactics || {}) };
        const style = PLAYING_STYLES[t.style] || PLAYING_STYLES['possession'];
        let attack = style.attack;
        let defense = style.defense;
        let control = style.control;

        // Sliders push risk/reward around the style baseline.
        attack += ((t.tempo - 50) / 100) * 0.1 + ((t.passRisk - 50) / 100) * 0.12;
        defense += ((50 - t.defensiveLine) / 100) * 0.1 - ((t.passRisk - 50) / 100) * 0.06;
        control += ((t.teamWidth - 50) / 100) * 0.05 + ((t.pressingHeight - 50) / 100) * 0.08;
        defense -= ((t.pressingHeight - 50) / 100) * 0.06;

        // Formation counter bonus.
        const formation = FORMATIONS[t.formation] || FORMATIONS['4-3-3'];
        const opponentFormation = (opponentTactics && opponentTactics.formation) || '4-3-3';
        if (formation.counters?.includes(opponentFormation)) {
            attack += 0.08;
            control += 0.06;
        }

        // Team talk.
        const talk = TEAM_TALKS[t.teamTalk] || TEAM_TALKS.calm;
        if (talk.boost) {
            if (talk.backfire && chance(talk.backfire)) {
                attack -= talk.boost;
            } else {
                attack += talk.boost;
            }
        }

        return { attack, defense, control, tactics: t };
    },

    pickScorer(elevenSlots) {
        const weighted = [];
        elevenSlots.forEach(slot => {
            const p = slot.player;
            let weight = 1;
            const group = positionGroup(p.position);
            if (group === 'FWD') weight = 10;
            if (group === 'MID') weight = 5;
            if (group === 'DEF') weight = 2;
            for (let i = 0; i < weight; i++) weighted.push(p);
        });
        return weighted.length ? pick(weighted) : null;
    },

    pickAssister(elevenSlots, scorerId) {
        const candidates = elevenSlots.filter(s => s.player.id !== scorerId);
        if (candidates.length === 0 || chance(0.2)) return null; // some goals are unassisted
        const weighted = [];
        candidates.forEach(slot => {
            const p = slot.player;
            const group = positionGroup(p.position);
            let weight = group === 'MID' ? 6 : group === 'FWD' ? 4 : 2;
            for (let i = 0; i < weight; i++) weighted.push(p);
        });
        return pick(weighted);
    },

    simulate(homeTeam, awayTeam, options = {}) {
        const homeTactics = homeTeam.tactics || homeTeam.dna || {};
        const awayTactics = awayTeam.tactics || awayTeam.dna || {};
        // Back-compat: old dna.attackingStyle maps onto tempo.
        if (homeTeam.dna?.attackingStyle && !homeTeam.tactics) homeTactics.tempo = homeTeam.dna.attackingStyle;
        if (awayTeam.dna?.attackingStyle && !awayTeam.tactics) awayTactics.tempo = awayTeam.dna.attackingStyle;

        const homeEleven = this.getBestEleven(homeTeam.squad, homeTactics.formation);
        const awayEleven = this.getBestEleven(awayTeam.squad, awayTactics.formation);
        const homeMods = this.tacticalModifiers(homeTactics, awayTactics);
        const awayMods = this.tacticalModifiers(awayTactics, homeTactics);

        const homeStrength = this.calculateStrength(homeEleven) * (1 + homeMods.control * 0.3) + 2; // home advantage
        const awayStrength = this.calculateStrength(awayEleven) * (1 + awayMods.control * 0.3);

        const events = [];
        const scorers = [];
        const assists = [];
        const injuries = [];
        const cards = [];
        const momentum = []; // one entry per 15-minute segment, -1..1 (home positive)
        let homeGoals = 0;
        let awayGoals = 0;
        let homeShots = 0;
        let awayShots = 0;
        let homeOnTarget = 0;
        let awayOnTarget = 0;
        let homeXg = 0;
        let awayXg = 0;
        let segmentSwing = 0;

        const injuryMultiplier = options.injuryMultiplier ?? 1;
        const totalStrength = homeStrength + awayStrength;
        const homeShare = homeStrength / totalStrength;

        for (let minute = 1; minute <= 90; minute++) {
            const isHomeAttack = rand() < homeShare;
            const attackers = isHomeAttack ? homeEleven : awayEleven;
            const defenders = isHomeAttack ? awayEleven : homeEleven;
            const attackMods = isHomeAttack ? homeMods : awayMods;
            const defenseMods = isHomeAttack ? awayMods : homeMods;
            const attackStrength = isHomeAttack ? homeStrength : awayStrength;

            // Chance creation
            if (chance(0.055 * (1 + attackMods.attack) * (1 - defenseMods.defense * 0.5))) {
                const shotXg = 0.05 + rand() * 0.35;
                if (isHomeAttack) { homeShots++; homeXg += shotXg; } else { awayShots++; awayXg += shotXg; }
                segmentSwing += isHomeAttack ? 0.2 : -0.2;

                const conversion = (attackStrength / 100) * (0.28 + attackMods.attack * 0.25);
                if (chance(conversion)) {
                    const scorer = this.pickScorer(attackers);
                    const assister = scorer ? this.pickAssister(attackers, scorer.id) : null;
                    if (isHomeAttack) { homeGoals++; homeOnTarget++; } else { awayGoals++; awayOnTarget++; }
                    if (scorer) scorers.push(scorer.id);
                    if (assister) assists.push(assister.id);
                    events.push({
                        minute,
                        type: 'goal',
                        team: isHomeAttack ? 'home' : 'away',
                        text: `GOAL! ${scorer ? scorer.name : 'Unknown'} scores${assister ? ` (assist: ${assister.name})` : ''}`
                    });
                    segmentSwing += isHomeAttack ? 0.6 : -0.6;
                } else if (chance(0.45)) {
                    if (isHomeAttack) homeOnTarget++; else awayOnTarget++;
                    if (shotXg > 0.3) {
                        const shooter = this.pickScorer(attackers);
                        events.push({
                            minute,
                            type: 'chance',
                            team: isHomeAttack ? 'home' : 'away',
                            text: `Big chance! ${shooter ? shooter.name : 'The attack'} forces a save`
                        });
                    }
                }
            }

            // Cards - pressing and low discipline increase risk.
            if (chance(0.006 + (defenseMods.tactics.pressingHeight - 50) / 12000)) {
                const slot = pick(defenders);
                const p = slot.player;
                const discipline = p.personality?.discipline ?? 10;
                const isRed = chance(0.06 + Math.max(0, 10 - discipline) / 200);
                cards.push({ playerId: p.id, card: isRed ? 'red' : 'yellow', team: isHomeAttack ? 'away' : 'home' });
                events.push({
                    minute,
                    type: isRed ? 'red-card' : 'yellow-card',
                    team: isHomeAttack ? 'away' : 'home',
                    text: `${isRed ? 'RED CARD' : 'Yellow card'} for ${p.name}`
                });
            }

            // Injuries
            if (minute % 9 === 0) {
                const side = chance(0.5) ? homeEleven : awayEleven;
                const slot = pick(side);
                const injury = rollInjury(slot.player.hidden?.injurySusceptibility ?? 50, injuryMultiplier * 0.6);
                if (injury && !injuries.some(i => i.playerId === slot.player.id)) {
                    injuries.push({ playerId: slot.player.id, ...injury });
                    events.push({
                        minute,
                        type: 'injury',
                        team: side === homeEleven ? 'home' : 'away',
                        text: `${slot.player.name} is injured (${injury.type}, ~${injury.weeksOut}w)`
                    });
                }
            }

            if (minute % 15 === 0) {
                momentum.push(Math.max(-1, Math.min(1, segmentSwing)));
                segmentSwing = 0;
            }
        }

        // Per-player match ratings (6.0 base, goals/assists/results move it).
        const homeWin = homeGoals > awayGoals;
        const awayWin = awayGoals > homeGoals;
        const ratings = {};
        [...homeEleven, ...awayEleven].forEach(slot => {
            const p = slot.player;
            const isHome = homeEleven.includes(slot);
            let rating = 6 + (rand() - 0.4);
            rating += scorers.filter(id => id === p.id).length * 0.9;
            rating += assists.filter(id => id === p.id).length * 0.5;
            if ((isHome && homeWin) || (!isHome && awayWin)) rating += 0.4;
            if (cards.some(c => c.playerId === p.id && c.card === 'red')) rating -= 1.5;
            const bigMatch = (p.hidden?.bigMatchMentality ?? 50);
            if (options.bigMatch) rating += (bigMatch - 50) / 60;
            ratings[p.id] = Math.max(3, Math.min(10, Math.round(rating * 10) / 10));
        });

        const possessionHome = Math.round(50 + (homeMods.control - awayMods.control) * 30 + (homeShare - 0.5) * 40);

        return {
            homeGoals,
            awayGoals,
            scorers,
            assists,
            injuries,
            cards,
            events,
            momentum,
            ratings,
            stats: {
                possession: [Math.max(25, Math.min(75, possessionHome)), 100 - Math.max(25, Math.min(75, possessionHome))],
                shots: [homeShots, awayShots],
                onTarget: [homeOnTarget, awayOnTarget],
                xG: [Math.round(homeXg * 100) / 100, Math.round(awayXg * 100) / 100]
            },
            homeLineup: homeEleven.map(s => s.player.id),
            awayLineup: awayEleven.map(s => s.player.id),
            playedPlayers: [...homeEleven, ...awayEleven].map(s => s.player.id),
            homeCleanSheet: awayGoals === 0,
            awayCleanSheet: homeGoals === 0,
            result: homeGoals > awayGoals ? 'H' : (homeGoals < awayGoals ? 'A' : 'D')
        };
    },

    // Cheap simulation for AI vs AI fixtures across the pyramid.
    quickSimulate(homeStrength, awayStrength) {
        const total = homeStrength + 2 + awayStrength;
        let homeGoals = 0;
        let awayGoals = 0;
        for (let i = 0; i < 10; i++) {
            if (rand() < (homeStrength + 2) / total) {
                if (chance((homeStrength / 100) * 0.33)) homeGoals++;
            } else if (chance((awayStrength / 100) * 0.33)) {
                awayGoals++;
            }
        }
        return { homeGoals, awayGoals };
    }
};
