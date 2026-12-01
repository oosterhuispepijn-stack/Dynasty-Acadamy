import React from 'react';
import { getDateForWeekAndDay } from '../logic/dateUtils';
import Face from './Face';
import { activateProps } from './a11y';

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
                    <div className="board-head">
                        <h3>{dayPlan?.name || 'Monday'} — {dayPlan?.focus || 'Training Centre'}</h3>
                        <span className="mono" style={{ fontSize: '0.75rem', fontWeight: 600, color: allDone ? 'var(--up)' : 'var(--paper-dim)' }}>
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
                            <div key={task.id} className={`task-item${isDone ? ' is-done' : ''}`}>
                                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', minWidth: 0 }}>
                                    <span className={`task-check${isDone ? ' checked' : ''}`} aria-hidden="true">
                                        {isDone && (
                                            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                                                <path d="M2.5 6.5L5 9L9.5 3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                            </svg>
                                        )}
                                    </span>
                                    <div style={{ minWidth: 0 }}>
                                        <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: isDone ? 'var(--paper-dim)' : 'var(--paper)' }}>
                                            {task.title}
                                        </h4>
                                        <p style={{ margin: '3px 0 0', fontSize: '0.82rem', color: 'var(--paper-dim)', lineHeight: 1.45 }}>{task.description}</p>
                                    </div>
                                </div>
                                <button
                                    className="table-action"
                                    onClick={() => onNavigate(task.view)}
                                    style={isDone ? { background: 'transparent', color: 'var(--up)', borderColor: 'var(--up-wash)' } : undefined}
                                >
                                    {isDone ? 'Done' : task.action}
                                </button>
                            </div>
                        );
                    })}
                </div>

                <div className="progress-container">
                    <div className="board-head">
                        <h3>Player Development</h3>
                        <span className="kicker">Academy</span>
                    </div>
                    {prospects.length > 0 ? prospects.map(p => (
                        <div role="button" key={p.id} className="progress-item" style={{ cursor: 'pointer' }} {...activateProps(() => onPlayerClick?.(p))}>
                            <div className="progress-label">
                                <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><Face seed={`${p.id}-${p.name}`} age={p.age} size={22} title={p.name} />{p.name}</span>
                                <span className="mono" style={{ color: 'var(--paper)', fontWeight: 700 }}>{Math.min(99, Math.floor(p.skill * 1.2))}%</span>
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
