/**
 * Canonical Youth & Age-Band Logic Module
 * Defines age bands, contracts, loans, regional youth structures, and age-group-specific awards.
 */

export const AGE_BANDS = {
    U18: { key: 'U18', label: 'Under-18', maxAge: 18, minAge: 14 },
    U21: { key: 'U21', label: 'Under-21', maxAge: 21, minAge: 19 },
    SENIOR: { key: 'SENIOR', label: 'Senior', maxAge: 99, minAge: 22 }
};

export function getAgeBand(age) {
    if (age <= 18) return AGE_BANDS.U18.key;
    if (age <= 21) return AGE_BANDS.U21.key;
    return AGE_BANDS.SENIOR.key;
}

export function isEligibleForAgeBand(player, ageBandKey) {
    const age = player.age;
    if (ageBandKey === AGE_BANDS.U18.key) return age <= 18;
    if (ageBandKey === AGE_BANDS.U21.key) return age <= 21; // U21 allows U18 eligible players
    if (ageBandKey === AGE_BANDS.SENIOR.key) return true; // Open
    return false;
}

export function isLoanEligible(player) {
    // Youth players (U18 & U21, age <= 21) are eligible for developmental loans
    return player.age <= 21 && player.contract && player.contract.years > 0;
}

/**
 * Regional Youth Structure Definition
 * Aligned with the 34-week senior calendar.
 * 4 Regional Divisions (North, South, East, West) with 8 teams per region.
 */
export const REGIONAL_YOUTH_STRUCTURE = {
    totalWeeks: 34,
    regions: [
        { id: 'north', name: 'Northern Regional Academy League', teamsCount: 8 },
        { id: 'south', name: 'Southern Regional Academy League', teamsCount: 8 },
        { id: 'east', name: 'Eastern Regional Academy League', teamsCount: 8 },
        { id: 'west', name: 'Western Regional Academy League', teamsCount: 8 }
    ],
    formatDescription: '4 Regional Divisions of 8 teams playing a 34-week home-and-away schedule.'
};

/**
 * Age-Group-Specific Awards
 */
export const AGE_GROUP_AWARDS_CONFIG = {
    U18: [
        { id: 'u18_poty', title: 'U18 Player of the Year', metric: 'skill' },
        { id: 'u18_golden_boot', title: 'U18 Golden Boot', metric: 'goals' },
        { id: 'u18_prospect', title: 'U18 Academy Prospect of the Season', metric: 'potential' }
    ],
    U21: [
        { id: 'u21_poty', title: 'U21 Player of the Year', metric: 'skill' },
        { id: 'u21_golden_boot', title: 'U21 Golden Boot', metric: 'goals' },
        { id: 'u21_breakthrough', title: 'U21 Breakthrough Star', metric: 'appearances' }
    ],
    SENIOR: [
        { id: 'senior_poty', title: 'Senior Player of the Season', metric: 'skill' },
        { id: 'senior_golden_boot', title: 'Senior Golden Boot', metric: 'goals' },
        { id: 'senior_mvp', title: 'Club MVP', metric: 'appearances' }
    ]
};

export function getAwardsForAgeBand(ageBandKey, players) {
    const config = AGE_GROUP_AWARDS_CONFIG[ageBandKey] || AGE_GROUP_AWARDS_CONFIG.SENIOR;
    const eligiblePlayers = players.filter(p => isEligibleForAgeBand(p, ageBandKey));

    if (eligiblePlayers.length === 0) return [];

    return config.map(award => {
        let winner = eligiblePlayers[0];
        let maxVal = -1;

        eligiblePlayers.forEach(p => {
            let val = 0;
            if (award.metric === 'goals') val = p.stats ? p.stats.goals : 0;
            else if (award.metric === 'appearances') val = p.stats ? p.stats.appearances : 0;
            else if (award.metric === 'potential') val = p.potential || 0;
            else val = p.skill || 0;

            if (val > maxVal) {
                maxVal = val;
                winner = p;
            }
        });

        return {
            awardId: award.id,
            title: award.title,
            winnerId: winner.id,
            winnerName: winner.name,
            winnerAge: winner.age,
            winnerBand: getAgeBand(winner.age),
            metricValue: maxVal
        };
    });
}
