import React, { useState } from 'react';
import { legacyScore } from '../logic/legacy';
import { DNA_TYPES, PRESTIGE_MILESTONES, activeDnaTypes, getLeagueTier, money, ownLookup } from '../logic/constants';
import { COACHING_STYLES, LICENCES } from '../logic/manager';
import { founderObjectiveProgress } from '../logic/objectives';
import { displayPositionForAge } from '../logic/player';
import { LegacyTimeline } from './Charts';
import { activateProps } from './a11y';
import type { Club, Player, World } from '../types/game';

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
    onPlayerClick?: (player: Player) => void;
}

type LegacyTab = 'overview' | 'museum' | 'career';

const Legacy = ({ world, club, onPlayerClick }: LegacyProps) => {
    const [tab, setTab] = useState<LegacyTab>('overview');
    const legacy = world.legacy as unknown as LegacyState;
    const score = legacyScore(world.legacy as Parameters<typeof legacyScore>[0], club);
    const milestone = [...PRESTIGE_MILESTONES].reverse().find(m => (club.prestige || 0) >= m.at);
    const founderProgress = founderObjectiveProgress(club);
    const founderObjective = world.founderObjective as { completed?: boolean } | null | undefined;
    const activeStrands = activeDnaTypes(club.dna, club.academyLevel || 1);
    const dnaMap = DNA_TYPES as Record<string, { name: string; description: string }>;

    const allPlayers = [...club.squad, ...club.academy];
    const milestoneWatch = allPlayers
        .map(p => {
            const apps = (p.careerStats?.appearances ?? 0) + (p.stats?.appearances ?? 0);
            const goals = (p.careerStats?.goals ?? 0) + (p.stats?.goals ?? 0);
            const tags: string[] = [];
            if (apps >= 100) tags.push(`${apps} apps (Centurion)`);
            else if (apps >= 50) tags.push(`${apps} apps`);
            if (goals >= 25) tags.push(`${goals} goals`);
            if (p.homegrown && club.squad.some(s => s.id === p.id)) tags.push('Homegrown graduate');
            if (p.skill >= 85 && p.age >= 17) tags.push(`${p.skill} OVR star`);
            return { player: p, apps, goals, tags };
        })
        .filter(item => item.tags.length > 0)
        .sort((a, b) => b.apps - a.apps || b.goals - a.goals)
        .slice(0, 8);

    const clauses = world.sellOnClauses || [];
    const manager = club.manager;
    const peakRep = Math.max(world.managerRep ?? 40, ...legacy.seasonHistory.map(s => s.managerRep ?? 0));
    const leagueTitles = legacy.seasonHistory.filter(s => s.position === 1).length;
    const promotions = legacy.seasonHistory.reduce((count, s, idx, arr) => {
        if (idx === 0) return count;
        return s.tier < arr[idx - 1].tier ? count + 1 : count;
    }, 0);

    return (
        <div>
            <h2 style={{ marginBottom: '8px' }}>Legacy & History</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '20px' }}>
                Permanent history across every era of your dynasty. The endgame: build a legacy over 100+ seasons.
            </p>

            <div className="tab-row" role="tablist" aria-label="Legacy sections" style={{ marginBottom: '24px' }}>
                {([
                    { id: 'overview', label: 'Overview' },
                    { id: 'museum', label: 'Club Museum' },
                    { id: 'career', label: 'Manager Career' }
                ] as const).map(item => (
                    <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={tab === item.id}
                        className={`tab-button${tab === item.id ? ' active' : ''}`}
                        onClick={() => setTab(item.id)}
                    >
                        {item.label}
                    </button>
                ))}
            </div>

            {tab === 'overview' && (
                <section role="tabpanel" aria-label="Overview">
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
                                        <span>S{s.season}: {getLeagueTier(s.tier).name}, {s.position}{['st', 'nd', 'rd'][s.position - 1] || 'th'}</span>
                                        <strong>{s.trophies.length ? `×${s.trophies.length} trophies` : ''} Rep {s.managerRep}</strong>
                                    </div>
                                ))}
                        </div>
                    </div>
                </section>
            )}

            {tab === 'museum' && (
                <section role="tabpanel" aria-label="Club Museum">
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(340px, 100%), 1fr))', gap: '24px' }}>
                        <div className="card">
                            <h3>Prestige Milestones</h3>
                            {PRESTIGE_MILESTONES.map(m => {
                                const unlocked = (club.prestige || 0) >= m.at;
                                return (
                                    <div key={m.at} className="control-row">
                                        <div>
                                            <strong style={{ color: unlocked ? 'var(--success-color)' : 'var(--text-color)' }}>{m.label}</strong>
                                            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{m.effect}</div>
                                        </div>
                                        <span className={`stat-badge${unlocked ? ' status-up' : ''}`}>{unlocked ? 'Unlocked' : `${m.at} prestige`}</span>
                                    </div>
                                );
                            })}
                        </div>

                        <div className="card">
                            <h3>Academy DNA Identity</h3>
                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.82rem', marginTop: 0 }}>
                                Active strands unlocked at Academy Level {club.academyLevel || 1}:
                            </p>
                            {activeStrands.map(strand => {
                                const info = ownLookup(dnaMap, strand);
                                return (
                                    <div key={strand} className="control-row">
                                        <div>
                                            <strong>{info?.name || strand}</strong>
                                            {info?.description && <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{info.description}</div>}
                                        </div>
                                        <span className="stat-badge">Active</span>
                                    </div>
                                );
                            })}
                        </div>

                        <div className="card">
                            <h3>Milestone Watch</h3>
                            {milestoneWatch.length === 0 ? (
                                <p style={{ color: 'var(--text-secondary)', margin: 0 }}>Play matches and promote homegrown talents to populate club milestones.</p>
                            ) : milestoneWatch.map(({ player, tags }) => (
                                <div key={player.id} className="control-row" {...(onPlayerClick ? { role: 'button', ...activateProps(() => onPlayerClick(player)) } : {})}>
                                    <span>
                                        <strong>{player.name}</strong>{' '}
                                        <span className="stat-badge">{displayPositionForAge(player.position, player.age)}</span>
                                    </span>
                                    <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', textAlign: 'right' }}>{tags.join(' · ')}</span>
                                </div>
                            ))}
                        </div>

                        <div className="card">
                            <h3>Tracked Departures &amp; Sell-on Clauses</h3>
                            {clauses.length === 0 ? (
                                <p style={{ color: 'var(--text-secondary)', margin: 0 }}>Major sales with sell-on clauses will be archived here.</p>
                            ) : clauses.map((c, idx) => (
                                <div key={idx} className="control-row">
                                    <div>
                                        <strong>{String(c.playerName ?? 'Unknown')}</strong>
                                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>To {String(c.buyer ?? 'Unknown')} · S{String(c.season ?? '?')} · {money(Number(c.originalFee ?? 0))}</div>
                                    </div>
                                    <span className="stat-badge">{Number(c.sellOnPct ?? c.pct ?? 0)}% sell-on</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>
            )}

            {tab === 'career' && (
                <section role="tabpanel" aria-label="Manager Career">
                    <div className="grid-container" style={{ marginBottom: '24px' }}>
                        <div className="card"><h3>Seasons Completed</h3><p className="stat-value">{legacy.seasonHistory.length}</p></div>
                        <div className="card"><h3>Peak Reputation</h3><p className="stat-value">{peakRep}</p></div>
                        <div className="card"><h3>League Titles</h3><p className="stat-value">{leagueTitles}</p></div>
                        <div className="card"><h3>Promotions</h3><p className="stat-value">{promotions}</p></div>
                    </div>

                    {manager && (
                        <div className="card" style={{ marginBottom: '24px' }}>
                            <h3>Manager Profile</h3>
                            <p style={{ margin: '0 0 8px', fontSize: '1rem', fontWeight: 700 }}>{manager.name}</p>
                            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                                {ownLookup(COACHING_STYLES, manager.coachingStyle)?.name || 'Manager'} • {ownLookup(LICENCES, manager.licence)?.name || 'No licence'} • {manager.nationality} • Age {manager.age}
                            </p>
                        </div>
                    )}

                    <LegacyTimeline seasonHistory={legacy.seasonHistory} />
                </section>
            )}
        </div>
    );
};

export default Legacy;
