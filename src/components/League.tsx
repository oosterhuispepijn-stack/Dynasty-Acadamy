import React, { useState } from 'react';
import { applyDeduction } from '../logic/finance';
import { PointsRace } from './Charts';
import type { ScheduleWeek, World } from '../types/game';

interface StandingRow {
    name: string;
    played: number;
    won: number;
    drawn: number;
    lost: number;
    goalsFor: number;
    goalsAgainst: number;
    gf: number;
    ga: number;
    points: number;
}

interface LeagueProps {
    schedule: ScheduleWeek[];
    clubName: string;
    currentWeek?: number;
    leagueName?: string;
    world?: World;
    season?: number;
}

const fallbackTeams = [
    "Dynasty FC",
    "United FC",
    "City United",
    "Town Rovers",
    "Athletic Park",
    "Empire FC",
    "Westside FC",
    "North End",
    "Southside Albion",
    "Eastgate United",
    "Forest Green",
    "Coastal FC",
    "Riverside Ath",
    "Valley Rovers",
    "Summit City",
    "Metro FC",
    "Crown Rovers",
    "Apex United"
];

const League = ({ schedule, clubName, currentWeek, leagueName, world, season }: LeagueProps) => {
    const [selectedWeek, setSelectedWeek] = useState(currentWeek || 1);
    const activeLeagueName = leagueName || schedule[0]?.leagueName || 'League Championship';
    const teams = schedule.length > 0
        ? Array.from(new Set(schedule.flatMap(week => (week.matches || []).flatMap(match => [match.home, match.away]))))
        : fallbackTeams;

    // Calculate standings dynamically
    const standings = teams.reduce<Record<string, StandingRow>>((acc, team) => {
        acc[team] = {
            name: team,
            played: 0,
            won: 0,
            drawn: 0,
            lost: 0,
            goalsFor: 0,
            goalsAgainst: 0,
            gf: 0,
            ga: 0,
            points: 0
        };
        return acc;
    }, {});

    schedule.forEach(w => {
        if (!w.matches) return;
        w.matches.forEach(m => {
            if (m.played) {
                const home = standings[m.home];
                const away = standings[m.away];
                if (!home || !away) return;
                const homeGoals = m.homeGoals ?? 0;
                const awayGoals = m.awayGoals ?? 0;

                home.played += 1;
                away.played += 1;
                home.goalsFor += homeGoals;
                home.goalsAgainst += awayGoals;
                away.goalsFor += awayGoals;
                away.goalsAgainst += homeGoals;
                home.gf += homeGoals;
                home.ga += awayGoals;
                away.gf += awayGoals;
                away.ga += homeGoals;

                if (homeGoals > awayGoals) {
                    home.won += 1;
                    home.points += 3;
                    away.lost += 1;
                } else if (homeGoals < awayGoals) {
                    away.won += 1;
                    away.points += 3;
                    home.lost += 1;
                } else {
                    home.drawn += 1;
                    home.points += 1;
                    away.drawn += 1;
                    away.points += 1;
                }
            }
        });
    });

    const rawStandings = Object.values(standings).sort((a, b) => {
        if (b.points !== a.points) {
            return b.points - a.points;
        }
        const gdA = a.goalsFor - a.goalsAgainst;
        const gdB = b.goalsFor - b.goalsAgainst;
        if (gdB !== gdA) {
            return gdB - gdA;
        }
        return b.goalsFor - a.goalsFor;
    });
    const activeSeason = season || 1;
    const standingsArray = applyDeduction(rawStandings, world || ({} as World), clubName, activeSeason);
    const rawDeduction = world?.pointsDeduction as { season: number; points: number; reason?: string } | null | undefined;
    const deduction = rawDeduction?.season === activeSeason && rawDeduction.points > 0
        ? rawDeduction
        : null;

    const weekData = schedule.find(w => w.week === selectedWeek);

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                <h2>{activeLeagueName}</h2>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <button 
                        className="table-action" 
                        onClick={() => setSelectedWeek(w => Math.max(1, w - 1))}
                        disabled={selectedWeek === 1}
                    >
                        ◀
                    </button>
                    <span style={{ fontWeight: 800, minWidth: '100px', textAlign: 'center' }}>
                        Week {selectedWeek} / 34
                    </span>
                    <button 
                        className="table-action" 
                        onClick={() => setSelectedWeek(w => Math.min(34, w + 1))}
                        disabled={selectedWeek === 34}
                    >
                        ▶
                    </button>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))', gap: '32px' }}>
                {/* Standings Table */}
                <div className="card" style={{ padding: '0px', overflowX: 'auto' }}>
                    <div style={{ padding: '24px 24px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '8px' }}>
                        <h3 style={{ margin: 0, color: 'var(--text-color)', fontSize: '1rem', fontWeight: 800 }}>Standings</h3>
                        {deduction && (
                            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--down)' }}>
                                -{deduction.points} pts ({deduction.reason || 'financial breach'})
                            </span>
                        )}
                    </div>
                    <table style={{ border: 'none', borderRadius: '0' }}>
                        <thead>
                            <tr>
                                <th style={{ width: '60px', textAlign: 'center' }}>Pos</th>
                                <th>Team</th>
                                <th style={{ textAlign: 'center' }}>P</th>
                                <th style={{ textAlign: 'center' }}>W</th>
                                <th style={{ textAlign: 'center' }}>D</th>
                                <th style={{ textAlign: 'center' }}>L</th>
                                <th style={{ textAlign: 'center' }}>GD</th>
                                <th style={{ textAlign: 'center', color: 'var(--accent-color)' }}>Pts</th>
                            </tr>
                        </thead>
                        <tbody>
                            {standingsArray.map((row, index) => {
                                const isUser = row.name === clubName;
                                const gd = row.goalsFor - row.goalsAgainst;
                                return (
                                    <tr 
                                        key={row.name}
                                        style={{ 
                                            background: isUser ? 'rgba(6, 182, 212, 0.08)' : 'transparent',
                                            fontWeight: isUser ? '700' : 'normal'
                                        }}
                                    >
                                        <td style={{ textAlign: 'center', color: isUser ? 'var(--accent-color)' : 'var(--text-secondary)' }}>
                                            {index + 1}
                                        </td>
                                        <td style={{ color: isUser ? 'var(--accent-color)' : 'var(--text-color)' }}>
                                            {row.name}{isUser && <span className="kicker" style={{ marginLeft: '8px', color: 'var(--spot-bright)' }}>You</span>}
                                        </td>
                                        <td style={{ textAlign: 'center' }}>{row.played}</td>
                                        <td style={{ textAlign: 'center' }}>{row.won}</td>
                                        <td style={{ textAlign: 'center' }}>{row.drawn}</td>
                                        <td style={{ textAlign: 'center' }}>{row.lost}</td>
                                        <td style={{ 
                                            textAlign: 'center', 
                                            color: gd > 0 ? 'var(--success-color)' : gd < 0 ? 'var(--danger-color)' : 'var(--text-secondary)' 
                                        }}>
                                            {gd > 0 ? `+${gd}` : gd}
                                        </td>
                                        <td style={{ textAlign: 'center', color: 'var(--accent-color)', fontWeight: '800' }}>
                                            {row.points}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                {/* Fixtures & Results for the selected week */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    <div className="card">
                        <h3>Week {selectedWeek} Fixtures</h3>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '16px' }}>
                            {weekData && weekData.matches ? weekData.matches.map((m, idx) => {
                                const isUserMatch = m.home === clubName || m.away === clubName;
                                return (
                                    <div 
                                        key={idx} 
                                        style={{ 
                                            padding: '16px', 
                                            background: isUserMatch ? 'rgba(6, 182, 212, 0.05)' : 'rgba(255, 255, 255, 0.02)',
                                            border: isUserMatch ? '1px solid rgba(6, 182, 212, 0.3)' : '1px solid rgba(255, 255, 255, 0.05)',
                                            borderRadius: '16px',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: '8px'
                                        }}
                                    >
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.9rem' }}>
                                            <span style={{ 
                                                color: m.home === clubName ? 'var(--accent-color)' : 'var(--text-color)',
                                                fontWeight: m.home === clubName ? '700' : 'normal'
                                            }}>
                                                {m.home}
                                            </span>
                                            <strong style={{ 
                                                fontSize: '1.1rem', 
                                                color: m.played ? 'var(--text-color)' : 'var(--text-secondary)',
                                                letterSpacing: '4px' 
                                            }}>
                                                {m.played ? `${m.homeGoals}-${m.awayGoals}` : 'vs'}
                                            </strong>
                                            <span style={{ 
                                                color: m.away === clubName ? 'var(--accent-color)' : 'var(--text-color)',
                                                fontWeight: m.away === clubName ? '700' : 'normal',
                                                textAlign: 'right'
                                            }}>
                                                {m.away}
                                            </span>
                                        </div>
                                    </div>
                                );
                            }) : (
                                <p style={{ color: 'var(--text-secondary)' }}>No matches scheduled.</p>
                            )}
                        </div>
                    </div>

                    <div className="card" style={{ background: 'rgba(255,255,255,0.01)' }}>
                        <h3>League Info</h3>
                        <p style={{ margin: '0 0 12px', fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                            The {activeLeagueName} consists of 18 clubs playing in a 34-week tournament (double round-robin).
                        </p>
                        <p style={{ margin: '0 0 12px', fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                            The top club at the end of Week 34 is crowned champion. In lower divisions, the top 3 are promoted. In every division except League Two, the bottom 3 are relegated.
                        </p>
                        <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                            Premier Division finishes decide Europe: 1st reaches the Champions League, 2nd-3rd reach the Europa League, and 4th-5th reach the Conference League.
                        </p>
                    </div>
                </div>
            </div>

            <PointsRace schedule={schedule} clubName={clubName} />
        </div>
    );
};

export default League;
