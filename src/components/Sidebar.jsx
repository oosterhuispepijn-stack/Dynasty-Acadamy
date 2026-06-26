import React from 'react';
import { getDateForWeekAndDay } from '../logic/dateUtils';

const Sidebar = ({ week, season, day, balance, activeView, onNavigate, onNextWeek, onOpenCalendar }) => {
    const navItems = [
        { id: 'dashboard', label: 'Dashboard', icon: '📊' },
        { id: 'squad', label: 'Squad', icon: '👥' },
        { id: 'academy', label: 'Academy', icon: '🎓' },
        { id: 'league', label: 'League', icon: '🏆' },
        { id: 'finances', label: 'Finances', icon: '💰' },
        { id: 'scouting', label: 'Scouting', icon: '🔍' },
        { id: 'tactics', label: 'Tactics', icon: '📋' },
        { id: 'matchday', label: 'Matchday', icon: '⚽' },
        { id: 'transfers', label: 'Transfers', icon: '💸' },
        { id: 'analytics', label: 'Analytics', icon: '📈' },
        { id: 'facilities', label: 'Club Facilities', icon: '🏢' },
        { id: 'settings', label: 'Settings', icon: '⚙️' }
    ];

    const formattedDate = getDateForWeekAndDay(week, day).toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric'
    });

    return (
        <aside id="sidebar">
            <h1 style={{ color: 'var(--accent-color)' }}>Dynasty Academy</h1>
            <p className="sidebar-tagline">"Build Generations. Create Legends."</p>
            <nav style={{ flexGrow: 1 }}>
                <ul>
                    {navItems.map(item => (
                        <React.Fragment key={item.id}>
                            <li
                                className={activeView === item.id ? 'active' : ''}
                                onClick={() => onNavigate(item.id)}
                                style={{ position: 'relative' }}
                            >
                                <span style={{ fontSize: '1.2rem' }}>{item.icon}</span>
                                {item.label}
                                {activeView === item.id && (
                                    <div style={{
                                        position: 'absolute',
                                        left: '-24px',
                                        width: '4px',
                                        height: '24px',
                                        background: '#0a0e17',
                                        borderRadius: '0 4px 4px 0'
                                    }}></div>
                                )}
                            </li>
                            {item.id === 'league' && (
                                <div style={{ padding: '4px 16px 8px 44px' }}>
                                    <button 
                                        className="table-action" 
                                        style={{ 
                                            width: '100%', 
                                            padding: '8px', 
                                            fontSize: '0.75rem', 
                                            display: 'flex', 
                                            alignItems: 'center', 
                                            justifyContent: 'center', 
                                            gap: '6px',
                                            borderRadius: '8px'
                                        }}
                                        onClick={onOpenCalendar}
                                    >
                                        📅 View Calendar
                                    </button>
                                </div>
                            )}
                        </React.Fragment>
                    ))}
                </ul>
            </nav>
            <div id="game-info">
                <p
                    style={{ color: 'var(--text-secondary)', marginBottom: '4px', fontSize: '0.7rem', fontWeight: 800, cursor: 'pointer' }}
                    onClick={() => onNavigate('finances')}
                >
                    FINANCES
                </p>
                <p
                    style={{ color: 'var(--success-color)', fontSize: '1.1rem', fontWeight: 800, marginBottom: '16px', cursor: 'pointer' }}
                    onClick={() => onNavigate('finances')}
                >
                    ${balance.toLocaleString()}
                </p>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', fontWeight: 700, marginBottom: '4px' }}>
                    Season {season}, Matchweek {week}
                </p>
                <p style={{ color: 'var(--text-color)', fontSize: '0.85rem', fontWeight: 800, marginBottom: '16px' }}>
                    📅 {formattedDate}
                </p>
                <button onClick={onNextWeek}>Advance Day</button>
            </div>
        </aside>
    );
};

export default Sidebar;
