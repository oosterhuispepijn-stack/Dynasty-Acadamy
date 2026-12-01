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
    const [nameStatus, setNameStatus] = useState(null);

    const toggle = (key) => {
        onSettingsChange(prev => ({ ...prev, [key]: !prev[key] }));
    };

    const saveName = (event) => {
        event.preventDefault();
        const outcome = onClubNameChange(draftName);
        if (outcome && !outcome.ok) setDraftName(clubName);
        setNameStatus(outcome || null);
    };

    return (
        <div>
            <h2>Settings</h2>
            <div className="card" style={{ maxWidth: '720px', marginBottom: '24px' }}>
                <h3>Club Identity</h3>
                <form style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }} onSubmit={saveName}>
                    <label htmlFor="settings-club-name" className="visually-hidden">Club name</label>
                    <input
                        id="settings-club-name"
                        className="text-input"
                        value={draftName}
                        maxLength={80}
                        onChange={e => { setDraftName(e.target.value); setNameStatus(null); }}
                        aria-describedby={nameStatus ? 'settings-club-name-status' : undefined}
                    />
                    <button type="submit" className="primary-action">Save Name</button>
                </form>
                {nameStatus && (
                    <p
                        id="settings-club-name-status"
                        role={nameStatus.ok ? 'status' : 'alert'}
                        style={{ margin: '10px 0 0', fontSize: '0.8rem', color: nameStatus.ok ? 'var(--success-color)' : 'var(--danger-color)' }}
                    >
                        {nameStatus.message}
                    </p>
                )}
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
