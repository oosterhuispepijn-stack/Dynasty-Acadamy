import React from 'react';

const Finances = ({ club, weeklyWageBill }) => {
    const ticketIncome = club.stadium.capacity * 15;
    const sponsors = 10000;
    const net = ticketIncome + sponsors - weeklyWageBill;

    return (
        <div>
            <h2>Finances</h2>
            <div className="grid-container">
                <div className="card">
                    <h3>Revenue</h3>
                    <p style={{ color: 'var(--success-color)' }}>+${ticketIncome.toLocaleString()}</p>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>TICKET SALES</p>
                    <p style={{ color: 'var(--success-color)', marginTop: '16px' }}>+${sponsors.toLocaleString()}</p>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>SPONSORSHIP</p>
                </div>
                <div className="card">
                    <h3>Expenses</h3>
                    <p style={{ color: 'var(--danger-color)' }}>-${weeklyWageBill.toLocaleString()}</p>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>WEEKLY WAGE BILL</p>
                </div>
                <div className="card" style={{ border: '2px solid var(--accent-color)' }}>
                    <h3>Net Weekly Profit</h3>
                    <p style={{ color: net >= 0 ? 'var(--success-color)' : 'var(--danger-color)', fontSize: '2rem' }}>
                        {net >= 0 ? '+' : ''}${net.toLocaleString()}
                    </p>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>PROJECTED</p>
                </div>
            </div>
        </div>
    );
};

export default Finances;
