import React, { useState } from 'react';
import { generateRandomPlayer } from '../logic/player';

const Scouting = ({ onNavigate }) => {
    const [scoutedPlayers, setScoutedPlayers] = useState(() => {
        return Array(4).fill(null).map((_, i) => generateRandomPlayer(1000 + i, 16, 22));
    });

    return (
        <div className="view-container">
            <div className="view-header">
                <h2 className="view-title">Scouting Network</h2>
                <div className="view-actions">
                    <button className="card" onClick={() => setScoutedPlayers(Array(4).fill(null).map((_, i) => generateRandomPlayer(Date.now() + i, 16, 22)))}>Refresh Reports</button>
                    <button className="card" onClick={() => onNavigate('dashboard')}>Return to Dashboard</button>
                </div>
            </div>

            <div className="grid-2-col">
                <div className="card">
                    <h3 style={{ marginBottom: '20px' }}>Global Scouting Network</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        <div className="stat-row">
                            <span className="stat-label">Active Scouts</span>
                            <span className="stat-value">3 / 5</span>
                        </div>
                        <div className="stat-row">
                            <span className="stat-label">Region Focus</span>
                            <span className="stat-value">Western Europe</span>
                        </div>
                        <div className="stat-row">
                            <span className="stat-label">Network Coverage</span>
                            <span className="stat-value">42%</span>
                        </div>
                    </div>
                </div>

                <div className="card" style={{ background: 'rgba(6, 182, 212, 0.05)', borderColor: 'var(--accent-color)' }}>
                    <h3 style={{ color: 'var(--accent-color)', marginBottom: '12px' }}>Recruitment Priority</h3>
                    <p style={{ fontSize: '0.875rem', color: 'rgba(255,255,255,0.7)', lineHeight: 1.5 }}>
                        The coaching staff has identified a need for a **Technical Midfielder** to bolster our creative options for next season.
                    </p>
                </div>
            </div>

            <h3 style={{ margin: '32px 0 16px' }}>Scouted Talents</h3>
            <div className="player-list">
                {scoutedPlayers.map(player => (
                    <div key={player.id} className="player-card">
                        <div className="player-info">
                            <span className="player-position">{player.position}</span>
                            <div>
                                <div className="player-name">{player.name}</div>
                                <div className="player-details">Age: {player.age} • Potential: {player.potential}</div>
                            </div>
                        </div>
                        <div className="player-stats">
                            <div className="player-skill">{player.skill}</div>
                            <button className="card" style={{ padding: '6px 12px', fontSize: '0.75rem' }}>Full Report</button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default Scouting;
