import React from 'react';

const Matchday = ({ onNavigate }) => {
    return (
        <div className="view-container">
            <div className="view-header">
                <h2 className="view-title">Matchday Hub</h2>
                <div className="view-actions">
                    <button className="card" onClick={() => onNavigate('dashboard')}>Return to Dashboard</button>
                </div>
            </div>

            <div style={{ textAlign: 'center', padding: '60px 20px' }}>
                <div style={{ fontSize: '0.875rem', color: 'var(--accent-color)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '2px', marginBottom: '16px' }}>Upcoming Fixture</div>
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '40px', marginBottom: '40px' }}>
                    <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '2.5rem', fontWeight: 900 }}>Dynasty FC</div>
                        <div style={{ color: 'var(--text-secondary)' }}>Home</div>
                    </div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'rgba(255,255,255,0.2)' }}>VS</div>
                    <div style={{ textAlign: 'left' }}>
                        <div style={{ fontSize: '2.5rem', fontWeight: 900 }}>United FC</div>
                        <div style={{ color: 'var(--text-secondary)' }}>Away</div>
                    </div>
                </div>

                <div className="grid-3-col" style={{ maxWidth: '900px', margin: '0 auto' }}>
                    <div className="card">
                        <div style={{ fontSize: '1.5rem', fontWeight: 800, marginBottom: '8px' }}>74%</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Win Probability</div>
                    </div>
                    <div className="card">
                        <div style={{ fontSize: '1.5rem', fontWeight: 800, marginBottom: '8px' }}>98%</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Squad Fitness</div>
                    </div>
                    <div className="card">
                        <div style={{ fontSize: '1.5rem', fontWeight: 800, marginBottom: '8px' }}>82k</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Exp. Revenue</div>
                    </div>
                </div>

                <button
                    className="card"
                    style={{
                        marginTop: '48px',
                        padding: '16px 48px',
                        fontSize: '1.1rem',
                        fontWeight: 800,
                        background: 'var(--accent-color)',
                        color: '#0a0e17'
                    }}
                    onClick={() => alert('Advancing week will simulate this match!')}
                >
                    Proceed to Kickoff
                </button>
            </div>
        </div>
    );
};

export default Matchday;
