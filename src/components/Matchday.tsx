import React, { useState } from 'react';
import Icon, { MatchEvent } from './Icon';
import { getDateForWeekAndDay } from '../logic/dateUtils';
import Face from './Face';
import type { Club } from '../types/game';

interface MatchFixtureSummary {
    week?: number;
    home?: string;
    away?: string;
    opponent?: string;
    played?: boolean;
    matchDay?: number;
    roundName?: string;
    result?: string;
}

interface MatchReportEvent {
    minute: number;
    type: string;
    team: string;
    text: string;
}

interface MatchReport {
    homeName: string;
    awayName: string;
    homeGoals: number;
    awayGoals: number;
    events: MatchReportEvent[];
    stats: {
        possession: [number, number];
        shots: [number, number];
        onTarget: [number, number];
        xG: [number, number];
    };
    momentum: number[];
    bestPlayer?: {
        id: number | string;
        name: string;
        age: number;
        rating: number;
    } | null;
}

interface MatchdayProps {
    club: Club;
    nextMatch?: MatchFixtureSummary | null;
    week: number;
    day: number;
    schedule: MatchFixtureSummary[];
    onPlayMatch: () => { message?: string } | undefined;
    autoAdvance?: boolean;
    lastReport?: MatchReport | null;
}

const StatBar = ({ label, home, away, suffix = '' }: { label: string; home: number; away: number; suffix?: string }) => {
    const total = home + away || 1;
    return (
        <div style={{ marginBottom: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: '6px' }}>
                <strong>{home}{suffix}</strong>
                <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
                <strong>{away}{suffix}</strong>
            </div>
            <div style={{ display: 'flex', height: '6px', borderRadius: '3px', overflow: 'hidden', background: 'rgba(255,255,255,0.05)' }}>
                <div style={{ width: `${(home / total) * 100}%`, background: 'var(--accent-color)' }}></div>
                <div style={{ width: `${(away / total) * 100}%`, background: 'var(--text-secondary)' }}></div>
            </div>
        </div>
    );
};

const Matchday = ({ club, nextMatch, week, day, schedule, onPlayMatch, autoAdvance, lastReport }: MatchdayProps) => {
    const [message, setMessage] = useState('');
    const played = schedule.filter(m => m.played).slice(-5).reverse();
    const matchAlreadyPlayed = nextMatch?.played;

    const matchDay = nextMatch?.matchDay ?? 6;
    const isMatchReady = Boolean(nextMatch) && day >= matchDay;
    const daysToMatch = matchDay - day;

    const dayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    const matchDayName = dayNames[matchDay - 1];
    const matchDate = getDateForWeekAndDay(week, matchDay);
    const matchDateStr = matchDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

    const handlePlay = () => {
        if (!isMatchReady) return;
        const result = onPlayMatch();
        setMessage(result?.message || '');
    };

    const report = lastReport;

    return (
        <div>
            <h2>Matchday</h2>
            <div className="hero-card">
                <h3>Matchweek {week} — {matchDateStr}</h3>
                <h2 className="hero-match-teams">
                    {nextMatch ? `${nextMatch.home || club.name} vs ${nextMatch.away || nextMatch.opponent}` : `${club.name} vs Season Complete`}
                </h2>
                {nextMatch?.roundName && (
                    <p style={{ fontWeight: 800, color: 'var(--accent-color)', marginTop: '-8px' }}>{nextMatch.roundName}</p>
                )}
                <p style={{ fontWeight: 700 }}>
                    {matchAlreadyPlayed
                        ? 'This fixture has been played.'
                        : !isMatchReady
                        ? `The match is scheduled on ${matchDayName}. Please advance ${daysToMatch} more day(s) to play.`
                        : `Formation ${club.tactics?.formation || '4-3-3'} • ${autoAdvance ? 'Auto advance is on.' : 'Set your tactics, then play.'}`}
                </p>
                <button
                    style={{
                        padding: '12px 24px', borderRadius: '14px', border: 'none', background: '#0a0e17',
                        color: 'white', fontWeight: 800,
                        cursor: (!isMatchReady || matchAlreadyPlayed) ? 'not-allowed' : 'pointer',
                        opacity: (!isMatchReady || matchAlreadyPlayed) ? 0.55 : 1
                    }}
                    onClick={handlePlay}
                    disabled={!isMatchReady || matchAlreadyPlayed}
                >
                    {matchAlreadyPlayed ? 'Match Already Played' : !isMatchReady ? `Waiting for ${matchDayName}` : 'Play Match'}
                </button>
                {message && <p style={{ marginTop: '24px', fontWeight: 900, fontSize: '1.4rem' }}>{message}</p>}
            </div>

            {report && (
                <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: '24px', marginBottom: '24px' }}>
                    <div className="card">
                        <h3 style={{ marginBottom: '4px' }}>{report.homeName} {report.homeGoals} - {report.awayGoals} {report.awayName}</h3>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: '16px' }}>Match events</p>
                        <div style={{ maxHeight: '340px', overflowY: 'auto' }}>
                            {report.events.length === 0 && <p style={{ color: 'var(--text-secondary)' }}>A quiet match - no major events.</p>}
                            {report.events.map((event, i) => (
                                <div key={i} style={{ display: 'flex', gap: '12px', marginBottom: '10px', fontSize: '0.85rem' }}>
                                    <span style={{ minWidth: '38px', fontWeight: 800, color: 'var(--text-secondary)' }}>{event.minute}'</span>
                                    <span><MatchEvent type={event.type} /></span>
                                    <span style={{ color: event.team === 'home' ? 'var(--accent-color)' : 'var(--text-color)' }}>{event.text}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="card">
                        <h3 style={{ marginBottom: '16px' }}>Match Statistics</h3>
                        <StatBar label="Possession" home={report.stats.possession[0]} away={report.stats.possession[1]} suffix="%" />
                        <StatBar label="Shots" home={report.stats.shots[0]} away={report.stats.shots[1]} />
                        <StatBar label="On target" home={report.stats.onTarget[0]} away={report.stats.onTarget[1]} />
                        <StatBar label="Expected goals (xG)" home={report.stats.xG[0]} away={report.stats.xG[1]} />

                        <h3 style={{ margin: '24px 0 12px' }}>Momentum</h3>
                        <div style={{ display: 'flex', gap: '4px', alignItems: 'center', height: '60px' }}>
                            {report.momentum.map((seg, i) => (
                                <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', height: '100%' }} title={`${i * 15}-${(i + 1) * 15} min`}>
                                    <div style={{
                                        height: `${Math.abs(seg) * 45 + 5}%`,
                                        background: seg >= 0 ? 'var(--accent-color)' : 'var(--danger-color, #ef4444)',
                                        borderRadius: '3px',
                                        alignSelf: 'stretch',
                                        marginTop: seg >= 0 ? 'auto' : undefined,
                                        marginBottom: seg < 0 ? 'auto' : undefined
                                    }}></div>
                                </div>
                            ))}
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                            <span>KO</span><span>HT</span><span>FT</span>
                        </div>

                        {report.bestPlayer && (
                            <p style={{ marginTop: '20px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'center' }}><Icon name="star" size={15} style={{ color: 'var(--tier-good)' }} /> Man of the match: <Face seed={`${report.bestPlayer.id}-${report.bestPlayer.name}`} age={report.bestPlayer.age} size={24} title={report.bestPlayer.name} /> {report.bestPlayer.name} ({report.bestPlayer.rating})</p>
                        )}
                    </div>
                </div>
            )}

            <div className="card">
                <h3>Recent Results</h3>
                {played.length === 0 ? (
                    <p style={{ color: 'var(--text-secondary)' }}>No fixtures played yet.</p>
                ) : (
                    played.map(match => (
                        <div key={match.week} className="control-row">
                            <span>Week {match.week} vs {match.opponent}</span>
                            <strong>{match.result}</strong>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
};

export default Matchday;
