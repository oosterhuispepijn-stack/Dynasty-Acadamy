import React from 'react';
import { getDateForWeekAndDay } from '../logic/dateUtils';

const NAV_SECTIONS = [
    {
        title: 'Club',
        items: [
            { id: 'dashboard', label: 'Dashboard', icon: '📊' },
            { id: 'inbox', label: 'Inbox', icon: '✉️' },
            { id: 'squad', label: 'Squad', icon: '👥' },
            { id: 'tactics', label: 'Tactics', icon: '📋' },
            { id: 'training', label: 'Training', icon: '🏋️' }
        ]
    },
    {
        title: 'Academy',
        items: [
            { id: 'academy', label: 'Academy', icon: '🎓' },
            { id: 'youth-competitions', label: 'Youth Competitions', icon: '🧒' },
            { id: 'recruitment', label: 'Recruitment', icon: '🕵️' }
        ]
    },
    {
        title: 'Competition',
        items: [
            { id: 'league', label: 'League', icon: '🏆' },
            { id: 'competitions', label: 'Cups & Europe', icon: '🌍' },
            { id: 'matchday', label: 'Matchday', icon: '⚽' }
        ]
    },
    {
        title: 'Business',
        items: [
            { id: 'scouting', label: 'Scouting', icon: '🔍' },
            { id: 'transfers', label: 'Transfers', icon: '💸' },
            { id: 'contracts', label: 'Contracts', icon: '📝' },
            { id: 'staff', label: 'Staff', icon: '🧑‍💼' },
            { id: 'finances', label: 'Finances', icon: '💰' },
            { id: 'facilities', label: 'Facilities', icon: '🏢' }
        ]
    },
    {
        title: 'Legacy',
        items: [
            { id: 'analytics', label: 'Analytics & Report', icon: '📈' },
            { id: 'legacy', label: 'Legacy & History', icon: '🏛' },
            { id: 'settings', label: 'Settings', icon: '⚙️' }
        ]
    }
];

const Sidebar = ({ week, season, day, activeView, gameMode, dayPlan, availableViews, unreadCount, onNavigate, onNextWeek, onOpenCalendar, onReturnHome, onSaveGame }) => {
    const modeLabels = {
        coach: 'Coach Mode',
        founder: 'Founder Mode',
        manager: 'Manager Mode'
    };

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
            <nav style={{ flexGrow: 1, overflowY: 'auto' }}>
                {NAV_SECTIONS.map(section => {
                    const visibleItems = availableViews
                        ? section.items.filter(item => availableViews.includes(item.id))
                        : section.items;
                    if (visibleItems.length === 0) return null;
                    return (
                        <div key={section.title}>
                            <p style={{ fontSize: '0.62rem', fontWeight: 800, letterSpacing: '1.5px', textTransform: 'uppercase', color: 'var(--text-secondary)', margin: '14px 0 4px 16px' }}>
                                {section.title}
                            </p>
                            <ul>
                                {visibleItems.map(item => (
                                    <React.Fragment key={item.id}>
                                        <li
                                            className={activeView === item.id ? 'active' : ''}
                                            onClick={() => onNavigate(item.id)}
                                            style={{ position: 'relative' }}
                                        >
                                            <span style={{ fontSize: '1.1rem' }}>{item.icon}</span>
                                            {item.label}
                                            {item.id === 'inbox' && unreadCount > 0 && (
                                                <span style={{ marginLeft: 'auto', background: 'var(--danger-color, #ef4444)', color: 'white', borderRadius: '10px', fontSize: '0.65rem', fontWeight: 800, padding: '2px 8px' }}>
                                                    {unreadCount}
                                                </span>
                                            )}
                                            {activeView === item.id && (
                                                <div style={{
                                                    position: 'absolute', left: '-24px', width: '4px', height: '24px',
                                                    background: '#0a0e17', borderRadius: '0 4px 4px 0'
                                                }}></div>
                                            )}
                                        </li>
                                        {item.id === 'league' && (
                                            <div style={{ padding: '4px 16px 8px 44px' }}>
                                                <button
                                                    className="table-action"
                                                    style={{ width: '100%', padding: '8px', fontSize: '0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', borderRadius: '8px' }}
                                                    onClick={onOpenCalendar}
                                                >
                                                    📅 View Calendar
                                                </button>
                                            </div>
                                        )}
                                    </React.Fragment>
                                ))}
                            </ul>
                        </div>
                    );
                })}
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
