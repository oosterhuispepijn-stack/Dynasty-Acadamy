import React, { useState } from 'react';
import { getAgeBand } from '../logic/youth';

const Academy = ({ academy, onPlayerClick, onPromote, youthLineup, onUpdateYouthLineup }) => {
    const [selectedBand, setSelectedBand] = useState('ALL');

    const starterIds = youthLineup ? youthLineup.starters.map(p => p.id) : [];
    const subIds = youthLineup ? youthLineup.substitutes.map(p => p.id) : [];

    const toggleLineupRole = (player, e) => {
        e.stopPropagation();
        if (!onUpdateYouthLineup) return;

        let currentStarters = youthLineup ? [...youthLineup.starters] : [];
        let currentSubs = youthLineup ? [...youthLineup.substitutes] : [];

        const isStarter = currentStarters.some(p => p.id === player.id);
        const isSub = currentSubs.some(p => p.id === player.id);

        if (isStarter) {
            // Move from Starter -> Sub
            currentStarters = currentStarters.filter(p => p.id !== player.id);
            currentSubs.push(player);
        } else if (isSub) {
            // Move from Sub -> Reserve
            currentSubs = currentSubs.filter(p => p.id !== player.id);
        } else {
            // Move from Reserve -> Starter (if < 11) or Sub
            if (currentStarters.length < 11) {
                currentStarters.push(player);
            } else {
                currentSubs.push(player);
            }
        }

        onUpdateYouthLineup({ starters: currentStarters, substitutes: currentSubs });
    };

    const filteredAcademy = academy.filter(p => {
        if (selectedBand === 'ALL') return true;
        return getAgeBand(p.age) === selectedBand;
    });

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <h2>Youth Academy</h2>
                <div style={{ display: 'flex', gap: '8px' }}>
                    {['ALL', 'U18', 'U21'].map(band => (
                        <button
                            key={band}
                            onClick={() => setSelectedBand(band)}
                            style={{
                                padding: '8px 16px',
                                borderRadius: '12px',
                                border: '1px solid rgba(255,255,255,0.1)',
                                background: selectedBand === band ? 'var(--accent-color)' : 'rgba(255,255,255,0.05)',
                                color: selectedBand === band ? '#0a0e17' : 'var(--text-color)',
                                fontWeight: 800,
                                cursor: 'pointer'
                            }}
                        >
                            {band === 'ALL' ? 'All Academy' : band}
                        </button>
                    ))}
                </div>
            </div>

            <div className="card" style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                    <h3 style={{ margin: 0, color: 'var(--accent-color)' }}>Youth Match Lineup Builder</h3>
                    <p style={{ margin: '4px 0 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                        Click role badge to cycle: <strong style={{ color: 'var(--success-color)' }}>[STARTER]</strong> ➔ <strong style={{ color: 'var(--accent-color)' }}>[SUB]</strong> ➔ <strong style={{ color: 'var(--text-secondary)' }}>[RESERVE]</strong>
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '16px', fontSize: '0.875rem', fontWeight: 800 }}>
                    <span style={{ color: 'var(--success-color)' }}>Starters: {starterIds.length}/11</span>
                    <span style={{ color: 'var(--accent-color)' }}>Subs: {subIds.length}</span>
                </div>
            </div>

            <table>
                <thead>
                    <tr>
                        <th>Prospect</th>
                        <th>Age Band</th>
                        <th>Pos</th>
                        <th>Role</th>
                        <th>Development</th>
                        <th>Potential</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>
                    {filteredAcademy.map(p => {
                        const band = getAgeBand(p.age);
                        const isStarter = starterIds.includes(p.id);
                        const isSub = subIds.includes(p.id);

                        let roleLabel = 'RESERVE';
                        let roleBg = 'rgba(255,255,255,0.05)';
                        let roleColor = 'var(--text-secondary)';

                        if (isStarter) {
                            roleLabel = 'STARTER XI';
                            roleBg = 'rgba(16, 185, 129, 0.2)';
                            roleColor = 'var(--success-color)';
                        } else if (isSub) {
                            roleLabel = 'BENCH SUB';
                            roleBg = 'rgba(6, 182, 212, 0.2)';
                            roleColor = 'var(--accent-color)';
                        }

                        return (
                            <tr key={p.id} onClick={() => onPlayerClick(p)}>
                                <td>
                                    <div style={{ fontWeight: 700 }}>{p.name}</div>
                                </td>
                                <td>
                                    <span className="stat-badge" style={{ background: 'rgba(255,255,255,0.08)', color: 'var(--text-color)' }}>
                                        {band} ({p.age}y)
                                    </span>
                                </td>
                                <td><span className="stat-badge" style={{ background: 'rgba(45, 212, 191, 0.1)', color: 'var(--secondary-color)' }}>{p.position}</span></td>
                                <td>
                                    <button
                                        onClick={(e) => toggleLineupRole(p, e)}
                                        style={{
                                            background: roleBg,
                                            color: roleColor,
                                            border: '1px solid ' + roleColor,
                                            borderRadius: '8px',
                                            padding: '4px 10px',
                                            fontSize: '0.75rem',
                                            fontWeight: 800,
                                            cursor: 'pointer'
                                        }}
                                    >
                                        {roleLabel}
                                    </button>
                                </td>
                                <td>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                        <span style={{ minWidth: '24px', fontWeight: 800 }}>{p.skill}</span>
                                        <div className="progress-bar" style={{ flexGrow: 1, height: '6px' }}>
                                            <div className="progress-fill" style={{ width: `${p.skill}%`, background: 'var(--secondary-color)' }}></div>
                                        </div>
                                    </div>
                                </td>
                                <td>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                        <span style={{ minWidth: '24px', fontWeight: 800, color: 'var(--accent-color)' }}>{p.potential}</span>
                                        <div className="progress-bar" style={{ flexGrow: 1, height: '6px', background: 'rgba(6, 182, 212, 0.05)' }}>
                                            <div className="progress-fill" style={{ width: `${p.potential}%`, background: 'var(--accent-color)' }}></div>
                                        </div>
                                    </div>
                                </td>
                                <td>
                                    <button
                                        style={{ background: 'var(--accent-color)', color: '#0a0e17', border: 'none', borderRadius: '10px', padding: '6px 14px', fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer' }}
                                        onClick={(e) => { e.stopPropagation(); onPromote(p.id); }}
                                    >
                                        PROMOTE
                                    </button>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
};

export default Academy;
