import React from 'react';
import { ATTRIBUTE_GROUPS, toTwentyScale, money, STORY_ARCHETYPES } from '../logic/constants';
import { marketValue, potentialTier, visibilityForAge } from '../logic/player';

const GROUP_LABELS = { technical: 'Technical', physical: 'Physical', mental: 'Mental', goalkeeping: 'Goalkeeping' };
const ATTRIBUTE_LABELS = {
    pace: 'Pace', shooting: 'Shooting', passing: 'Passing', dribbling: 'Dribbling', defending: 'Defending',
    physical: 'Physicality', goalkeeping: 'Goalkeeping', mentality: 'Mentality', ballControl: 'Ball Control',
    crossing: 'Crossing', stamina: 'Stamina', strength: 'Strength', agility: 'Agility', decisions: 'Decisions',
    concentration: 'Concentration', bravery: 'Bravery', teamwork: 'Teamwork'
};
const PERSONALITY_LABELS = {
    professionalism: 'Professionalism', ambition: 'Ambition', loyalty: 'Loyalty',
    discipline: 'Discipline', leadership: 'Leadership', composure: 'Composure'
};

const Bar = ({ label, value, max = 99, accent }) => (
    <div>
        <div className="progress-label">
            <span>{label}</span>
            <span style={{ fontWeight: 800, color: accent ? 'var(--accent-color)' : undefined }}>{toTwentyScale(value)}<small style={{ color: 'var(--text-secondary)', fontWeight: 400 }}>/20</small></span>
        </div>
        <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${(value / max) * 100}%`, background: accent ? 'var(--accent-color)' : undefined }}></div>
        </div>
    </div>
);

const PlayerModal = ({ player, onClose }) => {
    if (!player) return null;
    const attributes = player.attributes || {};
    const visibility = visibilityForAge(player.age);
    const scoutLevel = player.scoutedLevel ?? 3;
    const hidden = player.hidden || {};
    const showGroups = Object.entries(ATTRIBUTE_GROUPS).filter(([group]) => group !== 'goalkeeping' || player.position === 'GK');

    return (
        <div className="modal" onClick={onClose}>
            <div className="modal-content" onClick={e => e.stopPropagation()}>
                <button
                    onClick={onClose}
                    style={{
                        position: 'absolute', right: '32px', top: '32px', background: 'rgba(255,255,255,0.05)',
                        color: 'white', border: 'none', borderRadius: '50%', width: '40px', height: '40px', padding: 0,
                        display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '24px', cursor: 'pointer'
                    }}
                >
                    &times;
                </button>

                <div style={{ display: 'flex', alignItems: 'center', gap: '32px', marginBottom: '36px' }}>
                    <div style={{
                        width: '96px', height: '96px', borderRadius: '24px', background: 'var(--accent-gradient)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0a0e17',
                        fontSize: '2rem', fontWeight: '900'
                    }}>
                        {player.position}
                    </div>
                    <div>
                        <h2 style={{ margin: 0, fontSize: '2.5rem', letterSpacing: '-1px' }}>{player.name}</h2>
                        <div style={{ display: 'flex', gap: '12px', marginTop: '8px', flexWrap: 'wrap' }}>
                            <span className="stat-badge">{player.age} YEARS</span>
                            <span className="stat-badge" style={{ background: 'rgba(6,182,212,0.12)' }}>{potentialTier(player).toUpperCase()}</span>
                            {player.archetype && <span className="stat-badge" style={{ background: 'rgba(255,255,255,0.05)', color: 'var(--accent-color)' }}>{STORY_ARCHETYPES[player.archetype]?.name.toUpperCase()}</span>}
                            {player.careerGoal && <span className="stat-badge" style={{ background: 'rgba(255,255,255,0.05)', color: 'var(--text-secondary)' }}>GOAL: {player.careerGoal.toUpperCase()}</span>}
                        </div>
                    </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '48px' }}>
                    <div>
                        <div style={{ marginBottom: '24px' }}>
                            <div className="progress-label">
                                <span>Overall Rating</span>
                                <span style={{ fontWeight: 800 }}>{visibility.showRating ? player.skill : '?'}</span>
                            </div>
                            <div className="progress-bar" style={{ height: '10px' }}>
                                <div className="progress-fill" style={{ width: `${visibility.showRating ? player.skill : 20}%` }}></div>
                            </div>
                        </div>
                        <div style={{ marginBottom: '24px' }}>
                            <div className="progress-label">
                                <span>Potential {player.dynamicPotential !== player.potential ? '(dynamic)' : ''}</span>
                                <span style={{ fontWeight: 800, color: 'var(--accent-color)' }}>
                                    {visibility.showPotential === true ? (player.dynamicPotential ?? player.potential) : visibility.showPotential === 'range' ? '~' + Math.floor(player.potential / 10) * 10 : '?'}
                                </span>
                            </div>
                            <div className="progress-bar" style={{ height: '10px', background: 'rgba(255,255,255,0.02)' }}>
                                <div className="progress-fill" style={{ width: `${visibility.showPotential ? (player.dynamicPotential ?? player.potential) : 20}%`, background: 'var(--accent-color)' }}></div>
                            </div>
                        </div>

                        {showGroups.map(([group, attrNames]) => (
                            <div key={group} style={{ marginBottom: '24px' }}>
                                <h3 style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '12px' }}>
                                    {GROUP_LABELS[group]} <small style={{ fontWeight: 400 }}>(1-20 scale)</small>
                                </h3>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                                    {attrNames.map(key => (
                                        <Bar key={key} label={ATTRIBUTE_LABELS[key]} value={attributes[key] || 1} />
                                    ))}
                                </div>
                            </div>
                        ))}

                        <div style={{ padding: '24px', background: 'rgba(255,255,255,0.02)', borderRadius: '24px', border: '1px solid rgba(255,255,255,0.05)' }}>
                            <h3 style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '12px' }}>Personal Story</h3>
                            <p style={{ margin: 0, fontStyle: 'italic', lineHeight: 1.6 }}>"{player.story}"</p>
                            {(player.storyLog || []).slice(-3).map((entry, i) => (
                                <p key={i} style={{ margin: '10px 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>• {entry}</p>
                            ))}
                        </div>
                    </div>

                    <div>
                        <h3 style={{ fontSize: '0.875rem', fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '16px' }}>Personality</h3>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '28px' }}>
                            {Object.entries(PERSONALITY_LABELS).map(([key, label]) => (
                                <div key={key} className="control-row" style={{ marginBottom: 0 }}>
                                    <span style={{ fontSize: '0.8rem' }}>{label}</span>
                                    <strong>{player.personality?.[key] ?? '?'}</strong>
                                </div>
                            ))}
                        </div>

                        <h3 style={{ fontSize: '0.875rem', fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '16px' }}>
                            Hidden Attributes {scoutLevel < 3 && <small style={{ fontWeight: 400 }}>(scouting level {scoutLevel}/3)</small>}
                        </h3>
                        <div style={{ marginBottom: '28px' }}>
                            <div className="control-row"><span>Work Rate</span><strong>{scoutLevel >= 1 ? (hidden.workRate >= 70 ? 'High' : hidden.workRate >= 40 ? 'Average' : 'Low') : '???'}</strong></div>
                            <div className="control-row"><span>Big Match Mentality</span><strong>{scoutLevel >= 2 ? (hidden.bigMatchMentality >= 65 ? 'Thrives' : hidden.bigMatchMentality >= 40 ? 'Steady' : 'Shrinks') : '???'}</strong></div>
                            <div className="control-row"><span>Injury Susceptibility</span><strong>{scoutLevel >= 2 ? (hidden.injurySusceptibility >= 65 ? 'Fragile' : hidden.injurySusceptibility >= 35 ? 'Normal' : 'Iron man') : '???'}</strong></div>
                            <div className="control-row"><span>Team Chemistry</span><strong>{scoutLevel >= 3 ? hidden.teamChemistry : '???'}</strong></div>
                        </div>

                        <h3 style={{ fontSize: '0.875rem', fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '16px' }}>Contract & Value</h3>
                        <div className="card" style={{ background: 'rgba(255,255,255,0.02)', marginBottom: '12px' }}>
                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', margin: 0 }}>{player.contract?.type === 'youth-scholarship' ? 'SCHOLARSHIP' : 'WEEKLY WAGE'}</p>
                            <p style={{ margin: '4px 0 0', fontSize: '1.4rem', fontWeight: 800, color: 'var(--success-color)' }}>{money(player.contract?.wage || 0)}</p>
                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', margin: '8px 0 0' }}>{player.contract?.years ?? 0} year(s) left {player.agent ? `• Agent: ${player.agent.name}` : ''}</p>
                        </div>
                        <div className="card" style={{ background: 'rgba(255,255,255,0.02)', marginBottom: '28px' }}>
                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', margin: 0 }}>MARKET VALUE</p>
                            <p style={{ margin: '4px 0 0', fontSize: '1.4rem', fontWeight: 800 }}>{money(marketValue(player))}</p>
                        </div>

                        <h3 style={{ fontSize: '0.875rem', fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '16px' }}>Season / Career</h3>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                            {[
                                ['APPS', `${player.stats?.appearances ?? 0} / ${(player.careerStats?.appearances ?? 0) + (player.stats?.appearances ?? 0)}`],
                                ['GOALS', `${player.stats?.goals ?? 0} / ${(player.careerStats?.goals ?? 0) + (player.stats?.goals ?? 0)}`],
                                ['ASSISTS', `${player.stats?.assists ?? 0} / ${(player.careerStats?.assists ?? 0) + (player.stats?.assists ?? 0)}`],
                                ['AVG RATING', player.stats?.avgRating || '—'],
                                ['CARDS', `${player.stats?.yellowCards ?? 0}🟨 ${player.stats?.redCards ?? 0}🟥`],
                                ['FORM', player.form ?? 50]
                            ].map(([label, value]) => (
                                <div key={label} style={{ textAlign: 'center', padding: '12px 6px', background: 'rgba(255,255,255,0.02)', borderRadius: '14px' }}>
                                    <p style={{ fontSize: '1rem', fontWeight: 800, margin: 0 }}>{value}</p>
                                    <p style={{ fontSize: '0.6rem', color: 'var(--text-secondary)', margin: 0 }}>{label}</p>
                                </div>
                            ))}
                        </div>

                        {(player.promises || []).length > 0 && (
                            <p style={{ marginTop: '20px', fontSize: '0.8rem', color: 'var(--accent-color)' }}>
                                📜 {player.promises.length} active promise(s) - break them and trust collapses.
                            </p>
                        )}
                        {player.injury && player.injury.weeksOut > 0 && (
                            <p style={{ marginTop: '12px', fontSize: '0.85rem', color: 'var(--danger-color)', fontWeight: 700 }}>
                                🤕 {player.injury.type} — {player.injury.weeksOut} week(s) remaining
                            </p>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PlayerModal;
