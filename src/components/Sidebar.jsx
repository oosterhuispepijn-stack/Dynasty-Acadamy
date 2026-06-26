import React from 'react';

const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

const SidebarCalendar = ({ week, day, currentMatch, onNavigate }) => {
    const matchDay = 6;
    const opponent = currentMatch ? currentMatch.opponent : 'No fixture';
    const played = currentMatch?.played;

    return (
        <div className="sidebar-calendar">
            <div className="sidebar-calendar-grid">
                {days.map((label, index) => {
                    const dayNumber = index + 1;
                    const isToday = dayNumber === day;
                    const hasMatch = dayNumber === matchDay;

                    return (
                        <div
                            key={index}
                            className={`sidebar-calendar-day ${isToday ? 'current' : ''} ${hasMatch ? 'match' : ''}`}
                            onClick={() => hasMatch && onNavigate('matchday')}
                            title={hasMatch ? `Matchday: ${opponent}` : label}
                        >
                            <span className="day-label">{label}</span>
                            <span className="day-number">{dayNumber}</span>
                        </div>
                    );
                })}
            </div>
            <div 
                className="sidebar-calendar-info" 
                onClick={() => onNavigate('matchday')}
                style={{ cursor: 'pointer' }}
            >
                <span className="info-title">Matchday Schedule</span>
                <span className="info-opponent" title={opponent}>
                    {played ? `FT: ${currentMatch.result}` : `vs ${opponent}`}
                </span>
            </div>
        </div>
    );
};

const Sidebar = ({ week, season, day, balance, activeView, onNavigate, onNextWeek, currentMatch }) => {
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
                                <SidebarCalendar 
                                    week={week}
                                    day={day}
                                    currentMatch={currentMatch}
                                    onNavigate={onNavigate}
                                />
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
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', fontWeight: 700 }}>
                    Season {season}, Week {week}, Day {day}
                </p>
                <button onClick={onNextWeek}>Advance Day</button>
            </div>
        </aside>
    );
};

export default Sidebar;
