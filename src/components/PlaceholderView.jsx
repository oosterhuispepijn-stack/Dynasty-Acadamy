import React from 'react';

const PlaceholderView = ({ title, icon }) => {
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
            <div className="card" style={{ marginTop: '40px', borderColor: 'var(--accent-color)' }}>
                <p style={{ color: 'var(--accent-color)', fontWeight: 700 }}>COMING SOON</p>
            </div>
        </div>
    );
};

export default PlaceholderView;
