import React from 'react';

const PlaceholderView = ({ title, icon, onNavigate }) => {
    return (
        <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100%',
            color: 'var(--text-secondary)',
            textAlign: 'center',
            padding: '40px'
        }}>
            <div style={{ fontSize: '4rem', marginBottom: '24px' }}>{icon}</div>
            <h2 style={{ color: 'var(--text-primary)', marginBottom: '16px' }}>{title}</h2>
            <p style={{ maxWidth: '400px', lineHeight: 1.6 }}>
                The {title.toLowerCase()} system is currently under development.
                Our team is working hard to bring this feature to your academy soon.
            </p>

            <div style={{ display: 'flex', gap: '20px', marginTop: '40px' }}>
                <div className="card" style={{ borderColor: 'var(--accent-color)', padding: '12px 24px' }}>
                    <p style={{ color: 'var(--accent-color)', fontWeight: 700, margin: 0 }}>COMING SOON</p>
                </div>
                {onNavigate && (
                    <button
                        className="card"
                        style={{
                            padding: '12px 24px',
                            background: 'rgba(255,255,255,0.05)',
                            color: 'var(--text-color)',
                            fontWeight: 700,
                            cursor: 'pointer',
                            border: '1px solid rgba(255,255,255,0.1)'
                        }}
                        onClick={() => onNavigate('dashboard')}
                    >
                        Return to Dashboard
                    </button>
                )}
            </div>
        </div>
    );
};

export default PlaceholderView;
