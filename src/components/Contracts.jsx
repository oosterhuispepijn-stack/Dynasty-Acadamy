import React, { useState } from 'react';
import { marketWage } from '../logic/finance.ts';
import { money, ageGroupMinAge } from '../logic/constants';
import Face from './Face';
import { activateProps } from './a11y';
import { displayPosition, posBadgeClass } from './uiHelpers.ts';

const ContractRow = ({ player, club, world, onOffer, onPlayerClick, isAcademy }) => {
    const demand = marketWage(player, club, world || {});
    const [wage, setWage] = useState(demand);
    const [years, setYears] = useState(3);
    const isScholar = player.contract?.type !== 'professional';
    const canGoPro = isScholar && player.age >= ageGroupMinAge('U17');

    return (
        <tr>
            <td>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Face seed={`${player.id}-${player.name}`} age={player.age} size={30} title={player.name} />
                    <div>
                        <div role="button" style={{ fontWeight: 700, cursor: 'pointer' }} {...activateProps(() => onPlayerClick?.(player))}>{player.name}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                            {player.agent ? `Agent: ${player.agent.name}` : 'No agent'} • Goal: {player.careerGoal}
                        </div>
                    </div>
                </div>
            </td>
            <td><span className={posBadgeClass(player)}>{displayPosition(player)}</span></td>
            <td>{player.age}</td>
            <td>
                {isScholar ? <span style={{ color: 'var(--accent-color)', fontSize: '0.75rem', fontWeight: 700 }}>SCHOLARSHIP</span> : `${money(player.contract.wage)}/w`}
                <div style={{ fontSize: '0.72rem', color: (player.contract?.years ?? 3) <= 1 ? 'var(--danger-color)' : 'var(--text-secondary)' }}>
                    {player.contract?.years ?? 0}y left
                </div>
            </td>
            <td style={{ fontSize: '0.8rem' }}>{money(demand)}/w</td>
            <td>
                {(canGoPro || !isScholar) ? (
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                        <input
                            className="text-input"
                            style={{ width: '110px', padding: '6px 10px' }}
                            type="number"
                            min="0"
                            aria-label={`Weekly wage offer for ${player.name}`}
                            value={wage}
                            onChange={e => setWage(Number(e.target.value))}
                        />
                        <select className="text-input" aria-label={`Contract length for ${player.name}`} style={{ width: '70px', padding: '6px' }} value={years} onChange={e => setYears(Number(e.target.value))}>
                            {[1, 2, 3, 4, 5].map(y => <option key={y} value={y}>{y}y</option>)}
                        </select>
                        <button className="table-action" onClick={() => onOffer(player.id, wage, years, isAcademy)}>
                            {isScholar ? 'Offer Pro Deal' : 'Renew'}
                        </button>
                    </div>
                ) : (
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Pro contract at 17</span>
                )}
            </td>
        </tr>
    );
};

const Contracts = ({ club, world, onOffer, onPlayerClick, message }) => {
    const expiring = club.squad.filter(p => (p.contract?.years ?? 3) <= 1);
    return (
        <div>
            <h2 style={{ marginBottom: '8px' }}>Contracts</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '16px' }}>
                Wage demands reflect personality, agents, career goals, and your prestige. Aggressive agents may block renewals.
                {expiring.length > 0 && <strong style={{ color: 'var(--danger-color)' }}> {expiring.length} senior contract(s) expire this season.</strong>}
            </p>
            {message && <p style={{ color: 'var(--accent-color)', fontWeight: 700, marginBottom: '16px' }}>{message}</p>}

            <h3 style={{ marginBottom: '12px' }}>First Team</h3>
            <table style={{ marginBottom: '40px' }}>
                <thead><tr><th>Player</th><th>Pos</th><th>Age</th><th>Current</th><th>Demand</th><th>Offer</th></tr></thead>
                <tbody>
                    {[...club.squad].sort((a, b) => (a.contract?.years ?? 0) - (b.contract?.years ?? 0)).map(p => (
                        <ContractRow key={p.id} player={p} club={club} world={world} onOffer={onOffer} onPlayerClick={onPlayerClick} isAcademy={false} />
                    ))}
                </tbody>
            </table>

            <h3 style={{ marginBottom: '12px' }}>Academy (scholarships → professional deals)</h3>
            <table>
                <thead><tr><th>Player</th><th>Pos</th><th>Age</th><th>Current</th><th>Demand</th><th>Offer</th></tr></thead>
                <tbody>
                    {[...club.academy].sort((a, b) => b.age - a.age).map(p => (
                        <ContractRow key={p.id} player={p} club={club} world={world} onOffer={onOffer} onPlayerClick={onPlayerClick} isAcademy={true} />
                    ))}
                </tbody>
            </table>
        </div>
    );
};

export default Contracts;
