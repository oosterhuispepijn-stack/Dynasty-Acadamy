import React, { useState } from 'react';
import { getDateForWeekAndDay } from '../logic/dateUtils';

const Matchday = ({ club, nextMatch, week, day, schedule, onPlayMatch, autoAdvance }) => {
    const [message, setMessage] = useState('');
    const played = schedule.filter(m => m.played).slice(-5).reverse();
    const matchAlreadyPlayed = nextMatch?.played;

    const matchDay = nextMatch ? nextMatch.matchDay : 6;
    const isMatchReady = nextMatch && day >= matchDay;
    const daysToMatch = matchDay - day;

    const dayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    const matchDayName = dayNames[matchDay - 1];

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

    const handlePlay = () => {
        if (!isMatchReady) return;
        const result = onPlayMatch();
        setMessage(result.message);
    };

    return (
        <div>
            <h2>Matchday</h2>
            <div className="hero-card">
                <h3>Matchweek {week} — {matchDateStr} ({kickoffTime})</h3>
                <h2 className="hero-match-teams">{club.name} vs {nextMatch ? nextMatch.opponent : 'Season Complete'}</h2>
                <p style={{ fontWeight: 700 }}>
                    {matchAlreadyPlayed 
                        ? 'This fixture has been played.' 
                        : !isMatchReady 
                        ? `The match is scheduled on ${matchDayName}. Please advance ${daysToMatch} more day(s) to play.` 
                        : autoAdvance 
                        ? 'Auto advance after match is enabled.' 
                        : 'Matchday is here! Play the fixture, then advance when ready.'}
                </p>
                <button
                    style={{ 
                        padding: '12px 24px', 
                        borderRadius: '14px', 
                        border: 'none', 
                        background: '#0a0e17', 
                        color: 'white', 
                        fontWeight: 800, 
                        cursor: (!isMatchReady || matchAlreadyPlayed) ? 'not-allowed' : 'pointer', 
                        opacity: (!isMatchReady || matchAlreadyPlayed) ? 0.55 : 1 
                    }}
                    onClick={handlePlay}
                    disabled={!isMatchReady || matchAlreadyPlayed}
                >
                    {matchAlreadyPlayed 
                        ? 'Match Already Played' 
                        : !isMatchReady 
                        ? `Waiting for ${matchDayName}` 
                        : 'Play Match'}
                </button>
                {message && <p style={{ marginTop: '24px', fontWeight: 900, fontSize: '1.4rem' }}>{message}</p>}
            </div>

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
