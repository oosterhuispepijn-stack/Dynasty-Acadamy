import React from 'react';

const Settings = ({ onNavigate }) => {
    return (
        <div className="view-container">
            <div className="view-header">
                <h2 className="view-title">Settings</h2>
                <div className="view-actions">
                    <button className="card" onClick={() => onNavigate('dashboard')}>Return to Dashboard</button>
                </div>
            </div>

            <div className="card" style={{ maxWidth: '600px', margin: '0 auto' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
                    <div>
                        <h3 style={{ marginBottom: '16px' }}>Game Preferences</h3>
                        <div className="stat-row">
                            <span>Currency Display</span>
                            <select style={{ background: '#1f2937', color: 'white', border: '1px solid rgba(255,255,255,0.1)', padding: '4px 8px', borderRadius: '4px' }}>
                                <option>USD ($)</option>
                                <option>GBP (£)</option>
                                <option>EUR (€)</option>
                            </select>
                        </div>
                        <div className="stat-row" style={{ marginTop: '16px' }}>
                            <span>Autosave frequency</span>
                            <select style={{ background: '#1f2937', color: 'white', border: '1px solid rgba(255,255,255,0.1)', padding: '4px 8px', borderRadius: '4px' }}>
                                <option>Every Week</option>
                                <option>Every Month</option>
                                <option>Off</option>
                            </select>
                        </div>
                    </div>

                    <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '32px' }}>
                        <h3 style={{ marginBottom: '16px' }}>Data Management</h3>
                        <div style={{ display: 'flex', gap: '12px' }}>
                            <button className="card" style={{ flex: 1, padding: '12px' }}>Export Save</button>
                            <button className="card" style={{ flex: 1, padding: '12px', background: '#ef4444', color: 'white', borderColor: '#ef4444' }}>Reset Progress</button>
                        </div>
                    </div>

                    <div style={{ textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.75rem' }}>
                        Dynasty Academy Manager v1.1.0-alpha
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Settings;
