import React, { useState } from 'react';

const Tactics = ({ onNavigate }) => {
    const [formation, setFormation] = useState('4-3-3');
    const [style, setStyle] = useState('Balanced');

    const formations = ['4-3-3', '4-4-2', '3-5-2', '4-2-3-1', '5-3-2'];
    const styles = ['Gegenpressing', 'Tiki-Taka', 'Counter-Attack', 'Park the Bus', 'Balanced'];

    return (
        <div className="view-container">
            <div className="view-header">
                <h2 className="view-title">Team Tactics</h2>
                <div className="view-actions">
                    <button className="card" onClick={() => onNavigate('dashboard')}>Return to Dashboard</button>
                </div>
            </div>

            <div className="grid-2-col">
                <div className="card">
                    <h3 style={{ marginBottom: '20px' }}>Formation & Shape</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: '12px' }}>
                        {formations.map(f => (
                            <button
                                key={f}
                                className={`card ${formation === f ? 'active' : ''}`}
                                onClick={() => setFormation(f)}
                                style={{
                                    padding: '12px',
                                    background: formation === f ? 'var(--accent-color)' : 'rgba(255,255,255,0.05)',
                                    color: formation === f ? '#0a0e17' : 'white',
                                    border: 'none',
                                    fontWeight: 700
                                }}
                            >
                                {f}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="card">
                    <h3 style={{ marginBottom: '20px' }}>Tactical Style</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        {styles.map(s => (
                            <button
                                key={s}
                                className={`card ${style === s ? 'active' : ''}`}
                                onClick={() => setStyle(s)}
                                style={{
                                    textAlign: 'left',
                                    padding: '12px 20px',
                                    background: style === s ? 'rgba(6, 182, 212, 0.2)' : 'rgba(255,255,255,0.05)',
                                    borderColor: style === s ? 'var(--accent-color)' : 'rgba(255,255,255,0.1)',
                                    color: 'white',
                                    fontWeight: 600
                                }}
                            >
                                {s}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            <div className="card" style={{ marginTop: '24px', textAlign: 'center', padding: '40px', background: 'rgba(255,255,255,0.02)' }}>
                <div style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--accent-color)', marginBottom: '16px' }}>Pitch View: {formation}</div>
                <div style={{
                    width: '100%',
                    maxWidth: '400px',
                    height: '300px',
                    margin: '0 auto',
                    border: '2px solid rgba(255,255,255,0.1)',
                    borderRadius: '8px',
                    position: 'relative',
                    background: 'linear-gradient(to bottom, #111827, #0a0e17)'
                }}>
                    <div style={{ position: 'absolute', bottom: '10px', left: '50%', transform: 'translateX(-50%)', width: '20px', height: '20px', background: 'var(--accent-color)', borderRadius: '50%' }}></div>
                    <p style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', color: 'rgba(255,255,255,0.1)', fontSize: '3rem', fontWeight: 900 }}>{formation}</p>
                </div>
            </div>
        </div>
    );
};

export default Tactics;
