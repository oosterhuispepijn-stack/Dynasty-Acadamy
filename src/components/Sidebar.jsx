import React from 'react';
import { getDateForWeekAndDay } from '../logic/dateUtils';

const Sidebar = ({ week, season, day, activeView, gameMode, dayPlan, availableViews, onNavigate, onNextWeek, onOpenCalendar, onReturnHome, onSaveGame }) => {
    const modeLabels = {
        coach: 'Coach Mode',
        founder: 'Founder Mode'
    };
    const navItems = [
        { id: 'dashboard', label: 'Dashboard', icon: '📊' },
        { id: 'squad', label: 'Squad', icon: '👥' },
        { id: 'academy', label: 'Academy', icon: '🎓' },
        { id: 'league', label: 'League', icon: '🏆' },
        { id: 'scouting', label: 'Scouting', icon: '🔍' },
        { id: 'tactics', label: 'Tactics', icon: '📋' },
        { id: 'matchday', label: 'Matchday', icon: '⚽' },
        { id: 'transfers', label: 'Transfers', icon: '💸' },
        { id: 'analytics', label: 'Analytics', icon: '📈' },
        { id: 'facilities', label: 'Club Facilities', icon: '🏢' },
        { id: 'settings', label: 'Settings', icon: '⚙️' }
    ];
    const visibleNavItems = availableViews
        ? navItems.filter(item => availableViews.includes(item.id))
        : navItems;

    const formattedDate = getDateForWeekAndDay(week, day).toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric'
    });

    return (
        <aside id="sidebar">
            <div className="sidebar-actions">
                {modeLabels[gameMode] && <div className="mode-badge">{modeLabels[gameMode]}</div>}
                <button className="sidebar-control-button" onClick={onReturnHome}>Home</button>
                <button className="sidebar-control-button" onClick={onSaveGame}>Save Game</button>
            </div>
            <nav style={{ flexGrow: 1 }}>
                <ul>
                    {visibleNavItems.map(item => (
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
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', fontWeight: 700, marginBottom: '4px' }}>
                    Season {season}, Matchweek {week}
                </p>
                <p style={{ color: 'var(--text-color)', fontSize: '0.85rem', fontWeight: 800, marginBottom: '16px' }}>
                    📅 {formattedDate}
                </p>
                <p style={{ color: 'var(--accent-color)', fontSize: '0.75rem', fontWeight: 800, marginBottom: '4px', textTransform: 'uppercase' }}>
                    {dayPlan?.name || `Day ${day}`}
                </p>
                <p style={{ color: 'var(--text-color)', fontSize: '0.85rem', fontWeight: 800, marginBottom: '8px' }}>
                    {dayPlan?.focus || 'Weekly Planning'}
                </p>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', lineHeight: 1.4, marginBottom: '16px' }}>
                    {dayPlan?.summary}
                </p>
                <button onClick={onNextWeek}>Advance Day</button>
            </div>
        </aside>
    );
};

export default Sidebar;
