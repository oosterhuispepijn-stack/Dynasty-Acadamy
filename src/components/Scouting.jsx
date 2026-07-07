import React from 'react';
import { displayPositionForAge } from '../logic/player';
import { scoutAccuracy, accuracyTier, scoutedEstimate } from '../logic/scouting';

const Scouting = ({ reports, onGenerateReports, onShortlist, onDismiss, transferTargets }) => {
    const shortlistedIds = new Set(transferTargets.map(p => p.id));

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
                <div>
                    <h2 style={{ marginBottom: '8px' }}>Scouting</h2>
                    <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
                        Find youth prospects and first-team targets. Scouting costs time, not money — reports sharpen every week a prospect stays on your radar.
                    </p>
                </div>
                <button className="primary-action" onClick={onGenerateReports}>Send Scouts Out</button>
            </div>

            {reports.length === 0 ? (
                <div className="card">
                    <h3>No Active Reports</h3>
                    <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>Send your scouts out to start tracking a fresh batch of players. Leave them on this list — accuracy improves with time, for free.</p>
                </div>
            ) : (
                <table>
                    <thead>
                        <tr>
                            <th>Player</th>
                            <th>Pos</th>
                            <th>Age</th>
                            <th>Grade</th>
                            <th>Potential</th>
                            <th>Price</th>
                            <th>Accuracy</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {reports.map(player => {
                            const accuracy = scoutAccuracy(player.watched);
                            const grade = scoutedEstimate(player.scoutGrade, accuracy);
                            const potential = scoutedEstimate(player.potential, accuracy);
                            return (
                                <tr key={player.id}>
                                    <td><strong>{player.name}</strong></td>
                                    <td><span className="stat-badge">{displayPositionForAge(player.position, player.age)}</span></td>
                                    <td>{player.age}</td>
                                    <td>{grade.label}</td>
                                    <td>{potential.label}</td>
                                    <td>${player.askingPrice.toLocaleString()}</td>
                                    <td>
                                        <span style={{ color: accuracy >= 85 ? 'var(--success-color)' : accuracy >= 50 ? 'var(--text-color)' : 'var(--text-secondary)', fontWeight: 700, fontSize: '0.75rem' }}>
                                            {accuracyTier(accuracy)} ({accuracy}%)
                                        </span>
                                    </td>
                                    <td>
                                        <div style={{ display: 'flex', gap: '6px' }}>
                                            <button
                                                className="table-action"
                                                disabled={shortlistedIds.has(player.id)}
                                                onClick={() => onShortlist(player.id)}
                                            >
                                                {shortlistedIds.has(player.id) ? 'Shortlisted' : 'Shortlist'}
                                            </button>
                                            <button className="table-action" onClick={() => onDismiss(player.id)} title="Say no — stop tracking this player">
                                                Say No
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            )}
        </div>
    );
};

export default Scouting;
