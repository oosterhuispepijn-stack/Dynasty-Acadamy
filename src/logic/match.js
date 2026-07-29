import { rand, randInt, chance, pick } from './rng';
import { FORMATIONS, PLAYING_STYLES, TEAM_TALKS, DEFAULT_TACTICS, MATCH_PRESETS } from './constants';
import { getFormationSlots } from './formationLayouts';
import { positionFitScore } from './player';

const clampSlider = (value) => Math.max(0, Math.min(100, value));
const MAX_SUBS = 5;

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
    // Picks a starting eleven that respects the formation shape. If `lineupIds`
    // (a manager's manual slot assignment, see logic/lineup.js) is provided,
    // each slot uses that pick when the player is actually available; any slot
    // left empty (unassigned, or the assigned player is injured/suspended/
    // loaned out) is auto-filled by best positional fit, same as with no
    // manual lineup at all.
    getBestEleven(squad, formationId = '4-3-3', lineupIds = null) {
        if (!squad || squad.length === 0) return [];
        const available = squad.filter(p => !(p.injury && p.injury.weeksOut > 0) && !(p.suspension > 0) && !p.loanedTo);
        // Depleted-squad fallback: relax the injury rule before ever fielding a
        // suspended player, since suspension is a hard rule, not a fitness call.
        const notSuspendedOrLoaned = squad.filter(p => !(p.suspension > 0) && !p.loanedTo);
        const pool = available.length >= 11
            ? available
            : (notSuspendedOrLoaned.length >= 11 ? notSuspendedOrLoaned : squad.filter(p => !p.loanedTo));
        const poolById = new Map(pool.map(p => [p.id, p]));
        const slots = getFormationSlots(formationId);
        const hasManualLineup = Array.isArray(lineupIds) && lineupIds.length === slots.length && lineupIds.some(id => id !== null);
        const used = new Set();

        const eleven = slots.map((slot, index) => {
            const assignedPlayer = hasManualLineup ? poolById.get(lineupIds[index]) : null;
            if (assignedPlayer && !used.has(assignedPlayer.id)) {
                used.add(assignedPlayer.id);
                return { player: assignedPlayer, naturalFit: assignedPlayer.position === slot.role };
            }
            return null;
        });

        eleven.forEach((entry, index) => {
            if (entry) return;
            const slot = slots[index];
            const best = pool
                .filter(p => !used.has(p.id))
                .map(player => ({ player, score: positionFitScore(player.position, slot.role) }))
                .sort((a, b) => b.score - a.score || b.player.skill - a.player.skill)[0];
            if (best) {
                used.add(best.player.id);
                eleven[index] = { player: best.player, naturalFit: best.player.position === slot.role };
            }
        });

        const filled = eleven.filter(Boolean);
        const remaining = pool.filter(p => !used.has(p.id)).sort((a, b) => b.skill - a.skill);
        while (filled.length < 11 && remaining.length > 0) {
            filled.push({ player: remaining.shift(), naturalFit: false });
        }
        return filled;
    },

    // Averages over 11 slots even when fewer players are on the pitch, so a
    // red card (or a depleted squad) genuinely weakens the team.
    calculateStrength(elevenSlots) {
        if (elevenSlots.length === 0) return 10;
        const total = elevenSlots.reduce((sum, slot) => {
            const versatility = slot.player.personality?.versatility ?? 10;
            const fitPenalty = slot.naturalFit ? 1 : Math.min(0.97, 0.88 + Math.max(0, versatility - 10) * 0.008);
            const formFactor = 0.92 + ((slot.player.form ?? 50) / 100) * 0.16;
            const fitnessFactor = 0.85 + ((slot.player.fitness ?? 100) / 100) * 0.15;
            return sum + slot.player.skill * fitPenalty * formFactor * fitnessFactor;
        }, 0);
        return total / Math.max(11, elevenSlots.length);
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
        const weights = {
            ST: 11, CF: 9, RW: 8, LW: 8, CAM: 6, CM: 4, RM: 4, LM: 4,
            CDM: 2, RB: 2, LB: 2, RWB: 2, LWB: 2, CB: 1, GK: 0
        };
        elevenSlots.forEach(slot => {
            const p = slot.player;
            const weight = weights[p.position] ?? 1;
            for (let i = 0; i < weight; i++) weighted.push(p);
        });
        return weighted.length ? pick(weighted) : null;
    },

    pickAssister(elevenSlots, scorerId) {
        const candidates = elevenSlots.filter(s => s.player.id !== scorerId);
        if (candidates.length === 0 || chance(0.2)) return null; // some goals are unassisted
        const weighted = [];
        const weights = {
            CAM: 8, CM: 7, RW: 7, LW: 7, RM: 7, LM: 7, CF: 6, ST: 4,
            RWB: 5, LWB: 5, RB: 4, LB: 4, CDM: 4, CB: 1, GK: 0
        };
        candidates.forEach(slot => {
            const p = slot.player;
            const weight = weights[p.position] ?? 1;
            for (let i = 0; i < weight; i++) weighted.push(p);
        });
        return pick(weighted);
    },

    // ---------- Live match engine ----------
    // A match is a mutable state object advanced minute by minute, so the UI
    // can pause it, make substitutions, and change tactics mid-game. The old
    // one-shot simulate() below is now a thin wrapper over these functions.

    createLive(homeTeam, awayTeam, options = {}) {
        const homeTactics = homeTeam.tactics || homeTeam.dna || {};
        const awayTactics = awayTeam.tactics || awayTeam.dna || {};
        // Back-compat: old dna.attackingStyle maps onto tempo.
        if (homeTeam.dna?.attackingStyle && !homeTeam.tactics) homeTactics.tempo = homeTeam.dna.attackingStyle;
        if (awayTeam.dna?.attackingStyle && !awayTeam.tactics) awayTactics.tempo = awayTeam.dna.attackingStyle;

        const buildSide = (team, tactics) => {
            const layout = getFormationSlots(tactics.formation);
            const eleven = this.getBestEleven(team.squad, tactics.formation, tactics.lineup)
                .map((slot, i) => ({ ...slot, enteredMinute: 0, pitch: layout[i] || null }));
            const onPitch = new Set(eleven.map(s => s.player.id));
            const bench = (team.squad || [])
                .filter(p => !onPitch.has(p.id) && !(p.injury && p.injury.weeksOut > 0) && !(p.suspension > 0) && !p.loanedTo)
                .sort((a, b) => b.skill - a.skill)
                .slice(0, 9);
            return {
                name: team.name,
                tactics: { ...DEFAULT_TACTICS, ...tactics },
                baseTactics: { ...DEFAULT_TACTICS, ...tactics },
                preset: 'balanced',
                eleven,
                bench,
                subsUsed: 0,
                goals: 0, shots: 0, onTarget: 0, xg: 0
            };
        };

        const state = {
            minute: 0,
            finished: false,
            options,
            aiSides: options.aiSides || [],
            home: buildSide(homeTeam, homeTactics),
            away: buildSide(awayTeam, awayTactics),
            events: [], scorers: [], assists: [], injuries: [], cards: [],
            momentum: [], segmentSwing: 0,
            participants: [],
            startingLineups: null,
            ball: { x: 50, y: 50 }
        };
        state.startingLineups = {
            home: state.home.eleven.map(s => s.player.id),
            away: state.away.eleven.map(s => s.player.id)
        };
        state.participants = [
            ...state.home.eleven.map(s => ({ player: s.player, side: 'home' })),
            ...state.away.eleven.map(s => ({ player: s.player, side: 'away' }))
        ];
        this.refreshLiveStrengths(state);
        return state;
    },

    refreshLiveStrengths(state) {
        // Team talks only apply at kickoff; mid-match recomputes use a calm baseline
        // so repeated tactic changes can't fish for a fresh motivation roll.
        const effective = t => (state.minute > 0 ? { ...t, teamTalk: 'calm' } : t);
        state.home.mods = this.tacticalModifiers(effective(state.home.tactics), state.away.tactics);
        state.away.mods = this.tacticalModifiers(effective(state.away.tactics), state.home.tactics);
        state.home.strength = this.calculateStrength(state.home.eleven) * (1 + state.home.mods.control * 0.3) + 2; // home advantage
        state.away.strength = this.calculateStrength(state.away.eleven) * (1 + state.away.mods.control * 0.3);
    },

    stepLive(state, minutes = 1) {
        for (let i = 0; i < minutes && !state.finished; i++) {
            state.minute++;
            state.aiSides.forEach(sideKey => this.aiManage(state, sideKey));
            this.simulateLiveMinute(state);
            if (state.minute % 15 === 0) {
                state.momentum.push(Math.max(-1, Math.min(1, state.segmentSwing)));
                state.segmentSwing = 0;
            }
            if (state.minute >= 90) state.finished = true;
        }
        return state;
    },

    simulateLiveMinute(state) {
        const { home, away } = state;
        const minute = state.minute;
        const homeShare = home.strength / (home.strength + away.strength);
        const isHomeAttack = rand() < homeShare;
        const atk = isHomeAttack ? home : away;
        const def = isHomeAttack ? away : home;
        const atkKey = isHomeAttack ? 'home' : 'away';
        const defKey = isHomeAttack ? 'away' : 'home';

        // Ball drifts into the attacking half (home attacks right, x > 50).
        state.ball = {
            x: isHomeAttack ? randInt(52, 90) : randInt(10, 48),
            y: randInt(12, 88)
        };

        // Chance creation
        if (chance(0.055 * (1 + atk.mods.attack) * (1 - def.mods.defense * 0.5))) {
            const shotXg = 0.05 + rand() * 0.35;
            atk.shots++;
            atk.xg += shotXg;
            state.segmentSwing += isHomeAttack ? 0.2 : -0.2;
            state.ball = { x: isHomeAttack ? randInt(78, 95) : randInt(5, 22), y: randInt(30, 70) };

            const conversion = (atk.strength / 100) * (0.28 + atk.mods.attack * 0.25);
            if (chance(conversion)) {
                const scorer = this.pickScorer(atk.eleven);
                const assister = scorer ? this.pickAssister(atk.eleven, scorer.id) : null;
                atk.goals++;
                atk.onTarget++;
                if (scorer) state.scorers.push(scorer.id);
                if (assister) state.assists.push(assister.id);
                state.events.push({
                    minute,
                    type: 'goal',
                    team: atkKey,
                    text: `GOAL! ${scorer ? scorer.name : 'Unknown'} scores${assister ? ` (assist: ${assister.name})` : ''}`
                });
                state.segmentSwing += isHomeAttack ? 0.6 : -0.6;
                state.ball = { x: isHomeAttack ? 97 : 3, y: 50 };
            } else if (chance(0.45)) {
                atk.onTarget++;
                if (shotXg > 0.3) {
                    const shooter = this.pickScorer(atk.eleven);
                    state.events.push({
                        minute,
                        type: 'chance',
                        team: atkKey,
                        text: `Big chance! ${shooter ? shooter.name : 'The attack'} forces a save`
                    });
                }
            }
        }

        // Cards - pressing and low discipline increase risk.
        if (def.eleven.length > 0 && chance(0.006 + (def.mods.tactics.pressingHeight - 50) / 12000)) {
            const slot = pick(def.eleven);
            const p = slot.player;
            const discipline = p.personality?.discipline ?? 10;
            const isRed = chance(0.06 + Math.max(0, 10 - discipline) / 200);
            state.cards.push({ playerId: p.id, card: isRed ? 'red' : 'yellow', team: defKey });
            state.events.push({
                minute,
                type: isRed ? 'red-card' : 'yellow-card',
                team: defKey,
                text: `${isRed ? 'RED CARD' : 'Yellow card'} for ${p.name}`
            });
            if (isRed) {
                def.eleven.splice(def.eleven.indexOf(slot), 1);
                this.refreshLiveStrengths(state);
            }
        }

        // Injuries - an injured player is subbed off when a substitution is left.
        if (minute % 9 === 0) {
            const sideKey = chance(0.5) ? 'home' : 'away';
            const side = state[sideKey];
            if (side.eleven.length > 0) {
                const slot = pick(side.eleven);
                const injury = rollInjury(slot.player.hidden?.injurySusceptibility ?? 50, (state.options.injuryMultiplier ?? 1) * 0.6);
                if (injury && !state.injuries.some(i => i.playerId === slot.player.id)) {
                    state.injuries.push({ playerId: slot.player.id, ...injury });
                    state.events.push({
                        minute,
                        type: 'injury',
                        team: sideKey,
                        text: `${slot.player.name} is injured (${injury.type}, ~${injury.weeksOut}w)`
                    });
                    this.forceInjurySub(state, sideKey, slot);
                }
            }
        }
    },

    forceInjurySub(state, sideKey, injuredSlot) {
        const side = state[sideKey];
        if (side.subsUsed >= MAX_SUBS || side.bench.length === 0) return;
        const replacement = side.bench
            .map(p => ({ player: p, score: positionFitScore(p.position, injuredSlot.player.position) }))
            .sort((a, b) => b.score - a.score || b.player.skill - a.player.skill)[0];
        this.substituteLive(state, sideKey, injuredSlot.player.id, replacement.player.id, { forced: true });
    },

    substituteLive(state, sideKey, outId, inId, { forced = false } = {}) {
        const side = state[sideKey];
        if (state.finished) return { ok: false, message: 'The match is over.' };
        if (side.subsUsed >= MAX_SUBS) return { ok: false, message: 'No substitutions left.' };
        const outIndex = side.eleven.findIndex(s => s.player.id === outId);
        const inIndex = side.bench.findIndex(p => p.id === inId);
        if (outIndex === -1 || inIndex === -1) return { ok: false, message: 'Invalid substitution.' };
        const outSlot = side.eleven[outIndex];
        const inPlayer = side.bench[inIndex];
        side.eleven[outIndex] = {
            player: inPlayer,
            naturalFit: positionFitScore(inPlayer.position, outSlot.player.position) >= 2,
            enteredMinute: state.minute,
            pitch: outSlot.pitch
        };
        side.bench.splice(inIndex, 1);
        side.subsUsed++;
        state.participants.push({ player: inPlayer, side: sideKey });
        state.events.push({
            minute: state.minute,
            type: 'sub',
            team: sideKey,
            text: `${forced ? 'Forced substitution' : 'Substitution'}: ${inPlayer.name} on for ${outSlot.player.name}`
        });
        this.refreshLiveStrengths(state);
        return { ok: true };
    },

    applyPresetLive(state, sideKey, presetId) {
        const preset = MATCH_PRESETS[presetId];
        if (!preset || state.finished) return { ok: false };
        const side = state[sideKey];
        side.tactics = {
            ...side.tactics,
            tempo: clampSlider(side.baseTactics.tempo + preset.tempo),
            passRisk: clampSlider(side.baseTactics.passRisk + preset.passRisk),
            defensiveLine: clampSlider(side.baseTactics.defensiveLine + preset.defensiveLine),
            pressingHeight: clampSlider(side.baseTactics.pressingHeight + preset.pressingHeight)
        };
        side.preset = presetId;
        if (state.minute > 0) {
            state.events.push({ minute: state.minute, type: 'tactic', team: sideKey, text: `${side.name} switch to ${preset.name}` });
        }
        this.refreshLiveStrengths(state);
        return { ok: true };
    },

    // Simple opponent brain: react to the scoreline and freshen tired legs.
    aiManage(state, sideKey) {
        const side = state[sideKey];
        const other = state[sideKey === 'home' ? 'away' : 'home'];
        const diff = side.goals - other.goals;

        if (state.minute === 60 && diff < 0 && side.preset !== 'chase-goal') this.applyPresetLive(state, sideKey, 'chase-goal');
        if (state.minute === 78 && diff < 0 && side.preset !== 'all-out-attack') this.applyPresetLive(state, sideKey, 'all-out-attack');
        if (state.minute === 75 && diff > 0 && side.preset !== 'protect-lead') this.applyPresetLive(state, sideKey, 'protect-lead');

        if ([60, 70, 80].includes(state.minute) && side.subsUsed < 3 && side.bench.length > 0) {
            const outfield = side.eleven.filter(s => s.player.position !== 'GK' && s.enteredMinute === 0);
            if (outfield.length === 0) return;
            const weakest = [...outfield].sort((a, b) => a.player.skill - b.player.skill)[0];
            const best = side.bench
                .map(p => ({ player: p, score: positionFitScore(p.position, weakest.player.position) }))
                .sort((a, b) => b.score - a.score || b.player.skill - a.player.skill)[0];
            if (best && best.player.skill >= weakest.player.skill - 4) {
                this.substituteLive(state, sideKey, weakest.player.id, best.player.id);
            }
        }
    },

    finalizeLive(state) {
        const { home, away } = state;
        const homeWin = home.goals > away.goals;
        const awayWin = away.goals > home.goals;

        // Per-player match ratings (6.0 base, goals/assists/results move it).
        const ratings = {};
        state.participants.forEach(({ player: p, side }) => {
            const isHome = side === 'home';
            const consistency = p.personality?.consistency ?? 10;
            const varianceFactor = 1 - Math.max(-0.4, Math.min(0.4, (consistency - 10) / 25));
            let rating = 6 + (rand() - 0.4) * varianceFactor;
            rating += state.scorers.filter(id => id === p.id).length * 0.9;
            rating += state.assists.filter(id => id === p.id).length * 0.5;
            if ((isHome && homeWin) || (!isHome && awayWin)) rating += 0.4;
            if (state.cards.some(c => c.playerId === p.id && c.card === 'red')) rating -= 1.5;
            const bigMatch = (p.hidden?.bigMatchMentality ?? 50);
            if (state.options.bigMatch) rating += (bigMatch - 50) / 60;
            ratings[p.id] = Math.max(3, Math.min(10, Math.round(rating * 10) / 10));
        });

        const homeShare = home.strength / (home.strength + away.strength);
        const possessionHome = Math.round(50 + (home.mods.control - away.mods.control) * 30 + (homeShare - 0.5) * 40);

        return {
            homeGoals: home.goals,
            awayGoals: away.goals,
            scorers: state.scorers,
            assists: state.assists,
            injuries: state.injuries,
            cards: state.cards,
            events: state.events,
            momentum: state.momentum,
            ratings,
            stats: {
                possession: [Math.max(25, Math.min(75, possessionHome)), 100 - Math.max(25, Math.min(75, possessionHome))],
                shots: [home.shots, away.shots],
                onTarget: [home.onTarget, away.onTarget],
                xG: [Math.round(home.xg * 100) / 100, Math.round(away.xg * 100) / 100]
            },
            homeLineup: state.startingLineups.home,
            awayLineup: state.startingLineups.away,
            playedPlayers: state.participants.map(entry => entry.player.id),
            homeCleanSheet: away.goals === 0,
            awayCleanSheet: home.goals === 0,
            result: home.goals > away.goals ? 'H' : (home.goals < away.goals ? 'A' : 'D')
        };
    },

    simulate(homeTeam, awayTeam, options = {}) {
        const state = this.createLive(homeTeam, awayTeam, options);
        this.stepLive(state, 90);
        return this.finalizeLive(state);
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
