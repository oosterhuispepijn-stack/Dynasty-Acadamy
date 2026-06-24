import React from 'react';

const Dashboard = ({ club, nextMatch }) => {
    return (
        <div>
            <h2>Dashboard</h2>
            <div className="grid-container">
                <div className="card">
                    <h3>Club DNA</h3>
                    <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Academy Focus</p>
                    <div className="skill-bar" style={{ marginBottom: '12px' }}>
                        <div className="skill-progress" style={{ width: `${club.dna.academyFocus}%` }}></div>
                    </div>
                    <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Attacking Style</p>
                    <div className="skill-bar">
                        <div className="skill-progress" style={{ width: `${club.dna.attackingStyle}%`, background: 'var(--secondary-color)' }}></div>
                    </div>
                </div>
                <div className="card">
                    <h3>Stadium</h3>
                    <p>{club.stadium.name}</p>
                    <p style={{ fontSize: '1.5rem', marginTop: '8px' }}>{club.stadium.capacity.toLocaleString()} <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>SEATS</span></p>
                </div>
                <div className="card">
                    <h3>Staff</h3>
                    <p style={{ fontSize: '0.9rem' }}><span className="stat-badge">HY</span> {club.staff.headOfYouth.name}</p>
                    <p style={{ fontSize: '0.9rem', marginTop: '8px' }}><span className="stat-badge" style={{ background: 'rgba(90, 200, 250, 0.1)', color: 'var(--secondary-color)' }}>HC</span> {club.staff.coach.name}</p>
                </div>
                <div className="card" style={{ background: 'var(--accent-color)', color: 'white' }}>
                    <h3 style={{ color: 'rgba(255,255,255,0.8)' }}>Next Match</h3>
                    <p style={{ fontSize: '1.4rem' }}>{nextMatch ? `vs ${nextMatch.opponent}` : "No matches"}</p>
                    <p style={{ fontSize: '0.9rem', opacity: 0.8 }}>{nextMatch ? `Week ${nextMatch.week}` : "End of Season"}</p>
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
