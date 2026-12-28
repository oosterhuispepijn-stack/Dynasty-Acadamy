import React from 'react';
import { POSITION_LABELS, positionFitScore } from '../logic/player';
import Face from './Face';
import { useDialog } from './a11y';
import type { Player } from '../types/game';
import type { LineupId } from '../logic/lineup';

const ROLE_LABEL = POSITION_LABELS;

export interface LineupPickerModalProps {
    squad: Player[];
    role: string;
    lineupIds?: LineupId[] | null;
    currentPlayerId?: number | string | null;
    onSelect: (playerId: number | string) => void;
    onClear: () => void;
    onClose: () => void;
}

// Lets the manager pick who plays in a given pitch slot: shows the whole
// squad, flags the natural-fit position, and shows where a player currently
// starts (if anywhere) so it's clear a selection will trigger a swap.
const LineupPickerModal = ({ squad, role, lineupIds, currentPlayerId, onSelect, onClear, onClose }: LineupPickerModalProps) => {
    const sorted = [...squad].sort((a, b) => {
        const aFit = positionFitScore(a.position, role);
        const bFit = positionFitScore(b.position, role);
        if (aFit !== bFit) return bFit - aFit;
        return b.skill - a.skill;
    });
    const dialogRef = useDialog(onClose);

    return (
        <div className="modal" onClick={onClose}>
            <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="lineup-picker-title" tabIndex={-1} className="modal-content" style={{ maxWidth: '520px', maxHeight: '80vh', overflowY: 'auto', padding: '28px', borderRadius: '24px', position: 'relative' }} onClick={e => e.stopPropagation()}>
                <button
                    onClick={onClose}
                    aria-label="Close player picker"
                    style={{
                        position: 'absolute', right: '16px', top: '16px', background: 'rgba(255,255,255,0.05)',
                        color: 'white', border: 'none', borderRadius: '50%', width: '30px', height: '30px', padding: 0,
                        display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px', cursor: 'pointer'
                    }}
                >
                    &times;
                </button>

                <h3 id="lineup-picker-title" style={{ margin: '0 0 4px' }}>Select {ROLE_LABEL[role] || role}</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', margin: '0 0 16px' }}>
                    Choosing a player already in the lineup swaps the two. Injured, suspended, or loaned-out players will be automatically substituted on matchday.
                </p>

                {currentPlayerId && (
                    <button className="table-action" style={{ marginBottom: '16px', width: '100%' }} onClick={onClear}>
                        Clear this slot
                    </button>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {sorted.map(player => {
                        const slotOfPlayer = (lineupIds || []).indexOf(player.id);
                        const isHere = player.id === currentPlayerId;
                        const isElsewhere = slotOfPlayer !== -1 && !isHere;
                        const fitScore = positionFitScore(player.position, role);
                        const fitText = fitScore === 3 ? '' : fitScore > 0 ? ' (can cover)' : ' (out of position)';
                        const isInjured = Boolean(player.injury && player.injury.weeksOut > 0);
                        const isSuspended = (player.suspension ?? 0) > 0;
                        const isLoaned = Boolean(player.loanedTo);
                        const unavailableText = isInjured && player.injury
                            ? `${player.injury.type} (${player.injury.weeksOut}w)`
                            : isSuspended
                                ? `Suspended (${player.suspension}w)`
                                : isLoaned ? 'On loan' : null;
                        return (
                            <button
                                key={player.id}
                                onClick={() => onSelect(player.id)}
                                style={{
                                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                    padding: '10px 14px', borderRadius: '12px', border: 'none', textAlign: 'left', cursor: 'pointer',
                                    background: isHere ? 'rgba(6,182,212,0.15)' : 'rgba(255,255,255,0.03)',
                                    color: 'var(--text-color)'
                                }}
                            >
                                <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                    <Face seed={`${player.id}-${player.name}`} age={player.age} size={28} title={player.name} />
                                    <span>
                                        <strong>{player.name}</strong>
                                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', marginLeft: '8px' }}>
                                            {player.position}{fitText}
                                        </span>
                                    </span>
                                </span>
                                <span style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.7rem' }}>
                                    {unavailableText && <span style={{ color: 'var(--danger-color)', fontWeight: 700 }}>{unavailableText}</span>}
                                    {isHere && <span style={{ color: 'var(--accent-color)', fontWeight: 800 }}>HERE</span>}
                                    {isElsewhere && <span style={{ color: 'var(--text-secondary)' }}>starting elsewhere</span>}
                                    <strong>{player.skill} OVR</strong>
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

export default LineupPickerModal;
