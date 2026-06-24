import React from 'react';

const Sidebar = ({ week, season, balance, activeView, onNavigate, onNextWeek }) => {
    const navItems = [
        { id: 'dashboard', label: 'Dashboard' },
        { id: 'squad', label: 'Squad' },
        { id: 'academy', label: 'Academy' },
        { id: 'schedule', label: 'Schedule' },
        { id: 'finances', label: 'Finances' }
    ];

    return (
        <aside id="sidebar">
            <h1>Dynasty Academy</h1>
            <nav>
                <ul>
                    {navItems.map(item => (
                        <li
                            key={item.id}
                            className={activeView === item.id ? 'active' : ''}
                            onClick={() => onNavigate(item.id)}
                        >
                            {item.label}
                        </li>
                    ))}
                </ul>
            </nav>
            <div id="game-info">
                <p style={{ color: 'var(--text-secondary)', marginBottom: '4px' }}>CURRENT PERIOD</p>
                <p>Season {season}, Week {week}</p>
                <p style={{ marginTop: '12px', color: 'var(--text-secondary)', marginBottom: '4px' }}>BALANCE</p>
                <p style={{ color: 'var(--accent-color)', fontSize: '1.1rem' }}>${balance.toLocaleString()}</p>
                <button onClick={onNextWeek}>Next Week</button>
            </div>
        </aside>
    );
};

export default Sidebar;
