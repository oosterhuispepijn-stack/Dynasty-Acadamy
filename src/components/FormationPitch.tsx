import React from 'react';
import { getFormationSlots, type FormationSlot } from '../logic/formationLayouts';
import { resolveLineupEntries, type LineupId } from '../logic/lineup';
import type { ElevenSlot } from '../logic/match';
import { displayPositionForAge } from '../logic/player';
import { activateProps } from './a11y';
import type { Player } from '../types/game';

// Light role fills that stay distinct for colour-blind players and against the
// pitch: amber keeper, blue defenders, white midfielders, coral forwards.
// Out of position is shown by a dashed ring and the OOP label, not a colour.
const GK = '#f2c94c';
const DEF = '#7fb2ff';
const MID = '#ededed';
const ATT = '#ff8a7a';
const ROLE_COLOR: Record<string, string> = {
    GK,
    RB: DEF, CB: DEF, LB: DEF, RWB: DEF, LWB: DEF,
    CDM: MID, CM: MID, CAM: MID, RM: MID, LM: MID,
    RW: ATT, LW: ATT, CF: ATT, ST: ATT
};

interface PlayerTokenProps {
    slot: FormationSlot;
    entry: ElevenSlot | null | undefined;
    onAssignClick: () => void;
    onNameClick?: (player: Player) => void;
}

const PlayerToken = ({ slot, entry, onAssignClick, onNameClick }: PlayerTokenProps) => {
    if (!entry) {
        return (
            <div className="formation-token" style={{ position: 'absolute', left: `${slot.x}%`, top: `${slot.y}%`, transform: 'translate(-50%, -50%)', textAlign: 'center', width: '72px' }}>
                <div
                    role="button"
                    className="formation-token-avatar"
                    {...activateProps(onAssignClick, `Assign a player to ${slot.role}`)}
                    title="Assign a player to this slot"
                    style={{
                        width: '32px', height: '32px', borderRadius: '50%', margin: '0 auto', cursor: 'pointer',
                        background: 'rgba(255,255,255,0.12)', border: '2px dashed rgba(255,255,255,0.35)'
                    }}
                />
                <span style={{ fontSize: '0.55rem', color: 'rgba(255,255,255,0.5)', fontWeight: 700 }}>{slot.role}</span>
            </div>
        );
    }

    const { player, naturalFit } = entry;
    const shortName = player.name.split(' ').slice(-1)[0];

    return (
        <div className="formation-token" style={{ position: 'absolute', left: `${slot.x}%`, top: `${slot.y}%`, transform: 'translate(-50%, -50%)', textAlign: 'center', width: '72px' }}>
            <div
                role="button"
                className="formation-token-avatar"
                {...activateProps(onAssignClick, `${player.name} (${displayPositionForAge(player.position, player.age)}) — change ${slot.role}`)}
                title={`${player.name} (${displayPositionForAge(player.position, player.age)}) - ${player.skill} OVR${!naturalFit ? ' - out of position' : ''}. Click to change.`}
                style={{
                    width: '34px', height: '34px', borderRadius: '50%', margin: '0 auto', cursor: 'pointer',
                    background: ROLE_COLOR[slot.role] || MID,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: '#0a0e17', fontWeight: 900, fontSize: '0.72rem',
                    border: naturalFit ? '2px solid rgba(10,14,23,0.45)' : '2px dashed #0a0e17',
                    outline: naturalFit ? 'none' : '2px solid #fdba74', outlineOffset: '1px',
                    boxShadow: '0 4px 10px rgba(0,0,0,0.35)'
                }}
            >
                {player.skill}
            </div>
            <div
                {...(onNameClick ? { role: 'button', ...activateProps(() => onNameClick(player), `View ${player.name} profile`) } : {})}
                className="formation-token-name"
                title="View profile"
                style={{
                    marginTop: '3px', fontSize: '0.7rem', fontWeight: 800, color: 'white', cursor: onNameClick ? 'pointer' : 'default',
                    textShadow: '0 1px 3px rgba(0,0,0,0.9)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'
                }}
            >
                {shortName}
            </div>
            {!naturalFit && (
                <div style={{ fontSize: '0.55rem', color: '#fdba74', fontWeight: 700, textShadow: '0 1px 3px rgba(0,0,0,0.9)' }}>OOP</div>
            )}
        </div>
    );
};

export interface FormationPitchProps {
    squad: Player[];
    formationId: string;
    lineupIds?: LineupId[] | null;
    onSlotClick?: (slotIndex: number) => void;
    onPlayerClick?: (player: Player) => void;
}

// A live, editable pitch view: pick a shape and see who plays where, then
// click any slot to swap in a different player - the FM "tactics" pitch.
const FormationPitch = ({ squad, formationId, lineupIds, onSlotClick, onPlayerClick }: FormationPitchProps) => {
    const entries = resolveLineupEntries(squad, formationId, lineupIds);
    const slots = getFormationSlots(formationId);

    return (
        <div style={{
            position: 'relative', width: '100%', paddingTop: '145%', borderRadius: '18px', overflow: 'hidden',
            background: 'linear-gradient(180deg, #1f7a3f 0%, #1a6b37 100%)', border: '2px solid rgba(255,255,255,0.15)'
        }}>
            <div style={{ position: 'absolute', inset: 0 }}>
                <div style={{
                    position: 'absolute', inset: 0,
                    background: 'repeating-linear-gradient(180deg, rgba(255,255,255,0.035) 0, rgba(255,255,255,0.035) 10%, transparent 10%, transparent 20%)'
                }} />
                <div style={{ position: 'absolute', left: '3%', right: '3%', top: '3%', bottom: '3%', border: '2px solid rgba(255,255,255,0.28)' }} />
                <div style={{ position: 'absolute', left: '3%', right: '3%', top: '50%', height: '2px', background: 'rgba(255,255,255,0.28)' }} />
                <div style={{
                    position: 'absolute', left: '50%', top: '50%', width: '24%', paddingTop: '24%',
                    transform: 'translate(-50%, -50%)', border: '2px solid rgba(255,255,255,0.28)', borderRadius: '50%'
                }} />
                <div style={{
                    position: 'absolute', left: '50%', top: '50%', width: '6px', height: '6px',
                    marginLeft: '-3px', marginTop: '-3px', background: 'rgba(255,255,255,0.4)', borderRadius: '50%'
                }} />
                <div style={{ position: 'absolute', left: '21%', right: '21%', top: '3%', height: '15%', border: '2px solid rgba(255,255,255,0.28)', borderTop: 'none' }} />
                <div style={{ position: 'absolute', left: '21%', right: '21%', bottom: '3%', height: '15%', border: '2px solid rgba(255,255,255,0.28)', borderBottom: 'none' }} />

                {slots.map((slot, i) => (
                    <PlayerToken
                        key={i}
                        slot={slot}
                        entry={entries[i]}
                        onAssignClick={() => onSlotClick?.(i)}
                        onNameClick={onPlayerClick}
                    />
                ))}
            </div>
        </div>
    );
};

export default FormationPitch;
