import React, { useEffect } from 'react';
import Icon from './Icon';

const NAV_SECTIONS = [
    {
        title: 'Club',
        items: [
            { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
            { id: 'inbox', label: 'Inbox', icon: 'inbox' },
            { id: 'squad', label: 'Squad', icon: 'squad' },
            { id: 'tactics', label: 'Tactics', icon: 'tactics' },
            { id: 'training', label: 'Training', icon: 'training' }
        ]
    },
    {
        title: 'Academy',
        items: [
            { id: 'academy', label: 'Academy', icon: 'academy' },
            { id: 'youth-competitions', label: 'Youth Competitions', icon: 'youth' },
            { id: 'recruitment', label: 'Recruitment', icon: 'recruitment' }
        ]
    },
    {
        title: 'Competition',
        items: [
            { id: 'league', label: 'League', icon: 'league' },
            { id: 'competitions', label: 'Cups & Europe', icon: 'competitions' },
            { id: 'matchday', label: 'Matchday', icon: 'matchday' }
        ]
    },
    {
        title: 'Business',
        items: [
            { id: 'scouting', label: 'Scouting', icon: 'scouting' },
            { id: 'shortlist', label: 'Shortlist', icon: 'shortlist' },
            { id: 'transfers', label: 'Transfers', icon: 'transfers' },
            { id: 'contracts', label: 'Contracts', icon: 'contracts' },
            { id: 'staff', label: 'Staff', icon: 'staff' },
            { id: 'finances', label: 'Finances', icon: 'finances' },
            { id: 'facilities', label: 'Facilities', icon: 'facilities' }
        ]
    },
    {
        title: 'Legacy',
        items: [
            { id: 'analytics', label: 'Analytics & Report', icon: 'analytics' },
            { id: 'legacy', label: 'Legacy & History', icon: 'legacy' },
            { id: 'settings', label: 'Settings', icon: 'settings' }
        ]
    }
];

const Sidebar = ({ activeView, gameMode, availableViews, unreadCount, onNavigate, onOpenCalendar, onReturnHome, onSaveGame, mobileOpen, onCloseMobile }) => {
    const modeLabels = {
        coach: 'Coach Mode',
        founder: 'Founder Mode',
        manager: 'Manager Mode'
    };

    const handleItemClick = (id) => {
        onNavigate(id);
        if (onCloseMobile) onCloseMobile();
    };

    // The mobile drawer closes on Escape like any other overlay.
    useEffect(() => {
        if (!mobileOpen || !onCloseMobile) return undefined;
        const onKeyDown = (event) => { if (event.key === 'Escape') onCloseMobile(); };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [mobileOpen, onCloseMobile]);

    return (
        <>
            {mobileOpen && <div className="sidebar-backdrop" onClick={onCloseMobile} />}
            <aside id="sidebar" className={mobileOpen ? 'mobile-open' : ''}>
                <div className="sidebar-actions">
                    {modeLabels[gameMode] && <div className="mode-badge">{modeLabels[gameMode]}</div>}
                    <button className="sidebar-control-button" onClick={() => { onReturnHome(); if (onCloseMobile) onCloseMobile(); }}>Home</button>
                    <button className="sidebar-control-button" onClick={() => { onSaveGame(); if (onCloseMobile) onCloseMobile(); }}>Save</button>
                </div>
                <nav aria-label="Main" style={{ flexGrow: 1, overflowY: 'auto' }}>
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
                                                style={{ position: 'relative' }}
                                            >
                                                <button
                                                    type="button"
                                                    className="sidebar-nav-button"
                                                    aria-current={activeView === item.id ? 'page' : undefined}
                                                    onClick={() => handleItemClick(item.id)}
                                                >
                                                    <Icon name={item.icon} size={17} />
                                                    {item.label}
                                                    {item.id === 'inbox' && unreadCount > 0 && (
                                                        <span style={{ marginLeft: 'auto', background: 'var(--danger-color, #ef4444)', color: 'white', borderRadius: '10px', fontSize: '0.65rem', fontWeight: 800, padding: '2px 8px' }}>
                                                            {unreadCount}<span className="visually-hidden"> unread</span>
                                                        </span>
                                                    )}
                                                </button>
                                                {activeView === item.id && (
                                                    <div style={{
                                                        position: 'absolute', left: '-24px', width: '4px', height: '24px',
                                                        background: '#0a0e17', borderRadius: '0 4px 4px 0'
                                                    }}></div>
                                                )}
                                            </li>
                                            {item.id === 'league' && (
                                                <li className="sidebar-subaction">
                                                    <button
                                                        className="text-button"
                                                        style={{ width: '100%', padding: '7px', fontSize: '0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                                                        onClick={() => { onOpenCalendar(); if (onCloseMobile) onCloseMobile(); }}
                                                    >
                                                        <Icon name="calendar" size={14} /> View Calendar
                                                    </button>
                                                </li>
                                            )}
                                        </React.Fragment>
                                    ))}
                                </ul>
                            </div>
                        );
                    })}
                </nav>
            </aside>
        </>
    );
};

export default Sidebar;
