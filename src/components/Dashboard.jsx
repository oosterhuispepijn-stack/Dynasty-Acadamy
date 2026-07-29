import React from 'react';
import { getDateForWeekAndDay } from '../logic/dateUtils';

const Dashboard = ({ club, nextMatch, week, day, dayPlan, tasks, completedTaskIds, recentForm, scoutReportsCount, onNavigate, onPlayerClick }) => {
    const prospects = club.academy.slice(0, 3);
    const matchDay = nextMatch ? nextMatch.matchDay : 6;
    const daysToMatch = Math.max(0, matchDay - day);
    const form = recentForm || [];
    const formWins = form.filter(r => r === 'W').length;
    const todaysTasks = tasks || [];
    const doneCount = todaysTasks.filter(task => completedTaskIds?.has(task.id)).length;
    const allDone = todaysTasks.length > 0 && doneCount === todaysTasks.length;

    const matchDate = getDateForWeekAndDay(week, matchDay);
    const matchDateStr = matchDate.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric'
    });

    const getKickoffTime = (dayNum) => {
        if (dayNum === 5) return '20:30'; // Friday Night
        if (dayNum === 6) return '15:30'; // Saturday Afternoon
        if (dayNum === 7) return '17:30'; // Sunday Evening
        return '20:15'; // Monday Night
    };
    const kickoffTime = getKickoffTime(matchDay);

    return (
        <div className="dashboard-view">
            <div className="hero-card">
                <h3>League Match - Matchweek {week}</h3>
                <h2 className="hero-match-teams">
                    {club.name} <span style={{ opacity: 0.5, fontSize: '1.5rem', margin: '0 20px' }}>vs</span> {nextMatch ? nextMatch.opponent : 'No Fixture'}
                </h2>
                <div style={{ display: 'flex', gap: '40px', fontSize: '0.875rem', fontWeight: 700 }}>
                    <p>{matchDateStr}</p>
                    <p>{kickoffTime}</p>
                    <p>{club.stadium.name}</p>
                </div>
                <div className="countdown-box">{nextMatch?.played ? 'OK' : daysToMatch === 0 ? 'TODAY' : `${daysToMatch}d`}</div>
                <div style={{ display: 'flex', gap: '16px', marginTop: '32px' }}>
                    <button
                        className="hero-card-button primary"
                        onClick={() => onNavigate('squad')}
                    >
                        Manage Squad
                    </button>
                    <button
                        className="hero-card-button secondary"
                        onClick={() => onNavigate('matchday')}
                    >
                        Go To Matchday
                    </button>
                </div>
            </div>

            <div className="grid-container" style={{ marginBottom: '40px' }}>
                <div className="card">
                    <h3>Academy Prestige</h3>
                    <p className="stat-value">{club.prestige}</p>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Reputation {club.reputation}</p>
                </div>
                <div className="card">
                    <h3>Current Form</h3>
                    <p className="stat-value">{form.length > 0 ? `${formWins}W` : '—'}</p>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                        {form.length > 0 ? `Last ${form.length}: ${form.join('-')}` : 'No matches played yet'}
                    </p>
                </div>
                <div className="card">
                    <h3>Next Match</h3>
                    <p className="stat-value">{nextMatch?.played ? 'Played' : `${daysToMatch} Days`}</p>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Current week fixture</p>
                </div>
                <div className="card">
                    <h3>Scout Reports</h3>
                    <p className="stat-value">{scoutReportsCount ?? 0}</p>
                    <p style={{ fontSize: '0.75rem', color: 'var(--accent-color)' }}>{scoutReportsCount ? 'Waiting for review' : 'None active'}</p>
                </div>
            </div>

            <div className="dashboard-lower-grid">
                <div className="task-list">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '4px' }}>
                        <h3 style={{ fontSize: '1rem', fontWeight: 800, margin: 0 }}>{dayPlan?.name || 'Monday'} - {dayPlan?.focus || 'Training Centre'}</h3>
                        <span style={{ fontSize: '0.75rem', fontWeight: 800, color: allDone ? 'var(--success-color)' : 'var(--accent-color)' }}>
                            {doneCount}/{todaysTasks.length} done
                        </span>
                    </div>
                    {/* Visual Progress Bar */}
                    <div style={{ height: '6px', background: 'rgba(255,255,255,0.08)', borderRadius: '3px', margin: '8px 0 12px', overflow: 'hidden' }}>
                        <div style={{
                            width: `${todaysTasks.length ? (doneCount / todaysTasks.length) * 100 : 0}%`,
                            height: '100%',
                            background: allDone ? 'var(--success-color)' : 'var(--accent-color)',
                            transition: 'width 0.3s ease'
                        }} />
                    </div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', lineHeight: 1.5, margin: '0 0 12px' }}>{dayPlan?.summary}</p>
                    <p style={{ color: allDone ? 'var(--success-color)' : 'var(--text-secondary)', fontSize: '0.78rem', fontWeight: 700, margin: '0 0 20px' }}>
                        {allDone ? "✓ Today's tasks are complete - you can advance the day." : "Mandatory: complete today's tasks before you can advance the day."}
                    </p>
                    {todaysTasks.map(task => {
                        const isDone = completedTaskIds?.has(task.id);
                        return (
                            <div key={task.id} className="task-item" style={{
                                opacity: isDone ? 0.7 : 1,
                                borderLeft: isDone ? '4px solid var(--success-color)' : '4px solid var(--accent-color)',
                                paddingLeft: '12px'
                            }}>
                                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                                    <span style={{ fontSize: '1.1rem' }}>{isDone ? '✅' : '📌'}</span>
                                    <div>
                                        <h4 style={{ margin: 0, fontSize: '0.95rem', textDecoration: isDone ? 'line-through' : 'none' }}>
                                            {task.title}
                                        </h4>
                                        <p style={{ margin: '4px 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{task.description}</p>
                                        <p style={{ margin: 0, fontSize: '0.7rem', color: 'var(--accent-color)', fontWeight: 700, textTransform: 'uppercase' }}>{dayPlan?.focus}</p>
                                    </div>
                                </div>
                                <button
                                    className="stat-badge"
                                    style={{
                                        border: 'none', cursor: 'pointer', padding: '8px 16px',
                                        background: isDone ? 'rgba(16, 185, 129, 0.2)' : 'var(--accent-gradient)',
                                        color: isDone ? 'var(--success-color)' : '#0a0e17',
                                        fontWeight: 800
                                    }}
                                    onClick={() => onNavigate(task.view)}
                                >
                                    {isDone ? '✓ Done' : task.action}
                                </button>
                            </div>
                        );
                    })}
                </div>

                <div className="progress-container">
                    <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: '20px' }}>Player Development Progress</h3>
                    {prospects.length > 0 ? prospects.map(p => (
                        <div key={p.id} className="progress-item" style={{ cursor: 'pointer' }} onClick={() => onPlayerClick?.(p)}>
                            <div className="progress-label">
                                <span>{p.name}</span>
                                <span style={{ color: 'var(--accent-color)', fontWeight: 800 }}>{Math.min(99, Math.floor(p.skill * 1.2))}%</span>
                            </div>
                            <div className="progress-bar">
                                <div className="progress-fill" style={{ width: `${Math.min(99, p.skill * 1.2)}%` }}></div>
                            </div>
                        </div>
                    )) : (
                        <p style={{ color: 'var(--text-secondary)', fontStyle: 'italic' }}>No prospects in academy</p>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
