import React, { useState } from 'react';

const Settings = ({ clubName, settings, onClubNameChange, onSettingsChange }) => {
    const [draftName, setDraftName] = useState(clubName);

    const toggle = (key) => {
        onSettingsChange(prev => ({ ...prev, [key]: !prev[key] }));
    };

    return (
        <div>
            <h2>Settings</h2>
            <div className="card" style={{ maxWidth: '720px', marginBottom: '24px' }}>
                <h3>Club Identity</h3>
                <div style={{ display: 'flex', gap: '12px' }}>
                    <input className="text-input" value={draftName} onChange={e => setDraftName(e.target.value)} />
                    <button className="primary-action" onClick={() => onClubNameChange(draftName)}>Save Name</button>
                </div>
            </div>

            <div className="card" style={{ maxWidth: '720px' }}>
                <h3>Game Options</h3>
                <label className="toggle-row">
                    <span>Auto advance after matchday simulation</span>
                    <input type="checkbox" checked={settings.autoAdvanceAfterMatch} onChange={() => toggle('autoAdvanceAfterMatch')} />
                </label>
                <label className="toggle-row">
                    <span>Youth-first board policy</span>
                    <input type="checkbox" checked={settings.youthFocus} onChange={() => toggle('youthFocus')} />
                </label>
                <label className="toggle-row">
                    <span>Compact data tables</span>
                    <input type="checkbox" checked={settings.compactTables} onChange={() => toggle('compactTables')} />
                </label>
            </div>
        </div>
    );
};

export default Settings;
