import React, { useState } from 'react';
import { FORMATIONS, PLAYING_STYLES, TEAM_TALKS, DNA_TYPES, CUSTOM_FORMATION_UNLOCK_LEVEL, activeDnaTypes, maxDnaStrands } from '../logic/constants';
import FormationPitch from './FormationPitch';
import LineupPickerModal from './LineupPickerModal';
import { buildAutoLineup, lineupSize, roleForSlotIndex, assignSlot, clearSlot } from '../logic/lineup';

const average = (players, field) => {
    if (players.length === 0) return 0;
    return Math.round(players.reduce((sum, player) => sum + player[field], 0) / players.length);
};

const SLIDERS = [
    { key: 'pressingHeight', label: 'Pressing Height', low: 'Deep', high: 'High press' },
    { key: 'teamWidth', label: 'Team Width', low: 'Narrow', high: 'Wide' },
    { key: 'tempo', label: 'Tempo', low: 'Slow build-up', high: 'Fast' },
    { key: 'passRisk', label: 'Pass Risk', low: 'Safe', high: 'Killer balls' },
    { key: 'defensiveLine', label: 'Defensive Line', low: 'Low block', high: 'High line' }
];

const strengthBand = (strength) => {
    if (strength >= 82) return 'Elite';
    if (strength >= 70) return 'Strong';
    if (strength >= 58) return 'Average';
    if (strength >= 46) return 'Below Average';
    return 'Weak';
};

const Tactics = ({ club, dna, squad, tactics, opponent, onChange, onDnaChange, onPlayerClick }) => {
    const [editingSlot, setEditingSlot] = useState(null);
    const bestEleven = [...squad].sort((a, b) => b.skill - a.skill).slice(0, 11);
    const formation = FORMATIONS[tactics.formation] || FORMATIONS['4-3-3'];
    const style = PLAYING_STYLES[tactics.style];
    const activeStrands = activeDnaTypes(dna, club?.academyLevel || 1);
    const maxStrands = maxDnaStrands(club?.academyLevel || 1);
    const dnaFitsFormation = formation.dnaFit?.some(type => activeStrands.includes(type));
    const styleFitsDna = activeStrands.includes(style?.requires);
    const opponentStyle = opponent ? PLAYING_STYLES[opponent.tacticalProfile] : null;

    const currentLineup = Array.isArray(tactics.lineup) && tactics.lineup.length === lineupSize(tactics.formation)
        ? tactics.lineup
        : buildAutoLineup(squad, tactics.formation);

    const handleSelectSlotPlayer = (playerId) => {
        onChange('lineup', assignSlot(currentLineup, editingSlot, playerId));
        setEditingSlot(null);
    };
    const handleClearSlot = () => {
        onChange('lineup', clearSlot(currentLineup, editingSlot));
        setEditingSlot(null);
    };
    const handleResetLineup = () => onChange('lineup', []);
    const handleDnaClick = (id) => {
        if (maxStrands <= 1) {
            onDnaChange('type', id);
            return;
        }
        if (id === dna.type) return;
        const secondaryTypes = Array.isArray(dna.secondaryTypes) ? dna.secondaryTypes : [];
        if (secondaryTypes.includes(id)) {
            onDnaChange('secondaryTypes', secondaryTypes.filter(type => type !== id));
            return;
        }
        if (activeStrands.length < maxStrands) {
            onDnaChange('secondaryTypes', [...secondaryTypes, id]);
        }
    };

    return (
        <div>
            <h2>Tactics</h2>

            {opponent && (
                <div className="card" style={{ marginBottom: '24px', borderColor: 'var(--accent-color)' }}>
                    <h3 style={{ marginBottom: '4px' }}>🔭 Opponent Analysis — {opponent.name}</h3>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '16px' }}>
                        Your upcoming fixture. Use this to pick a formation and style before Saturday.
                    </p>
                    <div style={{ display: 'flex', gap: '32px', flexWrap: 'wrap' }}>
                        <div>
                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.7rem', textTransform: 'uppercase', margin: 0 }}>Strength</p>
                            <p style={{ fontWeight: 800, fontSize: '1.1rem', margin: '4px 0 0' }}>{strengthBand(opponent.strength)} ({opponent.strength})</p>
                        </div>
                        <div>
                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.7rem', textTransform: 'uppercase', margin: 0 }}>League Tier</p>
                            <p style={{ fontWeight: 800, fontSize: '1.1rem', margin: '4px 0 0' }}>Tier {opponent.tier}</p>
                        </div>
                        <div>
                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.7rem', textTransform: 'uppercase', margin: 0 }}>Preferred Style</p>
                            <p style={{ fontWeight: 800, fontSize: '1.1rem', margin: '4px 0 0' }}>{opponentStyle?.name || 'Unknown'}</p>
                        </div>
                        <div>
                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.7rem', textTransform: 'uppercase', margin: 0 }}>Reputation</p>
                            <p style={{ fontWeight: 800, fontSize: '1.1rem', margin: '4px 0 0' }}>{opponent.prestige}</p>
                        </div>
                    </div>
                </div>
            )}

            <div className="grid-container" style={{ marginBottom: '32px' }}>
                <div className="card">
                    <h3>Best XI Average Rating</h3>
                    <p className="stat-value">{average(bestEleven, 'skill')}</p>
                </div>
                <div className="card">
                    <h3>Formation Shape</h3>
                    <p className="stat-value">{tactics.formation}</p>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                        Counters: {formation.counters?.join(', ') || 'none'}
                    </p>
                </div>
                <div className="card">
                    <h3>DNA Synergy</h3>
                    <p className="stat-value">{dnaFitsFormation || styleFitsDna ? '✓' : '—'}</p>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                        {dnaFitsFormation ? 'Formation fits your academy DNA. ' : ''}
                        {styleFitsDna ? 'Playing style fits your DNA.' : ''}
                        {!dnaFitsFormation && !styleFitsDna ? 'No DNA bonus with this setup.' : ''}
                    </p>
                </div>
            </div>

            {/* Live pitch: pick a formation on the right and see your best eleven slot into it. */}
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 380px) 1fr', gap: '24px', marginBottom: '24px', alignItems: 'start' }}>
                <div className="card" style={{ padding: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '12px' }}>
                        <h3 style={{ margin: 0 }}>{tactics.formation} on the Pitch</h3>
                        <button className="table-action" style={{ fontSize: '0.68rem', padding: '4px 10px' }} onClick={handleResetLineup}>
                            Reset to Best XI
                        </button>
                    </div>
                    <FormationPitch squad={squad} formationId={tactics.formation} lineupIds={currentLineup} onSlotClick={setEditingSlot} onPlayerClick={onPlayerClick} />
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.72rem', marginTop: '12px', lineHeight: 1.4 }}>
                        Click a player's circle to swap them out. Orange rings mark players out of their natural position; click a name for their full profile.
                    </p>
                </div>

                <div className="card">
                    <h3 style={{ marginBottom: '16px' }}>Formation</h3>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {Object.keys(FORMATIONS).map(id => (
                            <button
                                key={id}
                                className="table-action"
                                style={tactics.formation === id ? { background: 'var(--accent-color)', color: '#0a0e17', fontWeight: 800 } : undefined}
                                onClick={() => onChange('formation', id)}
                            >
                                {id}
                            </button>
                        ))}
                    </div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginTop: '16px' }}>
                        Custom formations unlock at Manager Level {CUSTOM_FORMATION_UNLOCK_LEVEL}+ {club?.level >= CUSTOM_FORMATION_UNLOCK_LEVEL ? '(unlocked - use sliders to fully customise your shape\'s behaviour)' : `(you are level ${club?.level ?? 1})`}.
                    </p>

                    <h3 style={{ margin: '24px 0 16px' }}>Playing Style</h3>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {Object.entries(PLAYING_STYLES).map(([id, s]) => (
                            <button
                                key={id}
                                className="table-action"
                                title={`Fits ${DNA_TYPES[s.requires]?.name} DNA`}
                                style={tactics.style === id ? { background: 'var(--accent-color)', color: '#0a0e17', fontWeight: 800 } : undefined}
                                onClick={() => onChange('style', id)}
                            >
                                {s.name}
                            </button>
                        ))}
                    </div>

                    <h3 style={{ margin: '24px 0 16px' }}>Pre-Match Team Talk</h3>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {Object.entries(TEAM_TALKS).map(([id, talk]) => (
                            <button
                                key={id}
                                className="table-action"
                                style={tactics.teamTalk === id ? { background: 'var(--accent-color)', color: '#0a0e17', fontWeight: 800 } : undefined}
                                onClick={() => onChange('teamTalk', id)}
                            >
                                {talk.name}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '24px' }}>
                <div className="card">
                    <h3 style={{ marginBottom: '20px' }}>Tactical Instructions</h3>
                    {SLIDERS.map(slider => (
                        <div key={slider.key} style={{ marginBottom: '20px' }}>
                            <label className="control-row">
                                <span>{slider.label}</span>
                                <strong>{tactics[slider.key] ?? 50}</strong>
                            </label>
                            <input
                                type="range" min="0" max="100"
                                value={tactics[slider.key] ?? 50}
                                onChange={e => onChange(slider.key, Number(e.target.value))}
                            />
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                                <span>{slider.low}</span><span>{slider.high}</span>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="card">
                    <h3 style={{ marginBottom: '16px' }}>Academy DNA</h3>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '16px' }}>
                        Your DNA shapes the archetypes your academy produces and which formations/styles get a synergy bonus.
                        Level 4 academies unlock a second strand; Level 5 unlocks a third.
                    </p>
                    <div className="control-row" style={{ marginBottom: '12px' }}>
                        <span>Active Strands</span>
                        <strong>{activeStrands.map(id => DNA_TYPES[id]?.name || id).join(' / ')} ({activeStrands.length}/{maxStrands})</strong>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '24px' }}>
                        {Object.entries(DNA_TYPES).map(([id, type]) => (
                            <button
                                key={id}
                                className="table-action"
                                title={id === dna.type ? `Primary strand: ${type.description}` : type.description}
                                style={activeStrands.includes(id) ? { background: id === dna.type ? 'var(--accent-color)' : 'rgba(45, 212, 191, 0.18)', color: id === dna.type ? '#0a0e17' : 'var(--secondary-color)', fontWeight: 800 } : undefined}
                                onClick={() => handleDnaClick(id)}
                            >
                                {type.name}{id === dna.type ? ' Primary' : activeStrands.includes(id) ? ' Strand' : ''}
                            </button>
                        ))}
                    </div>
                    {maxStrands > 1 && (
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginTop: '-12px' }}>
                            Click an inactive DNA type to add it as a secondary strand. Click a secondary strand again to remove it.
                        </p>
                    )}

                    <label className="control-row">
                        <span>Academy Focus</span>
                        <strong>{dna.academyFocus}</strong>
                    </label>
                    <input type="range" min="20" max="100" value={dna.academyFocus} onChange={e => onDnaChange('academyFocus', Number(e.target.value))} />
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginTop: '8px' }}>
                        Higher focus accelerates academy development.
                    </p>
                </div>
            </div>

            {editingSlot !== null && (
                <LineupPickerModal
                    squad={squad}
                    role={roleForSlotIndex(tactics.formation, editingSlot)}
                    lineupIds={currentLineup}
                    currentPlayerId={currentLineup[editingSlot]}
                    onSelect={handleSelectSlotPlayer}
                    onClear={handleClearSlot}
                    onClose={() => setEditingSlot(null)}
                />
            )}
        </div>
    );
};

export default Tactics;
