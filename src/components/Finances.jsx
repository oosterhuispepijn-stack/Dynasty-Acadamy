import React from 'react';

const Finances = ({ club, weeklyWageBill }) => {
    const ticketIncome = club.stadium.capacity * 15;
    const sponsors = 10000;
    const net = ticketIncome + sponsors - weeklyWageBill;

    return (
        <div>
            <h2>Finances</h2>
            <div className="card">
                <h3>Weekly Balance Sheet</h3>
                <p>Ticket Income: +${ticketIncome.toLocaleString()}</p>
                <p>Sponsorship: +${sponsors.toLocaleString()}</p>
                <p>Wage Bill: -${weeklyWageBill.toLocaleString()}</p>
                <hr />
                <p><strong>Weekly Net: ${net.toLocaleString()}</strong></p>
            </div>
        </div>
    );
};

export default Finances;
