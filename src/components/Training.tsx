import React from 'react';
import { displayPositionForAge, isGoalkeeper } from '../logic/player';
import { canShowWorkRate, formatPlayerPotential, formatPlayerRating } from '../logic/playerVisibility';
import Face from './Face';
import { activateProps } from './a11y';
import type { Club, Player } from '../types/game';

const FOCUS_OPTIONS = [
    { value: '', label: 'Balanced' },
    { value: 'pace', label: 'Pace' },
    { value: 'shooting', label: 'Shooting' },
    { value: 'passing', label: 'Passing' },
    { value: 'dribbling', label: 'Dribbling' },
    { value: 'defending', label: 'Defending' },
    { value: 'physical', label: 'Physical' },
    { value: 'mentality', label: 'Mentality' },
    { value: 'goalkeeping', label: 'Goalkeeping' }
];

export interface MentorOption {
    id: number | string;
    name: string;
}

export interface TrainingProps {
    club: Club;
    onSetFocus: (playerId: number | string, focus: string | null) => void;
    onSetMentor: (playerId: number | string, mentorId: string | null) => void;
    onPlayerClick?: (player: Player) => void;
    mentors?: MentorOption[];
}

const Training = ({ club, onSetFocus, onSetMentor, onPlayerClick, mentors }: TrainingProps) => {
    const trainees = [...club.academy, ...club.squad.filter(p => p.age <= 23)];
    const seniorLeaders = club.squad.filter(p => (p.personality?.leadership ?? 0) >= 13 && p.age >= 28);
    const mentorOptions: MentorOption[] = [...(mentors || []), ...seniorLeaders.map(p => ({ id: `player-${p.id}`, name: `${p.name} (senior player)` }))];

    return (
        <div>
            <h2 style={{ marginBottom: '8px' }}>Training Centre</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>
                Individual development plans: a focus attribute speeds up targeted growth; mentors boost growth and loyalty.
                Injured players do not train.
            </p>

            <table>
                <thead>
                    <tr>
                        <th>Player</th>
                        <th>Age</th>
                        <th>OVR → POT</th>
                        <th>Condition</th>
                        <th>Individual Focus</th>
                        <th>Mentor</th>
                    </tr>
                </thead>
                <tbody>
                    {trainees.map(p => (
                        <tr key={p.id}>
                            <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                    <Face seed={`${p.id}-${p.name}`} age={p.age} size={30} title={p.name} />
                                    <div>
                                        <div role="button" style={{ fontWeight: 700, cursor: 'pointer' }} {...activateProps(() => onPlayerClick?.(p))}>{p.name}</div>
                                        <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                                            {displayPositionForAge(p.position, p.age)} • Work rate: {canShowWorkRate(p) ? ((p.hidden?.workRate ?? 0) >= 70 ? 'High' : (p.hidden?.workRate ?? 0) >= 40 ? 'Average' : 'Low') : 'Assessing'}
                                            {p.development?.lastMatchRating ? ` • Last youth rating: ${p.development.lastMatchRating}` : ''}
                                        </div>
                                    </div>
                                </div>
                            </td>
                            <td>{p.age}</td>
                            <td className="mono" style={{ fontWeight: 700 }}>{formatPlayerRating(p).label} <span style={{ color: 'var(--paper-dim)' }}>→ {formatPlayerPotential(p).label}</span></td>
                            <td>
                                {p.injury && p.injury.weeksOut > 0
                                    ? <span className="status-pill status-warn">{p.injury.type} ({p.injury.weeksOut}w)</span>
                                    : <span className="status-pill" style={{ color: (p.fitness ?? 100) < 60 ? 'var(--warn)' : 'var(--up)' }}>Fitness {p.fitness ?? 100}%</span>}
                            </td>
                            <td>
                                <select
                                    className="text-input"
                                    aria-label={`Individual focus for ${p.name}`}
                                    style={{ padding: '6px 10px', maxWidth: '160px' }}
                                    value={(p.trainingFocus as string | undefined) || ''}
                                    onChange={e => onSetFocus(p.id, e.target.value || null)}
                                >
                                    {FOCUS_OPTIONS.filter(o => o.value !== 'goalkeeping' || isGoalkeeper(p.position)).map(o => (
                                        <option key={o.value} value={o.value}>{o.label}</option>
                                    ))}
                                </select>
                            </td>
                            <td>
                                <select
                                    className="text-input"
                                    aria-label={`Mentor for ${p.name}`}
                                    style={{ padding: '6px 10px', maxWidth: '200px' }}
                                    value={p.mentorId || ''}
                                    onChange={e => onSetMentor(p.id, e.target.value || null)}
                                >
                                    <option value="">No mentor</option>
                                    {mentorOptions.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                                </select>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

export default Training;
