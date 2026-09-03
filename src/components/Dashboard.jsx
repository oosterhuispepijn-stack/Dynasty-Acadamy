import React from 'react';

const Dashboard = ({ club, nextMatch, week, onNavigate, onWatchLiveMatch, cachedResult }) => {
    const prospects = club.academy.slice(0, 3);
    const mockTasks = [
        { id: 1, title: 'U18 Development Session', description: 'Focus on finishing & spatial tactical drills.', time: 'Wednesday • 60m', type: 'Individual Training' }
    ];

    return (
        <div>
            <div className="hero-card">
                <h3>Regional Youth & Academy Fixture • Week {week}</h3>
                <h2 className="hero-match-teams">
                    {club.name} <span style={{ opacity: 0.5, fontSize: '1.5rem', margin: '0 20px' }}>vs</span> {nextMatch ? nextMatch.opponent : 'United FC'}
                </h2>
                <div style={{ display: 'flex', gap: '40px', fontSize: '0.875rem', fontWeight: 700 }}>
                    <p>📅 WEEK {week} FIXTURE</p>
                    <p>🕒 15:00</p>
                    <p>🏟️ {club.stadium.name}</p>
                </div>
                <div className="countdown-box">W{week}</div>

                {cachedResult && (
                    <div style={{ marginTop: '20px', padding: '12px 20px', borderRadius: '12px', background: 'rgba(255,255,255,0.2)', fontWeight: 800 }}>
                        Cached Match Result: {cachedResult.resultStr}
                    </div>
                )}

                <div style={{ display: 'flex', gap: '16px', marginTop: '24px' }}>
                    <button
                        style={{ padding: '12px 24px', borderRadius: '14px', border: 'none', background: '#0a0e17', color: 'white', fontWeight: 800, cursor: 'pointer' }}
                        onClick={() => onNavigate('squad')}
                    >
                        Manage Squad
                    </button>
                    <button
                        style={{ padding: '12px 24px', borderRadius: '14px', border: '1px solid #0a0e17', background: 'var(--accent-color)', color: '#0a0e17', fontWeight: 800, cursor: 'pointer' }}
                        onClick={onWatchLiveMatch}
                    >
                        {cachedResult ? 'View Live Match Summary' : 'Watch Live Match Simulation'}
                    </button>
                </div>
            </div>

            <div className="grid-container" style={{ marginBottom: '40px' }}>
                <div className="card">
                    <h3>Academy Prestige</h3>
                    <p className="stat-value">⭐ {club.prestige}</p>
                    <p style={{ fontSize: '0.75rem', color: 'var(--success-color)' }}>+4 this month</p>
                </div>
                <div className="card">
                    <h3>Current Form</h3>
                    <p className="stat-value">🔥 Active</p>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Recent First Team Form</p>
                </div>
                <div className="card">
                    <h3>Next Match</h3>
                    <p className="stat-value">📅 Week {week}</p>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>34-Week Regional Calendar</p>
                </div>
                <div className="card">
                    <h3>Scout Reports</h3>
                    <p className="stat-value">📋 7</p>
                    <p style={{ fontSize: '0.75rem', color: 'var(--accent-color)' }}>Waiting for review</p>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '40px' }}>
                <div className="task-list">
                    <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: '20px' }}>Weekly Tasks</h3>
                    {mockTasks.map(task => (
                        <div key={task.id} className="task-item">
                            <div>
                                <h4 style={{ margin: 0, fontSize: '1rem' }}>{task.title}</h4>
                                <p style={{ margin: '4px 0', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>{task.description}</p>
                                <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--accent-color)', fontWeight: 700, textTransform: 'uppercase' }}>{task.time}</p>
                            </div>
                            <button
                                className="stat-badge"
                                style={{ border: 'none', cursor: 'pointer', padding: '8px 16px' }}
                                onClick={() => onNavigate('academy')}
                            >
                                Complete Session
                            </button>
                        </div>
                    ))}
                </div>

                <div className="progress-container">
                    <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: '20px' }}>Player Development Progress</h3>
                    {prospects.length > 0 ? prospects.map(p => (
                        <div key={p.id} className="progress-item">
                            <div className="progress-label">
                                <span>{p.name} ({p.age}y)</span>
                                <span style={{ color: 'var(--accent-color)', fontWeight: 800 }}>{Math.floor(p.skill * 1.2)}%</span>
                            </div>
                            <div className="progress-bar">
                                <div className="progress-fill" style={{ width: `${p.skill * 1.2}%` }}></div>
                            </div>
                        </div>
                    )) : (
                        <p style={{ color: 'var(--text-secondary)', fontStyle: 'italic' }}>No prospects in academy</p>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
