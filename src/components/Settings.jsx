import React, { useState } from 'react';

import { DIFFICULTIES } from '../logic/constants';

const modeLabels = {
    coach: 'Coach Mode',
    founder: 'Founder Mode',
    dynasty: 'Dynasty Mode',
    manager: 'Manager Mode'
};

const Settings = ({ clubName, gameMode, difficulty, settings, onClubNameChange, onSettingsChange }) => {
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

            <div className="card" style={{ maxWidth: '720px', marginBottom: '24px' }}>
                <h3>Save Mode</h3>
                <div className="control-row">
                    <span>{modeLabels[gameMode] || 'Dynasty Mode'}</span>
                    {settings.hardcoreRules && <strong style={{ color: 'var(--danger-color)' }}>Hardcore Rules</strong>}
                </div>
                <div className="control-row" style={{ marginBottom: 0 }}>
                    <span>Difficulty</span>
                    <strong>{DIFFICULTIES[difficulty]?.name || 'Academy Director'}</strong>
                </div>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', margin: '12px 0 0' }}>
                    {DIFFICULTIES[difficulty]?.description || ''} Difficulty is fixed when a save is created.
                </p>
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
