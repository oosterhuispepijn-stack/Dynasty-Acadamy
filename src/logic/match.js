export const MatchEngine = {
    simulate(homeTeam, awayTeam, options = {}) {
        // Resolve home squad / manual lineup
        const homeLineup = this.resolveLineup(homeTeam, options.homeLineup);
        const awayLineup = this.resolveLineup(awayTeam, options.awayLineup);

        const homeStrength = this.calculateStrength(homeLineup.starters);
        const awayStrength = this.calculateStrength(awayLineup.starters);

        const homeAttackBias = (homeTeam.dna ? homeTeam.dna.attackingStyle : 50) / 100;
        const awayAttackBias = (awayTeam.dna ? awayTeam.dna.attackingStyle : 50) / 100;

        let homeGoals = 0;
        let awayGoals = 0;
        const scorers = [];

        for (let i = 0; i < 10; i++) {
            const totalStrength = homeStrength + awayStrength;
            const homeChanceProb = totalStrength > 0 ? homeStrength / totalStrength : 0.5;

            if (Math.random() < homeChanceProb) {
                if (Math.random() < (homeStrength / 100) * (0.3 + homeAttackBias * 0.2)) {
                    homeGoals++;
                    const scorerId = this.pickScorer(homeLineup.participants);
                    if (scorerId) scorers.push(scorerId);
                }
            } else {
                if (Math.random() < (awayStrength / 100) * (0.3 + awayAttackBias * 0.2)) {
                    awayGoals++;
                    const scorerId = this.pickScorer(awayLineup.participants);
                    if (scorerId) scorers.push(scorerId);
                }
            }
        }

        // Calculate ratings for participants
        const ratings = {};
        [...homeLineup.participants, ...awayLineup.participants].forEach(p => {
            const goals = scorers.filter(id => id === p.id).length;
            const baseRating = 6.0 + (p.skill ? p.skill / 25 : 2.0);
            ratings[p.id] = Number((Math.min(10, baseRating + goals * 1.5 + (Math.random() * 0.8 - 0.4))).toFixed(1));
        });

        return {
            homeGoals,
            awayGoals,
            scorers,
            ratings,
            homeLineup: {
                starterIds: homeLineup.starters.map(p => p.id),
                usedSubIds: homeLineup.usedSubs.map(p => p.id),
                unusedSubIds: homeLineup.unusedSubs.map(p => p.id),
                participatingPlayerIds: homeLineup.participants.map(p => p.id)
            },
            awayLineup: {
                starterIds: awayLineup.starters.map(p => p.id),
                usedSubIds: awayLineup.usedSubs.map(p => p.id),
                unusedSubIds: awayLineup.unusedSubs.map(p => p.id),
                participatingPlayerIds: awayLineup.participants.map(p => p.id)
            },
            playedPlayers: [...homeLineup.participants, ...awayLineup.participants].map(p => p.id),
            result: homeGoals > awayGoals ? 'H' : (homeGoals < awayGoals ? 'A' : 'D')
        };
    },

    resolveLineup(team, manualLineup) {
        if (manualLineup && manualLineup.starters && manualLineup.starters.length > 0) {
            const starters = manualLineup.starters;
            const substitutes = manualLineup.substitutes || [];
            // Simulate 1 to 3 random subs from bench if available
            const numSubs = Math.min(substitutes.length, Math.floor(Math.random() * 3) + 1);
            const usedSubs = substitutes.slice(0, numSubs);
            const unusedSubs = substitutes.slice(numSubs);
            const participants = [...starters, ...usedSubs];
            return { starters, usedSubs, unusedSubs, participants };
        }

        // Automatic default lineup selection
        const squad = team.squad || [];
        const starters = this.getBestEleven(squad);
        const benchPool = squad.filter(p => !starters.some(s => s.id === p.id));
        const numSubs = Math.min(benchPool.length, Math.floor(Math.random() * 3));
        const usedSubs = benchPool.slice(0, numSubs);
        const unusedSubs = benchPool.slice(numSubs);
        const participants = [...starters, ...usedSubs];

        return { starters, usedSubs, unusedSubs, participants };
    },

    getBestEleven(squad) {
        if (!squad || squad.length === 0) return [];
        return [...squad].sort((a, b) => b.skill - a.skill).slice(0, 11);
    },

    calculateStrength(eleven) {
        if (!eleven || eleven.length === 0) return 10;
        const totalSkill = eleven.reduce((sum, p) => sum + p.skill, 0);
        return totalSkill / eleven.length;
    },

    pickScorer(participants) {
        if (!participants || participants.length === 0) return null;
        const weightedPlayers = [];
        participants.forEach(p => {
            let weight = 1;
            if (p.position === 'FWD') weight = 10;
            if (p.position === 'MID') weight = 5;
            if (p.position === 'DEF') weight = 2;
            for (let i = 0; i < weight; i++) weightedPlayers.push(p);
        });
        if (weightedPlayers.length === 0) return participants[0].id;
        const scorer = weightedPlayers[Math.floor(Math.random() * weightedPlayers.length)];
        return scorer.id;
    }
};
