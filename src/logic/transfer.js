// src/logic/transfer.js

export class AIClub {
    constructor(id, name, reputation = 70) {
        this.id = id;
        this.name = name;
        this.reputation = reputation;
        this.balance = 10000000;
        this.squad = [];
    }
}

export const INITIAL_AI_CLUBS = [
    new AIClub('club_united', 'United FC', 82),
    new AIClub('club_city', 'City United', 88),
    new AIClub('club_rovers', 'Town Rovers', 65),
    new AIClub('club_athletic', 'Athletic Park', 74),
    new AIClub('club_empire', 'Empire FC', 80)
];

export function recordMilestone(player, milestoneKey, label, season, week, extra = '') {
    if (!player.milestones) player.milestones = [];
    if (player.milestones.some(m => m.key === milestoneKey)) return player;

    const newMilestone = {
        key: milestoneKey,
        label,
        season,
        week,
        extra,
        timestamp: `S${season} W${week}`
    };

    return {
        ...player,
        milestones: [...player.milestones, newMilestone]
    };
}

export function promoteAcademyPlayer(player, currentClubId, currentSeason, currentWeek) {
    if (player.academyGraduate && player.promotedSeason !== null) {
        return { player, newlyGraduated: false };
    }

    let updatedPlayer = {
        ...player,
        academyGraduate: true,
        promotedSeason: currentSeason,
        formerClubIds: [...(player.formerClubIds || []), currentClubId]
    };

    updatedPlayer = recordMilestone(
        updatedPlayer,
        'academy_promotion',
        'Promoted from Academy to Senior Squad',
        currentSeason,
        currentWeek
    );

    return { player: updatedPlayer, newlyGraduated: true };
}

export function executePlayerTransfer(player, sellerClub, buyerClub, fee, sellOnPercent = 0, currentSeason = 1, currentWeek = 1) {
    const formerClubIds = [...(player.formerClubIds || [])];
    if (sellerClub.id && !formerClubIds.includes(sellerClub.id)) {
        formerClubIds.push(sellerClub.id);
    }

    const transferRecord = {
        fromClubId: sellerClub.id || 'free_agent',
        fromClubName: sellerClub.name || 'Free Agent',
        toClubId: buyerClub.id,
        toClubName: buyerClub.name,
        fee,
        sellOnPercent,
        season: currentSeason,
        week: currentWeek
    };

    let sellOnPayout = 0;
    let sellOnRecipientId = null;

    if (player.sellOnClause && player.sellOnClause.percent > 0) {
        sellOnPayout = Math.floor(fee * (player.sellOnClause.percent / 100));
        sellOnRecipientId = player.sellOnClause.ownerClubId;
    }

    const updatedPlayer = {
        ...player,
        formerClubIds,
        transferHistory: [...(player.transferHistory || []), transferRecord],
        sellOnClause: sellOnPercent > 0 ? { ownerClubId: sellerClub.id, percent: sellOnPercent } : null
    };

    return {
        player: updatedPlayer,
        transferRecord,
        sellOnPayout,
        sellOnRecipientId
    };
}

export function processInternationalCallUp(player, season, week) {
    const currentCaps = player.internationalCaps || 0;
    const newCaps = currentCaps + 1;

    let updatedPlayer = {
        ...player,
        internationalCaps: newCaps
    };

    if (newCaps === 1) {
        updatedPlayer = recordMilestone(
            updatedPlayer,
            'first_cap',
            'First International Cap',
            season,
            week
        );
    }

    return updatedPlayer;
}

export function checkPlayerMilestonesOnMatch(player, season, week) {
    let updated = { ...player };

    if (updated.stats.appearances === 1) {
        updated = recordMilestone(updated, 'senior_debut', 'Senior Team Debut', season, week);
    }

    if (updated.stats.appearances === 100) {
        updated = recordMilestone(updated, '100th_appearance', '100th Senior Appearance', season, week);
    }

    if (updated.stats.goals >= 1 && !updated.milestones?.some(m => m.key === 'first_goal')) {
        updated = recordMilestone(updated, 'first_goal', 'First Career Goal', season, week);
    }

    if (updated.stats.assists >= 1 && !updated.milestones?.some(m => m.key === 'first_assist')) {
        updated = recordMilestone(updated, 'first_assist', 'First Career Assist', season, week);
    }

    return updated;
}
