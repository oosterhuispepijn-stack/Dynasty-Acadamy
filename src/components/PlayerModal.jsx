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
                        right: '24px',
                        top: '24px',
                        background: 'rgba(0,0,0,0.05)',
                        color: 'var(--text-color)',
                        borderRadius: '50%',
                        width: '32px',
                        height: '32px',
                        padding: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '20px'
                    }}
                >
                    &times;
                </button>

                <div style={{ display: 'flex', alignItems: 'center', gap: '20px', marginBottom: '32px' }}>
                    <div style={{
                        width: '64px',
                        height: '64px',
                        borderRadius: '16px',
                        background: 'var(--accent-color)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'white',
                        fontSize: '1.5rem',
                        fontWeight: 'bold'
                    }}>
                        {player.position}
                    </div>
                    <div>
                        <h2 style={{ margin: 0, fontSize: '1.8rem' }}>{player.name}</h2>
                        <p style={{ margin: 0, color: 'var(--text-secondary)', fontWeight: 500 }}>
                            {player.age} years old • {player.contract.goal}
                        </p>
                    </div>
                </div>

                <div className="grid-container" style={{ gridTemplateColumns: '1fr 1fr', gap: '40px' }}>
                    <div>
                        <h3 style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '16px' }}>Attributes</h3>
                        <p style={{ fontSize: '0.9rem', marginBottom: '4px', display: 'flex', justifyContent: 'space-between' }}>
                            <span>Skill</span>
                            <span style={{ fontWeight: 700 }}>{player.skill}</span>
                        </p>
                        <div className="skill-bar" style={{ marginBottom: '16px' }}>
                            <div className="skill-progress" style={{ width: `${player.skill}%` }}></div>
                        </div>

                        <p style={{ fontSize: '0.9rem', marginBottom: '4px', display: 'flex', justifyContent: 'space-between' }}>
                            <span>Potential</span>
                            <span style={{ fontWeight: 700 }}>{player.potential}</span>
                        </p>
                        <div className="skill-bar">
                            <div className="skill-progress" style={{ width: `${player.potential}%`, background: 'var(--secondary-color)' }}></div>
                        </div>
                    </div>
                    <div>
                        <h3 style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '16px' }}>Contract</h3>
                        <p style={{ margin: '8px 0', fontSize: '1.1rem', fontWeight: 600 }}>${player.contract.wage.toLocaleString()} <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>/ WEEK</span></p>
                        <p style={{ margin: '8px 0', fontSize: '1rem' }}>{player.contract.years} <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>YEARS REMAINING</span></p>
                    </div>
                </div>

                <div style={{ marginTop: '40px', padding: '24px', background: 'rgba(0,0,0,0.02)', borderRadius: '16px' }}>
                    <h3 style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '12px' }}>Personal Story</h3>
                    <p style={{ margin: 0, fontStyle: 'italic', color: 'var(--text-color)', lineHeight: 1.5 }}>"{player.story}"</p>
                </div>
            </div>
        </div>
    );
};

export default PlayerModal;
