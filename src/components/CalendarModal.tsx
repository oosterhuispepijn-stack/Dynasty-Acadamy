import React, { useEffect, useState } from 'react';
import { useDialog } from './a11y';
import { getDateForWeekAndDay } from '../logic/dateUtils';
import { WEEKLY_FOCUS, TRANSFER_WINDOWS, gameDayFromDate, focusForDay, type WeeklyFocusEntry } from '../logic/constants';
import { RETAIN_DEADLINE_WEEK } from '../logic/rules';
import type { CalendarFixture, ScheduleWeek } from '../types/game';

const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
];

// Months of the season: Aug (7), Sept (8), Oct (9), Nov (10), Dec (11), Jan (0), Feb (1), Mar (2), Apr (3), May (4), June (5)
const seasonMonths = [7, 8, 9, 10, 11, 0, 1, 2, 3, 4, 5];

interface CalendarMatchData {
    week: number;
    label: string;
    match: {
        home: string;
        away: string;
        played: boolean;
        homeGoals?: number | null;
        awayGoals?: number | null;
    };
}

export interface CalendarDeadline {
    week: number;
    day: number;
    label: string;
    kind: 'window' | 'deadline' | 'upgrade' | 'scouting';
}

type CalendarCell =
    | { type: 'empty'; id: string }
    | {
        type: 'day';
        dayNum: number;
        date: Date;
        isToday: boolean;
        matchData: CalendarMatchData | null;
        deadlines: CalendarDeadline[];
        dayFocus: WeeklyFocusEntry;
    };

export interface CalendarModalProps {
    show: boolean;
    onClose: () => void;
    schedule: ScheduleWeek[];
    fixtures?: CalendarFixture[];
    deadlines?: CalendarDeadline[];
    clubName: string;
    clubId?: string;
    currentWeek: number;
    currentDay: number;
    season?: number;
}

const DEADLINE_COLORS: Record<CalendarDeadline['kind'], { bg: string; color: string; border: string }> = {
    window: { bg: 'rgba(79, 209, 123, 0.14)', color: '#6ee093', border: 'rgba(79, 209, 123, 0.35)' },
    deadline: { bg: 'rgba(245, 158, 11, 0.14)', color: '#fbbf24', border: 'rgba(245, 158, 11, 0.35)' },
    upgrade: { bg: 'rgba(56, 189, 248, 0.14)', color: '#7dd3fc', border: 'rgba(56, 189, 248, 0.35)' },
    scouting: { bg: 'rgba(167, 139, 250, 0.14)', color: '#c4b5fd', border: 'rgba(167, 139, 250, 0.35)' }
};

const CalendarModal = ({ show, onClose, schedule, fixtures, deadlines = [], clubName, clubId, currentWeek, currentDay, season = 1 }: CalendarModalProps) => {
    const baseYear = 2026 + Math.max(0, Math.floor(season) - 1);
    const currentDate = getDateForWeekAndDay(currentWeek, currentDay, season);

    // Default to the current month in the game
    const [selectedMonthIdx, setSelectedMonthIdx] = useState(currentDate.getMonth());
    const dialogRef = useDialog(onClose, show);

    // The modal stays mounted, so jump back to the current game month on every open.
    const currentMonth = currentDate.getMonth();
    useEffect(() => {
        if (show) setSelectedMonthIdx(currentMonth);
    }, [show, currentMonth]);

    if (!show) return null;

    const year = selectedMonthIdx >= 7 ? baseYear : baseYear + 1;

    // Calendar math
    const firstDay = new Date(year, selectedMonthIdx, 1).getDay(); // 0 is Sun, 1 is Mon...
    const startDayOffset = firstDay === 0 ? 6 : firstDay - 1; // 0 is Mon, 6 is Sun
    const daysInMonth = new Date(year, selectedMonthIdx + 1, 0).getDate();

    // Helper to change month
    const handlePrevMonth = () => {
        const currentIndex = seasonMonths.indexOf(selectedMonthIdx);
        if (currentIndex > 0) {
            setSelectedMonthIdx(seasonMonths[currentIndex - 1]);
        }
    };

    const handleNextMonth = () => {
        const currentIndex = seasonMonths.indexOf(selectedMonthIdx);
        if (currentIndex < seasonMonths.length - 1) {
            setSelectedMonthIdx(seasonMonths[currentIndex + 1]);
        }
    };

    // Find if the player has a match on a specific date
    const getMatchForDate = (date: Date): CalendarMatchData | null => {
        if (Array.isArray(fixtures) && fixtures.length > 0) {
            for (const f of fixtures) {
                const matchDate = getDateForWeekAndDay(f.week, f.day, season);
                if (
                    matchDate.getFullYear() === date.getFullYear() &&
                    matchDate.getMonth() === date.getMonth() &&
                    matchDate.getDate() === date.getDate()
                ) {
                    return {
                        week: f.week,
                        label: f.competition === 'league' ? `W${f.week} Match` : (f.name || f.competition),
                        match: {
                            home: f.home ? clubName : f.opponent,
                            away: f.home ? f.opponent : clubName,
                            played: f.played,
                            homeGoals: f.homeGoals,
                            awayGoals: f.awayGoals
                        }
                    };
                }
            }
            return null;
        }
        for (const w of schedule) {
            if (!w.matches) continue;
            const playerMatch = w.matches.find(m =>
                (clubId && (m.homeId === clubId || m.awayId === clubId)) ||
                m.home === clubName || m.away === clubName
            );
            if (playerMatch) {
                const matchDate = getDateForWeekAndDay(w.week, playerMatch.matchDay, season);
                if (
                    matchDate.getFullYear() === date.getFullYear() &&
                    matchDate.getMonth() === date.getMonth() &&
                    matchDate.getDate() === date.getDate()
                ) {
                    return {
                        week: w.week,
                        label: `W${w.week} Match`,
                        match: playerMatch
                    };
                }
            }
        }
        return null;
    };

    // Generate days grid
    const calendarDays: CalendarCell[] = [];
    // Offsets
    for (let i = 0; i < startDayOffset; i++) {
        calendarDays.push({ type: 'empty', id: `empty-${i}` });
    }
    const allDeadlines: CalendarDeadline[] = [
        ...TRANSFER_WINDOWS.flatMap(w => [
            { week: w.from, day: 1, label: `${w.name.replace(' Window', '')} opens`, kind: 'window' as const },
            { week: w.to, day: 7, label: `${w.name.replace(' Window', '')} closes`, kind: 'window' as const }
        ]),
        { week: RETAIN_DEADLINE_WEEK, day: 5, label: 'Retain deadline', kind: 'deadline' as const },
        ...deadlines
    ];

    const getDeadlinesForDate = (date: Date): CalendarDeadline[] =>
        allDeadlines.filter(dl => {
            const d = getDateForWeekAndDay(dl.week, dl.day, season);
            return d.getFullYear() === date.getFullYear()
                && d.getMonth() === date.getMonth()
                && d.getDate() === date.getDate();
        });

    // Days
    for (let day = 1; day <= daysInMonth; day++) {
        const thisDate = new Date(year, selectedMonthIdx, day);
        const matchData = getMatchForDate(thisDate);
        const isToday =
            currentDate.getFullYear() === thisDate.getFullYear() &&
            currentDate.getMonth() === thisDate.getMonth() &&
            currentDate.getDate() === thisDate.getDate();

        calendarDays.push({
            type: 'day',
            dayNum: day,
            date: thisDate,
            isToday,
            matchData,
            deadlines: getDeadlinesForDate(thisDate),
            dayFocus: focusForDay(gameDayFromDate(thisDate))
        });
    }

    return (
        <div className="calendar-modal-backdrop" onClick={onClose}>
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="calendar-modal-title"
                tabIndex={-1}
                className="calendar-modal-content"
                onClick={e => e.stopPropagation()}
            >
                <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                        <button
                            className="table-action"
                            onClick={handlePrevMonth}
                            aria-label="Previous month"
                            disabled={seasonMonths.indexOf(selectedMonthIdx) === 0}
                        >
                            ◀
                        </button>
                        <h2 id="calendar-modal-title" style={{ margin: 0, fontSize: '1.75rem' }}>
                            {monthNames[selectedMonthIdx]} {year}
                        </h2>
                        <button
                            className="table-action"
                            onClick={handleNextMonth}
                            aria-label="Next month"
                            disabled={seasonMonths.indexOf(selectedMonthIdx) === seasonMonths.length - 1}
                        >
                            ▶
                        </button>
                    </div>
                    <button
                        onClick={onClose}
                        aria-label="Close calendar"
                        className="round-close-button"
                        style={{
                            width: '40px',
                            height: '40px',
                            fontSize: '1.2rem'
                        }}
                    >
                        &times;
                    </button>
                </header>

                {/* Weekly gameplay loop legend */}
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(7, 1fr)',
                    gap: '8px',
                    marginBottom: '20px'
                }}>
                    {WEEKLY_FOCUS.map(entry => (
                        <div
                            key={entry.day}
                            title={entry.focus}
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '8px 4px',
                                borderRadius: '12px',
                                background: 'rgba(255,255,255,0.02)',
                                border: '1px solid rgba(255,255,255,0.05)'
                            }}
                        >
                            <span style={{ fontSize: '1.1rem' }}>{entry.icon}</span>
                            <span style={{ fontSize: '0.62rem', fontWeight: 800, color: 'var(--text-secondary)', textAlign: 'center', lineHeight: 1.2 }}>
                                {entry.focus}
                            </span>
                        </div>
                    ))}
                </div>

                {/* Days header */}
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(7, 1fr)',
                    textAlign: 'center',
                    fontWeight: 700,
                    fontSize: '0.8rem',
                    color: 'var(--text-secondary)',
                    textTransform: 'uppercase',
                    letterSpacing: '1px',
                    marginBottom: '12px'
                }}>
                    <span>Mon</span>
                    <span>Tue</span>
                    <span>Wed</span>
                    <span>Thu</span>
                    <span>Fri</span>
                    <span>Sat</span>
                    <span>Sun</span>
                </div>

                {/* Calendar Grid */}
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(7, 1fr)',
                    gap: '8px',
                    minHeight: '400px'
                }}>
                    {calendarDays.map((cell, idx) => {
                        if (cell.type === 'empty') {
                            return <div key={cell.id} style={{ background: 'rgba(255,255,255,0.01)', borderRadius: '12px' }}></div>;
                        }

                        const { dayNum, isToday, matchData, deadlines: dayDeadlines, dayFocus } = cell;
                        const hasMatch = Boolean(matchData);
                        const matchPlayed = Boolean(matchData && matchData.match.played);

                        let cardBackground = 'rgba(255, 255, 255, 0.02)';
                        let cardBorder = '1px solid rgba(255, 255, 255, 0.05)';

                        if (isToday) {
                            cardBorder = '2px solid var(--accent-color)';
                            cardBackground = 'rgba(6, 182, 212, 0.05)';
                        } else if (hasMatch) {
                            cardBackground = 'rgba(6, 182, 212, 0.03)';
                            cardBorder = '1px solid rgba(6, 182, 212, 0.2)';
                        }

                        // Determine matchday name
                        const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
                        const dayName = dayNames[cell.date.getDay()];

                        return (
                            <div
                                key={idx}
                                style={{
                                    background: cardBackground,
                                    border: cardBorder,
                                    borderRadius: '16px',
                                    padding: '12px',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    justifyContent: 'space-between',
                                    position: 'relative',
                                    boxShadow: isToday ? '0 0 15px rgba(6, 182, 212, 0.2)' : 'none'
                                }}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span style={{
                                        fontWeight: 800,
                                        fontSize: '1rem',
                                        color: isToday ? 'var(--accent-color)' : 'var(--text-color)'
                                    }}>
                                        {dayNum}
                                    </span>
                                    {isToday && (
                                        <span style={{
                                            background: 'var(--accent-color)',
                                            color: '#0a0e17',
                                            fontSize: '0.6rem',
                                            fontWeight: 900,
                                            padding: '2px 6px',
                                            borderRadius: '6px',
                                            textTransform: 'uppercase'
                                        }}>
                                            Today
                                        </span>
                                    )}
                                </div>

                                <div
                                    title={dayFocus.focus}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '4px',
                                        fontSize: '0.68rem',
                                        color: 'var(--text-secondary)',
                                        fontWeight: 700,
                                        marginTop: '6px',
                                        whiteSpace: 'nowrap',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis'
                                    }}
                                >
                                    <span>{dayFocus.icon}</span>
                                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{dayFocus.focus}</span>
                                </div>

                                {matchData && (
                                    <div style={{ marginTop: '10px' }}>
                                        <div style={{
                                            fontSize: '0.75rem',
                                            color: 'var(--accent-color)',
                                            fontWeight: 800,
                                            marginBottom: '2px'
                                        }}>
                                            W{matchData.week} {matchData.label && matchData.label !== `W${matchData.week} Match` ? matchData.label : 'Match'}
                                        </div>
                                        <div style={{
                                            fontSize: '0.8rem',
                                            fontWeight: 700,
                                            whiteSpace: 'nowrap',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis'
                                        }} title={`${matchData.match.home} vs ${matchData.match.away}`}>
                                            {matchData.match.home === clubName ? `vs ${matchData.match.away}` : `@ ${matchData.match.home}`}
                                        </div>
                                        <div style={{
                                            fontSize: '0.75rem',
                                            fontWeight: 800,
                                            marginTop: '4px',
                                            color: matchPlayed ? 'var(--success-color)' : 'var(--text-secondary)'
                                        }}>
                                            {matchPlayed ? `FT: ${matchData.match.homeGoals}-${matchData.match.awayGoals}` : `${dayName}`}
                                        </div>
                                    </div>
                                )}
                                {dayDeadlines.length > 0 && (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', marginTop: '6px' }}>
                                        {dayDeadlines.map((dl, dlIdx) => {
                                            const tone = DEADLINE_COLORS[dl.kind];
                                            return (
                                                <span
                                                    key={dlIdx}
                                                    title={dl.label}
                                                    style={{
                                                        fontSize: '0.62rem',
                                                        fontWeight: 700,
                                                        padding: '2px 5px',
                                                        borderRadius: '5px',
                                                        background: tone.bg,
                                                        color: tone.color,
                                                        border: `1px solid ${tone.border}`,
                                                        whiteSpace: 'nowrap',
                                                        overflow: 'hidden',
                                                        textOverflow: 'ellipsis'
                                                    }}
                                                >
                                                    {dl.label}
                                                </span>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>

                <footer style={{ marginTop: '24px', display: 'flex', gap: '24px', flexWrap: 'wrap', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div style={{ width: '12px', height: '12px', borderRadius: '4px', border: '2px solid var(--accent-color)', background: 'rgba(6, 182, 212, 0.05)' }}></div>
                        <span>Current Date (Today)</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div style={{ width: '12px', height: '12px', borderRadius: '4px', border: '1px solid rgba(6, 182, 212, 0.2)', background: 'rgba(6, 182, 212, 0.03)' }}></div>
                        <span>League Matchday</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div style={{ width: '12px', height: '12px', borderRadius: '4px', border: '1px solid rgba(79, 209, 123, 0.35)', background: 'rgba(79, 209, 123, 0.14)' }}></div>
                        <span>Windows &amp; Club Deadlines</span>
                    </div>
                </footer>
            </div>
        </div>
    );
};

export default CalendarModal;
