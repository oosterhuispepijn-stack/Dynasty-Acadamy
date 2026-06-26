import React from 'react';

const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const CalendarSidebar = ({ season, week, day, currentMatch, nextMatch, onNavigate, onAdvanceDay }) => {
    const matchDay = 6;
    const currentMatchPlayed = currentMatch?.played;

    return (
        <section className="calendar-sidebar">
            <div className="calendar-header">
                <div>
                    <p>Season {season}</p>
                    <h3>Week {week}</h3>
                </div>
                <button className="table-action" onClick={onAdvanceDay}>Next Day</button>
            </div>

            <div className="calendar-grid">
                {days.map((label, index) => {
                    const dayNumber = index + 1;
                    const isToday = dayNumber === day;
                    const hasMatch = dayNumber === matchDay;

                    return (
                        <button
                            key={label}
                            className={`calendar-day ${isToday ? 'current' : ''} ${hasMatch ? 'match' : ''}`}
                            onClick={() => hasMatch && onNavigate('matchday')}
                        >
                            <span>{label}</span>
                            <strong>{dayNumber}</strong>
                            {hasMatch && <small>{currentMatchPlayed ? 'Done' : 'Match'}</small>}
                        </button>
                    );
                })}
            </div>

            <div className="calendar-event" onClick={() => onNavigate('matchday')}>
                <p>{currentMatchPlayed ? 'Played This Week' : 'This Week'}</p>
                <strong>{currentMatch ? `vs ${currentMatch.opponent}` : 'No fixture'}</strong>
                <span>{currentMatchPlayed ? currentMatch.result : 'Saturday, 15:00'}</span>
            </div>

            {nextMatch && nextMatch.week !== week && (
                <div className="calendar-event muted">
                    <p>Next Fixture</p>
                    <strong>Week {nextMatch.week}</strong>
                    <span>vs {nextMatch.opponent}</span>
                </div>
            )}
        </section>
    );
};

export default CalendarSidebar;
