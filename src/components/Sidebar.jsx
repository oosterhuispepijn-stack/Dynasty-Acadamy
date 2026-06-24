import React from 'react';

const Sidebar = ({ week, season, balance, onNavigate, onNextWeek }) => {
    return (
        <aside id="sidebar">
            <h1>Dynasty Academy</h1>
            <nav>
                <ul>
                    <li onClick={() => onNavigate('dashboard')}>Dashboard</li>
                    <li onClick={() => onNavigate('squad')}>Squad</li>
                    <li onClick={() => onNavigate('academy')}>Academy</li>
                    <li onClick={() => onNavigate('schedule')}>Schedule</li>
                    <li onClick={() => onNavigate('finances')}>Finances</li>
                </ul>
            </nav>
            <div id="game-info">
                <p>Season {season}, Week {week}</p>
                <p>Balance: ${balance.toLocaleString()}</p>
                <button onClick={onNextWeek}>Next Week</button>
            </div>
        </aside>
    );
};

export default Sidebar;
