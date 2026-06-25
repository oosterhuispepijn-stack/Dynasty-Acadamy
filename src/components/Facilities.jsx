import React from 'react';

const Facilities = ({ onNavigate }) => {
    const facilities = [
        { name: 'Training Ground', level: 3, max: 10, cost: 250000, benefit: '+5% Player Growth' },
        { name: 'Youth Academy', level: 4, max: 10, cost: 500000, benefit: 'Better Intake Potential' },
        { name: 'Stadium', level: 2, max: 5, cost: 1200000, benefit: '+1,000 Capacity' },
        { name: 'Medical Center', level: 1, max: 5, cost: 150000, benefit: '-10% Injury Duration' },
    ];

    return (
        <div className="view-container">
            <div className="view-header">
                <h2 className="view-title">Club Facilities</h2>
                <div className="view-actions">
                    <button className="card" onClick={() => onNavigate('dashboard')}>Return to Dashboard</button>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '16px' }}>
                {facilities.map(f => (
                    <div key={f.name} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px' }}>
                        <div>
                            <div style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '4px' }}>{f.name}</div>
                            <div style={{ fontSize: '0.875rem', color: 'var(--accent-color)', fontWeight: 700 }}>Level {f.level} / {f.max}</div>
                            <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: '8px' }}>{f.benefit}</div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                            <div style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: '8px' }}>${f.cost.toLocaleString()}</div>
                            <button className="card" style={{ background: 'var(--accent-color)', color: '#0a0e17', fontWeight: 700, padding: '8px 24px' }}>Upgrade</button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default Facilities;
