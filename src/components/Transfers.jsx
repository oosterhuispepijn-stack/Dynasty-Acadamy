import React, { useState } from 'react';
import { money, TRANSFER_WINDOWS } from '../logic/constants';
import { displayPositionForAge, marketValue } from '../logic/player';
import { computeSaleValuation, MAX_SELL_ON_PCT } from '../logic/transfers';
import Face from './Face';
import { activateProps } from './a11y';
import { displayPosition, posBadgeClass } from './uiHelpers.ts';
import { FreeAgentsCard, ClausesCard } from './TransferClausesPanels.tsx';

const SELL_ON_OPTIONS = [0, 10, 20, MAX_SELL_ON_PCT];

const Transfers = ({
    club, balance, week,
    incomingOffers, onRespondOffer, transferList, onToggleList,
    onSellPlayer, sellOnClauses, world,
    agentOffer, onAgentOfferResponse, onLoanOut, onPlayerClick,
    onBuyBack, onSignFreeAgent, message
}) => {
    const windowOpen = TRANSFER_WINDOWS.some(w => week >= w.from && week <= w.to);
    const currentWindow = TRANSFER_WINDOWS.find(w => week >= w.from && week <= w.to);
    const listedIds = new Set(transferList || []);
    const loanable = club.academy.filter(p => p.age >= 17 && !p.loanedTo);
    const onLoan = club.academy.filter(p => p.loanedTo);
    const [sellOnPct, setSellOnPct] = useState(0);
    const canSell = club.squad.length > 11;
    const outstanding = sellOnClauses || [];

    return (
        <div>
            <div style={{ marginBottom: '16px' }}>
                <h2 style={{ marginBottom: '8px' }}>Transfers</h2>
                <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
                    Budget: {money(balance)} • {windowOpen
                        ? <strong style={{ color: 'var(--success-color)' }}>{currentWindow.name} OPEN (weeks {currentWindow.from}-{currentWindow.to})</strong>
                        : <strong style={{ color: 'var(--danger-color)' }}>Window closed</strong>}
                </p>
            </div>
            {message && <p style={{ color: 'var(--accent-color)', fontWeight: 700, marginBottom: '16px' }}>{message}</p>}

            {agentOffer && (
                <div className="card" style={{ marginBottom: '24px', borderColor: 'var(--accent-color)' }}>
                    <h3>Agent Proposal</h3>
                    <p style={{ color: 'var(--text-secondary)' }}>{agentOffer.message}</p>
                    <p style={{ fontWeight: 700, cursor: 'pointer' }} onClick={() => onPlayerClick?.(agentOffer.player)}>
                        {agentOffer.player.name} — {displayPositionForAge(agentOffer.player.position, agentOffer.player.age)}, {agentOffer.player.age}, {agentOffer.player.skill} OVR → {agentOffer.player.potential} POT — asking {money(agentOffer.askingPrice)}
                    </p>
                    <div style={{ display: 'flex', gap: '12px' }}>
                        <button className="table-action" disabled={!windowOpen || balance < agentOffer.askingPrice} onClick={() => onAgentOfferResponse(true)}>Sign him</button>
                        <button className="table-action" onClick={() => onAgentOfferResponse(false)}>Not interested</button>
                    </div>
                </div>
            )}

            {(incomingOffers || []).length > 0 && (
                <div className="card" style={{ marginBottom: '24px' }}>
                    <h3>Incoming Offers</h3>
                    {incomingOffers.map(offer => (
                        <div key={offer.id} className="control-row">
                            <span>
                                <strong>{offer.from}</strong> offer {money(offer.amount)} for <strong>{offer.playerName}</strong>
                                {offer.sellOn ? ` (+${offer.sellOn}% sell-on)` : ''} <small style={{ color: 'var(--text-secondary)' }}>expires wk {offer.expiresWeek}</small>
                            </span>
                            <span style={{ display: 'flex', gap: '8px' }}>
                                <button className="table-action" onClick={() => onRespondOffer(offer.id, true)}>Accept</button>
                                <button className="table-action" onClick={() => onRespondOffer(offer.id, false)}>Reject</button>
                            </span>
                        </div>
                    ))}
                </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
                <h3 style={{ margin: 0 }}>Your Squad — Transfer List & Direct Sale</h3>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }} onClick={e => e.stopPropagation()}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Sell-on clause on direct sales:</span>
                    {SELL_ON_OPTIONS.map(pct => (
                        <button
                            key={pct}
                            className="table-action"
                            onClick={() => setSellOnPct(pct)}
                            style={sellOnPct === pct ? { background: 'var(--accent-color)', color: '#0a0e17', fontWeight: 800 } : undefined}
                        >
                            {pct}%
                        </button>
                    ))}
                </div>
            </div>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', margin: '0 0 12px' }}>
                "Sell" finds a buyer immediately at a small discount to market value. A higher sell-on % lowers the up-front fee but pays you that share of any future resale. Transfer-listing instead waits for AI bids. Minimum squad size is 11.
            </p>
            <table style={{ marginBottom: '32px' }}>
                <thead><tr><th>Player</th><th>Pos</th><th>Rating</th><th>Market Value</th><th>Status</th><th>List</th><th>Direct sale</th></tr></thead>
                <tbody>
                    {[...club.squad].sort((a, b) => b.skill - a.skill).map(p => {
                        const valuation = computeSaleValuation(p, sellOnPct, world);
                        return (
                            <tr key={p.id} {...activateProps(() => onPlayerClick?.(p))} style={{ cursor: 'pointer' }}>
                                <td><div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}><Face seed={`${p.id}-${p.name}`} age={p.age} size={28} title={p.name} /><strong>{p.name}</strong></div></td>
                                <td><span className={posBadgeClass(p)}>{displayPosition(p)}</span></td>
                                <td>{p.skill}</td>
                                <td>{money(marketValue(p))}</td>
                                <td>{listedIds.has(p.id) ? <span style={{ color: 'var(--accent-color)', fontWeight: 700, fontSize: '0.75rem' }}>LISTED</span> : <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>—</span>}</td>
                                <td onClick={e => e.stopPropagation()}>
                                    <button className="table-action" onClick={() => onToggleList(p.id)}>
                                        {listedIds.has(p.id) ? 'Unlist' : 'List'}
                                    </button>
                                </td>
                                <td onClick={e => e.stopPropagation()}>
                                    <button
                                        className="table-action"
                                        disabled={!windowOpen || !canSell}
                                        title={!windowOpen ? 'Transfer window closed' : !canSell ? 'Minimum squad of 11' : `Sell to ${valuation.buyer}`}
                                        onClick={() => onSellPlayer?.(p.id, sellOnPct)}
                                    >
                                        Sell {money(valuation.fee)}
                                    </button>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>

            {outstanding.length > 0 && (
                <div className="card" style={{ marginBottom: '32px' }}>
                    <h3 style={{ marginBottom: '8px' }}>Outstanding Sell-on Clauses</h3>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', margin: '0 0 10px' }}>
                        If a buying club resells one of these players, you receive your percentage. Resolved at season end.
                    </p>
                    {outstanding.map(c => (
                        <div key={c.id} className="control-row">
                            <span><strong>{c.playerName}</strong> → {c.buyer} <small style={{ color: 'var(--text-secondary)' }}>(sold S{c.season} for {money(c.originalFee)})</small></span>
                            <strong style={{ color: 'var(--accent-color)' }}>{c.sellOnPct}% sell-on</strong>
                        </div>
                    ))}
                </div>
            )}

            {onSignFreeAgent && (
                <FreeAgentsCard world={world} onSignFreeAgent={onSignFreeAgent} onPlayerClick={onPlayerClick} />
            )}

            {onBuyBack && (
                <ClausesCard world={world} onActivateBuyBack={onBuyBack} />
            )}

            <h3 style={{ marginBottom: '12px' }}>Loans (17+ academy players)</h3>
            <div className="card">
                {onLoan.map(p => (
                    <div key={p.id} className="control-row">
                        <span role="button" style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '10px' }} {...activateProps(() => onPlayerClick?.(p))}><Face seed={`${p.id}-${p.name}`} age={p.age} size={26} title={p.name} /><span>{p.name} — on loan at <strong>{p.loanedTo}</strong> (returns at season end, +40% development)</span></span>
                        <span style={{ fontSize: '0.75rem', color: 'var(--success-color)', fontWeight: 700 }}>DEVELOPING</span>
                    </div>
                ))}
                {loanable.map(p => (
                    <div key={p.id} className="control-row">
                        <span role="button" style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '10px' }} {...activateProps(() => onPlayerClick?.(p))}><Face seed={`${p.id}-${p.name}`} age={p.age} size={26} title={p.name} /><span>{p.name} — {displayPositionForAge(p.position, p.age)}, {p.age}, {p.skill} OVR</span></span>
                        <button className="table-action" onClick={() => onLoanOut(p.id)}>Loan Out</button>
                    </div>
                ))}
                {loanable.length === 0 && onLoan.length === 0 && <p style={{ color: 'var(--text-secondary)', margin: 0 }}>No academy players old enough for loans (17+).</p>}
            </div>
        </div>
    );
};

export default Transfers;
