import React from 'react';

const Analytics = ({ onNavigate }) => {
    return (
        <div className="view-container">
            <div className="view-header">
                <h2 className="view-title">Club Analytics</h2>
                <div className="view-actions">
                    <button className="card" onClick={() => onNavigate('dashboard')}>Return to Dashboard</button>
                </div>
            </div>

            <div className="grid-3-col">
                <div className="card">
                    <h4 style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', textTransform: 'uppercase', marginBottom: '12px' }}>Points per Game</h4>
                    <div style={{ fontSize: '2rem', fontWeight: 900 }}>2.15</div>
                    <div style={{ color: 'var(--success-color)', fontSize: '0.875rem', marginTop: '4px' }}>↑ 12% vs LY</div>
                </div>
                <div className="card">
                    <h4 style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', textTransform: 'uppercase', marginBottom: '12px' }}>Avg. Attendance</h4>
                    <div style={{ fontSize: '2rem', fontWeight: 900 }}>2,482</div>
                    <div style={{ color: 'var(--accent-color)', fontSize: '0.875rem', marginTop: '4px' }}>99% Capacity</div>
                </div>
                <div className="card">
                    <h4 style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', textTransform: 'uppercase', marginBottom: '12px' }}>Youth Efficiency</h4>
                    <div style={{ fontSize: '2rem', fontWeight: 900 }}>88%</div>
                    <div style={{ color: 'var(--success-color)', fontSize: '0.875rem', marginTop: '4px' }}>Top 5% in League</div>
                </div>
            </div>

            <div className="card" style={{ marginTop: '24px', padding: '32px' }}>
                <h3 style={{ marginBottom: '24px' }}>Financial Performance (Season to Date)</h3>
                <div style={{ height: '200px', display: 'flex', alignItems: 'flex-end', gap: '8px' }}>
                    {[40, 60, 45, 90, 75, 80, 95].map((h, i) => (
                        <div key={i} style={{ flex: 1, height: `${h}%`, background: 'var(--accent-color)', borderRadius: '4px 4px 0 0', opacity: 0.3 + (i * 0.1) }}></div>
                    ))}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '12px', color: 'var(--text-secondary)', fontSize: '0.75rem' }}>
                    <span>JUL</span><span>AUG</span><span>SEP</span><span>OCT</span><span>NOV</span><span>DEC</span><span>JAN</span>
                </div>
            </div>
        </div>
    );
};

export default Analytics;
