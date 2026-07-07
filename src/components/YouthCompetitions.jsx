import React, { useState } from 'react';
import { sortTable } from '../logic/league';
import { splitAcademyByAgeGroup } from '../logic/youth';

const YouthCompetitions = ({ youth, academy, clubName }) => {
    const [activeGroup, setActiveGroup] = useState('u17');
    const groups = splitAcademyByAgeGroup(academy);
    const league = youth?.tables?.[activeGroup];
    const table = league ? sortTable(league.table) : [];

    return (
        <div>
            <h2 style={{ marginBottom: '8px' }}>Youth Competitions</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>
                Each age group plays its own league. A team needs at least 5 registered players or its fixtures are skipped.
            </p>

            <div style={{ display: 'flex', gap: '8px', marginBottom: '24px', flexWrap: 'wrap' }}>
                {Object.entries(youth?.tables || {}).map(([id, comp]) => (
                    <button
                        key={id}
                        className="table-action"
                        style={activeGroup === id ? { background: 'var(--accent-color)', color: '#0a0e17', fontWeight: 800 } : undefined}
                        onClick={() => setActiveGroup(id)}
                    >
                        {comp.name} ({(groups[id.toUpperCase()] || []).length} players)
                    </button>
                ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '32px' }}>
                <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                    <div style={{ padding: '24px 24px 12px' }}><h3 style={{ margin: 0 }}>{league?.name || 'League'} Standings</h3></div>
                    <table style={{ border: 'none' }}>
                        <thead>
                            <tr><th>Pos</th><th>Team</th><th style={{ textAlign: 'center' }}>P</th><th style={{ textAlign: 'center' }}>GD</th><th style={{ textAlign: 'center' }}>Pts</th></tr>
                        </thead>
                        <tbody>
                            {table.map((row, i) => {
                                const isUser = row.name === league.playerTeam;
                                return (
                                    <tr key={row.name} style={{ background: isUser ? 'rgba(6,182,212,0.08)' : 'transparent', fontWeight: isUser ? 700 : 400 }}>
                                        <td>{i + 1}</td>
                                        <td style={{ color: isUser ? 'var(--accent-color)' : undefined }}>{row.name}</td>
                                        <td style={{ textAlign: 'center' }}>{row.played}</td>
                                        <td style={{ textAlign: 'center' }}>{row.gf - row.ga}</td>
                                        <td style={{ textAlign: 'center', fontWeight: 800 }}>{row.points}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    <div className="card">
                        <h3>Youth Cups</h3>
                        {(youth?.cups || []).map(cup => (
                            <div key={cup.id} className="control-row">
                                <span>{cup.name} <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>(week {cup.week})</span></span>
                                <strong style={{ color: cup.won ? 'var(--success-color)' : 'var(--text-secondary)' }}>
                                    {!cup.played ? 'Upcoming' : cup.won ? '🏆 WON' : `Out (R${cup.roundsWon + 1})`}
                                </strong>
                            </div>
                        ))}
                    </div>

                    <div className="card">
                        <h3>Squad Development Ratings</h3>
                        {(groups[activeGroup.toUpperCase()] || []).slice(0, 8).map(p => (
                            <div key={p.id} className="control-row">
                                <span>{p.name} <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>({p.youthStats?.matches || 0} matches, {p.youthStats?.goals || 0} goals)</span></span>
                                <strong>
                                    {p.youthStats?.avgRating ? `${p.youthStats.avgRating} avg` : '—'}
                                    <span style={{ marginLeft: '8px', fontSize: '0.7rem', color: 'var(--accent-color)' }}>T:{p.development?.tacticalGrade || '-'} M:{p.development?.mentalGrade || '-'}</span>
                                </strong>
                            </div>
                        ))}
                        {(groups[activeGroup.toUpperCase()] || []).length === 0 && (
                            <p style={{ color: 'var(--text-secondary)', margin: 0 }}>No players in this age group.</p>
                        )}
                    </div>

                    {youth?.awards && (
                        <div className="card">
                            <h3>Last Season's Awards</h3>
                            {Object.entries(youth.awards).map(([award, name]) => name && (
                                <div key={award} className="control-row"><span>{award}</span><strong>{name}</strong></div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default YouthCompetitions;
