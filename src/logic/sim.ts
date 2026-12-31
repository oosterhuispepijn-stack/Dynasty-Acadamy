// Headless simulation (Priority 1, Phase A): multi-season runs with an autopilot that makes
// ordinary manager decisions, producing telemetry for balance and regression verification.

import { absDay, clashes } from './calendar.ts';
import { isTransferWindowOpen } from './constants';
import { difficultyIncomeMultiplier, getDifficultyConfig } from './difficulty';
import { computeWeeklyFinances } from './economy';
import { marketWage } from './finance.ts';
import { marketValue } from './player';
import { RETAIN_DEADLINE_WEEK } from './rules.ts';
import { isPlayerFixtureTeam } from './saveCompatibility';
import { Session } from './session.ts';
import type { Club, Player } from '../types/game.ts';

export interface SimRunConfig {
    seed: number;
    seasons: number;
    mode: string;
    difficulty: string;
    /** Starting league (1-4); defaults to the Championship. */
    startTier?: number;
}

export interface TrackedIntakePlayer {
    intakeSeason: number;
    intakePotential: number;
    bestBy23: number;
    seenAt23: boolean;
}

export interface SimSeasonStats {
    season: number;
    tier: number;
    position: number;
    squad: number;
    academy: number;
    aiSquadMin: number;
    aiSquadMax: number;
    income: number;
    squadWages: number;
    allExpenses: number;
    balance: number;
    debt: number;
    leagueFixtures: number;
    leaguePlayed: number;
    cupTies: number;
    sameDayClashes: number;
    clashKeys: Array<[string, string]>;
    overdueDays: number;
    continentalPlayed: number;
    noLegalXiDays: number;
    administration: boolean;
}

export interface SimRunStats {
    seasons: SimSeasonStats[];
    intake: Map<string, TrackedIntakePlayer>;
    sacked: boolean;
    error: string | null;
}

/** Seniors who could start today: not injured, suspended, or out on loan. */
export function availableSeniors(session: Session): number {
    const squad = session.club.squad;
    if (!squad) return 0;
    let count = 0;
    for (let i = 0; i < squad.length; i++) {
        const p = squad[i];
        const injured = Boolean(p.injury && (p.injury.weeksOut ?? 0) > 0);
        if (!injured && (p.suspension ?? 0) <= 0 && !p.loanedTo) count++;
    }
    return count;
}

function allClubPlayers(club: Club): Player[] {
    return [...(club.squad || []), ...(club.academy || [])];
}

function emptySeasonStats(season: number): SimSeasonStats {
    return {
        season,
        tier: 0,
        position: 0,
        squad: 0,
        academy: 0,
        aiSquadMin: 0,
        aiSquadMax: 0,
        income: 0,
        squadWages: 0,
        allExpenses: 0,
        balance: 0,
        debt: 0,
        leagueFixtures: 0,
        leaguePlayed: 0,
        cupTies: 0,
        sameDayClashes: 0,
        clashKeys: [],
        overdueDays: 0,
        continentalPlayed: 0,
        noLegalXiDays: 0,
        administration: false
    };
}

function countFixtures(session: Session, stats: SimSeasonStats): void {
    for (const week of session.schedule || []) {
        for (const m of week.matches || []) {
            if (
                isPlayerFixtureTeam(m, 'home', session.club) ||
                isPlayerFixtureTeam(m, 'away', session.club)
            ) {
                stats.leagueFixtures += 1;
            }
        }
    }
}

function trackPlayers(session: Session, stats: SimRunStats): void {
    const intake = stats.intake;
    if (intake.size === 0) return;
    const scan = (list: Player[] | undefined) => {
        if (!list) return;
        for (let i = 0; i < list.length; i++) {
            const p = list[i];
            const t = intake.get(String(p.id));
            if (!t) continue;
            if (p.age <= 23) {
                const s = p.skill ?? 0;
                if (s > t.bestBy23) t.bestBy23 = s;
            }
            if (p.age >= 23) t.seenAt23 = true;
        }
    };
    scan(session.club.squad);
    scan(session.club.academy);
}

function closeSeason(session: Session, current: SimSeasonStats): void {
    current.tier = session.world.playerTier ?? 2;
    current.squad = (session.club.squad || []).length;
    current.academy = (session.club.academy || []).length;
    const aiClubs = session.world.aiClubs;
    if (aiClubs && aiClubs.length > 0) {
        let minS = Infinity;
        let maxS = -Infinity;
        for (let i = 0; i < aiClubs.length; i++) {
            const len = aiClubs[i].squad ? aiClubs[i].squad!.length : 0;
            if (len < minS) minS = len;
            if (len > maxS) maxS = len;
        }
        current.aiSquadMin = minS;
        current.aiSquadMax = maxS;
    } else {
        current.aiSquadMin = 0;
        current.aiSquadMax = 0;
    }
    current.balance = session.club.balance ?? 0;
    current.debt = session.club.debt ?? 0;
    current.administration = Boolean(session.world.finance?.administration);
}

/** Ordinary manager decisions for one in-game day. */
export function autopilot(session: Session): void {
    const squadLen = () => (session.club.squad || []).length;
    const weeklyWages = () => session.wageBill();
    const config = getDifficultyConfig(session.world);
    const weekly = computeWeeklyFinances(session.club, session.world, {
        incomeMultiplier: difficultyIncomeMultiplier(config)
    }) as { net: number };
    const weekNet = weekly.net ?? 0;
    const trouble = (session.club.debt ?? 0) > 0 && weekNet < 0;

    if (trouble && squadLen() > 16) {
        const earners = [...(session.club.squad || [])].sort(
            (a, b) => (b.contract?.wage ?? 0) - (a.contract?.wage ?? 0)
        );
        const list = [...(session.club.transferList || [])];
        for (const p of earners.slice(0, 2)) {
            if (!list.includes(p.id)) list.push(p.id);
        }
        session.club = { ...session.club, transferList: list };
    }

    for (const rawOffer of session.world.incomingOffers || []) {
        const offer = rawOffer as { id: number | string; playerId: number | string; amount: number };
        const player = (session.club.squad || []).find((p) => p.id === offer.playerId);
        let accept = false;
        if (player) {
            const value = marketValue(player);
            accept =
                (offer.amount >= value * 1.3 && squadLen() > 20) ||
                (trouble && offer.amount >= value * 0.9 && squadLen() > 16);
        }
        session.respondToOffer(offer.id, accept);
    }

    const windowOpen = isTransferWindowOpen(session.week);

    if (session.world.agentOffer) {
        const price = Number((session.world.agentOffer as { askingPrice?: number }).askingPrice ?? 0);
        const accept = windowOpen && squadLen() < 20 && session.club.balance > price * 2;
        session.respondToAgentOffer(accept);
    }

    if (windowOpen && session.day === 2 && squadLen() < 18) {
        const pool = [...(session.world.freeAgents || [])].sort((a, b) => (b.skill ?? 0) - (a.skill ?? 0));
        const pick = pool.find(
            (p) => weekNet - (p.askingWage ?? 0) >= 0 || squadLen() < 15
        );
        if (pick) {
            session.signFreeAgent(pick.id);
        }
    }

    if (windowOpen && session.day === 2 && squadLen() < 20) {
        session.generateScoutReports();
        const reserve = weeklyWages() * 8;
        const reports = (session.scoutReports || [])
            .filter((p) => (p.age ?? 0) >= 18)
            .sort((a, b) => (b.skill ?? 0) - (a.skill ?? 0));
        const best = reports[0];
        if (best) {
            const price = best.askingPrice ?? 0;
            if (session.club.balance - price > reserve) {
                session.addScoutTarget(best.id);
                const firstBid = session.bidOnTarget(best.id, price);
                if (!firstBid.signed) {
                    const updatedTarget = session.transferTargets.find((t) => t.id === best.id);
                    const counter = updatedTarget?.askingPrice ?? price;
                    if (session.club.balance - counter > reserve) {
                        session.bidOnTarget(best.id, counter);
                    }
                }
                session.transferTargets = session.transferTargets.filter((t) => t.id !== best.id);
            }
        }
    }

    if (trouble && session.day === 5 && session.week === 28) {
        for (const p of session.pendingYouthDecisions()) {
            if ((p.potential ?? 0) < 80 && (p.age ?? 0) >= 16) {
                session.decideYouth(p.id, false);
            }
        }
    }

    if (session.day === 5 && session.week === RETAIN_DEADLINE_WEEK - 2) {
        const squad = session.club.squad || [];
        const skills = squad.map((p) => p.skill ?? 0).sort((a, b) => a - b);
        const bar = skills[Math.floor((skills.length * 3) / 10)] ?? 0;
        const staying = squad.filter((p) => (p.contract?.years ?? 0) > 1).length;
        const expiring = squad
            .filter((p) => (p.contract?.years ?? 1) <= 1 && (p.age ?? 0) <= 32)
            .sort((a, b) => (b.skill ?? 0) - (a.skill ?? 0));
        let kept = staying;
        for (const p of expiring) {
            const { wageRatio, limit } = session.costRatios();
            const wanted = kept < 22 || (p.skill ?? 0) >= bar;
            const currentWeekFin = computeWeeklyFinances(session.club, session.world, {
                incomeMultiplier: difficultyIncomeMultiplier(config)
            }) as { net: number };
            const raise =
                marketWage(p, session.club, session.world) * 1.15 - (p.contract?.wage ?? 0);
            const affordable = currentWeekFin.net - Math.max(0, raise) >= 0 || kept < 16;
            if (wanted && affordable && wageRatio < limit - 0.1) {
                const inAdmin = Boolean(session.world.finance?.administration);
                const demand = inAdmin
                    ? (p.contract?.wage ?? 250)
                    : marketWage(p, session.club, session.world);
                let res = session.offerContract(p.id, Math.round(demand), 3, false);
                if (!res.signed) {
                    res = session.offerContract(p.id, Math.round(demand * 1.15), 3, false);
                }
                if (res.signed) kept += 1;
            }
        }
    }

    if (session.day === 1 && (session.week === 2 || session.week === 19 || squadLen() < 16)) {
        const skills = (session.club.squad || []).map((p) => p.skill ?? 0).sort((a, b) => a - b);
        const median = skills[Math.floor(skills.length / 2)] ?? 0;
        const ready = (session.club.academy || [])
            .filter((p) => (p.age ?? 0) >= 17 && !p.loanedTo)
            .sort((a, b) => (b.skill ?? 0) - (a.skill ?? 0));
        for (const p of ready) {
            const skill = p.skill ?? 0;
            const adult = (p.age ?? 0) >= 18;
            if (skill >= median || (adult && squadLen() < 22 && skill >= 40) || squadLen() < 18) {
                session.promotePlayer(p.id);
            }
        }
    }
}

/** Runs one complete headless simulation from a new save for `cfg.seasons` seasons. */
export function runSim(cfg: SimRunConfig): SimRunStats {
    const stats: SimRunStats = {
        seasons: [],
        intake: new Map(),
        sacked: false,
        error: null
    };

    try {
        const session = Session.createNew({
            clubName: 'Sim FC',
            gameMode: cfg.mode,
            difficulty: cfg.difficulty,
            seed: cfg.seed,
            dnaType: 'technique',
            startTier: cfg.startTier,
            fastMutable: true
        });

        const seen = new Set<string>();
        for (const p of allClubPlayers(session.club)) {
            seen.add(String(p.id));
        }

        let current = emptySeasonStats(1);
        countFixtures(session, current);
        const startSeason = session.season;

        while (session.season < startSeason + cfg.seasons) {
            for (let i = 0; i < 3; i++) {
                const due = session.dueUnplayedFixture();
                if (!due) break;
                const r = session.playInstant();
                if (!r.ok) break;
                if (due.isContinental) current.continentalPlayed += 1;
                else if (due.isCup) current.cupTies += 1;
                else current.leaguePlayed += 1;
            }

            const fixtures = session.playerFixtures();
            for (const pair of clashes(fixtures)) {
                const exists = current.clashKeys.some(
                    ([a, b]) => (a === pair[0] && b === pair[1]) || (a === pair[1] && b === pair[0])
                );
                if (!exists) {
                    current.clashKeys.push(pair);
                    current.sameDayClashes += 1;
                }
            }

            const nowAbs = absDay(session.week, session.day);
            let overdue = 0;
            for (let fi = 0; fi < fixtures.length; fi++) {
                const f = fixtures[fi];
                if ((f.week - 1) * 7 + (f.day - 1) >= nowAbs) break;
                if (!f.played) overdue++;
            }
            current.overdueDays += overdue;

            if (availableSeniors(session) < 11) {
                current.noLegalXiDays += 1;
            }

            autopilot(session);
            const beforeSeason = session.season;
            const report = session.advanceDay();
            if (report) {
                const fin = (
                    session.world.weeklyReport as {
                        finance?: { income?: { total?: number }; expenses?: { squadWages?: number; total?: number } };
                    } | null
                )?.finance;
                current.income += fin?.income?.total ?? 0;
                current.squadWages += fin?.expenses?.squadWages ?? 0;
                current.allExpenses += fin?.expenses?.total ?? 0;
                trackPlayers(session, stats);
            }

            if (session.season !== beforeSeason) {
                const summary = (report?.rollover as { summary?: { position?: number } } | null)?.summary;
                current.position = summary?.position ?? 0;
                closeSeason(session, current);
                stats.seasons.push(current);

                for (const p of session.club.academy || []) {
                    const id = String(p.id);
                    if (!seen.has(id)) {
                        seen.add(id);
                        if (p.intakeClass) {
                            stats.intake.set(id, {
                                intakeSeason: session.season,
                                intakePotential: p.potential ?? 0,
                                bestBy23: p.skill ?? 0,
                                seenAt23: false
                            });
                        }
                    }
                }

                current = emptySeasonStats(session.season);
                countFixtures(session, current);
            }

            if (session.world.gameOver) {
                stats.sacked = true;
                break;
            }
        }
    } catch (err) {
        stats.error = err instanceof Error ? err.message : String(err);
    }

    return stats;
}

/** Share of `xs` satisfying `predicate`, as a percentage (0..100). */
export function pct<T>(xs: T[], predicate: (x: T) => boolean): number {
    if (xs.length === 0) return 0;
    return (xs.filter(predicate).length * 100) / xs.length;
}
