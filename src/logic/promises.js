import { makeInboxItem } from './events';
import { rand } from './rng';

// ---------- Academy promises (GDD #14 / club-story roadmap Phase 1a) ----------
//
// Promises are a risky management lever: committing to a prospect's pathway
// raises his attachment and family trust now, but breaking that commitment
// later costs morale, loyalty, and makes him far easier to poach. This module
// owns the promise data shape, resolution, and the player-facing effects; the
// engine calls `resolvePromises` from the weekly tick and season end.

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

// A season runs ~34 competitive weeks (see engine season end). Deadlines are
// expressed as a (season, week) coordinate so they survive season rollover.
export const PROMISE_TYPES = {
    'first-team-pathway': {
        label: 'First-Team Pathway',
        short: 'a clear route to the first team',
        metric: 'seniorApps',
        targetApps: 1,
        deadlineWeek: 30
    },
    'more-opportunities': {
        label: 'More Opportunities',
        short: 'more game time',
        metric: 'seniorApps',
        targetApps: 2,
        deadlineWeek: 24
    },
    'playing-time': {
        label: 'Regular Playing Time',
        short: 'regular senior minutes',
        metric: 'seniorApps',
        targetApps: 6,
        deadlineWeek: 30
    },
    'loan-by-age': {
        label: 'Loan Move',
        short: 'a loan to get experience',
        metric: 'loan',
        byAge: 18,
        deadlineWeek: 30
    },
    'contract-renewal': {
        label: 'Contract Renewal',
        short: 'a professional contract',
        metric: 'contract',
        targetYears: 2,
        deadlineWeek: 16
    }
};

export const DEFAULT_PROMISE_DEADLINE_WEEK = 30;

export const promiseLabel = (type) => PROMISE_TYPES[type]?.label || 'Promise';

const seniorAppsTotal = (player) =>
    (player?.careerStats?.appearances || 0) + (player?.stats?.appearances || 0);

// Bring any stored promise (including legacy `{ deadlineSeasonWeek }` shapes)
// up to the normalized form the resolver understands.
export function normalizePromise(promise, { currentSeason = 1 } = {}) {
    if (!promise || typeof promise !== 'object') return promise;
    const type = promise.type || 'first-team-pathway';
    const config = PROMISE_TYPES[type] || {};
    const madeSeason = Number.isInteger(promise.madeSeason) ? promise.madeSeason : currentSeason;
    const madeWeek = Number.isInteger(promise.madeWeek) ? promise.madeWeek : 1;
    const deadlineWeek = Number.isInteger(promise.deadlineWeek)
        ? promise.deadlineWeek
        : Number.isInteger(promise.deadlineSeasonWeek)
            ? promise.deadlineSeasonWeek
            : (config.deadlineWeek ?? DEFAULT_PROMISE_DEADLINE_WEEK);
    // Legacy promises have no deadline season; anchor them to the current season
    // so loading an old save doesn't instantly break every commitment.
    const deadlineSeason = Number.isInteger(promise.deadlineSeason)
        ? promise.deadlineSeason
        : Math.max(madeSeason, currentSeason);
    return {
        id: promise.id || `${type}-${madeSeason}-${madeWeek}`,
        type,
        madeSeason,
        madeWeek,
        deadlineSeason,
        deadlineWeek,
        baselineApps: Number.isInteger(promise.baselineApps) ? promise.baselineApps : 0,
        kept: promise.kept === true || promise.kept === false ? promise.kept : null,
        reminded: promise.reminded === true
    };
}

// Factory used when a promise is made (recruitment pitch, inbox action, etc.).
export function createPromise(type, { season = 1, week = 1, player = null, overrides = {} } = {}) {
    const config = PROMISE_TYPES[type] || {};
    const deadlineWeek = overrides.deadlineWeek ?? config.deadlineWeek ?? DEFAULT_PROMISE_DEADLINE_WEEK;
    // If the promise is made after this season's deadline week, it rolls into
    // next season so the club still has a fair window to honour it.
    const deadlineSeason = week < deadlineWeek ? season : season + 1;
    return {
        id: `${type}-${season}-${week}-${Math.floor(rand() * 1e6)}`,
        type,
        madeSeason: season,
        madeWeek: week,
        deadlineSeason,
        deadlineWeek,
        baselineApps: player ? seniorAppsTotal(player) : 0,
        kept: null,
        reminded: false,
        ...overrides
    };
}

const deadlinePassed = (promise, season, week) =>
    season > promise.deadlineSeason || (season === promise.deadlineSeason && week >= promise.deadlineWeek);

const weeksUntilDeadline = (promise, season, week) =>
    (promise.deadlineSeason - season) * 34 + (promise.deadlineWeek - week);

function conditionMet(promise, player) {
    const config = PROMISE_TYPES[promise.type] || {};
    switch (config.metric) {
        case 'seniorApps':
            return seniorAppsTotal(player) - (promise.baselineApps || 0) >= (config.targetApps || 1);
        case 'loan':
            return Boolean(player.loanedTo || player.hasBeenLoaned);
        case 'contract':
            return player.contract?.type === 'professional' && (player.contract?.years || 0) >= (config.targetYears || 2);
        default:
            return false;
    }
}

// Apply the morale/attachment/loyalty/family-trust consequences of a resolved
// promise to the player it was made to.
function applyPromiseOutcome(player, kept) {
    const loyalty = player.personality?.loyalty ?? 10;
    if (kept) {
        return {
            ...player,
            homegrownAttachment: clamp((player.homegrownAttachment ?? 50) + 10, 0, 100),
            morale: clamp((player.morale ?? 75) + 6, 5, 100),
            familyTrust: clamp((player.familyTrust ?? 60) + 8, 0, 100),
            personality: { ...player.personality, loyalty: clamp(loyalty + 1, 1, 20) }
        };
    }
    return {
        ...player,
        homegrownAttachment: clamp((player.homegrownAttachment ?? 50) - 12, 0, 100),
        morale: clamp((player.morale ?? 75) - 10, 5, 100),
        familyTrust: clamp((player.familyTrust ?? 60) - 12, 0, 100),
        personality: { ...player.personality, loyalty: clamp(loyalty - 2, 1, 20) },
        agent: player.agent
            ? { ...player.agent, relationship: clamp((player.agent.relationship ?? 50) - 15, 0, 100) }
            : player.agent
    };
}

// Walk every player's promises, keeping/breaking those whose condition is met
// or deadline has passed. Returns the updated club plus inbox items and alerts.
// `atSeasonEnd` forces evaluation of anything still pending at the rollover.
export function resolvePromises({ club, season, week, atSeasonEnd = false }) {
    const inbox = [];
    const alerts = [];
    const resolved = [];

    const processPlayer = (player) => {
        if (!player.promises || player.promises.length === 0) return player;
        let changed = false;
        let updated = player;
        const nextPromises = player.promises.map(raw => {
            const promise = normalizePromise(raw, { currentSeason: season });
            if (promise.kept !== null) return promise;

            const met = conditionMet(promise, updated);
            const passed = deadlinePassed(promise, season, week);
            const label = promiseLabel(promise.type);

            if (met) {
                updated = applyPromiseOutcome(updated, true);
                changed = true;
                inbox.push(makeInboxItem(week, season, 'promise', `Promise kept: ${updated.name}`,
                    `You delivered on your "${label}" promise to ${updated.name}. He and his family are delighted — attachment and loyalty have grown.`));
                resolved.push({ playerId: updated.id, name: updated.name, type: promise.type, kept: true });
                return { ...promise, kept: true };
            }

            if (passed || atSeasonEnd) {
                updated = applyPromiseOutcome(updated, false);
                changed = true;
                inbox.push(makeInboxItem(week, season, 'poaching', `Promise broken: ${updated.name}`,
                    `You failed to deliver your "${label}" promise to ${updated.name}. Morale, loyalty and family trust have dropped — rivals will sense the opening.`));
                alerts.push(`Broken promise to ${updated.name} (${label}).`);
                resolved.push({ playerId: updated.id, name: updated.name, type: promise.type, kept: false });
                return { ...promise, kept: false };
            }

            // Pending — remind once when the deadline is 1–3 weeks away.
            if (!promise.reminded && !atSeasonEnd) {
                const weeksLeft = weeksUntilDeadline(promise, season, week);
                if (weeksLeft <= 3 && weeksLeft > 0) {
                    inbox.push(makeInboxItem(week, season, 'promise', `Promise deadline near: ${updated.name}`,
                        `Your "${label}" promise to ${updated.name} is due in ${weeksLeft} week${weeksLeft === 1 ? '' : 's'}. Deliver on it or face the fallout.`));
                    changed = true;
                    return { ...promise, reminded: true };
                }
            }
            return promise;
        });
        if (!changed) {
            // Still normalize in place so stored shapes stay consistent.
            const normalizedOnly = nextPromises;
            const differs = normalizedOnly.some((p, i) => p !== player.promises[i]);
            return differs ? { ...player, promises: normalizedOnly } : player;
        }
        return { ...updated, promises: nextPromises };
    };

    const squad = (club.squad || []).map(processPlayer);
    const academy = (club.academy || []).map(processPlayer);

    return { club: { ...club, squad, academy }, inbox, alerts, resolved };
}

export const activePromises = (player) =>
    (player?.promises || []).map(p => normalizePromise(p)).filter(p => p.kept === null);
