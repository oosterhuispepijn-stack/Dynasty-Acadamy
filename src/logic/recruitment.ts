import { randInt, chance, pick } from './rng';
import { generateRandomPlayer } from './player';
import { poachingPayment } from './compensation';
import { poachingCompensation } from './transfers';
import { staffSystemAbility, staffTraitBonus, scoutRevealLevel } from './staff';
import { recruitmentScoutLevel } from './scouting';
import { scoutingProspectQualityBonus } from './clubSystems';
import { activeDnaTypes, money } from './constants';
import { createPromise } from './promises';
import { ILLEGAL_APPROACH_COMPENSATION, ILLEGAL_APPROACH_FINE } from './rules';
import type { Club, Player } from '../types/game';

// ---------- Recruiting external youth talent (GDD #14) ----------

export interface RecruitActionDef {
    name: string;
    cost: number;
    scouting?: number;
    interest?: [number, number];
    needsFacilities?: boolean;
    needsAgent?: boolean;
    decisive?: boolean;
}

export interface RecruitmentTarget {
    player: Player;
    interest: number;
    factors: Record<string, number>;
    distanceKm: number;
    rivalBidder: string | null;
    rivalInterest: number;
    actionsTaken: string[];
    watched: number;
    currentClub: string;
    status: 'monitoring' | 'battle' | 'signed' | 'lost' | string;
    [key: string]: unknown;
}

// Hidden-attribute reveal is time-based, not a paid action (see
// progressRecruitmentBattles) - watching a target for free every week is
// what used to cost $500 per "Observe Player" click.
export const RECRUIT_ACTIONS: Record<string, RecruitActionDef> = {
    scoutFurther: { name: 'Scout Further', cost: 1000, scouting: 2 },
    contactFamily: { name: 'Contact Family', cost: 2000, interest: [3, 8] },
    inviteTrial: { name: 'Invite to Trial', cost: 5000, interest: [5, 12] },
    facilityTour: { name: 'Facility Tour', cost: 3000, interest: [4, 10], needsFacilities: true },
    meetAgent: { name: 'Meet the Agent', cost: 8000, interest: [6, 14], needsAgent: true },
    offerScholarship: { name: 'Offer Scholarship', cost: 15000, decisive: true }
};

export function eliteStatus(club: Partial<Club>): boolean {
    return (club.prestige || 0) >= 90;
}

export function canRecruitExternally(club: Partial<Club>): boolean {
    return (club.academyLevel || 1) >= 3;
}

// Interest starts from the structural factors in the GDD; actions move it.
export function createRecruitmentTarget(
    id: number | string,
    club: Partial<Club>,
    options: { minAge?: number; maxAge?: number; qualityBonus?: number } = {}
): RecruitmentTarget {
    const player = generateRandomPlayer(id, options.minAge ?? 13, options.maxAge ?? 18, true, {
        scoutedLevel: 0,
        qualityBonus: options.qualityBonus ?? scoutingProspectQualityBonus(club)
    });
    const distance = randInt(5, 400);
    const factors: Record<string, number> = {
        clubPrestige: (club.prestige || 50) / 5,
        academyLevel: (club.academyLevel || 1) * 3,
        pathway: randInt(0, 10),
        distance: Math.max(0, 12 - distance / 40),
        dnaFit: chance(0.4) ? 6 : 0,
        familyPreference: randInt(-5, 8),
        agentInfluence: player.agent ? randInt(-6, 4) : 0
    };
    const interest = Math.max(5, Math.min(60, Math.round(Object.values(factors).reduce((a, b) => a + b, 0))));
    return {
        player,
        interest,
        factors,
        distanceKm: distance,
        rivalBidder: null,
        rivalInterest: 0,
        actionsTaken: [],
        watched: 0,
        currentClub: pick(['Local grassroots', 'Riverport Youth', 'Kings Academy', 'Northbridge U', 'Unattached', 'School team']),
        status: 'monitoring' // monitoring -> battle -> signed/lost
    };
}

export function applyRecruitAction(
    target: RecruitmentTarget,
    actionId: string,
    club: Partial<Club>
): { target: RecruitmentTarget; cost?: number; success?: boolean; message: string } {
    const action = RECRUIT_ACTIONS[actionId];
    if (!action) return { target, message: 'Unknown action.' };
    const discount = eliteStatus(club) ? 0.5 : 1;
    const cost = Math.round(action.cost * discount);

    if (action.scouting) {
        const watched = (target.watched || 0) + action.scouting;
        const revealLevel = recruitmentScoutLevel(watched, scoutRevealLevel(club));
        return {
            target: {
                ...target,
                watched,
                actionsTaken: [...(target.actionsTaken || []), actionId],
                player: { ...target.player, scoutedLevel: revealLevel }
            },
            cost,
            success: true,
            message: `${action.name}: scouting report improved to level ${revealLevel}/3.`
        };
    }

    if (actionId === 'offerScholarship') {
        const recruiterAbility = staffSystemAbility(club, 'recruiter', ['negotiation', 'judgingPotential', 'manManagement']);
        const threshold = 60 - recruiterAbility / 10;
        const success = target.interest + randInt(-8, 8) >= threshold;
        return {
            target: { ...target, status: success ? 'signed' : 'monitoring', interest: success ? 100 : Math.max(5, target.interest - 10) },
            cost,
            success,
            message: success
                ? `${target.player.name} has accepted your scholarship offer!`
                : `${target.player.name}'s family rejected the scholarship - build more interest first.`
        };
    }

    const interestRange = action.interest || [0, 0];
    const gain = randInt(interestRange[0], interestRange[1])
        + Math.floor(staffSystemAbility(club, 'recruiter', ['negotiation', 'manManagement']) / 30)
        + staffTraitBonus(club, ['recruiter', 'youthScout'], 'recruitment');
    const updated: RecruitmentTarget = {
        ...target,
        interest: Math.min(99, target.interest + gain),
        actionsTaken: [...target.actionsTaken, actionId]
    };
    return { target: updated, cost, success: true, message: `${action.name}: interest +${gain} (now ${updated.interest}).` };
}

export interface RecruitmentAlert {
    level: string;
    text: string;
}

// Rival clubs escalate recruitment battles each week; hidden attributes also
// reveal automatically over time here (free, capped at 3 - same idea as
// Scouting's time-based accuracy, just on the poaching side).
export function progressRecruitmentBattles(
    targets: RecruitmentTarget[],
    club: Partial<Club>
): { targets: RecruitmentTarget[]; alerts: RecruitmentAlert[] } {
    const alerts: RecruitmentAlert[] = [];
    const staffReveal = scoutRevealLevel(club);
    const updated = targets.map(target => {
        if (target.status !== 'monitoring' && target.status !== 'battle') return target;
        const watched = (target.watched || 0) + 1;
        const revealLevel = recruitmentScoutLevel(watched, staffReveal);
        const next: RecruitmentTarget = {
            ...target,
            watched,
            player: revealLevel !== target.player.scoutedLevel ? { ...target.player, scoutedLevel: revealLevel } : target.player
        };
        if (!next.rivalBidder && chance(0.12)) {
            next.rivalBidder = pick(['Capital City', 'Kings Athletic', 'Imperial FC', 'Riverport FC']);
            next.rivalInterest = randInt(20, 45);
            next.status = 'battle';
            alerts.push({ level: 'battle', text: `Recruitment battle: ${next.rivalBidder} are now chasing ${next.player.name}.` });
        } else if (next.rivalBidder) {
            next.rivalInterest = Math.min(99, next.rivalInterest + randInt(2, 8));
            if (next.rivalInterest >= 75 && chance(0.35)) {
                next.status = 'lost';
                alerts.push({ level: 'critical', text: `${next.player.name} has signed for ${next.rivalBidder}.` });
            } else if (next.rivalInterest >= 55) {
                alerts.push({ level: 'threat', text: `Transfer threat: ${next.rivalBidder} are close to signing ${next.player.name}.` });
            }
        }
        // Interest decays if ignored.
        if (chance(0.3)) next.interest = Math.max(5, next.interest - randInt(1, 3));
        return next;
    });
    return { targets: updated, alerts };
}

// ---------- Protecting your own academy (GDD #14/#15) ----------

export interface ProtectionActionDef {
    name: string;
    cost: number;
    attachment: [number, number];
    promise?: boolean;
    wonderkid?: boolean;
    needsMentor?: boolean;
}

export const PROTECTION_ACTIONS: Record<string, ProtectionActionDef> = {
    loyaltyProgramme: { name: 'Loyalty Programme', cost: 10000, attachment: [8, 15] },
    familySupport: { name: 'Family Support Package', cost: 6000, attachment: [5, 12] },
    academyPromise: { name: 'Promise: First-Team Pathway', cost: 0, attachment: [10, 18], promise: true },
    wonderkidStatus: { name: 'Wonderkid Protection', cost: 20000, attachment: [6, 10], wonderkid: true },
    assignMentor: { name: 'Assign Mentor', cost: 0, attachment: [6, 10], needsMentor: true }
};

// Slot-limited by academy level so Wonderkid Protection is a scarce choice, not
// a blanket buff applied to the whole intake.
export function wonderkidSlots(club: Partial<Club> | null | undefined): number {
    return 1 + Math.floor((club?.academyLevel || 1) / 2);
}

export function wonderkidCount(academy: Player[] | null | undefined): number {
    return (academy || []).filter(p => Boolean(p?.protection?.wonderkidStatus)).length;
}

export function applyProtectionAction(
    player: Player,
    actionId: string,
    context: {
        hasMentor?: boolean;
        wonderkidSlotsAvailable?: number;
        mentorMultiplier?: number;
        mentorId?: number | string;
        season?: number;
        week?: number;
    } = {}
): { player: Player; cost?: number; success?: boolean; message: string } {
    const action = PROTECTION_ACTIONS[actionId];
    if (!action) return { player, message: 'Unknown action.' };
    if (action.needsMentor && !context.hasMentor) {
        return { player, cost: 0, success: false, message: 'You need a Club Legend Mentor on staff first.' };
    }
    if (action.wonderkid) {
        if (player.protection?.wonderkidStatus) {
            return { player, cost: 0, success: false, message: `${player.name} already holds Wonderkid Protection.` };
        }
        if ((context.wonderkidSlotsAvailable ?? 1) <= 0) {
            return { player, cost: 0, success: false, message: 'No Wonderkid Protection slots free — upgrade the academy or release a protected prospect first.' };
        }
    }
    const gain = Math.max(1, Math.round(randInt(action.attachment[0], action.attachment[1])
        * (action.needsMentor ? (context.mentorMultiplier || 1) : 1)));
    const updated: Player = {
        ...player,
        homegrownAttachment: Math.min(100, (player.homegrownAttachment || 50) + gain),
        protection: {
            ...player.protection,
            loyaltyProgramme: player.protection?.loyaltyProgramme || actionId === 'loyaltyProgramme',
            familySupport: player.protection?.familySupport || actionId === 'familySupport',
            wonderkidStatus: player.protection?.wonderkidStatus || actionId === 'wonderkidStatus'
        },
        mentorId: actionId === 'assignMentor' ? (context.mentorId || 'club-mentor') : player.mentorId,
        // Protecting a wonderkid raises his standing — and his wage expectations.
        contract: action.wonderkid
            ? { ...(player.contract || { wage: 0, years: 1 }), wage: Math.round((player.contract?.wage || 0) * 1.1) }
            : player.contract,
        promises: action.promise
            ? [...(player.promises || []), createPromise('first-team-pathway', { season: context.season, week: context.week, player })]
            : player.promises
    };
    const extra = action.wonderkid ? ' Wonderkid status set — expect a higher wage demand and extra rival attention.' : '';
    return { player: updated, cost: action.cost, success: true, message: `${action.name}: attachment +${gain} (now ${updated.homegrownAttachment}).${extra}` };
}

// Attachment drifts on its own each week from tenure, youth involvement, and
// academy success, and decays for unhappy or ready-but-unused prospects — so a
// player's bond with the club evolves without the manager clicking buttons.
export function accrueHomegrownAttachment(academy: Player[] | null | undefined, inPlace = false): Player[] {
    if (!academy || academy.length === 0) return academy || [];
    let out: Player[] | null = null;
    for (let i = 0; i < academy.length; i++) {
        const player = academy[i];
        const youthApps = player.youthStats?.matches || 0;
        const avgRating = player.youthStats?.avgRating || 0;
        let gain = 0;
        if (chance(0.35)) gain += 1;                          // tenure at the club
        if (youthApps > 0 && chance(0.4)) gain += 1;          // involvement
        if (avgRating >= 7 && chance(0.5)) gain += 1;         // academy success
        let loss = 0;
        if ((player.morale ?? 75) < 45 && chance(0.4)) loss += 1;                      // unhappy drifts away
        if (youthApps === 0 && (player.skill ?? 0) >= 55 && chance(0.25)) loss += 1;    // ready but ignored
        const delta = gain - loss;
        if (delta === 0) continue;
        const raw = (player.homegrownAttachment ?? 50) + delta;
        const next = raw < 0 ? 0 : raw > 100 ? 100 : raw;
        if (next !== player.homegrownAttachment) {
            if (inPlace) {
                player.homegrownAttachment = next;
            } else {
                if (!out) out = academy.slice();
                out[i] = { ...player, homegrownAttachment: next };
            }
        }
    }
    return out || academy;
}

export interface PoachingRaid {
    player: Player;
    buyer: string;
    sellOnPct: number;
    fee: number;
}

export interface IllegalApproach {
    offender: string;
    player: string;
}

// Weekly rival poaching pressure on your best prospects.
export function processPoachingThreats(
    academy: Player[],
    club: Club,
    options: { poachingMultiplier?: number } = {},
    inPlace = false
): {
    academy: Player[];
    alerts: RecruitmentAlert[];
    compensationIncome: number;
    poachedCount: number;
    raids: PoachingRaid[];
    illegal: IllegalApproach[];
} {
    const multiplier = options.poachingMultiplier ?? 1;
    const alerts: RecruitmentAlert[] = [];
    let compensationIncome = 0;
    const poached: Array<number | string> = [];
    const raids: PoachingRaid[] = [];
    const illegal: IllegalApproach[] = [];

    const poachingDefenseTraitBonus = staffTraitBonus(club, ['recruiter', 'mentor', 'headOfYouth'], 'poachingDefense') * 3;
    const staffDefense = Math.round(Math.max(
        staffSystemAbility(club, 'recruiter', ['judgingPotential', 'negotiation']),
        staffSystemAbility(club, 'mentor', ['manManagement', 'motivation']),
        staffSystemAbility(club, 'headOfYouth', ['youthDevelopment', 'manManagement'])
    ) / 12);
    let updated: Player[] | null = null;
    for (let i = 0; i < academy.length; i++) {
        const player = academy[i];
        const appeal = ((player.dynamicPotential ?? player.potential) - 60) + (player.skill - 40) / 2;
        if (appeal < 5) continue;
        const protection = (player.homegrownAttachment || 50)
            + (player.protection?.loyaltyProgramme ? 10 : 0)
            + (player.protection?.familySupport ? 8 : 0)
            + (player.protection?.wonderkidStatus ? 15 : 0)
            + (player.mentorId ? 6 : 0)
            + poachingDefenseTraitBonus
            + staffDefense;
        const threatChance = Math.max(0, (appeal - protection / 4) / 400) * multiplier;

        if (chance(threatChance * 3)) {
            const rival = pick(['Capital City', 'Kings Athletic', 'Imperial FC', 'Steelworks United', 'Royal Oak']);
            if (chance(0.12)) {
                // Illegal approach - reported and fined (Phase H).
                compensationIncome += ILLEGAL_APPROACH_COMPENSATION;
                illegal.push({ offender: rival, player: player.name });
                alerts.push({
                    level: 'investigation',
                    text: `${rival} made an illegal approach for ${player.name}. They were fined ${money(ILLEGAL_APPROACH_FINE)} - you receive ${money(ILLEGAL_APPROACH_COMPENSATION)} and he stays.`
                });
                const nextAttach = Math.min(100, (player.homegrownAttachment || 50) + 5);
                if (inPlace) {
                    player.homegrownAttachment = nextAttach;
                } else {
                    if (!updated) updated = academy.slice();
                    updated[i] = { ...player, homegrownAttachment: nextAttach };
                }
                continue;
            }
            if (chance(threatChance) && protection < 70) {
                const comp = poachingCompensation(player);
                const { training, development } = poachingPayment(club, player);
                const total = training + development;
                compensationIncome += total;
                poached.push(player.id);
                raids.push({ player, buyer: rival, sellOnPct: comp.sellOn, fee: total });
                alerts.push({
                    level: 'critical',
                    text: `ACADEMY RAID: ${rival} poached ${player.name}. Compensation: ${money(total)} (training ${money(training)} + development ${money(development)}, ${comp.sellOn}% sell-on retained).`
                });
                continue; // filtered out below
            }
            alerts.push({ level: protection < 50 ? 'threat' : 'interest', text: `${rival} scouts were spotted watching ${player.name}. Attachment: ${player.homegrownAttachment || 50}.` });
        }
    }

    const base = updated || academy;
    return {
        academy: poached.length > 0 ? base.filter(p => !poached.includes(p.id)) : base,
        alerts,
        compensationIncome,
        poachedCount: poached.length,
        raids,
        illegal
    };
}

// Elite academies receive self-applications (GDD #14/#23).
export function maybeSelfApplication(club: Partial<Club>, playerIdCounter: number): Player | null {
    if (!eliteStatus(club) || !chance(0.15)) return null;
    return generateRandomPlayer(playerIdCounter, 14, 17, true, {
        qualityBonus: 6 + Math.max(0, scoutingProspectQualityBonus(club)),
        scoutedLevel: 2,
        dnaTypes: activeDnaTypes(club.dna, club.academyLevel)
    });
}
