import React from 'react';

const average = (players, field) => {
    if (players.length === 0) return 0;
    return Math.round(players.reduce((sum, player) => sum + player[field], 0) / players.length);
};

const Tactics = ({ dna, squad, onChange }) => {
    const bestEleven = [...squad].sort((a, b) => b.skill - a.skill).slice(0, 11);
    const attackingPlayers = bestEleven.filter(p => p.position === 'MID' || p.position === 'FWD').length;

    return (
        <div>
            <h2>Tactics</h2>
            <div className="grid-container" style={{ marginBottom: '32px' }}>
                <div className="card">
                    <h3>Best XI Average Rating</h3>
                    <p className="stat-value">{average(bestEleven, 'skill')}</p>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>Used by the match engine.</p>
                </div>
                <div className="card">
                    <h3>Attacking Core</h3>
                    <p className="stat-value">{attackingPlayers}/11</p>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>MID and FWD players in your best eleven.</p>
                </div>
            </div>

            <div className="card" style={{ maxWidth: '760px' }}>
                <h3>Club DNA</h3>
                <label className="control-row">
                    <span>Attacking Style</span>
                    <strong>{dna.attackingStyle}</strong>
                </label>
                <input type="range" min="20" max="95" value={dna.attackingStyle} onChange={e => onChange('attackingStyle', e.target.value)} />

                <label className="control-row" style={{ marginTop: '28px' }}>
                    <span>Academy Focus</span>
                    <strong>{dna.academyFocus}</strong>
                </label>
                <input type="range" min="20" max="100" value={dna.academyFocus} onChange={e => onChange('academyFocus', e.target.value)} />

                <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6, marginTop: '24px' }}>
                    Higher attacking style increases match chance conversion. Higher academy focus defines your long-term club identity.
                </p>
            </div>
        </div>
    );
};

export default Tactics;
