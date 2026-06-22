const MatchEngine = {
    simulate(homeTeam, awayTeam) {
        const homeSquad = this.getBestEleven(homeTeam.squad);
        const awaySquad = this.getBestEleven(awayTeam.squad);

        const homeStrength = this.calculateStrength(homeSquad);
        const awayStrength = this.calculateStrength(awaySquad);

        // Match DNA factors
        const homeAttackBias = (homeTeam.dna ? homeTeam.dna.attackingStyle : 50) / 100;
        const awayAttackBias = (awayTeam.dna ? awayTeam.dna.attackingStyle : 50) / 100;

        let homeGoals = 0;
        let awayGoals = 0;

        // 10 "chances" per match
        for (let i = 0; i < 10; i++) {
            // Who gets the chance?
            const totalStrength = homeStrength + awayStrength;
            const homeChanceProb = homeStrength / totalStrength;

            if (Math.random() < homeChanceProb) {
                // Home chance
                if (Math.random() < (homeStrength / 100) * (0.3 + homeAttackBias * 0.2)) {
                    homeGoals++;
                    this.recordGoal(homeSquad);
                }
            } else {
                // Away chance
                if (Math.random() < (awayStrength / 100) * (0.3 + awayAttackBias * 0.2)) {
                    awayGoals++;
                    this.recordGoal(awaySquad);
                }
            }
        }

        this.recordAppearances([...homeSquad, ...awaySquad]);

        return {
            homeGoals,
            awayGoals,
            result: homeGoals > awayGoals ? 'H' : (homeGoals < awayGoals ? 'A' : 'D')
        };
    },

    getBestEleven(squad) {
        if (!squad || squad.length === 0) return [];
        // Simple sort by skill and take top 11
        return [...squad].sort((a, b) => b.skill - a.skill).slice(0, 11);
    },

    calculateStrength(eleven) {
        if (eleven.length === 0) return 10;
        const totalSkill = eleven.reduce((sum, p) => sum + p.skill, 0);
        return totalSkill / eleven.length;
    },

    recordGoal(eleven) {
        if (eleven.length === 0) return;
        // FWDs and MIDs more likely to score
        const weightedPlayers = [];
        eleven.forEach(p => {
            let weight = 1;
            if (p.position === 'FWD') weight = 10;
            if (p.position === 'MID') weight = 5;
            if (p.position === 'DEF') weight = 2;
            for (let i = 0; i < weight; i++) weightedPlayers.push(p);
        });
        const scorer = weightedPlayers[Math.floor(Math.random() * weightedPlayers.length)];
        scorer.stats.goals++;
    },

    recordAppearances(players) {
        players.forEach(p => p.stats.appearances++);
    }
};
