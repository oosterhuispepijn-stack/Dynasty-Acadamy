export const MatchEngine = {
    simulate(homeTeam, awayTeam) {
        const homeSquad = this.getBestEleven(homeTeam.squad);
        const awaySquad = this.getBestEleven(awayTeam.squad);

        const homeStrength = this.calculateStrength(homeSquad);
        const awayStrength = this.calculateStrength(awaySquad);

        const homeAttackBias = (homeTeam.dna ? homeTeam.dna.attackingStyle : 50) / 100;
        const awayAttackBias = (awayTeam.dna ? awayTeam.dna.attackingStyle : 50) / 100;

        let homeGoals = 0;
        let awayGoals = 0;
        const scorers = []; // To keep track without mutation

        for (let i = 0; i < 10; i++) {
            const totalStrength = homeStrength + awayStrength;
            const homeChanceProb = homeStrength / totalStrength;

            if (Math.random() < homeChanceProb) {
                if (Math.random() < (homeStrength / 100) * (0.3 + homeAttackBias * 0.2)) {
                    homeGoals++;
                    scorers.push(this.pickScorer(homeSquad));
                }
            } else {
                if (Math.random() < (awayStrength / 100) * (0.3 + awayAttackBias * 0.2)) {
                    awayGoals++;
                    scorers.push(this.pickScorer(awaySquad));
                }
            }
        }

        return {
            homeGoals,
            awayGoals,
            scorers,
            playedPlayers: [...homeSquad, ...awaySquad].map(p => p.id),
            result: homeGoals > awayGoals ? 'H' : (homeGoals < awayGoals ? 'A' : 'D')
        };
    },

    getBestEleven(squad) {
        if (!squad || squad.length === 0) return [];
        return [...squad].sort((a, b) => b.skill - a.skill).slice(0, 11);
    },

    calculateStrength(eleven) {
        if (eleven.length === 0) return 10;
        const totalSkill = eleven.reduce((sum, p) => sum + p.skill, 0);
        return totalSkill / eleven.length;
    },

    pickScorer(eleven) {
        if (eleven.length === 0) return null;
        const weightedPlayers = [];
        eleven.forEach(p => {
            let weight = 1;
            if (p.position === 'FWD') weight = 10;
            if (p.position === 'MID') weight = 5;
            if (p.position === 'DEF') weight = 2;
            for (let i = 0; i < weight; i++) weightedPlayers.push(p);
        });
        const scorer = weightedPlayers[Math.floor(Math.random() * weightedPlayers.length)];
        return scorer.id;
    }
};
