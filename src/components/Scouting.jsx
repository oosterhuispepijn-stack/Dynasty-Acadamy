import React from 'react';
import { displayPositionForAge } from '../logic/player';

const Scouting = ({ reports, onGenerateReports, onShortlist, transferTargets }) => {
    const shortlistedIds = new Set(transferTargets.map(p => p.id));

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
                <div>
                    <h2 style={{ marginBottom: '8px' }}>Scouting</h2>
                    <p style={{ color: 'var(--text-secondary)', margin: 0 }}>Find youth prospects and first-team targets.</p>
                </div>
                <button className="primary-action" onClick={onGenerateReports}>Run Scouting Assignment</button>
            </div>

            {reports.length === 0 ? (
                <div className="card">
                    <h3>No Active Reports</h3>
                    <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>Send your scouts out to generate a fresh list of players with grade, price, rating and potential.</p>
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
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {reports.map(player => (
                            <tr key={player.id}>
                                <td><strong>{player.name}</strong></td>
                                <td><span className="stat-badge">{displayPositionForAge(player.position, player.age)}</span></td>
                                <td>{player.age}</td>
                                <td>{player.scoutGrade}</td>
                                <td>{player.potential}</td>
                                <td>${player.askingPrice.toLocaleString()}</td>
                                <td>
                                    <button
                                        className="table-action"
                                        disabled={shortlistedIds.has(player.id)}
                                        onClick={() => onShortlist(player.id)}
                                    >
                                        {shortlistedIds.has(player.id) ? 'Shortlisted' : 'Shortlist'}
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </div>
    );
};

export default Scouting;
