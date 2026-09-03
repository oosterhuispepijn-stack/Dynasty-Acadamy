import React from 'react';

const PlayerModal = ({ player, onClose }) => {
    if (!player) return null;

    return (
        <div className="modal" onClick={onClose}>
            <div className="modal-content" onClick={e => e.stopPropagation()}>
                <button
                    onClick={onClose}
                    style={{
                        position: 'absolute',
                        right: '32px',
                        top: '32px',
                        background: 'rgba(255,255,255,0.05)',
                        color: 'white',
                        border: 'none',
                        borderRadius: '50%',
                        width: '40px',
                        height: '40px',
                        padding: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '24px',
                        cursor: 'pointer'
                    }}
                >
                    &times;
                </button>

                <div style={{ display: 'flex', alignItems: 'center', gap: '32px', marginBottom: '48px' }}>
                    <div style={{
                        width: '96px',
                        height: '96px',
                        borderRadius: '24px',
                        background: 'var(--accent-gradient)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#0a0e17',
                        fontSize: '2rem',
                        fontWeight: '900'
                    }}>
                        {player.position}
                    </div>
                    <div>
                        <h2 style={{ margin: 0, fontSize: '2.5rem', letterSpacing: '-1px' }}>{player.name}</h2>
                        <div style={{ display: 'flex', gap: '16px', marginTop: '8px' }}>
                            <span className="stat-badge">{player.age} YEARS OLD</span>
                            <span className="stat-badge" style={{ background: 'rgba(255,255,255,0.05)', color: 'var(--text-secondary)' }}>{player.contract.goal.toUpperCase()}</span>
                        </div>
                    </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '60px' }}>
                    <div>
                        <h3 style={{ fontSize: '0.875rem', fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '24px' }}>Player Attributes</h3>

                        <div style={{ marginBottom: '24px' }}>
                            <div className="progress-label">
                                <span>Current Skill</span>
                                <span style={{ fontWeight: 800, color: 'var(--text-color)' }}>{player.skill}</span>
                            </div>
                            <div className="progress-bar" style={{ height: '10px' }}>
                                <div className="progress-fill" style={{ width: `${player.skill}%` }}></div>
                            </div>
                        </div>

                        <div style={{ marginBottom: '24px' }}>
                            <div className="progress-label">
                                <span>Potential</span>
                                <span style={{ fontWeight: 800, color: 'var(--accent-color)' }}>{player.potential}</span>
                            </div>
                            <div className="progress-bar" style={{ height: '10px', background: 'rgba(255,255,255,0.02)' }}>
                                <div className="progress-fill" style={{ width: `${player.potential}%`, background: 'var(--accent-color)' }}></div>
                            </div>
                        </div>

                        <div style={{ marginTop: '40px', padding: '32px', background: 'rgba(255,255,255,0.02)', borderRadius: '24px', border: '1px solid rgba(255,255,255,0.05)' }}>
                            <h3 style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '12px' }}>Personal Story</h3>
                            <p style={{ margin: 0, fontStyle: 'italic', color: 'var(--text-color)', lineHeight: 1.6, fontSize: '1.1rem' }}>"{player.story}"</p>
                        </div>
                    </div>

                    <div>
                        <h3 style={{ fontSize: '0.875rem', fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '24px' }}>Contract Details</h3>
                        <div className="card" style={{ background: 'rgba(255,255,255,0.02)', marginBottom: '16px' }}>
                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', margin: 0 }}>WEEKLY WAGE</p>
                            <p style={{ margin: '4px 0 0 0', fontSize: '1.5rem', fontWeight: 800, color: 'var(--success-color)' }}>${player.contract.wage.toLocaleString()}</p>
                        </div>
                        <div className="card" style={{ background: 'rgba(255,255,255,0.02)' }}>
                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', margin: 0 }}>REMAINING</p>
                            <p style={{ margin: '4px 0 0 0', fontSize: '1.5rem', fontWeight: 800 }}>{player.contract.years} YEARS</p>
                        </div>

                        <h3 style={{ fontSize: '0.875rem', fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '1px', marginTop: '40px', marginBottom: '24px' }}>Season Stats</h3>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                            <div style={{ textAlign: 'center', padding: '16px', background: 'rgba(255,255,255,0.02)', borderRadius: '16px' }}>
                                <p style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0 }}>{player.stats.appearances}</p>
                                <p style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', margin: 0 }}>APPS</p>
                            </div>
                            <div style={{ textAlign: 'center', padding: '16px', background: 'rgba(255,255,255,0.02)', borderRadius: '16px' }}>
                                <p style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0 }}>{player.stats.goals}</p>
                                <p style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', margin: 0 }}>GOALS</p>
                            </div>
                        </div>

                        <h3 style={{ fontSize: '0.875rem', fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '1px', marginTop: '24px', marginBottom: '12px' }}>Lifecycle & Origin</h3>
                        <div style={{ padding: '16px', background: 'rgba(255,255,255,0.02)', borderRadius: '16px', fontSize: '0.8rem' }}>
                            <p style={{ margin: '0 0 6px 0' }}><strong style={{ color: 'var(--text-secondary)' }}>Origin Club:</strong> {player.originClubId || 'dynasty_fc'}</p>
                            <p style={{ margin: '0 0 6px 0' }}><strong style={{ color: 'var(--text-secondary)' }}>Graduate:</strong> {player.academyGraduate ? 'Yes' : 'No'}</p>
                            <p style={{ margin: '0 0 6px 0' }}><strong style={{ color: 'var(--text-secondary)' }}>Int. Caps:</strong> {player.internationalCaps || 0}</p>
                            {player.sellOnClause && (
                              <p style={{ margin: '6px 0 0 0', color: 'var(--accent-color)' }}>
                                <strong>Sell-On:</strong> {player.sellOnClause.percent}% retained by {player.sellOnClause.ownerClubId}
                              </p>
                            )}
                        </div>

                        <h3 style={{ fontSize: '0.875rem', fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '1px', marginTop: '24px', marginBottom: '12px' }}>Career Milestones</h3>
                        <div style={{ padding: '16px', background: 'rgba(255,255,255,0.02)', borderRadius: '16px', fontSize: '0.8rem' }}>
                            {player.milestones && player.milestones.length > 0 ? (
                              player.milestones.map((m, idx) => (
                                <p key={idx} style={{ margin: '0 0 4px 0' }}>🏆 {m.label} ({m.timestamp})</p>
                              ))
                            ) : (
                              <p style={{ margin: 0, color: 'var(--text-secondary)' }}>No milestones yet</p>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PlayerModal;
