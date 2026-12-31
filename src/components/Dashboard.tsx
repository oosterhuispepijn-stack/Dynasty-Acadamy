import React from 'react';
import { getDateForWeekAndDay } from '../logic/dateUtils';
import { formatPlayerRating } from '../logic/playerVisibility';
import Face from './Face';
import { activateProps } from './a11y';
import { AcademyPipeline, ResultsBars } from './Charts';
import BoardPanel from './BoardPanel';
import type { CalendarFixture, Club, Player, ScheduleWeek, World } from '../types/game';

export interface DashboardDayPlan {
    name?: string;
    focus?: string;
    summary?: string;
    [key: string]: unknown;
}

export interface DashboardTask {
    id: string;
    title: string;
    description: string;
    action: string;
    view: string;
    [key: string]: unknown;
}

export interface DashboardNextMatch {
    matchDay: number;
    opponent: string;
    played?: boolean;
    competition?: string | null;
    roundName?: string | null;
    isCup?: boolean;
    isHome?: boolean;
    [key: string]: unknown;
}

export interface DashboardProps {
    club: Club;
    world: World;
    schedule?: ScheduleWeek[];
    playerSchedule?: CalendarFixture[];
    season: number;
    nextMatch?: DashboardNextMatch | null;
    week: number;
    day: number;
    dayPlan?: DashboardDayPlan | null;
    tasks?: DashboardTask[];
    completedTaskIds?: Set<string>;
    advisoryTasks?: boolean;
    recentForm?: string[];
    scoutReportsCount?: number;
    onNavigate: (view: string) => void;
    onPlayerClick?: (player: Player) => void;
}

const Dashboard = ({
    club,
    world,
    schedule,
    playerSchedule,
    season,
    nextMatch,
    week,
    day,
    dayPlan,
    tasks,
    completedTaskIds,
    advisoryTasks,
    recentForm,
    scoutReportsCount,
    onNavigate,
    onPlayerClick
}: DashboardProps) => {
    const prospects = club.academy.slice(0, 3);
    const matchDay = nextMatch ? nextMatch.matchDay : 6;
    const daysToMatch = Math.max(0, matchDay - day);
    const form = recentForm || [];
    const formWins = form.filter(r => r === 'W').length;
    const todaysTasks = tasks || [];
    const doneCount = todaysTasks.filter(task => completedTaskIds?.has(task.id)).length;
    const allDone = todaysTasks.length > 0 && doneCount === todaysTasks.length;

    const matchDate = getDateForWeekAndDay(week, matchDay, season);
    const matchDateStr = matchDate.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric'
    });

    const getKickoffTime = (dayNum: number): string => {
        if (dayNum === 5) return '20:30'; // Friday Night
        if (dayNum === 6) return '15:30'; // Saturday Afternoon
        if (dayNum === 7) return '17:30'; // Sunday Evening
        return '20:15'; // Monday Night
    };
    const kickoffTime = getKickoffTime(matchDay);

    return (
        <div className="dashboard-view">
            <div className="dash-top">
                <div className="hero-card fixture-ticket">
                    <div className="ticket-main">
                        <h3>{nextMatch?.roundName || nextMatch?.competition || 'League Match'} - Matchweek {week}</h3>
                        <h2 className="hero-match-teams">
                            <span>{club.name}</span>
                            <span className="ticket-v">vs</span>
                            <span>{nextMatch ? nextMatch.opponent : 'No Fixture'}</span>
                        </h2>
                        <div className="hero-meta" style={{ display: 'flex', flexWrap: 'wrap', fontSize: '0.875rem', fontWeight: 700, color: 'var(--paper-dim)' }}>
                            <p>{matchDateStr}</p>
                            <p>{kickoffTime} &bull; {nextMatch?.isHome === false ? 'Away' : club.stadium.name}</p>
                        </div>
                        <div className="ticket-actions">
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
                    <div className="ticket-stub">
                        <div className="countdown-box">
                            <span className="countdown-figure">
                                {nextMatch?.played ? 'OK' : daysToMatch === 0 ? 'NOW' : `${daysToMatch}d`}
                            </span>
                            <span className="countdown-label">
                                {nextMatch?.played ? 'Played' : daysToMatch === 0 ? 'TODAY' : 'To kickoff'}
                            </span>
                        </div>
                    </div>
                </div>

                <div className="task-list">
                    <div className="board-head">
                        <h3>{dayPlan?.name || 'Monday'} — {dayPlan?.focus || 'Training Centre'}</h3>
                        <span className="mono" style={{ fontSize: '0.75rem', fontWeight: 600, color: allDone ? 'var(--up)' : 'var(--paper-dim)' }}>
                            {doneCount}/{todaysTasks.length} done
                        </span>
                    </div>
                    <div style={{ height: '6px', background: 'rgba(255,255,255,0.08)', borderRadius: '3px', margin: '8px 0 12px', overflow: 'hidden' }}>
                        <div className="task-progress-fill" style={{
                            transform: `scaleX(${todaysTasks.length ? doneCount / todaysTasks.length : 0})`,
                            background: allDone ? 'var(--up)' : 'var(--accent-color)'
                        }} />
                    </div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', lineHeight: 1.5, margin: '0 0 12px' }}>{dayPlan?.summary}</p>
                    <p style={{ color: allDone ? 'var(--up)' : 'var(--text-secondary)', fontSize: '0.78rem', fontWeight: 700, margin: '0 0 16px' }}>
                        {allDone
                            ? "Today's tasks are complete — you can advance the day."
                            : advisoryTasks
                                ? "Advisory checklist — you can advance the day anytime from the top bar."
                                : "Mandatory: complete today's tasks before you can advance the day."}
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
            </div>

            <div className="stat-strip">
                <div className="stat-cell">
                    <span className="stat-label">Academy Prestige</span>
                    <p className="stat-value">{club.prestige}</p>
                    <span className="stat-sub">Reputation {club.reputation}</span>
                </div>
                <div className="stat-cell">
                    <span className="stat-label">Current Form</span>
                    {form.length > 0 ? (
                        <div className="form-row">
                            {form.map((r, i) => (
                                <span key={i} className={`form-chip form-${r}`}>{r}</span>
                            ))}
                        </div>
                    ) : (
                        <p className="stat-value">—</p>
                    )}
                    <span className="stat-sub">
                        {form.length > 0 ? `${formWins}W from last ${form.length}` : 'No matches played yet'}
                    </span>
                </div>
                <div className="stat-cell">
                    <span className="stat-label">Next Match</span>
                    <p className="stat-value">{nextMatch?.played ? 'Played' : daysToMatch === 0 ? 'Today' : `${daysToMatch}d`}</p>
                    <span className="stat-sub">Current week fixture</span>
                </div>
                <div className="stat-cell">
                    <span className="stat-label">Scout Reports</span>
                    <p className="stat-value">{scoutReportsCount ?? 0}</p>
                    <span className="stat-sub" style={{ color: scoutReportsCount ? 'var(--accent-color)' : undefined }}>
                        {scoutReportsCount ? 'Waiting for review' : 'None active'}
                    </span>
                </div>
            </div>

            <div className="dashboard-lower-grid">
                <div style={{ display: 'grid', gap: '24px' }}>
                    <AcademyPipeline academy={club.academy} onSelectPlayer={onPlayerClick} />
                    <ResultsBars playerSchedule={playerSchedule || []} width={560} />
                </div>

                <div style={{ display: 'grid', gap: '24px' }}>
                    <BoardPanel club={club} world={world} schedule={schedule || []} week={week} season={season} />
                    <div className="progress-container">
                        <div className="board-head">
                            <h3>Player Development</h3>
                            <span className="kicker">Academy</span>
                        </div>
                        {prospects.length > 0 ? prospects.map(p => {
                            const rating = formatPlayerRating(p);
                            return (
                                <div role="button" key={p.id} className="progress-item" style={{ cursor: 'pointer' }} {...activateProps(() => onPlayerClick?.(p))}>
                                    <div className="progress-label">
                                        <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><Face seed={`${p.id}-${p.name}`} age={p.age} size={22} title={p.name} />{p.name}</span>
                                        <span className="mono" style={{ color: 'var(--paper)', fontWeight: 700 }}>{rating.label}</span>
                                    </div>
                                    <div className="progress-bar">
                                        <div className="progress-fill" style={{ width: `${rating.barPct}%` }}></div>
                                    </div>
                                </div>
                            );
                        }) : (
                            <p style={{ color: 'var(--text-secondary)', fontStyle: 'italic' }}>No prospects in academy</p>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
