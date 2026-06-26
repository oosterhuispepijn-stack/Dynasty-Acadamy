import React from 'react';

const Analytics = ({ club, schedule, weeklyWageBill }) => {
    const played = schedule.filter(m => m.played);
    const wins = played.filter(m => Number(m.result.split(' - ')[0]) > Number(m.result.split(' - ')[1])).length;
    const draws = played.filter(m => Number(m.result.split(' - ')[0]) === Number(m.result.split(' - ')[1])).length;
    const losses = played.length - wins - draws;
    const topScorer = [...club.squad].sort((a, b) => b.stats.goals - a.stats.goals)[0];
    const averageAge = club.squad.length ? Math.round(club.squad.reduce((sum, p) => sum + p.age, 0) / club.squad.length) : 0;

    return (
        <div>
            <h2>Analytics</h2>
            <div className="grid-container" style={{ marginBottom: '32px' }}>
                <div className="card"><h3>Record</h3><p className="stat-value">{wins}-{draws}-{losses}</p></div>
                <div className="card"><h3>Weekly Wage Bill</h3><p className="stat-value">${weeklyWageBill.toLocaleString()}</p></div>
                <div className="card"><h3>Average Squad Age</h3><p className="stat-value">{averageAge}</p></div>
                <div className="card"><h3>Top Scorer</h3><p className="stat-value">{topScorer ? topScorer.stats.goals : 0}</p><p style={{ color: 'var(--text-secondary)' }}>{topScorer ? topScorer.name : 'No players'}</p></div>
            </div>

            <div className="card">
                <h3>Squad Value Indicators</h3>
                {[...club.squad].sort((a, b) => b.potential - a.potential).slice(0, 5).map(player => (
                    <div key={player.id} className="progress-item">
                        <div className="progress-label"><span>{player.name}</span><span>{player.potential}</span></div>
                        <div className="progress-bar"><div className="progress-fill" style={{ width: `${player.potential}%` }}></div></div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default Analytics;
