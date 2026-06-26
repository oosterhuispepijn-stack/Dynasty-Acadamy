import React from 'react';

const Transfers = ({ targets, balance, onSign, onScout }) => {
    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
                <div>
                    <h2 style={{ marginBottom: '8px' }}>Transfers</h2>
                    <p style={{ color: 'var(--text-secondary)', margin: 0 }}>Budget: ${balance.toLocaleString()}</p>
                </div>
                <button className="primary-action" onClick={onScout}>Scout Targets</button>
            </div>

            {targets.length === 0 ? (
                <div className="card">
                    <h3>No Shortlist Yet</h3>
                    <p style={{ color: 'var(--text-secondary)' }}>Shortlist players from Scouting before trying to sign them.</p>
                </div>
            ) : (
                <table>
                    <thead>
                        <tr>
                            <th>Target</th>
                            <th>Pos</th>
                            <th>Rating</th>
                            <th>Potential</th>
                            <th>Price</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {targets.map(player => (
                            <tr key={player.id}>
                                <td><strong>{player.name}</strong></td>
                                <td><span className="stat-badge">{player.position}</span></td>
                                <td>{player.skill}</td>
                                <td>{player.potential}</td>
                                <td>${player.askingPrice.toLocaleString()}</td>
                                <td>
                                    <button
                                        className="table-action"
                                        disabled={balance < player.askingPrice}
                                        onClick={() => onSign(player.id)}
                                    >
                                        {balance < player.askingPrice ? 'Too Expensive' : 'Sign Player'}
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

export default Transfers;
