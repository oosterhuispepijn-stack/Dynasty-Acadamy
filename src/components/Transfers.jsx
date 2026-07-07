import React, { useState } from 'react';
import { money, TRANSFER_WINDOWS } from '../logic/constants';
import { displayPositionForAge, marketValue } from '../logic/player';

const BidRow = ({ player, balance, onBid, windowOpen }) => {
    const [bid, setBid] = useState(player.askingPrice);
    return (
        <tr>
            <td>
                <strong>{player.name}</strong>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>Career goal: {player.careerGoal || '—'}</div>
            </td>
            <td><span className="stat-badge">{displayPositionForAge(player.position, player.age)}</span></td>
            <td>{player.skill}</td>
            <td>{player.potential}</td>
            <td>{money(player.askingPrice)}</td>
            <td>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <input className="text-input" style={{ width: '120px', padding: '6px 10px' }} type="number" value={bid} onChange={e => setBid(Number(e.target.value))} />
                    <button className="table-action" disabled={!windowOpen || balance < bid} onClick={() => onBid(player.id, bid)}>
                        {!windowOpen ? 'Window closed' : balance < bid ? 'No funds' : 'Bid'}
                    </button>
                </div>
            </td>
        </tr>
    );
};

const Transfers = ({
    club, targets, balance, week, onBid, onScout,
    incomingOffers, onRespondOffer, transferList, onToggleList,
    agentOffer, onAgentOfferResponse, onLoanOut, message
}) => {
    const windowOpen = TRANSFER_WINDOWS.some(w => week >= w.from && week <= w.to);
    const currentWindow = TRANSFER_WINDOWS.find(w => week >= w.from && week <= w.to);
    const listedIds = new Set(transferList || []);
    const loanable = club.academy.filter(p => p.age >= 17 && !p.loanedTo);
    const onLoan = club.academy.filter(p => p.loanedTo);

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <div>
                    <h2 style={{ marginBottom: '8px' }}>Transfers</h2>
                    <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
                        Budget: {money(balance)} • {windowOpen
                            ? <strong style={{ color: 'var(--success-color)' }}>{currentWindow.name} OPEN (weeks {currentWindow.from}-{currentWindow.to})</strong>
                            : <strong style={{ color: 'var(--danger-color)' }}>Window closed</strong>}
                    </p>
                </div>
                <button className="primary-action" onClick={onScout}>Scout Targets</button>
            </div>
            {message && <p style={{ color: 'var(--accent-color)', fontWeight: 700, marginBottom: '16px' }}>{message}</p>}

            {agentOffer && (
                <div className="card" style={{ marginBottom: '24px', borderColor: 'var(--accent-color)' }}>
                    <h3>🕴 Agent Proposal</h3>
                    <p style={{ color: 'var(--text-secondary)' }}>{agentOffer.message}</p>
                    <p style={{ fontWeight: 700 }}>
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
                    <h3>📥 Incoming Offers</h3>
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

            <h3 style={{ marginBottom: '12px' }}>Shortlist — Negotiate</h3>
            {targets.length === 0 ? (
                <div className="card" style={{ marginBottom: '32px' }}>
                    <p style={{ color: 'var(--text-secondary)', margin: 0 }}>Shortlist players from Scouting first. Bids near asking price get accepted; lowballs get countered or rejected. The player must also agree personal terms.</p>
                </div>
            ) : (
                <table style={{ marginBottom: '40px' }}>
                    <thead><tr><th>Target</th><th>Pos</th><th>Rating</th><th>Potential</th><th>Asking</th><th>Your Bid</th></tr></thead>
                    <tbody>
                        {targets.map(p => <BidRow key={p.id} player={p} balance={balance} onBid={onBid} windowOpen={windowOpen} />)}
                    </tbody>
                </table>
            )}

            <h3 style={{ marginBottom: '12px' }}>Your Squad — Transfer List & Values</h3>
            <table style={{ marginBottom: '40px' }}>
                <thead><tr><th>Player</th><th>Pos</th><th>Rating</th><th>Market Value</th><th>Status</th><th></th></tr></thead>
                <tbody>
                    {[...club.squad].sort((a, b) => b.skill - a.skill).map(p => (
                        <tr key={p.id}>
                            <td><strong>{p.name}</strong></td>
                            <td><span className="stat-badge">{displayPositionForAge(p.position, p.age)}</span></td>
                            <td>{p.skill}</td>
                            <td>{money(marketValue(p))}</td>
                            <td>{listedIds.has(p.id) ? <span style={{ color: 'var(--accent-color)', fontWeight: 700, fontSize: '0.75rem' }}>LISTED</span> : <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>—</span>}</td>
                            <td>
                                <button className="table-action" onClick={() => onToggleList(p.id)}>
                                    {listedIds.has(p.id) ? 'Unlist' : 'Transfer List'}
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>

            <h3 style={{ marginBottom: '12px' }}>Loans (17+ academy players)</h3>
            <div className="card">
                {onLoan.map(p => (
                    <div key={p.id} className="control-row">
                        <span>{p.name} — on loan at <strong>{p.loanedTo}</strong> (returns at season end, +40% development)</span>
                        <span style={{ fontSize: '0.75rem', color: 'var(--success-color)', fontWeight: 700 }}>DEVELOPING</span>
                    </div>
                ))}
                {loanable.map(p => (
                    <div key={p.id} className="control-row">
                        <span>{p.name} — {displayPositionForAge(p.position, p.age)}, {p.age}, {p.skill} OVR</span>
                        <button className="table-action" onClick={() => onLoanOut(p.id)}>Loan Out</button>
                    </div>
                ))}
                {loanable.length === 0 && onLoan.length === 0 && <p style={{ color: 'var(--text-secondary)', margin: 0 }}>No academy players old enough for loans (17+).</p>}
            </div>
        </div>
    );
};

export default Transfers;
