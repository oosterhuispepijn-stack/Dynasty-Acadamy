import { randInt, chance, pick } from './rng';
import { DIFFICULTIES, LEAGUE_TIERS, ACADEMY_LEVELS, YOUTH_REGIONS, defaultYouthTactics, activeDnaTypes, maxDnaStrands, defaultFacilities, defaultStadium } from './constants';
import { developPlayerAttributes, evolvePotential, migratePlayer, generateAcademyIntake, classifyIntake, generateRandomPlayer } from './player';
import { MatchEngine } from './match';
import {
    createPyramid, teamsForTier, simulateOtherTiers, tableFromSchedule, sortTable,
    processPromotionRelegation, leaguePrizeMoney, createCup, createSuperCup, cupRoundThisWeek, simulateCupRound,
    continentalQualification, createContinentalCampaign, simulateContinentalWeek, clubStrength,
    ensureAiSquads, progressAiClubs
} from './league';
import { createYouthSeason, playYouthRound, playYouthCups, computeYouthAwards } from './youth';
import { computeWeeklyFinances, settleBalance, generateSponsorOffers, boardConfidenceDelta } from './economy';
import { generateStaffMarket, developStaff, hasStaff, migrateStaffMember, staffTraitBonus } from './staff';
import { generateIncomingOffers, generateAgentOffer } from './transfers';
import { progressRecruitmentBattles, processPoachingThreats, maybeSelfApplication } from './recruitment';
import {
    makeInboxItem, maybeGeneratePrivateLifeEvent, resolvePrivateLifeAction,
    maybeGenerateStoryEvent, goldenGenerationNews, generatePressConference, resolvePressAction
} from './events';
import { createLegacy, updateRecords, processRetirements, ballonDorCheck, managerRepDelta, legacyScore } from './legacy';

export function difficultyConfig(world) {
    return DIFFICULTIES[world?.difficulty] || DIFFICULTIES['academy-director'];
}

export function createWorld(clubName, { tier = 2, difficulty = 'academy-director' } = {}) {
    const aiClubs = createPyramid(clubName, tier);
    const academyRegion = pick(YOUTH_REGIONS);
    return {
        playerTier: tier,
        difficulty,
        aiClubs,
        academyRegion,
        leagueTables: {},
        cups: {
            nationalCup: createCup('nationalCup', { aiClubs }, clubName),
            leagueCup: createCup('leagueCup', { aiClubs }, clubName)
        },
        continental: null,
        qualifiedFor: null,
        youth: createYouthSeason(clubName, academyRegion),
        recruitmentTargets: [],
        staffMarket: generateStaffMarket(),
        inbox: [makeInboxItem(1, 1, 'board', 'Welcome to the club', 'The board expects steady progress and a thriving academy. Good luck.')],
        incomingOffers: [],
        agentOffer: null,
        sponsorOffers: generateSponsorOffers({ reputation: 50, prestige: 50 }),
        boardConfidence: 60,
        managerRep: 40,
        legacy: createLegacy(),
        weeklyReport: null,
        academyUpgrade: null,
        stadiumUpgrade: null,
        loans: [],
        gameOver: null
    };
}

// Fills in the world + upgraded players for saves made before this update.
export function migrateGameState(club, world) {
    const migratedClub = {
        transferList: [],
        sponsorDeal: null,
        debt: 0,
        academyLevel: club.academyLevel || 1,
        staffList: [],
        tactics: null,
        youthTactics: null,
        facilities: null,
        staff: null,
        stadium: null,
        ...club,
        squad: (club.squad || []).map(migratePlayer),
        academy: (club.academy || []).map(migratePlayer),
        staffList: (club.staffList || []).map(migrateStaffMember)
    };
    migratedClub.facilities = { ...defaultFacilities(), ...(migratedClub.facilities || {}) };
    migratedClub.staff = migratedClub.staff || {};
    migratedClub.stadium = { ...defaultStadium(), ...(migratedClub.stadium || {}) };
    if (!migratedClub.tactics) {
        migratedClub.tactics = {
            formation: '4-3-3',
            style: 'possession',
            pressingHeight: 50,
            teamWidth: 50,
            tempo: club.dna?.attackingStyle ?? 50,
            passRisk: 50,
            defensiveLine: 50,
            teamTalk: 'calm'
        };
    }
    if (!migratedClub.youthTactics) {
        migratedClub.youthTactics = defaultYouthTactics();
    }
    migratedClub.dna = {
        academyFocus: 50,
        attackingStyle: 50,
        type: 'technique',
        secondaryTypes: [],
        ...(migratedClub.dna || {})
    };
    migratedClub.dna.secondaryTypes = activeDnaTypes(migratedClub.dna, migratedClub.academyLevel).filter(id => id !== migratedClub.dna.type);
    let migratedWorld = world;
    if (!migratedWorld || !migratedWorld.aiClubs) {
        const tier = migratedClub.leagueName === 'League Two' ? 4 : 2;
        migratedWorld = createWorld(migratedClub.name, { tier });
    } else if (!migratedWorld.academyRegion) {
        migratedWorld = { ...migratedWorld, academyRegion: pick(YOUTH_REGIONS) };
    }
    // Older saves stored AI clubs without persistent squads.
    if (migratedWorld.aiClubs?.some(c => !c.squad || !c.formation)) {
        migratedWorld = { ...migratedWorld, aiClubs: ensureAiSquads(migratedWorld.aiClubs) };
    }
    return { club: migratedClub, world: migratedWorld };
}

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function tickPlayerCondition(player, moraleBonus = 0) {
    let updated = player;
    if (player.injury && player.injury.weeksOut > 0) {
        const weeksOut = player.injury.weeksOut - 1;
        updated = { ...updated, injury: weeksOut <= 0 ? null : { ...player.injury, weeksOut }, fitness: clamp((player.fitness ?? 100) + 5, 20, 100) };
    } else {
        updated = { ...updated, fitness: clamp((player.fitness ?? 100) + randInt(2, 6), 20, 100) };
    }
    if (player.suspension > 0) updated = { ...updated, suspension: player.suspension - 1 };
    const moraleDrift = (updated.morale ?? 75) < 50 ? randInt(0, 2) : randInt(-1, 1);
    const morale = clamp((updated.morale ?? 75) + moraleDrift + moraleBonus, 5, 100);
    updated = { ...updated, morale, happiness: morale };
    return updated;
}

// The full end-of-week tick. Pure-ish: takes state, returns new state + report.
export function processWeeklyTick({ club, world, week, season, playerIdCounter, settings }) {
    const config = difficultyConfig(world);
    const inbox = [];
    let nextClub = { ...club };
    let nextWorld = { ...world };
    let idCounter = playerIdCounter;
    let extraIncome = 0;
    const report = {
        week, season,
        results: [], development: [], finance: null, transfers: [], injuries: [], youth: [], alerts: []
    };

    // 1. Condition: injuries heal, suspensions tick down, fitness/morale drift.
    const medicalBonus = hasStaff(nextClub, 'sportsScientist') ? 1 : 0;
    const injuryRecoveryTraitBonus = staffTraitBonus(nextClub, 'sportsScientist', 'injury');
    const recoveryChance = clamp(0.3 + injuryRecoveryTraitBonus * 0.05, 0.1, 0.75);
    const moraleTraitBonus = Math.round(staffTraitBonus(nextClub, ['psychologist', 'mentor', 'coach'], 'morale') * 0.3);
    nextClub.squad = nextClub.squad.map(p => {
        let ticked = tickPlayerCondition(p, moraleTraitBonus);
        if (medicalBonus && ticked.injury && ticked.injury.weeksOut > 1 && chance(recoveryChance)) {
            ticked = { ...ticked, injury: { ...ticked.injury, weeksOut: ticked.injury.weeksOut - 1 } };
        }
        return ticked;
    });
    nextClub.academy = nextClub.academy.map(p => tickPlayerCondition(p, moraleTraitBonus));
    nextClub.squad.filter(p => p.injury).forEach(p => report.injuries.push(`${p.name}: ${p.injury.type} (${p.injury.weeksOut}w left)`));

    // 2. Training development + dynamic potential evolution.
    const facilityQuality = ((nextClub.facilities?.trainingGround || 1) + (nextClub.academyLevel || 1)) / 10;
    const seniorGrowthTraitBonus = staffTraitBonus(nextClub, 'coach', 'seniorGrowth') * 0.004;
    const youthGrowthTraitBonus = staffTraitBonus(nextClub, ['headOfYouth', 'mentor', 'coach'], 'youthGrowth') * 0.004;
    const seniorGrowth = (0.05 * (1 + (nextClub.facilities?.trainingGround || 1) * 0.05) + seniorGrowthTraitBonus) * config.growth;
    const academyGrowth = (0.08 + (nextClub.dna?.academyFocus || 50) / 1000 + (nextClub.facilities?.youthCampus || 1) * 0.01
        + (hasStaff(nextClub, 'mentor') ? 0.02 : 0) + youthGrowthTraitBonus) * config.growth;
    const beforeSkills = new Map([...nextClub.squad, ...nextClub.academy].map(p => [p.id, p.skill]));
    nextClub.squad = nextClub.squad.map(p => evolvePotential(developPlayerAttributes(p, seniorGrowth), { facilityQuality }));
    nextClub.academy = nextClub.academy.map(p => {
        const loanBoost = p.loanedTo ? 1.4 : 1;
        return evolvePotential(developPlayerAttributes(p, academyGrowth, { multiplier: loanBoost }), { facilityQuality });
    });
    [...nextClub.squad, ...nextClub.academy].forEach(p => {
        const before = beforeSkills.get(p.id);
        if (before !== undefined && p.skill > before) report.development.push(`${p.name} improved to ${p.skill} OVR`);
    });

    // 3. Youth fixtures and youth cups.
    const youthRound = playYouthRound(nextClub.academy, nextWorld.youth, week, nextClub.name, nextClub.youthTactics);
    nextClub.academy = youthRound.academy;
    nextWorld.youth = youthRound.youth;
    report.youth.push(...youthRound.reports.map(r => r.text));
    const youthCupsResult = playYouthCups(nextClub.academy, nextWorld.youth, week, nextClub);
    nextWorld.youth = youthCupsResult.youth;
    youthCupsResult.reports.forEach(r => {
        report.youth.push(r.text);
        inbox.push(makeInboxItem(week, season, 'result', r.competition, r.text));
    });
    if (youthCupsResult.prestigeGain) nextClub.prestige = clamp((nextClub.prestige || 0) + youthCupsResult.prestigeGain, 0, 100);

    // 4. Rival poaching pressure on the academy.
    const poaching = processPoachingThreats(nextClub.academy, nextClub, { poachingMultiplier: config.poaching });
    nextClub.academy = poaching.academy;
    extraIncome += poaching.compensationIncome;
    poaching.alerts.forEach(alert => {
        report.alerts.push(alert.text);
        inbox.push(makeInboxItem(week, season, 'poaching', alert.level === 'critical' ? '🚨 Poaching alert' : 'Scouting alert', alert.text));
    });

    // 5. Recruitment battles for external targets.
    const battles = progressRecruitmentBattles(nextWorld.recruitmentTargets || [], nextClub);
    nextWorld.recruitmentTargets = battles.targets;
    battles.alerts.forEach(alert => {
        report.alerts.push(alert.text);
        inbox.push(makeInboxItem(week, season, 'poaching', 'Recruitment update', alert.text));
    });

    // 6. Life events, story engine, press conferences.
    const lifeEvent = maybeGeneratePrivateLifeEvent(nextClub.academy, week, season);
    if (lifeEvent) inbox.push(lifeEvent);
    const storyEvent = maybeGenerateStoryEvent(nextClub.academy, week, season);
    if (storyEvent) {
        inbox.push(storyEvent.item);
        nextClub.academy = nextClub.academy.map(p => {
            if (p.id !== storyEvent.playerId) return p;
            return {
                ...p,
                morale: clamp((p.morale ?? 75) + (storyEvent.effect.morale || 0), 5, 100),
                form: clamp((p.form ?? 50) + (storyEvent.effect.form || 0), 1, 100),
                dynamicPotential: clamp((p.dynamicPotential ?? p.potential) + (storyEvent.effect.potential || 0), p.skill, 99),
                storyLog: [...(p.storyLog || []), storyEvent.item.body]
            };
        });
    }
    // Friday's "Club Day" always includes a press conference (GDD weekly loop).
    inbox.push(generatePressConference(week, season));

    // 7. Transfer market activity.
    const offers = generateIncomingOffers(nextClub, nextWorld, week);
    nextWorld.incomingOffers = [...(nextWorld.incomingOffers || []).filter(o => o.expiresWeek > week), ...offers];
    offers.forEach(o => {
        report.transfers.push(`${o.from} bid $${o.amount.toLocaleString()} for ${o.playerName}`);
        inbox.push(makeInboxItem(week, season, 'transfer', `Bid for ${o.playerName}`, `${o.from} have offered $${o.amount.toLocaleString()}${o.sellOn ? ` plus a ${o.sellOn}% sell-on clause` : ''}. Respond in the Transfers screen.`));
    });
    const agentOffer = generateAgentOffer(idCounter, week);
    if (agentOffer) {
        idCounter += 1;
        nextWorld.agentOffer = agentOffer;
        inbox.push(makeInboxItem(week, season, 'transfer', 'Agent proposal', agentOffer.message + ' See the Transfers screen.'));
    }

    // 8. Elite academies attract self-applications.
    const applicant = maybeSelfApplication(nextClub, idCounter);
    if (applicant) {
        idCounter += 1;
        nextClub.academy = [...nextClub.academy, applicant];
        inbox.push(makeInboxItem(week, season, 'media', 'Self-application', `${applicant.name} (${applicant.age}) asked to join your world-famous academy - and he looks good. He has been added to the intake.`));
    }

    // 9. Senior cup rounds this week.
    cupRoundThisWeek(week).forEach(({ cupId, roundIndex }) => {
        const cup = nextWorld.cups?.[cupId];
        if (cup && cup.roundIndex !== roundIndex) return;
        if (!cup || cup.winner || !cup.playerAlive) {
            if (cup && !cup.winner) {
                const simulated = simulateCupRound(cup, nextWorld, nextClub, null, () => MatchEngine.quickSimulate(50, 50));
                nextWorld.cups = { ...nextWorld.cups, [cupId]: simulated.cup };
            }
            return;
        }
        const outcome = simulateCupRound(cup, nextWorld, nextClub, null, (opponentName, playerIsHome) => {
            const opponentClub = nextWorld.aiClubs.find(c => c.name === opponentName);
            const strength = clubStrength(nextWorld.aiClubs, opponentName, 60);
            const opponentSquad = opponentClub?.squad?.length >= 11
                ? opponentClub.squad
                : Array(14).fill(null).map((_, i) => generateRandomPlayer(-(i + 1), 20, 32, false, { qualityBonus: strength - 60 }));
            const opponentTeam = { name: opponentName, squad: opponentSquad, tactics: opponentClub?.formation ? { formation: opponentClub.formation } : undefined };
            const home = playerIsHome ? { ...nextClub } : opponentTeam;
            const away = playerIsHome ? opponentTeam : { ...nextClub };
            return MatchEngine.simulate(home, away, { bigMatch: true });
        });
        nextWorld.cups = { ...nextWorld.cups, [cupId]: outcome.cup };
        extraIncome += outcome.prize;
        if (outcome.playerTie) {
            const tie = outcome.playerTie;
            const text = `${outcome.roundName}: ${tie.home ? nextClub.name : tie.opponent} ${tie.score} ${tie.home ? tie.opponent : nextClub.name}${tie.penalties ? ' (pens)' : ''} - ${tie.won ? 'THROUGH!' : 'eliminated'}${tie.won && outcome.prize ? ` (+$${outcome.prize.toLocaleString()})` : ''}`;
            report.results.push(`${outcome.cup.name}: ${text}`);
            inbox.push(makeInboxItem(week, season, 'result', outcome.cup.name, text));
            if (outcome.cup.winner === nextClub.name) {
                nextWorld.legacy = { ...nextWorld.legacy, trophies: [...nextWorld.legacy.trophies, { name: outcome.cup.name, season }] };
                nextClub.prestige = clamp((nextClub.prestige || 0) + 4, 0, 100);
                inbox.push(makeInboxItem(week, season, 'award', `🏆 ${outcome.cup.name} WINNERS!`, `You lifted the ${outcome.cup.name}! Prestige +4.`));
            }
        }
    });

    // 10. Continental campaign.
    if (nextWorld.continental) {
        const strength = MatchEngine.calculateStrength(MatchEngine.getBestEleven(nextClub.squad, nextClub.tactics?.formation, nextClub.tactics?.lineup));
        const { campaign, event } = simulateContinentalWeek(nextWorld.continental, week, strength);
        nextWorld.continental = campaign;
        if (event) {
            const label = event.type === 'group' ? 'Group stage' : event.round;
            const text = `${campaign.name} ${label}: ${event.score} - ${event.won ? 'won' : 'lost'}${event.isFinal && event.won ? ' - CHAMPIONS OF EUROPE!' : ''}`;
            report.results.push(text);
            inbox.push(makeInboxItem(week, season, 'result', campaign.name, text));
            if (event.won) extraIncome += Math.round(campaign.prize / 8);
            if (event.isFinal && event.won) {
                nextWorld.legacy = { ...nextWorld.legacy, trophies: [...nextWorld.legacy.trophies, { name: campaign.name, season }] };
                nextClub.prestige = clamp((nextClub.prestige || 0) + 8, 0, 100);
            }
        }
    }

    // 11. Rest of the pyramid plays its round.
    nextWorld = simulateOtherTiers(nextWorld, week);

    // 12. Construction projects.
    if (nextWorld.academyUpgrade) {
        const weeksLeft = nextWorld.academyUpgrade.weeksLeft - 1;
        if (weeksLeft <= 0) {
            nextClub.academyLevel = nextWorld.academyUpgrade.targetLevel;
            const levelInfo = ACADEMY_LEVELS[nextClub.academyLevel - 1];
            const dnaSlots = maxDnaStrands(nextClub.academyLevel);
            const dnaUnlock = dnaSlots > 1 ? ` Academy DNA capacity is now ${dnaSlots} active strands.` : '';
            inbox.push(makeInboxItem(week, season, 'board', 'Academy upgrade complete', `Your academy is now a ${levelInfo.name}. Unlocked: ${levelInfo.unlocks}.${dnaUnlock}`));
            nextClub.prestige = clamp((nextClub.prestige || 0) + 3, 0, 100);
            nextWorld.academyUpgrade = null;
        } else {
            nextWorld.academyUpgrade = { ...nextWorld.academyUpgrade, weeksLeft };
        }
    }
    if (nextWorld.stadiumUpgrade) {
        const weeksLeft = nextWorld.stadiumUpgrade.weeksLeft - 1;
        if (weeksLeft <= 0) {
            nextClub.stadium = { ...nextClub.stadium, capacity: nextClub.stadium.capacity + nextWorld.stadiumUpgrade.seats };
            inbox.push(makeInboxItem(week, season, 'board', 'Stadium expansion complete', `${nextWorld.stadiumUpgrade.seats.toLocaleString()} new seats are open at ${nextClub.stadium.name}.`));
            nextWorld.stadiumUpgrade = null;
        } else {
            nextWorld.stadiumUpgrade = { ...nextWorld.stadiumUpgrade, weeksLeft };
        }
    }

    // 13. Staff develop; market refreshes occasionally.
    nextClub.staffList = developStaff(nextClub.staffList);
    if (week % 6 === 0) nextWorld.staffMarket = generateStaffMarket();

    // 14. Economy.
    const finances = computeWeeklyFinances(nextClub, nextWorld, { incomeMultiplier: config.income });
    const settled = settleBalance(nextClub, finances.net + extraIncome);
    nextClub.balance = settled.balance;
    nextClub.debt = settled.debt;
    report.finance = { ...finances, extraIncome, debt: nextClub.debt };
    if (nextClub.debt > 0 && nextClub.debt > 250000) {
        inbox.push(makeInboxItem(week, season, 'board', '⚠ Financial difficulty', `Club debt has reached $${nextClub.debt.toLocaleString()}. The board is alarmed.`));
        nextWorld.boardConfidence = clamp(nextWorld.boardConfidence - 3, 0, 100);
    }
    if (nextClub.sponsorDeal && nextClub.sponsorDeal.expiresSeason <= season && week >= 30 && !nextWorld.sponsorOffers) {
        nextWorld.sponsorOffers = generateSponsorOffers(nextClub);
        inbox.push(makeInboxItem(week, season, 'board', 'Sponsor meeting', 'Your sponsorship deal is expiring. New offers are on the table in the Finances screen.'));
    }

    // 15. Legend mode sacking check.
    if (difficultyConfig(nextWorld).name === 'Legend Mode' && nextWorld.boardConfidence <= 5) {
        nextWorld.gameOver = 'SACKED. In Legend Mode there are no second chances. Your final legacy score: ' + legacyScore(nextWorld.legacy, nextClub);
        inbox.push(makeInboxItem(week, season, 'board', 'SACKED', nextWorld.gameOver));
    }

    nextWorld.legacy = updateRecords(nextWorld.legacy, [...nextClub.squad, ...nextClub.academy]);
    nextWorld.inbox = [...inbox, ...(nextWorld.inbox || [])].slice(0, 120);
    nextWorld.weeklyReport = report;

    return { club: nextClub, world: nextWorld, playerIdCounter: idCounter };
}

// Season rollover: final table, promotion/relegation, awards, intake, contracts, aging.
export function processSeasonEnd({ club, world, season, schedule, playerIdCounter }) {
    const inbox = [];
    let nextClub = { ...club };
    let nextWorld = { ...world };
    let idCounter = playerIdCounter;
    const summary = { season, events: [] };

    // Final standings + prize money.
    const teams = teamsForTier(nextWorld.aiClubs, nextWorld.playerTier, nextClub.name, nextWorld.playerTier);
    const playerTable = sortTable(tableFromSchedule(schedule, teams));
    const outcome = processPromotionRelegation(nextWorld, playerTable, nextClub.name);
    const prize = leaguePrizeMoney(nextWorld.playerTier, outcome.playerPosition);
    nextClub.balance += prize;
    summary.position = outcome.playerPosition;
    summary.tier = nextWorld.playerTier;
    summary.events.push(`Finished ${ordinal(outcome.playerPosition)} in the ${LEAGUE_TIERS[nextWorld.playerTier - 1].name} (+$${prize.toLocaleString()} prize money).`);

    const trophiesWon = [];
    if (outcome.playerPosition === 1) {
        const leagueName = LEAGUE_TIERS[nextWorld.playerTier - 1].name;
        trophiesWon.push(leagueName);
        nextWorld.legacy = { ...nextWorld.legacy, trophies: [...nextWorld.legacy.trophies, { name: leagueName, season }] };
        nextClub.prestige = clamp((nextClub.prestige || 0) + 5, 0, 100);
        summary.events.push(`🏆 CHAMPIONS of the ${leagueName}!`);
    }
    if (outcome.promoted) summary.events.push('🎉 PROMOTED!');
    if (outcome.relegated) summary.events.push('📉 Relegated.');

    // Continental qualification only applies from the top flight.
    nextWorld.continental = null;
    if (nextWorld.playerTier === 1) {
        const qualification = continentalQualification(outcome.playerPosition);
        if (qualification) {
            nextWorld.continental = createContinentalCampaign(qualification);
            summary.events.push(`Qualified for the ${nextWorld.continental.name}!`);
        }
    }
    nextWorld.playerTier = outcome.newPlayerTier;
    // AI squads age, develop, retire, and regenerate; strengths re-derive from squads.
    nextWorld.aiClubs = progressAiClubs(outcome.aiClubs);
    nextWorld.leagueTables = {};

    // Youth awards.
    const awards = computeYouthAwards(nextClub.academy);
    if (awards) {
        nextWorld.youth = { ...nextWorld.youth, awards };
        Object.entries(awards).forEach(([award, name]) => {
            if (name) summary.events.push(`${award}: ${name}`);
        });
        inbox.push(makeInboxItem(34, season, 'award', 'Youth awards night', Object.entries(awards).filter(([, n]) => n).map(([a, n]) => `${a}: ${n}`).join(' • ')));
    }

    // Aging, contracts, morale reset bits.
    const expiries = [];
    const ageAndContract = (p) => {
        const years = Math.max(0, (p.contract?.years ?? 1) - 1);
        if (years === 0) expiries.push(p.name);
        return {
            ...p,
            age: p.age + 1,
            contract: { ...p.contract, years },
            stats: { appearances: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, avgRating: 0 },
            careerStats: {
                appearances: (p.careerStats?.appearances || 0) + (p.stats?.appearances || 0),
                goals: (p.careerStats?.goals || 0) + (p.stats?.goals || 0),
                assists: (p.careerStats?.assists || 0) + (p.stats?.assists || 0),
                cleanSheets: (p.careerStats?.cleanSheets || 0) + (p.stats?.cleanSheets || 0)
            },
            youthStats: null,
            loanedTo: null // loans end at season end
        };
    };
    nextClub.squad = nextClub.squad.map(ageAndContract);
    nextClub.academy = nextClub.academy.map(ageAndContract);
    // Players out of contract leave unless they love the club.
    nextClub.squad = nextClub.squad.filter(p => {
        if ((p.contract?.years ?? 1) > 0) return true;
        const stays = (p.personality?.loyalty ?? 10) >= 14 && chance(0.5);
        if (stays) { p.contract = { ...p.contract, years: 2 }; return true; }
        summary.events.push(`${p.name} left on a free transfer (contract expired).`);
        return false;
    });
    // U21 academy players over age move up or leave.
    nextClub.academy = nextClub.academy.filter(p => {
        if (p.age <= 21) return true;
        summary.events.push(`${p.name} (22) left the academy - too old for youth football.`);
        return false;
    });

    // Retirements and Hall of Fame.
    const retirement = processRetirements(nextClub.squad, season);
    nextClub.squad = retirement.remaining;
    retirement.retirees.forEach(p => summary.events.push(`${p.name} retired at ${p.age}.`));
    if (retirement.hallOfFameEntries.length) {
        nextWorld.legacy = {
            ...nextWorld.legacy,
            hallOfFame: [...nextWorld.legacy.hallOfFame, ...retirement.hallOfFameEntries],
            clubLegends: [...nextWorld.legacy.clubLegends, ...retirement.hallOfFameEntries.map(e => e.name)]
        };
        retirement.hallOfFameEntries.forEach(e => summary.events.push(`🏛 ${e.name} enters the Hall of Fame.`));
    }

    // Ballon d'Or.
    const ballon = ballonDorCheck(nextClub.squad, season);
    if (ballon) {
        nextWorld.legacy = { ...nextWorld.legacy, ballonDorWinners: [...nextWorld.legacy.ballonDorWinners, ballon] };
        nextClub.prestige = clamp((nextClub.prestige || 0) + 10, 0, 100);
        summary.events.push(`🌍 ${ballon.name} won the BALLON D'OR! (+10 prestige)`);
    }

    // New intake with golden generation classification (GDD #13).
    const intakeSize = 4 + Math.floor((nextClub.academyLevel || 1) / 2);
    const intakeDnaTypes = activeDnaTypes(nextClub.dna, nextClub.academyLevel);
    const intake = generateAcademyIntake(idCounter, intakeSize, { dnaTypes: intakeDnaTypes, dnaType: nextClub.dna?.type });
    idCounter += intakeSize;
    const classification = classifyIntake(intake);
    if (classification === 'golden') {
        intake.forEach(p => { p.potential = Math.min(99, p.potential + 8); p.dynamicPotential = p.potential; });
        nextClub.prestige = clamp((nextClub.prestige || 0) + 6, 0, 100);
        nextWorld.legacy = { ...nextWorld.legacy, bestIntakes: [...nextWorld.legacy.bestIntakes, { season: season + 1, classification, names: intake.map(p => p.name) }] };
    } else if (classification === 'strong') {
        intake.forEach(p => { p.potential = Math.min(99, p.potential + 3); p.dynamicPotential = p.potential; });
        nextClub.prestige = clamp((nextClub.prestige || 0) + 2, 0, 100);
    }
    inbox.push(goldenGenerationNews(classification, season + 1, 1, intake.map(p => p.name), intakeDnaTypes));
    nextClub.academy = [...nextClub.academy, ...intake];
    summary.intake = { classification, names: intake.map(p => p.name) };

    // Manager reputation & career history (GDD #25).
    const homegrownDebuts = nextClub.squad.filter(p => p.homegrownAttachment >= 60 && (p.careerStats?.appearances || 0) > 0 && p.age <= 21).length;
    const repDelta = managerRepDelta({
        position: outcome.playerPosition,
        tier: summary.tier,
        promoted: outcome.promoted,
        relegated: outcome.relegated,
        trophies: trophiesWon.length,
        homegrownDebuts,
        debt: nextClub.debt || 0
    });
    nextWorld.managerRep = clamp((nextWorld.managerRep || 40) + repDelta, 0, 100);
    nextWorld.legacy = {
        ...nextWorld.legacy,
        seasonHistory: [...nextWorld.legacy.seasonHistory, {
            season, tier: summary.tier, position: outcome.playerPosition,
            trophies: trophiesWon, managerRep: nextWorld.managerRep,
            intake: classification
        }]
    };
    summary.managerRep = nextWorld.managerRep;
    summary.legacyScore = legacyScore(nextWorld.legacy, nextClub);

    // Fresh competitions for the new season.
    const domesticCupWinner = nextWorld.cups?.nationalCup?.winner !== outcome.champions
        ? nextWorld.cups?.nationalCup?.winner
        : nextWorld.cups?.leagueCup?.winner;
    const superCup = createSuperCup(outcome.champions, domesticCupWinner, nextWorld, nextClub.name);
    nextWorld.cups = {
        ...(superCup ? { superCup } : {}),
        nationalCup: createCup('nationalCup', nextWorld, nextClub.name),
        leagueCup: createCup('leagueCup', nextWorld, nextClub.name)
    };
    nextWorld.youth = { ...createYouthSeason(nextClub.name, nextWorld.academyRegion), awards: nextWorld.youth?.awards || null };
    nextWorld.incomingOffers = [];
    nextWorld.boardConfidence = clamp(nextWorld.boardConfidence + (outcome.promoted ? 15 : outcome.relegated ? -10 : 5), 0, 100);
    if (nextClub.sponsorDeal) {
        nextClub.sponsorDeal = nextClub.sponsorDeal.expiresSeason <= season ? null : nextClub.sponsorDeal;
    }
    if (!nextClub.sponsorDeal) nextWorld.sponsorOffers = generateSponsorOffers(nextClub);

    nextWorld.inbox = [
        makeInboxItem(1, season + 1, 'board', `Season ${season} review`, summary.events.join(' • ')),
        ...inbox,
        ...(nextWorld.inbox || [])
    ].slice(0, 120);
    nextWorld.lastSeasonSummary = summary;

    return { club: nextClub, world: nextWorld, playerIdCounter: idCounter, summary };
}

// Resolve an inbox action button (private life, press conference).
export function applyInboxAction(club, world, item, actionId) {
    let nextClub = { ...club };
    let nextWorld = { ...world };
    let message = '';

    if (item.type === 'private-life') {
        const effect = resolvePrivateLifeAction(item, actionId);
        if (effect.needsPsychologist && !hasStaff(nextClub, 'psychologist')) {
            return { club, world, message: 'You need a Club Psychologist on staff for that option.' };
        }
        if (effect.cost && nextClub.balance < effect.cost) {
            return { club, world, message: 'Not enough money for that option.' };
        }
        if (effect.cost) nextClub.balance -= effect.cost;
        if (effect.reputation) nextClub.reputation = clamp((nextClub.reputation || 50) + effect.reputation, 1, 100);
        nextClub.academy = nextClub.academy.map(p => {
            if (p.id !== item.playerId) return p;
            let updated = { ...p };
            if (effect.morale) updated.morale = clamp((updated.morale ?? 75) + effect.morale, 5, 100);
            if (effect.attachment) updated.homegrownAttachment = clamp((updated.homegrownAttachment ?? 50) + effect.attachment, 0, 100);
            if (effect.academics) updated.academics = clamp((updated.academics ?? 50) + effect.academics, 0, 100);
            if (effect.fitness) updated.fitness = clamp((updated.fitness ?? 100) + effect.fitness, 20, 100);
            if (effect.potential) updated.dynamicPotential = clamp((updated.dynamicPotential ?? updated.potential) + effect.potential, updated.skill, 99);
            if (effect.professionalism) updated.personality = { ...updated.personality, professionalism: clamp((updated.personality?.professionalism ?? 10) + effect.professionalism, 1, 20) };
            if (effect.promise) updated.promises = [...(updated.promises || []), { type: 'more-opportunities', madeWeek: item.week, kept: null }];
            return updated;
        });
        message = 'Handled.';
    } else if (item.type === 'press') {
        const effect = resolvePressAction(item, actionId);
        if (effect.prestige) nextClub.prestige = clamp((nextClub.prestige || 0) + effect.prestige, 0, 100);
        if (effect.reputation) nextClub.reputation = clamp((nextClub.reputation || 50) + effect.reputation, 1, 100);
        if (effect.squadMorale) nextClub.squad = nextClub.squad.map(p => ({ ...p, morale: clamp((p.morale ?? 75) + effect.squadMorale, 5, 100) }));
        if (effect.attachmentAll) nextClub.academy = nextClub.academy.map(p => ({ ...p, homegrownAttachment: clamp((p.homegrownAttachment ?? 50) + effect.attachmentAll, 0, 100) }));
        message = 'The press has their quotes.';
    }

    nextWorld.inbox = (nextWorld.inbox || []).map(msg =>
        msg.id === item.id ? { ...msg, resolved: true, read: true, chosen: actionId } : msg
    );
    return { club: nextClub, world: nextWorld, message };
}

function ordinal(n) {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
