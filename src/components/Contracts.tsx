import React, { useMemo, useState } from 'react';
import { settlingWage } from '../logic/finance';
import { money } from '../logic/constants';
import { marketValue } from '../logic/player';
import {
    preferredContractYears, releaseClauseDiscount, signingFeeWeekly,
    talksOnHold, talksRoundsLeft, TALKS_ROUNDS, TALKS_COOLDOWN_WEEKS
} from '../logic/transfers';
import { maxYears, pendingYouthDecisions } from '../logic/youthContracts';
import { FIRST_PRO_AGE } from '../logic/rules';
import { getRatingBadgeClass } from '../logic/playerDisplay';
import Face from './Face';
import { activateProps } from './a11y';
import { displayPosition, posBadgeClass } from './uiHelpers';
import { BackLink, DealHeader, Fact, MoneyStepper, niceStep, perWeek } from './DealParts';
import type { Club, Player, World } from '../types/game';

const yearsLeft = (p: Player) => p.contract?.years ?? 0;
const isScholar = (p: Player) => p.contract?.type !== 'professional';
const yearsText = (n: number) => `${n} ${n === 1 ? 'year' : 'years'}`;

interface ContractOfferResult {
    signed?: boolean;
    verdict?: string;
    counterWage?: number;
    message?: string;
}

type OfferContractFn = (
    playerId: number | string,
    wage: number,
    years: number,
    isAcademy: boolean,
    options: { signingFee: number; releaseClause: number }
) => ContractOfferResult | null | undefined | void;

/** How the agent will take an offer: the same thresholds the negotiation uses. */
function reception(offer: number, ask: number) {
    if (offer >= ask) return { tone: 'up', label: offer > ask * 1.02 ? `He will sign. You are paying ${perWeek(offer - ask)} more than you need to.` : 'He will sign.' };
    if (offer >= ask * 0.85) return { tone: 'warn', label: `Just short: his agent will counter at about ${perWeek(ask)}.` };
    return { tone: 'down', label: 'Far too low: his agent will dismiss it.' };
}

const YearsPips = ({ years }: { years: number }) => (
    <span className="years-pips" aria-hidden="true">
        {[1, 2, 3, 4, 5].map(i => <i key={i} className={i <= years ? (years <= 1 ? 'on urgent' : 'on') : ''} />)}
    </span>
);

/** Why the agent asks what he asks, in plain sentences. */
function agentPosition(player: Player, preferred: number) {
    const lines: string[] = [];
    if (player.age >= 30) lines.push(`At ${player.age} he wants security: the longest deal he can get (${yearsText(preferred)}).`);
    else if (preferred === 3 && player.age <= 23) lines.push(`A rising talent: he wants ${yearsText(3)}, so he can renegotiate once he breaks through.`);
    else lines.push(`He wants a ${preferred}-year deal.`);
    lines.push('Every year longer or shorter than that raises his ask by 3%.');
    if (!isScholar(player) && yearsLeft(player) <= 1) lines.push('He is in his final year and can leave for free in the summer, so he asks 5% more.');
    const loyalty = player.personality?.loyalty ?? 10;
    if (loyalty >= 14) lines.push('Loyal to the club: he settles for less than his market rate.');
    else if (loyalty <= 6) lines.push('Not attached to the club: he wants full market rate.');
    if (player.careerGoal) lines.push(`Career goal: ${player.careerGoal}.`);
    return lines;
}

interface ContractTalksProps {
    player: Player;
    club: Club;
    world?: World;
    season: number;
    week: number;
    isAcademy: boolean;
    onOffer: OfferContractFn;
    onBack: () => void;
}

const ContractTalks = ({ player: live, club, world, season, week, isAcademy, onOffer, onBack }: ContractTalksProps) => {
    // The deal is priced against the contract he had when talks opened, not the one he just signed.
    const [player] = useState<Player>(live);
    const longest = Math.max(1, maxYears(player.age));
    const preferred = preferredContractYears(player);
    const value = marketValue(player);
    const worldArg = world || ({} as World);
    const baseAsk = settlingWage(player, club, worldArg, { years: preferred });
    const [years, setYears] = useState(preferred);
    const [wage, setWage] = useState(baseAsk);
    const [signingFee, setSigningFee] = useState(0);
    const [clauseMultiple, setClauseMultiple] = useState(0);
    const [result, setResult] = useState<ContractOfferResult | null>(null);

    const clauseAt = (m: number) => Math.round((value * m) / 10000) * 10000;
    const releaseClause = clauseMultiple ? clauseAt(clauseMultiple) : 0;
    const ask = settlingWage(player, club, worldArg, { years, signingFee, releaseClause });
    const verdict = reception(wage, ask);
    const agent = player.agent;
    const agentFee = agent?.fee ?? 0;
    const roundsLeft = talksRoundsLeft(live, season);
    const onHold = talksOnHold(live, season, week);
    const signed = Boolean(result?.signed);
    const wageStep = niceStep(baseAsk * 0.05);
    const feeStep = niceStep(baseAsk * 10);
    const instalment = signingFee ? Math.ceil(signingFee / years) : 0;
    const total = wage * 52 * years + signingFee + agentFee;

    const submit = () => {
        const res = onOffer(player.id, wage, years, isAcademy, { signingFee, releaseClause });
        setResult(res || null);
    };

    return (
        <div className="talks-screen">
            <BackLink label="All contracts" onClick={onBack} />
            <DealHeader player={player} title={isScholar(player) ? 'First professional contract' : 'Contract renewal'}>
                <Fact label="Wage now" value={isScholar(player) ? 'Scholarship' : perWeek(player.contract?.wage ?? 0)} />
                <Fact label="Years left" value={yearsLeft(player) === 0 ? 'Expired' : yearsText(yearsLeft(player))} tone={yearsLeft(player) <= 1 ? 'down' : undefined} />
                <Fact label="Market value" value={money(value)} />
                <Fact label="Agent" value={agent ? agent.name : 'None'} />
            </DealHeader>

            <div className="talks-grid">
                <section className="talks-panel">
                    <h3>His agent&apos;s position</h3>
                    <div className="talks-ask">
                        <span className="micro-label">Asks for</span>
                        <strong>{perWeek(baseAsk)}</strong>
                        <span className="contract-sub">over {yearsText(preferred)}, no extras</span>
                    </div>
                    <ul className="talks-reasons">
                        {agentPosition(player, preferred).map(line => <li key={line}>{line}</li>)}
                        {agent && agent.aggression >= 8 && <li className="tone-warn">Hard-line agent: he may block the deal whatever you offer.</li>}
                    </ul>
                    <div className="talks-rounds">
                        <span className="micro-label">His patience</span>
                        {onHold !== null ? (
                            <p className="tone-down">Talks broke down. His agent will talk again from week {onHold}.</p>
                        ) : (
                            <>
                                <span className="round-pips" aria-hidden="true">
                                    {Array.from({ length: TALKS_ROUNDS }, (_, i) => <i key={i} className={i < roundsLeft ? 'on' : ''} />)}
                                </span>
                                <p className="contract-sub">
                                    {roundsLeft} of {TALKS_ROUNDS} offers left. If he turns down {TALKS_ROUNDS}, his agent breaks off talks for {TALKS_COOLDOWN_WEEKS} weeks.
                                </p>
                            </>
                        )}
                    </div>
                </section>

                <section className="talks-panel talks-offer">
                    <h3>Your offer</h3>

                    <div className="offer-term">
                        <div className="offer-term-head">
                            <span className="micro-label">Length</span>
                            {years !== preferred && <span className="contract-sub">He wanted {yearsText(preferred)}</span>}
                        </div>
                        <div className="segmented compact" role="radiogroup" aria-label="Contract length">
                            {Array.from({ length: Math.min(5, longest) }, (_, i) => i + 1).map(y => (
                                <button key={y} type="button" role="radio" aria-checked={years === y} className={years === y ? 'selected' : ''} onClick={() => setYears(y)}>
                                    {yearsText(y)}
                                </button>
                            ))}
                        </div>
                        {longest < 5 && <p className="field-note">At {player.age} the longest deal allowed is {yearsText(longest)}.</p>}
                    </div>

                    <div className="offer-term">
                        <div className="offer-term-head">
                            <span className="micro-label">Signing-on fee</span>
                            {signingFee > 0 && <span className="contract-sub">{years} × {money(instalment)}</span>}
                        </div>
                        <MoneyStepper value={signingFee} onChange={setSigningFee} step={feeStep} label="signing-on fee" />
                        <p className="field-note">
                            Paid in equal yearly instalments, the first one now, as English league rules require.
                            {signingFee > 0 && ` He counts it as ${perWeek(Math.round(signingFeeWeekly(signingFee, years)))} of wage.`}
                        </p>
                    </div>

                    <div className="offer-term">
                        <div className="offer-term-head">
                            <span className="micro-label">Release clause</span>
                            {releaseClause > 0 && <span className="contract-sub">Lowers his ask by {Math.round(releaseClauseDiscount(player, releaseClause) * 100)}%</span>}
                        </div>
                        <div className="segmented compact" role="radiogroup" aria-label="Release clause">
                            {[0, 1, 1.5, 2, 3].map(m => (
                                <button key={m} type="button" role="radio" aria-checked={clauseMultiple === m} className={clauseMultiple === m ? 'selected' : ''} onClick={() => setClauseMultiple(m)}>
                                    {m === 0 ? 'None' : money(clauseAt(m))}
                                </button>
                            ))}
                        </div>
                        <p className="field-note">
                            Players take less for a way out. Any club that bids the clause can take him and you cannot refuse,
                            so a low clause gets riskier as he improves.
                        </p>
                    </div>

                    <div className="offer-term">
                        <div className="offer-term-head">
                            <span className="micro-label">Weekly wage</span>
                            <span className="contract-sub">His ask on these terms: <strong>{perWeek(ask)}</strong></span>
                        </div>
                        <div className="offer-wage">
                            <MoneyStepper value={wage} onChange={setWage} step={wageStep} label="weekly wage" suffix="/w" />
                            <button type="button" className="table-action ghost" disabled={wage === ask} onClick={() => setWage(ask)}>Match his ask</button>
                        </div>
                        <p className={`reception tone-${verdict.tone}`}>{verdict.label}</p>
                    </div>
                </section>

                <aside className="talks-panel talks-summary">
                    <h3>What it costs</h3>
                    <dl className="cost-lines">
                        <div><dt>Wages per season</dt><dd>{money(wage * 52)}</dd></div>
                        {signingFee > 0 && <div><dt>Signing-on fee</dt><dd>{money(signingFee)}</dd></div>}
                        <div><dt>Agent fee</dt><dd>{agentFee ? money(agentFee) : 'None'}</dd></div>
                        <div className="cost-total"><dt>Whole contract</dt><dd>{money(total)}</dd></div>
                    </dl>
                    <p className="contract-sub">Due on signing: {money(agentFee + instalment)}.</p>
                    {releaseClause > 0 && <p className="contract-sub">Release clause {money(releaseClause)}: {Math.round((releaseClause / value) * 100)}% of his value today.</p>}
                    <button
                        type="button"
                        className="table-action primary talks-submit"
                        disabled={signed || onHold !== null}
                        onClick={submit}
                    >
                        {isScholar(player) ? 'Offer pro contract' : 'Offer renewal'}
                    </button>
                    {result?.message && (
                        <p className={`negotiation-result result-${result.signed ? 'up' : result.verdict === 'counter' ? 'warn' : 'down'}`} role="status">
                            {result.message}
                        </p>
                    )}
                    {result?.counterWage && result.counterWage > 0 && !result.signed && result.verdict !== 'broken-off' && wage < result.counterWage && (
                        <button type="button" className="table-action ghost" onClick={() => setWage(result.counterWage!)}>
                            Meet his counter: {perWeek(result.counterWage)}
                        </button>
                    )}
                    {signed && <button type="button" className="table-action ghost" onClick={onBack}>Back to all contracts</button>}
                </aside>
            </div>
        </div>
    );
};

interface ContractRowProps {
    player: Player;
    club: Club;
    world?: World;
    season: number;
    week: number;
    onTalk: () => void;
    onPlayerClick?: (player: Player) => void;
}

const ContractRow = ({ player, club, world, season, week, onTalk, onPlayerClick }: ContractRowProps) => {
    const ask = settlingWage(player, club, world || ({} as World));
    const scholar = isScholar(player);
    const canNegotiate = !scholar || player.age >= FIRST_PRO_AGE;
    const current = player.contract?.wage ?? 0;
    const rise = !scholar && current > 0 ? Math.round(((ask - current) / current) * 100) : null;
    const years = yearsLeft(player);
    const onHold = talksOnHold(player, season, week);
    const clause = player.contract?.releaseClause ?? 0;

    return (
        <tr>
            <td>
                <div className="contract-player">
                    <Face seed={`${player.id}-${player.name}`} age={player.age} size={34} title={player.name} />
                    <div>
                        <span role="button" className="player-link" {...activateProps(() => onPlayerClick?.(player))}>{player.name}</span>
                        <span className="contract-sub">
                            <span className={posBadgeClass(player)}>{displayPosition(player)}</span> {player.age} yrs
                        </span>
                    </div>
                </div>
            </td>
            <td className="cell-rating">
                <span className={`rating-badge ${getRatingBadgeClass(player.skill)}`} title="Current rating">{player.skill}</span>
                <span className="contract-pot" title="Potential">{player.potential}</span>
            </td>
            <td>
                {scholar
                    ? <span className="status-pill status-neutral">Scholarship</span>
                    : <span className="num-strong">{perWeek(current)}</span>}
                {clause > 0 && <span className="contract-sub block">Release clause {money(clause)}</span>}
            </td>
            <td>
                <div className="contract-years" title={`${yearsText(years)} left`}>
                    <YearsPips years={years} />
                    <span className={years <= 1 ? 'tone-down' : 'contract-sub'}>{years === 0 ? 'Expired' : `${years} ${years === 1 ? 'yr' : 'yrs'}`}</span>
                </div>
            </td>
            <td>
                <span className="num-strong">{perWeek(ask)}</span>
                {rise !== null && rise !== 0 && <span className={`contract-delta ${rise > 0 ? 'tone-warn' : 'tone-up'}`} title="Compared with his wage now">{rise > 0 ? '+' : ''}{rise}%</span>}
            </td>
            <td className="cell-action">
                {!canNegotiate && <span className="contract-sub">Pro deal from {FIRST_PRO_AGE}</span>}
                {canNegotiate && onHold !== null && <span className="status-pill status-down" title="His agent broke off talks">Talks again wk {onHold}</span>}
                {canNegotiate && onHold === null && (
                    <button type="button" className="table-action" onClick={onTalk}>
                        {scholar ? 'Offer pro deal' : 'Negotiate'}
                    </button>
                )}
            </td>
        </tr>
    );
};

interface ContractGroupDef {
    id: string;
    title: string;
    note: string;
    test: (p: Player) => boolean;
}

const GROUPS: ContractGroupDef[] = [
    { id: 'expiring', title: 'Expiring this season', note: 'Renew now or he can leave for nothing. In his final year he asks 5% more.', test: p => !isScholar(p) && yearsLeft(p) <= 1 },
    { id: 'next', title: 'Expiring next season', note: 'Cheaper to extend now, before his final year.', test: p => !isScholar(p) && yearsLeft(p) === 2 },
    { id: 'secure', title: 'Secure', note: 'Three or more years left.', test: p => !isScholar(p) && yearsLeft(p) >= 3 },
    { id: 'young', title: 'Youth contracts', note: `Under ${FIRST_PRO_AGE}s: offered or released each season under Academy, Retain & release.`, test: p => isScholar(p) }
];

const proWage = (list: Player[]) => list.reduce((sum, p) => sum + (isScholar(p) ? 0 : p.contract?.wage ?? 0), 0);

interface ContractsProps {
    club: Club;
    world?: World;
    season?: number;
    week?: number;
    onOffer: OfferContractFn;
    onPlayerClick?: (player: Player) => void;
    message?: string;
}

const Contracts = ({ club, world, season = 1, week = 1, onOffer, onPlayerClick, message }: ContractsProps) => {
    const [tab, setTab] = useState<'squad' | 'academy'>('squad');
    const [talksId, setTalksId] = useState<number | string | null>(null);
    const squad = club.squad || [];
    const academy = club.academy || [];
    const players = tab === 'squad' ? squad : academy;

    const groups = useMemo(() => GROUPS
        .map(g => ({ ...g, players: players.filter(g.test).sort((a, b) => yearsLeft(a) - yearsLeft(b) || b.skill - a.skill) }))
        .filter(g => g.players.length > 0), [players]);

    const talking = talksId !== null ? players.find(p => p.id === talksId) : null;
    if (talking) {
        return (
            <ContractTalks
                key={talking.id}
                player={talking}
                club={club}
                world={world}
                season={season}
                week={week}
                isAcademy={tab === 'academy'}
                onOffer={onOffer}
                onBack={() => setTalksId(null)}
            />
        );
    }

    const everyone = [...squad, ...academy];
    const wageBill = proWage(squad) + proWage(academy);
    const expiring = everyone.filter(p => !isScholar(p) && yearsLeft(p) <= 1).length;
    const decisions = pendingYouthDecisions(club).length;
    const expiringIn = (list: Player[]) => list.filter(p => !isScholar(p) && yearsLeft(p) <= 1).length;
    const clauses = everyone.filter(p => (p.contract?.releaseClause ?? 0) > 0).length;

    return (
        <div className="contracts-screen">
            <h2 style={{ marginBottom: '8px' }}>Contracts</h2>
            <p className="screen-lede">
                A contract is a package: wage, length, a signing-on fee and an optional release clause, and his agent prices all of it.
                Renew before the final season, or he can walk away for free.
            </p>

            <div className="stat-strip">
                <div className="stat-cell">
                    <span className="stat-label">Weekly wage bill</span>
                    <p className="stat-value">{money(wageBill)}</p>
                    <span className="stat-sub">Professional contracts</span>
                </div>
                <div className="stat-cell">
                    <span className="stat-label">Expiring this season</span>
                    <p className={`stat-value${expiring ? ' tone-down' : ''}`}>{expiring}</p>
                    <span className="stat-sub">{expiring ? 'Free to leave in the summer' : 'Nobody at risk'}</span>
                </div>
                <div className="stat-cell">
                    <span className="stat-label">Youth decisions due</span>
                    <p className={`stat-value${decisions ? ' tone-warn' : ''}`}>{decisions}</p>
                    <span className="stat-sub">Academy, Retain &amp; release</span>
                </div>
                <div className="stat-cell">
                    <span className="stat-label">Release clauses</span>
                    <p className="stat-value">{clauses}</p>
                    <span className="stat-sub">A bid at the clause cannot be refused</span>
                </div>
            </div>

            {message && <p className="screen-message" role="status">{message}</p>}

            <div className="segmented screen-tabs" role="tablist" aria-label="Which players">
                <button type="button" role="tab" aria-selected={tab === 'squad'} className={tab === 'squad' ? 'selected' : ''} onClick={() => setTab('squad')}>
                    First team <span className="tab-count">{squad.length}</span>
                    {expiringIn(squad) > 0 && <span className="tab-alert" title={`${expiringIn(squad)} expiring this season`}>{expiringIn(squad)}</span>}
                </button>
                <button type="button" role="tab" aria-selected={tab === 'academy'} className={tab === 'academy' ? 'selected' : ''} onClick={() => setTab('academy')}>
                    Academy <span className="tab-count">{academy.length}</span>
                    {expiringIn(academy) > 0 && <span className="tab-alert" title={`${expiringIn(academy)} expiring this season`}>{expiringIn(academy)}</span>}
                </button>
            </div>

            {groups.length === 0 && <p className="empty-note">No players here.</p>}
            {groups.map(g => (
                <section key={g.id} className={`contract-group group-${g.id}`}>
                    <div className="board-head">
                        <h3>{g.title} <span className="tab-count">{g.players.length}</span></h3>
                        <span className="contract-sub">{g.note}</span>
                    </div>
                    <table className="contracts-table">
                        <thead>
                            <tr><th>Player</th><th>Rating / pot.</th><th>Wage now</th><th>Years left</th><th>Asks for</th><th><span className="sr-only">Action</span></th></tr>
                        </thead>
                        <tbody>
                            {g.players.map(p => (
                                <ContractRow
                                    key={p.id}
                                    player={p}
                                    club={club}
                                    world={world}
                                    season={season}
                                    week={week}
                                    onTalk={() => setTalksId(p.id)}
                                    onPlayerClick={onPlayerClick}
                                />
                            ))}
                        </tbody>
                    </table>
                </section>
            ))}
        </div>
    );
};

export default Contracts;
