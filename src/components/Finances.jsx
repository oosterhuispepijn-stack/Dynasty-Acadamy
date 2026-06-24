import React from 'react';

const Finances = ({ club, weeklyWageBill }) => {
    const ticketIncome = club.stadium.capacity * 25;
    const sponsors = 15000;
    const net = ticketIncome + sponsors - weeklyWageBill;

    return (
        <div>
            <h2>Financial Overview</h2>
            <div className="grid-container" style={{ marginBottom: '32px' }}>
                <div className="card">
                    <h3>Total Balance</h3>
                    <p className="stat-value" style={{ color: 'var(--success-color)' }}>${club.balance.toLocaleString()}</p>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Available for transfers</p>
                </div>
                <div className="card">
                    <h3>Projected Weekly Net</h3>
                    <p className="stat-value" style={{ color: net >= 0 ? 'var(--success-color)' : 'var(--danger-color)' }}>
                        {net >= 0 ? '+' : ''}${net.toLocaleString()}
                    </p>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Based on current wage bill</p>
                </div>
            </div>

            <div className="card" style={{ maxWidth: '600px' }}>
                <h3 style={{ marginBottom: '24px' }}>Weekly Balance Sheet</h3>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Ticket Sales</span>
                    <span style={{ fontWeight: 700, color: 'var(--success-color)' }}>+${ticketIncome.toLocaleString()}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Sponsorships</span>
                    <span style={{ fontWeight: 700, color: 'var(--success-color)' }}>+${sponsors.toLocaleString()}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '24px', paddingBottom: '24px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Wage Bill</span>
                    <span style={{ fontWeight: 700, color: 'var(--danger-color)' }}>-${weeklyWageBill.toLocaleString()}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 800, fontSize: '1rem' }}>Net Revenue</span>
                    <span style={{ fontWeight: 900, fontSize: '1.5rem', color: net >= 0 ? 'var(--success-color)' : 'var(--danger-color)' }}>
                        ${net.toLocaleString()}
                    </span>
                </div>
            </div>
        </div>
    );
};

export default Finances;
