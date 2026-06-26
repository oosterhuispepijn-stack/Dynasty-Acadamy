import React, { useState } from 'react';

const Matchday = ({ club, nextMatch, week, schedule, onPlayMatch, autoAdvance }) => {
    const [message, setMessage] = useState('');
    const played = schedule.filter(m => m.played).slice(-5).reverse();
    const matchAlreadyPlayed = nextMatch?.played;

    const handlePlay = () => {
        const result = onPlayMatch();
        setMessage(result.message);
    };

    return (
        <div>
            <h2>Matchday</h2>
            <div className="hero-card">
                <h3>Week {week}</h3>
                <h2 className="hero-match-teams">{club.name} vs {nextMatch ? nextMatch.opponent : 'Season Complete'}</h2>
                <p style={{ fontWeight: 700 }}>{autoAdvance ? 'Auto advance after match is enabled.' : 'Play the fixture, then advance when ready.'}</p>
                <button
                    style={{ padding: '12px 24px', borderRadius: '14px', border: 'none', background: '#0a0e17', color: 'white', fontWeight: 800, cursor: matchAlreadyPlayed ? 'not-allowed' : 'pointer', opacity: matchAlreadyPlayed ? 0.55 : 1 }}
                    onClick={handlePlay}
                    disabled={!nextMatch || matchAlreadyPlayed}
                >
                    {matchAlreadyPlayed ? 'Match Already Played' : 'Play Match'}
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
