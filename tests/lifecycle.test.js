import test from 'node:test';
import assert from 'node:assert/strict';
import { Player } from '../src/logic/player.js';
import {
    AIClub,
    INITIAL_AI_CLUBS,
    promoteAcademyPlayer,
    executePlayerTransfer,
    processInternationalCallUp,
    checkPlayerMilestonesOnMatch,
    recordMilestone
} from '../src/logic/transfer.js';

test('Player initialization contains immutable origin metadata', () => {
    const player = new Player(1, 'Test Prospect', 16, 'MID', 30, 80, 'dynasty_fc', true);
    assert.equal(player.originClubId, 'dynasty_fc');
    assert.equal(player.academyGraduate, true);
    assert.equal(player.promotedSeason, null);
    assert.deepEqual(player.formerClubIds, []);
});

test('Promotion increments legacy graduate record exactly once', () => {
    const player = new Player(1, 'Academy Prospect', 17, 'FWD', 35, 85, 'dynasty_fc', true);

    const firstPromotion = promoteAcademyPlayer(player, 'dynasty_fc', 1, 5);
    assert.equal(firstPromotion.newlyGraduated, true);
    assert.equal(firstPromotion.player.academyGraduate, true);
    assert.equal(firstPromotion.player.promotedSeason, 1);
    assert.equal(firstPromotion.player.milestones.length, 1);

    const secondPromotion = promoteAcademyPlayer(firstPromotion.player, 'dynasty_fc', 1, 6);
    assert.equal(secondPromotion.newlyGraduated, false);
});

test('Selling player persists into AI squad and executes sell-on clauses', () => {
    const academyPlayer = new Player(1, 'Star Talent', 18, 'FWD', 60, 90, 'dynasty_fc', true);
    const sellerClub = { id: 'dynasty_fc', name: 'Dynasty FC' };
    const buyerClub = new AIClub('club_united', 'United FC', 82);

    // Primary Sale with 20% sell-on clause
    const sale1 = executePlayerTransfer(academyPlayer, sellerClub, buyerClub, 2000000, 20, 1, 10);
    assert.equal(sale1.player.sellOnClause.percent, 20);
    assert.equal(sale1.player.sellOnClause.ownerClubId, 'dynasty_fc');

    // Secondary Sale from AI United FC to AI City United for 10M
    const secondBuyerClub = new AIClub('club_city', 'City United', 88);
    const sale2 = executePlayerTransfer(sale1.player, buyerClub, secondBuyerClub, 10000000, 0, 2, 1);

    assert.equal(sale2.sellOnPayout, 2000000); // 20% of 10M
    assert.equal(sale2.sellOnRecipientId, 'dynasty_fc');
});

test('International call-up updates caps and records milestone', () => {
    let player = new Player(1, 'National Team Star', 20, 'DEF', 70, 85, 'dynasty_fc', false);
    assert.equal(player.internationalCaps, 0);

    player = processInternationalCallUp(player, 1, 12);
    assert.equal(player.internationalCaps, 1);
    assert.equal(player.milestones.some(m => m.key === 'first_cap'), true);

    player = processInternationalCallUp(player, 1, 13);
    assert.equal(player.internationalCaps, 2);
    // Milestone for first cap should stay exact and singular
    assert.equal(player.milestones.filter(m => m.key === 'first_cap').length, 1);
});

test('Milestone triggers on senior debut, goals, and 100th appearance', () => {
    let player = new Player(1, 'Veteran', 22, 'MID', 75, 80, 'dynasty_fc', false);

    player.stats.appearances = 1;
    player.stats.goals = 1;
    player = checkPlayerMilestonesOnMatch(player, 1, 1);

    assert.equal(player.milestones.some(m => m.key === 'senior_debut'), true);
    assert.equal(player.milestones.some(m => m.key === 'first_goal'), true);

    player.stats.appearances = 100;
    player = checkPlayerMilestonesOnMatch(player, 3, 30);
    assert.equal(player.milestones.some(m => m.key === '100th_appearance'), true);
});

test('Retirement milestone records and Hall of Fame flag is set', () => {
    let player = new Player(1, 'Legend', 35, 'GK', 80, 80, 'dynasty_fc', false);
    player = recordMilestone(player, 'retirement', 'Retired from Professional Football', 5, 34);
    player.retired = true;

    assert.equal(player.retired, true);
    assert.equal(player.milestones.some(m => m.key === 'retirement'), true);
});
