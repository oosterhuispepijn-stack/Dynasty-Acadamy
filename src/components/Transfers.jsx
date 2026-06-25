import React from 'react';

const Transfers = ({ onNavigate }) => {
    return (
        <div className="view-container">
            <div className="view-header">
                <h2 className="view-title">Transfer Central</h2>
                <div className="view-actions">
                    <button className="card" onClick={() => onNavigate('dashboard')}>Return to Dashboard</button>
                </div>
            </div>

            <div className="grid-2-col">
                <div className="card">
                    <h3 style={{ marginBottom: '20px' }}>Transfer Market</h3>
                    <div style={{ color: 'var(--text-secondary)', textAlign: 'center', padding: '40px' }}>
                        <div style={{ fontSize: '3rem', marginBottom: '16px' }}>💸</div>
                        <p>Market is currently quiet.</p>
                        <button className="card" style={{ marginTop: '16px' }}>List Players</button>
                    </div>
                </div>

                <div className="card">
                    <h3 style={{ marginBottom: '20px' }}>Budget Summary</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <div className="stat-row">
                            <span className="stat-label">Remaining Budget</span>
                            <span className="stat-value" style={{ color: 'var(--success-color)' }}>$1,000,000</span>
                        </div>
                        <div className="stat-row">
                            <span className="stat-label">Wage Room</span>
                            <span className="stat-value" style={{ color: 'var(--accent-color)' }}>$25,000 / week</span>
                        </div>
                        <div className="stat-row">
                            <span className="stat-label">Transfer Profit</span>
                            <span className="stat-value">$0</span>
                        </div>
                    </div>
                </div>
            </div>

            <h3 style={{ margin: '32px 0 16px' }}>Outgoing Activity</h3>
            <div className="card" style={{ padding: '40px', textAlign: 'center', background: 'rgba(255,255,255,0.02)' }}>
                <p style={{ color: 'var(--text-secondary)' }}>No active bids or inquiries for your players.</p>
            </div>
        </div>
    );
};

export default Transfers;
