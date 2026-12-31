import React, { useState } from 'react';
import { money, TRANSFER_WINDOWS } from '../logic/constants';
import { displayPositionForAge } from '../logic/player';
import { scoutAccuracy, accuracyTier, scoutedEstimate } from '../logic/scouting';
import { maskScoutedTarget } from '../logic/playerVisibility';
import Face from './Face';
import { activateProps } from './a11y';
import type { Player } from '../types/game';

interface ShortlistPlayer extends Player {
    askingPrice: number;
    watched?: number;
}

const ACCURACY_FILTERS = [
    { id: 'any', label: 'Any accuracy', min: 0 },
    { id: 'rough', label: 'Rough or better', min: 0 },
    { id: 'good', label: 'Good or better', min: 50 },
    { id: 'excellent', label: 'Excellent only', min: 85 }
];

interface ShortlistRowProps {
    player: ShortlistPlayer;
    balance: number;
    onBid: (playerId: number | string, bid: number) => void;
    onDismiss: (playerId: number | string) => void;
    onPlayerClick?: (player: Player) => void;
    windowOpen: boolean;
    staffRevealLevel: number;
}

const ShortlistRow = ({ player, balance, onBid, onDismiss, onPlayerClick, windowOpen, staffRevealLevel }: ShortlistRowProps) => {
    const [bid, setBid] = useState<number>(player.askingPrice);
    const accuracy = scoutAccuracy(player.watched, staffRevealLevel);
    const rating = scoutedEstimate(player.skill, accuracy);
    const potential = scoutedEstimate(player.potential, accuracy);
    return (
        <tr {...activateProps(() => onPlayerClick?.(maskScoutedTarget(player, staffRevealLevel)))} style={{ cursor: 'pointer' }}>
            <td>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Face seed={`${player.id}-${player.name}`} age={player.age} size={30} title={player.name} />
                    <div>
                        <strong>{player.name}</strong>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>Career goal: {player.careerGoal || '—'}</div>
                    </div>
                </div>
            </td>
            <td><span className="stat-badge">{displayPositionForAge(player.position, player.age)}</span></td>
            <td>{player.age}</td>
            <td>{rating.label}</td>
            <td>{potential.label}</td>
            <td>{money(player.askingPrice)}</td>
            <td>
                <span style={{ color: accuracy >= 85 ? 'var(--success-color)' : accuracy >= 50 ? 'var(--text-color)' : 'var(--text-secondary)', fontWeight: 700, fontSize: '0.75rem' }}>
                    {accuracyTier(accuracy)} ({accuracy}%)
                </span>
            </td>
            <td onClick={e => e.stopPropagation()}>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <input className="text-input" style={{ width: '110px', padding: '6px 10px' }} type="number" min="0" aria-label={`Bid amount for ${player.name}`} value={bid} onChange={e => setBid(Number(e.target.value))} />
                    <button className="table-action" disabled={!windowOpen || balance < bid} onClick={() => onBid(player.id, bid)}>
                        {!windowOpen ? 'Window closed' : balance < bid ? 'No funds' : 'Bid'}
                    </button>
                    <button className="table-action" onClick={() => onDismiss(player.id)} title="Say no — remove from shortlist">
                        Say No
                    </button>
                </div>
            </td>
        </tr>
    );
};

interface ShortlistProps {
    targets: ShortlistPlayer[];
    balance: number;
    week: number;
    onBid: (playerId: number | string, bid: number) => void;
    onDismiss: (playerId: number | string) => void;
    staffRevealLevel?: number;
    onPlayerClick?: (player: Player) => void;
}

// Business's organized watchlist: pure filtering/negotiation UI over the
// same senior-transfer targets Scouting produces. Deliberately has no
// connection to the academy poaching system (recruitment.ts/world.recruitmentTargets) -
// it only helps you find already-scouted players more easily.
const Shortlist = ({ targets, balance, week, onBid, onDismiss, staffRevealLevel = 0, onPlayerClick }: ShortlistProps) => {
    const [maxPrice, setMaxPrice] = useState('');
    const [maxAge, setMaxAge] = useState('');
    const [position, setPosition] = useState('all');
    const [accuracyFilter, setAccuracyFilter] = useState('any');

    const windowOpen = TRANSFER_WINDOWS.some(w => week >= w.from && week <= w.to);
    const positions = [...new Set(targets.map(p => p.position))].sort();
    const minAccuracy = ACCURACY_FILTERS.find(f => f.id === accuracyFilter)?.min ?? 0;

    const filtered = targets.filter(p => {
        if (maxPrice && p.askingPrice > Number(maxPrice)) return false;
        if (maxAge && p.age > Number(maxAge)) return false;
        if (position !== 'all' && p.position !== position) return false;
        if (scoutAccuracy(p.watched, staffRevealLevel) < minAccuracy) return false;
        return true;
    });

    return (
        <div>
            <div style={{ marginBottom: '24px' }}>
                <h2 style={{ marginBottom: '8px' }}>Shortlist</h2>
                <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
                    Every player you've shortlisted from Scouting, in one place. Filter to find who you're looking for, then negotiate a bid.
                </p>
            </div>

            <div className="card" style={{ marginBottom: '24px', display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    Max price
                    <input className="text-input" style={{ display: 'block', width: '140px', marginTop: '4px' }} type="number" placeholder="Any" value={maxPrice} onChange={e => setMaxPrice(e.target.value)} />
                </label>
                <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    Max age
                    <input className="text-input" style={{ display: 'block', width: '100px', marginTop: '4px' }} type="number" placeholder="Any" value={maxAge} onChange={e => setMaxAge(e.target.value)} />
                </label>
                <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    Position
                    <select className="text-input" style={{ display: 'block', marginTop: '4px' }} value={position} onChange={e => setPosition(e.target.value)}>
                        <option value="all">Any position</option>
                        {positions.map(pos => <option key={pos} value={pos}>{pos}</option>)}
                    </select>
                </label>
                <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    Scouting accuracy
                    <select className="text-input" style={{ display: 'block', marginTop: '4px' }} value={accuracyFilter} onChange={e => setAccuracyFilter(e.target.value)}>
                        {ACCURACY_FILTERS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
                    </select>
                </label>
                {(maxPrice || maxAge || position !== 'all' || accuracyFilter !== 'any') && (
                    <button
                        className="table-action"
                        onClick={() => { setMaxPrice(''); setMaxAge(''); setPosition('all'); setAccuracyFilter('any'); }}
                    >
                        Clear filters
                    </button>
                )}
            </div>

            {targets.length === 0 ? (
                <div className="card">
                    <p style={{ color: 'var(--text-secondary)', margin: 0 }}>Shortlist players from Scouting first. Bids near asking price get accepted; lowballs get countered or rejected. The player must also agree personal terms.</p>
                </div>
            ) : filtered.length === 0 ? (
                <div className="card">
                    <p style={{ color: 'var(--text-secondary)', margin: 0 }}>No shortlisted players match these filters.</p>
                </div>
            ) : (
                <table>
                    <thead><tr><th>Target</th><th>Pos</th><th>Age</th><th>Rating</th><th>Potential</th><th>Asking</th><th>Accuracy</th><th>Your Bid</th></tr></thead>
                    <tbody>
                        {filtered.map(p => (
                            <ShortlistRow key={p.id} player={p} balance={balance} onBid={onBid} onDismiss={onDismiss} onPlayerClick={onPlayerClick} windowOpen={windowOpen} staffRevealLevel={staffRevealLevel} />
                        ))}
                    </tbody>
                </table>
            )}
        </div>
    );
};

export default Shortlist;
