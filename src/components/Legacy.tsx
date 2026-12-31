import React from 'react';
import { legacyScore } from '../logic/legacy';
import { LEAGUE_TIERS, PRESTIGE_MILESTONES } from '../logic/constants';
import { founderObjectiveProgress } from '../logic/objectives';
import type { Club, World } from '../types/game';

interface LegacyRecord {
    name: string;
    value: number;
}

interface LegacyState {
    trophies: Array<{ name: string; season: number }>;
    hallOfFame: Array<{ name: string; position: string; reason: string }>;
    records: {
        topScorer?: LegacyRecord | null;
        mostAppearances?: LegacyRecord | null;
        mostAssists?: LegacyRecord | null;
        mostCleanSheets?: LegacyRecord | null;
    };
    ballonDorWinners: Array<{ name: string; season: number }>;
    bestIntakes: Array<{ season: number; classification: string; names: string[] }>;
    seasonHistory: Array<{ season: number; tier: number; position: number; trophies: unknown[]; managerRep: number }>;
}

interface LegacyProps {
    world: World;
    club: Club;
}

const Legacy = ({ world, club }: LegacyProps) => {
    const legacy = world.legacy as unknown as LegacyState;
    const score = legacyScore(world.legacy as Parameters<typeof legacyScore>[0], club);
    const milestone = [...PRESTIGE_MILESTONES].reverse().find(m => (club.prestige || 0) >= m.at);
    const founderProgress = founderObjectiveProgress(club);
    const founderObjective = world.founderObjective as { completed?: boolean } | null | undefined;

    return (
        <div>
            <h2 style={{ marginBottom: '8px' }}>Legacy & History</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>
                Permanent history across every era of your dynasty. The endgame: build a legacy over 100+ seasons.
            </p>

            <div className="grid-container" style={{ marginBottom: '32px' }}>
                <div className="card"><h3>Legacy Score</h3><p className="stat-value" style={{ color: 'var(--accent-color)' }}>{score.toLocaleString()}</p></div>
                <div className="card"><h3>Manager Reputation</h3><p className="stat-value">{world.managerRep ?? 40}</p><p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>The long-term success measure</p></div>
                <div className="card"><h3>Trophies</h3><p className="stat-value">{legacy.trophies.length}</p></div>
                <div className="card">
                    <h3>Academy Standing</h3>
                    <p className="stat-value">{club.prestige}</p>
                    <p style={{ fontSize: '0.75rem', color: 'var(--accent-color)' }}>{milestone ? milestone.label : 'Unknown academy'}</p>
                </div>
                {club.gameMode === 'founder' && (
                    <div className="card">
                        <h3>Founder Objective</h3>
                        <p className="stat-value" style={{ color: founderObjective?.completed ? 'var(--success-color)' : 'var(--accent-color)' }}>
                            {founderObjective?.completed ? 'Complete' : `${Math.round(founderProgress.percentage * 100)}%`}
                        </p>
                        <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                            Win the Champions League with at least 80% homegrown players in the winning XI.
                        </p>
                    </div>
                )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(340px, 100%), 1fr))', gap: '24px' }}>
                <div className="card">
                    <h3>Trophy Cabinet</h3>
                    {legacy.trophies.length === 0
                        ? <p style={{ color: 'var(--text-secondary)', margin: 0 }}>Empty. For now.</p>
                        : legacy.trophies.map((t, i) => (
                            <div key={i} className="control-row"><span>{t.name}</span><strong>Season {t.season}</strong></div>
                        ))}
                </div>

                <div className="card">
                    <h3>Hall of Fame</h3>
                    {legacy.hallOfFame.length === 0
                        ? <p style={{ color: 'var(--text-secondary)', margin: 0 }}>Legends are made over decades, not weeks.</p>
                        : legacy.hallOfFame.map((entry, i) => (
                            <div key={i} className="control-row">
                                <span>{entry.name} <span className="stat-badge">{entry.position}</span></span>
                                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{entry.reason}</span>
                            </div>
                        ))}
                </div>

                <div className="card">
                    <h3>Club Records</h3>
                    {Object.entries({
                        'All-time top scorer': legacy.records.topScorer,
                        'Most appearances': legacy.records.mostAppearances,
                        'Most assists': legacy.records.mostAssists,
                        'Most clean sheets': legacy.records.mostCleanSheets
                    }).map(([label, record]) => (
                        <div key={label} className="control-row">
                            <span>{label}</span>
                            <strong>{record ? `${record.name} (${record.value})` : '—'}</strong>
                        </div>
                    ))}
                </div>

                <div className="card">
                    <h3>Ballon d'Or Winners</h3>
                    {legacy.ballonDorWinners.length === 0
                        ? <p style={{ color: 'var(--text-secondary)', margin: 0 }}>Produce a 92+ rated superstar and the world will notice.</p>
                        : legacy.ballonDorWinners.map((b, i) => (
                            <div key={i} className="control-row"><span>{b.name}</span><strong>Season {b.season}</strong></div>
                        ))}
                </div>

                <div className="card">
                    <h3>Legendary Intakes</h3>
                    {legacy.bestIntakes.length === 0
                        ? <p style={{ color: 'var(--text-secondary)', margin: 0 }}>Golden generations appear roughly once a decade.</p>
                        : legacy.bestIntakes.map((intake, i) => (
                            <div key={i} style={{ marginBottom: '12px' }}>
                                <strong>Season {intake.season} ({intake.classification})</strong>
                                <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{intake.names.join(', ')}</p>
                            </div>
                        ))}
                </div>

                <div className="card">
                    <h3>Season History</h3>
                    {legacy.seasonHistory.length === 0
                        ? <p style={{ color: 'var(--text-secondary)', margin: 0 }}>Your first season is still being written.</p>
                        : [...legacy.seasonHistory].reverse().map((s, i) => (
                            <div key={i} className="control-row">
                                <span>S{s.season}: {LEAGUE_TIERS[s.tier - 1]?.name}, {s.position}{['st', 'nd', 'rd'][s.position - 1] || 'th'}</span>
                                <strong>{s.trophies.length ? `×${s.trophies.length} trophies` : ''} Rep {s.managerRep}</strong>
                            </div>
                        ))}
                </div>
            </div>
        </div>
    );
};

export default Legacy;
