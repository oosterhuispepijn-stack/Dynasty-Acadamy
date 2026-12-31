import React from 'react';
import Icon from './Icon';
import Crest from './Crest';
import { useDialog } from './a11y';
import type { ClubIdentity } from '../logic/clubCreation';

interface NavSection {
    title: string;
    items: Array<{ id: string; label: string; icon: string }>;
}

const NAV_SECTIONS: NavSection[] = [
    {
        title: 'Club',
        items: [
            { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
            { id: 'inbox', label: 'Inbox', icon: 'inbox' },
            { id: 'manager', label: 'Manager', icon: 'manager' },
            { id: 'squad', label: 'Squad', icon: 'squad' },
            { id: 'registration', label: 'Registration', icon: 'contracts' },
            { id: 'tactics', label: 'Tactics', icon: 'tactics' },
            { id: 'training', label: 'Training', icon: 'training' },
            { id: 'coaching', label: 'Coaching', icon: 'coaching' }
        ]
    },
    {
        title: 'Academy',
        items: [
            { id: 'academy', label: 'Academy', icon: 'academy' },
            { id: 'youth-competitions', label: 'Youth Competitions', icon: 'youth' },
            { id: 'recruitment', label: 'Recruitment', icon: 'recruitment' },
            { id: 'map', label: 'Map', icon: 'map' }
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

export interface SidebarProps {
    activeView: string;
    clubName?: string;
    clubIdentity?: ClubIdentity | null;
    gameMode?: string;
    availableViews?: readonly string[];
    unreadCount: number;
    onNavigate: (view: string) => void;
    onOpenCalendar: () => void;
    onOpenSearch?: () => void;
    onOpenGuide?: () => void;
    onReturnHome: () => void;
    onSaveGame: () => void;
    mobileOpen: boolean;
    onCloseMobile?: () => void;
}

const Sidebar = ({ activeView, clubName, clubIdentity, gameMode, availableViews, unreadCount, onNavigate, onOpenCalendar, onOpenSearch, onOpenGuide, onReturnHome, onSaveGame, mobileOpen, onCloseMobile }: SidebarProps) => {
    const drawerRef = useDialog<HTMLElement>(onCloseMobile, mobileOpen);
    const modeLabels: Record<string, string> = {
        coach: 'Coach Mode',
        founder: 'Founder Mode',
        manager: 'Manager Mode'
    };

    const handleItemClick = (id: string) => {
        onNavigate(id);
        if (onCloseMobile) onCloseMobile();
    };

    return (
        <>
            {mobileOpen && <div className="sidebar-backdrop" onClick={onCloseMobile} />}
            <aside
                id="sidebar"
                ref={drawerRef}
                tabIndex={mobileOpen ? -1 : undefined}
                role={mobileOpen ? 'dialog' : undefined}
                aria-modal={mobileOpen ? true : undefined}
                aria-label={mobileOpen ? 'Navigation menu' : undefined}
                className={mobileOpen ? 'mobile-open' : ''}
            >
                <div className="sidebar-brand">
                    {clubIdentity
                        ? <Crest identity={clubIdentity} clubName={clubName || 'Club'} size={34} className="brand-crest" />
                        : <span className="brand-mark" aria-hidden="true">DA</span>}
                    <span className="brand-name">{clubName || 'Dynasty Academy'}</span>
                    {gameMode && modeLabels[gameMode] && <div className="mode-badge">{modeLabels[gameMode]}</div>}
                </div>
                <nav aria-label="Main" className="sidebar-nav">
                    {NAV_SECTIONS.map(section => {
                        const visibleItems = availableViews
                            ? section.items.filter(item => availableViews.includes(item.id))
                            : section.items;
                        if (visibleItems.length === 0) return null;
                        return (
                            <div key={section.title} className="nav-section">
                                <p className="nav-section-title">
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
                                                    <span className="nav-label">{item.label}</span>
                                                    {item.id === 'inbox' && unreadCount > 0 && (
                                                        <span className="nav-count">
                                                            {unreadCount}<span className="visually-hidden"> unread</span>
                                                        </span>
                                                    )}
                                                </button>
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
                <div className="sidebar-actions">
                    {(onOpenSearch || onOpenGuide) && (
                        <div className="sidebar-action-row" style={{ marginBottom: '6px' }}>
                            {onOpenSearch && (
                                <button
                                    type="button"
                                    className="sidebar-control-button"
                                    onClick={() => { onOpenSearch(); if (onCloseMobile) onCloseMobile(); }}
                                >
                                    Search (Ctrl+K)
                                </button>
                            )}
                            {onOpenGuide && (
                                <button
                                    type="button"
                                    className="sidebar-control-button"
                                    onClick={() => { onOpenGuide(); if (onCloseMobile) onCloseMobile(); }}
                                >
                                    Guide
                                </button>
                            )}
                        </div>
                    )}
                    <div className="sidebar-action-row">
                        <button className="sidebar-control-button" onClick={() => { onReturnHome(); if (onCloseMobile) onCloseMobile(); }}>Home</button>
                        <button className="sidebar-control-button" onClick={() => { onSaveGame(); if (onCloseMobile) onCloseMobile(); }}>Save</button>
                    </div>
                </div>
            </aside>
        </>
    );
};

export default Sidebar;
