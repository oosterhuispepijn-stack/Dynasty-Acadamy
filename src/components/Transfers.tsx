import React, { useState } from 'react';
import { money, TRANSFER_WINDOWS, LEAGUE_TIERS } from '../logic/constants';
import { marketValue } from '../logic/player';
import { computeSaleValuation, loanOffers, LOAN_ROLES, MAX_SELL_ON_PCT } from '../logic/transfers';
import { BackLink, DealHeader, Fact, MoneyStepper, niceStep } from './DealParts';
import { getRatingBadgeClass } from '../logic/playerDisplay';
import Face from './Face';
import { activateProps } from './a11y';
import { displayPosition, posBadgeClass } from './uiHelpers';
import { FreeAgentsCard, ClausesCard } from './TransferClausesPanels';
import type { Club, Player, World } from '../types/game';

const SELL_ON_OPTIONS = [0, 10, 20, MAX_SELL_ON_PCT];

interface IncomingOffer {
    id: string | number;
    playerId: number | string;
    playerName?: string;
    from: string;
    amount: number;
    sellOn?: number;
    expiresWeek: number;
    agreed?: boolean;
    finalOffer?: boolean;
    releaseClause?: boolean;
}

interface AgentOffer {
    player: Player;
    askingPrice: number;
    message?: string;
}

interface SellOnClause {
    id: string | number;
    playerName: string;
    buyer: string;
    season: number;
    originalFee: number;
    sellOnPct: number;
}

interface LoanOfferOption {
    club: string;
    tier: number;
    role: string;
    boost: number;
    wageShare: number;
    strength: number;
}

type ActiveDeal = { kind: 'counter' | 'loan'; id: string | number } | null;

const PlayerCell = ({ player, onPlayerClick, sub }: { player: Player; onPlayerClick?: (player: Player) => void; sub?: string }) => (
    <div className="contract-player">
        <Face seed={`${player.id}-${player.name}`} age={player.age} size={34} title={player.name} />
        <div>
            <span role="button" className="player-link" {...activateProps(() => onPlayerClick?.(player))}>{player.name}</span>
            <span className="contract-sub">
                <span className={posBadgeClass(player)}>{displayPosition(player)}</span> {player.age} yrs{sub ? ` · ${sub}` : ''}
            </span>
        </div>
    </div>
);

/** "112% of value": green at or above market value, amber within 10% under, red below that. */
const ValueShare = ({ amount, value }: { amount: number; value: number }) => {
    if (!value) return null;
    const pct = Math.round((amount / value) * 100);
    const tone = pct >= 100 ? 'tone-up' : pct >= 90 ? 'tone-warn' : 'tone-down';
    return <span className={`contract-delta ${tone}`} title={`Market value ${money(value)}`}>{pct}% of value</span>;
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const leagueName = (tier: number) => LEAGUE_TIERS[tier - 1]?.name || `Tier ${tier}`;

interface CounterBidProps {
    offer: IncomingOffer;
    player?: Player;
    week: number;
    onCounter?: (offerId: string | number, ask: number) => void;
    onRespond: (offerId: string | number, accept: boolean) => void;
    onBack: () => void;
}

/** Name your price for a player another club has bid for. */
const CounterBid = ({ offer, player, week, onCounter, onRespond, onBack }: CounterBidProps) => {
    const value = player ? marketValue(player) : offer.amount;
    const round = (v: number) => Math.round(v / 10000) * 10000;
    const presets = [1.1, 1.2, 1.35].map(m => round(offer.amount * m)).filter(v => v > offer.amount);
    const [ask, setAsk] = useState<number>(presets[0] ?? offer.amount);
    const weeksLeft = Math.max(0, offer.expiresWeek - week);
    return (
        <div className="talks-screen">
            <BackLink label="All offers" onClick={onBack} />
            {player && (
                <DealHeader player={player} title={`Bid from ${offer.from}`}>
                    <Fact label="Their bid" value={money(offer.amount)} />
                    <Fact label="Market value" value={money(value)} />
                    <Fact label="Sell-on" value={offer.sellOn ? `${offer.sellOn}%` : 'None'} />
                    <Fact label="Expires" value={weeksLeft === 0 ? 'This week' : plural(weeksLeft, 'week')} tone={weeksLeft <= 1 ? 'warn' : undefined} />
                </DealHeader>
            )}
            <div className="talks-grid two">
                <section className="talks-panel">
                    <h3>How bids work</h3>
                    <ul className="talks-reasons">
                        <li>Clubs rarely open with their best offer. Every buyer has a limit, and you don't know it.</li>
                        <li>Ask for anything up to their limit and they agree.</li>
                        <li>Ask for more and they come back once with a final offer. Push past that and they walk away.</li>
                        {offer.agreed && <li className="tone-up">{offer.from} have agreed to {money(offer.amount)}. Accept to complete the sale.</li>}
                        {offer.finalOffer && !offer.agreed && <li className="tone-warn">This is their final offer. Counter again and they will walk away.</li>}
                    </ul>
                </section>
                <aside className="talks-panel talks-summary">
                    <h3>Your asking price</h3>
                    <MoneyStepper value={ask} onChange={setAsk} step={niceStep(value * 0.05)} label="asking price" />
                    {presets.length > 0 && (
                        <div className="segmented compact" role="radiogroup" aria-label="Quick asking prices">
                            {presets.map(v => (
                                <button key={v} type="button" role="radio" aria-checked={ask === v} className={ask === v ? 'selected' : ''} onClick={() => setAsk(v)}>
                                    {money(v)} <small>{Math.round((v / value) * 100)}% of value</small>
                                </button>
                            ))}
                        </div>
                    )}
                    <div className="negotiation-actions start">
                        {!offer.agreed && (
                            <button type="button" className="table-action primary" disabled={ask <= offer.amount} onClick={() => onCounter?.(offer.id, ask)}>
                                Ask for {money(ask)}
                            </button>
                        )}
                        <button type="button" className={`table-action${offer.agreed ? ' primary' : ''}`} onClick={() => { onRespond(offer.id, true); onBack(); }}>
                            Accept {money(offer.amount)}
                        </button>
                    </div>
                </aside>
            </div>
        </div>
    );
};

interface LoanOffersProps {
    player: Player;
    world: World;
    season: number;
    onLoan: (playerId: number | string, offer: LoanOfferOption) => void;
    onBack: () => void;
}

/** The clubs that want a player on loan, and what each offers him. */
const LoanOffers = ({ player, world, season, onLoan, onBack }: LoanOffersProps) => {
    const offers = loanOffers(player, world, season) as LoanOfferOption[];
    const loanRolesMap = LOAN_ROLES as Record<string, { label: string; note: string }>;
    return (
        <div className="talks-screen">
            <BackLink label="All loans" onClick={onBack} />
            <DealHeader player={player} title="Loan offers">
                <Fact label="Until" value="End of season" />
                <Fact label="Recall" value="Winter window" />
            </DealHeader>
            <p className="field-note" style={{ marginBottom: '16px' }}>
                What matters on loan is minutes. A lower-league club will start him; a club nearer your level plays him less
                but pays more of his wage. You can recall him in the winter window.
            </p>
            <div className="loan-offers">
                {offers.map(o => (
                    <article key={o.club} className="loan-offer">
                        <div>
                            <span className="micro-label">{leagueName(o.tier)}</span>
                            <h3>{o.club}</h3>
                        </div>
                        <span className={`status-pill ${o.role === 'starter' ? 'status-up' : o.role === 'rotation' ? 'status-warn' : 'status-neutral'}`}>
                            {loanRolesMap[o.role]?.label || o.role}
                        </span>
                        <dl className="cost-lines">
                            <div><dt>Playing time</dt><dd>{loanRolesMap[o.role]?.note || ''}</dd></div>
                            <div><dt>Development</dt><dd className="tone-up">+{Math.round((o.boost - 1) * 100)}%</dd></div>
                            <div><dt>They pay of his wage</dt><dd>{o.wageShare}%</dd></div>
                            <div><dt>Team strength</dt><dd>{o.strength}</dd></div>
                        </dl>
                        <button type="button" className="table-action primary" onClick={() => { onLoan(player.id, o); onBack(); }}>
                            Loan to {o.club}
                        </button>
                    </article>
                ))}
                {offers.length === 0 && <p className="empty-note">No club has asked about him.</p>}
            </div>
        </div>
    );
};

function windowState(week: number) {
    const current = TRANSFER_WINDOWS.find(w => week >= w.from && week <= w.to);
    if (current) {
        return { open: true, title: `${current.name} is open`, detail: `Closes after week ${current.to}: ${plural(current.to - week + 1, 'week')} left.` };
    }
    const upcoming = TRANSFER_WINDOWS.find(w => w.from > week);
    const next = upcoming || TRANSFER_WINDOWS[0];
    return {
        open: false,
        title: 'Transfer window closed',
        detail: `${next.name} opens in week ${next.from}${upcoming ? ` (${plural(next.from - week, 'week')})` : ' next season'}. You can still list players and send academy players on loan.`
    };
}

interface TransfersProps {
    club: Club;
    balance: number;
    week: number;
    incomingOffers?: IncomingOffer[];
    onRespondOffer: (offerId: string | number, accept: boolean) => void;
    transferList?: Array<number | string>;
    onToggleList: (playerId: number | string) => void;
    onSellPlayer?: (playerId: number | string, sellOnPct: number) => void;
    sellOnClauses?: SellOnClause[];
    world: World;
    agentOffer?: AgentOffer | null;
    onAgentOfferResponse: (accept: boolean) => void;
    onLoanOut: (playerId: number | string, offer: LoanOfferOption) => void;
    onRecallLoan?: (playerId: number | string) => void;
    onPlayerClick?: (player: Player) => void;
    onBuyBack?: (clauseId: string) => string;
    onSignFreeAgent?: (id: number | string) => string;
    onCounterOffer?: (offerId: string | number, ask: number) => void;
    season?: number;
    message?: string;
}

const Transfers = ({
    club, balance, week,
    incomingOffers, onRespondOffer, transferList, onToggleList,
    onSellPlayer, sellOnClauses, world,
    agentOffer, onAgentOfferResponse, onLoanOut, onRecallLoan, onPlayerClick,
    onBuyBack, onSignFreeAgent, onCounterOffer, season = 1, message
}: TransfersProps) => {
    const win = windowState(week);
    const listedIds = new Set(transferList || []);
    const offers = incomingOffers || [];
    const loanable = club.academy.filter(p => p.age >= 17 && !p.loanedTo);
    const onLoan = club.academy.filter(p => p.loanedTo);
    const freeAgents = world?.freeAgents || [];
    const sellOns = sellOnClauses || [];
    const otherClauses = (world?.transferClauses || []).length + (world?.disciplinary || []).length;
    const [sellOnPct, setSellOnPct] = useState(0);
    const [confirmSellId, setConfirmSellId] = useState<number | string | null>(null);
    const canSell = club.squad.length > 11;
    const findById = (id: number | string) => club.squad.find(p => p.id === id) || club.academy.find(p => p.id === id);
    const loanRolesMap = LOAN_ROLES as Record<string, { label: string; note: string }>;

    const pending = offers.length + (agentOffer ? 1 : 0);
    const tabs = [
        { id: 'offers', label: 'Offers', count: pending, alert: pending > 0 },
        { id: 'sell', label: 'Sell & list', count: club.squad.length },
        { id: 'free', label: 'Free agents', count: freeAgents.length },
        { id: 'loans', label: 'Loans', count: loanable.length + onLoan.length },
        { id: 'clauses', label: 'Clauses', count: sellOns.length + otherClauses }
    ];
    const [tab, setTab] = useState(pending > 0 ? 'offers' : 'sell');
    const [deal, setDeal] = useState<ActiveDeal>(null);
    const ratingCell = (p: Player) => (
        <td className="cell-rating">
            <span className={`rating-badge ${getRatingBadgeClass(p.skill)}`} title="Current rating">{p.skill}</span>
            <span className="contract-pot" title="Potential">{p.potential}</span>
        </td>
    );

    const dealOffer = deal?.kind === 'counter' ? offers.find(o => o.id === deal.id) : null;
    if (dealOffer) {
        return (
            <>
                {message && <p className="screen-message" role="status">{message}</p>}
                <CounterBid
                    key={dealOffer.id}
                    offer={dealOffer}
                    player={findById(dealOffer.playerId)}
                    week={week}
                    onCounter={onCounterOffer}
                    onRespond={onRespondOffer}
                    onBack={() => setDeal(null)}
                />
            </>
        );
    }
    const loanPlayer = deal?.kind === 'loan' ? loanable.find(p => p.id === deal.id) : null;
    if (loanPlayer) {
        return <LoanOffers player={loanPlayer} world={world} season={season} onLoan={onLoanOut} onBack={() => setDeal(null)} />;
    }

    return (
        <div className="transfers-screen">
            <h2 style={{ marginBottom: '8px' }}>Transfers</h2>

            <div className={`window-banner ${win.open ? 'is-open' : 'is-closed'}`}>
                <span className={`status-pill ${win.open ? 'status-up' : 'status-down'}`}>{win.open ? 'Open' : 'Closed'}</span>
                <div className="window-text">
                    <strong>{win.title}</strong>
                    <span>{win.detail}</span>
                </div>
                <div className="window-budget">
                    <span className="micro-label">Budget</span>
                    <strong className={balance < 0 ? 'tone-down' : undefined}>{money(balance)}</strong>
                </div>
            </div>

            {message && <p className="screen-message" role="status">{message}</p>}

            <div className="segmented screen-tabs" role="tablist" aria-label="Transfer sections">
                {tabs.map(t => (
                    <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'selected' : ''} onClick={() => setTab(t.id)}>
                        {t.label}
                        {t.alert ? <span className="tab-alert">{t.count}</span> : <span className="tab-count">{t.count}</span>}
                    </button>
                ))}
            </div>

            {tab === 'offers' && (
                <section role="tabpanel" aria-label="Offers">
                    {agentOffer && (
                        <div className="deal-card">
                            <span className="micro-label">Agent proposal</span>
                            <div className="deal-row">
                                <PlayerCell
                                    player={agentOffer.player}
                                    onPlayerClick={onPlayerClick}
                                />
                                <div className="deal-figure">
                                    <span className="micro-label">Rating / pot.</span>
                                    <span>
                                        <span className={`rating-badge ${getRatingBadgeClass(agentOffer.player.skill)}`}>{agentOffer.player.skill}</span>
                                        <span className="contract-pot">{agentOffer.player.potential}</span>
                                    </span>
                                </div>
                                <div className="deal-figure">
                                    <span className="micro-label">Asking price</span>
                                    <strong>{money(agentOffer.askingPrice)}</strong>
                                </div>
                            </div>
                            <p className="deal-text">{agentOffer.message}</p>
                            <div className="negotiation-actions">
                                <button
                                    type="button"
                                    className="table-action primary"
                                    disabled={!win.open || balance < agentOffer.askingPrice}
                                    title={!win.open ? 'Transfer window closed' : balance < agentOffer.askingPrice ? 'Not enough budget' : undefined}
                                    onClick={() => onAgentOfferResponse(true)}
                                >
                                    Sign for {money(agentOffer.askingPrice)}
                                </button>
                                <button type="button" className="table-action ghost" onClick={() => onAgentOfferResponse(false)}>Not interested</button>
                            </div>
                        </div>
                    )}

                    {offers.length > 0 && (
                        <table className="contracts-table">
                            <thead><tr><th>Player</th><th>Bid from</th><th>Fee</th><th>Sell-on</th><th>Expires</th><th><span className="sr-only">Respond</span></th></tr></thead>
                            <tbody>
                                {offers.map(offer => {
                                    const player = findById(offer.playerId);
                                    const weeksLeft = Math.max(0, offer.expiresWeek - week);
                                    return (
                                        <tr key={offer.id}>
                                            <td>{player ? <PlayerCell player={player} onPlayerClick={onPlayerClick} sub={listedIds.has(player.id) ? 'listed' : undefined} /> : <strong>{offer.playerName}</strong>}</td>
                                            <td>
                                                <strong>{offer.from}</strong>
                                                {offer.agreed && <span className="status-pill status-up block-pill">Fee agreed</span>}
                                                {offer.finalOffer && !offer.agreed && <span className="status-pill status-warn block-pill">Final offer</span>}
                                                {offer.releaseClause && <span className="status-pill status-down block-pill">Release clause</span>}
                                            </td>
                                            <td>
                                                <span className="num-strong">{money(offer.amount)}</span>
                                                {player && <ValueShare amount={offer.amount} value={marketValue(player)} />}
                                            </td>
                                            <td>{offer.sellOn ? `${offer.sellOn}%` : <span className="contract-sub">None</span>}</td>
                                            <td className={weeksLeft <= 1 ? 'tone-warn' : 'contract-sub'}>{weeksLeft === 0 ? 'This week' : plural(weeksLeft, 'week')}</td>
                                            <td className="cell-action">
                                                <div className="negotiation-actions">
                                                    <button type="button" className="table-action primary" onClick={() => onRespondOffer(offer.id, true)}>Accept</button>
                                                    {!offer.agreed && !offer.releaseClause && onCounterOffer && (
                                                        <button type="button" className="table-action" onClick={() => setDeal({ kind: 'counter', id: offer.id })}>Counter</button>
                                                    )}
                                                    <button type="button" className="table-action ghost" disabled={offer.releaseClause} title={offer.releaseClause ? 'A bid at his release clause cannot be refused' : undefined} onClick={() => onRespondOffer(offer.id, false)}>Reject</button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    )}

                    {pending === 0 && (
                        <p className="empty-note">
                            No offers right now. {win.open
                                ? 'Clubs bid on your best players and on anyone you put on the transfer list.'
                                : 'Bids arrive while a transfer window is open.'}
                        </p>
                    )}
                </section>
            )}

            {tab === 'sell' && (
                <section role="tabpanel" aria-label="Sell and list">
                    <div className="sell-controls">
                        <div>
                            <span className="micro-label">Sell-on clause for quick sales</span>
                            <div className="segmented compact" role="radiogroup" aria-label="Sell-on percentage">
                                {SELL_ON_OPTIONS.map(pct => (
                                    <button key={pct} type="button" role="radio" aria-checked={sellOnPct === pct} className={sellOnPct === pct ? 'selected' : ''} onClick={() => setSellOnPct(pct)}>
                                        {pct === 0 ? 'None' : `${pct}%`}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <p className="field-note">
                            <strong>Quick sale</strong> finds a buyer straight away, a little under market value. A sell-on clause
                            lowers the fee now but pays you that share if he is sold again. <strong>Listing</strong> a player
                            invites bids instead; they appear under Offers. You must keep at least 11 players.
                        </p>
                    </div>
                    <table className="contracts-table">
                        <thead><tr><th>Player</th><th>Rating / pot.</th><th>Market value</th><th>Transfer list</th><th className="col-end">Quick sale</th></tr></thead>
                        <tbody>
                            {[...club.squad].sort((a, b) => b.skill - a.skill).map(p => {
                                const valuation = computeSaleValuation(p, sellOnPct, world);
                                const listed = listedIds.has(p.id);
                                return (
                                    <tr key={p.id} className={listed ? 'row-listed' : undefined}>
                                        <td><PlayerCell player={p} onPlayerClick={onPlayerClick} /></td>
                                        {ratingCell(p)}
                                        <td className="num-strong">{money(marketValue(p))}</td>
                                        <td>
                                            <button type="button" className={`list-toggle${listed ? ' on' : ''}`} aria-pressed={listed} onClick={() => onToggleList(p.id)}>
                                                {listed ? 'Listed' : 'List'}
                                            </button>
                                        </td>
                                        <td className="cell-action">
                                            {confirmSellId === p.id ? (
                                                <span className="inline-confirm-group">
                                                    <button
                                                        type="button"
                                                        className="table-action primary"
                                                        disabled={!win.open || !canSell}
                                                        onClick={() => { onSellPlayer?.(p.id, sellOnPct); setConfirmSellId(null); }}
                                                    >
                                                        Confirm sale
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="table-action ghost"
                                                        onClick={() => setConfirmSellId(null)}
                                                    >
                                                        Cancel
                                                    </button>
                                                </span>
                                            ) : (
                                                <button
                                                    type="button"
                                                    className="table-action ghost"
                                                    disabled={!win.open || !canSell}
                                                    title={!win.open ? 'Transfer window closed' : !canSell ? 'You must keep at least 11 players' : `Sell to ${valuation.buyer}`}
                                                    onClick={() => setConfirmSellId(p.id)}
                                                >
                                                    Sell for {money(valuation.fee)}
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </section>
            )}

            {tab === 'free' && (
                <section role="tabpanel" aria-label="Free agents">
                    {onSignFreeAgent && freeAgents.length > 0
                        ? <FreeAgentsCard world={world} onSignFreeAgent={onSignFreeAgent} onPlayerClick={onPlayerClick} />
                        : <p className="empty-note">No free agents at the moment. A new group arrives when each window opens.</p>}
                </section>
            )}

            {tab === 'loans' && (
                <section role="tabpanel" aria-label="Loans">
                    <p className="field-note" style={{ marginBottom: '12px' }}>
                        Academy players aged 17 or over can go on loan until the end of the season. Clubs offer different
                        roles: a starter develops 40% faster, a rotation player 25%, a squad player 10%. The loan club pays part of his wage.
                    </p>
                    {loanable.length + onLoan.length === 0 ? (
                        <p className="empty-note">No academy players old enough for a loan (17+).</p>
                    ) : (
                        <table className="contracts-table">
                            <thead><tr><th>Player</th><th>Rating / pot.</th><th>Status</th><th><span className="sr-only">Action</span></th></tr></thead>
                            <tbody>
                                {onLoan.map(p => (
                                    <tr key={p.id}>
                                        <td><PlayerCell player={p} onPlayerClick={onPlayerClick} /></td>
                                        {ratingCell(p)}
                                        <td>
                                            <span className="status-pill status-up">On loan at {p.loanedTo}</span>
                                            <span className="contract-sub block">{(p.loanRole && loanRolesMap[p.loanRole]?.label) || 'Starter'}{p.loanWageShare ? `, they pay ${p.loanWageShare}% of his wage` : ''}</span>
                                        </td>
                                        <td className="cell-action">
                                            {onRecallLoan && (
                                                <button type="button" className="table-action ghost" disabled={!win.open} title={win.open ? undefined : 'Recall in a transfer window'} onClick={() => onRecallLoan(p.id)}>
                                                    Recall
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                                {loanable.map(p => (
                                    <tr key={p.id}>
                                        <td><PlayerCell player={p} onPlayerClick={onPlayerClick} /></td>
                                        {ratingCell(p)}
                                        <td><span className="status-pill status-neutral">At the academy</span></td>
                                        <td className="cell-action"><button type="button" className="table-action" onClick={() => setDeal({ kind: 'loan', id: p.id })}>See loan offers</button></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </section>
            )}

            {tab === 'clauses' && (
                <section role="tabpanel" aria-label="Clauses">
                    {sellOns.length > 0 && (
                        <>
                            <div className="board-head">
                                <h3>Sell-on clauses</h3>
                                <span className="contract-sub">Paid at season end if the buying club sells him on.</span>
                            </div>
                            <table className="contracts-table" style={{ marginBottom: '24px' }}>
                                <thead><tr><th>Player</th><th>Sold to</th><th>Original fee</th><th>Your share</th></tr></thead>
                                <tbody>
                                    {sellOns.map(c => (
                                        <tr key={c.id}>
                                            <td><strong>{c.playerName}</strong></td>
                                            <td>{c.buyer} <span className="contract-sub">season {c.season}</span></td>
                                            <td className="num-strong">{money(c.originalFee)}</td>
                                            <td><strong>{c.sellOnPct}%</strong></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </>
                    )}
                    {onBuyBack && <ClausesCard world={world} onActivateBuyBack={onBuyBack} />}
                    {sellOns.length + otherClauses === 0 && (
                        <p className="empty-note">No clauses yet. Sell a player with a sell-on clause and it is tracked here.</p>
                    )}
                </section>
            )}
        </div>
    );
};

export default Transfers;
