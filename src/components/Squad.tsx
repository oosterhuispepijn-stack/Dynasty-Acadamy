import React from 'react';
import { getRatingBadgeClass } from '../logic/playerDisplay';
import Face from './Face';
import { activateProps } from './a11y';
import { displayPosition, posBadgeClass, shirtNumber } from './uiHelpers';
import type { Player } from '../types/game';

export interface SquadProps {
    squad: Player[];
    onPlayerClick: (player: Player) => void;
    compareIds?: Array<number | string>;
    onToggleCompare: (playerId: number | string) => void;
}

const Squad = ({ squad, onPlayerClick, compareIds, onToggleCompare }: SquadProps) => {
    return (
        <div>
            <h2>First Team Squad</h2>
            <table>
                <thead>
                    <tr>
                        <th></th>
                        <th>Player</th>
                        <th>Pos</th>
                        <th>Age</th>
                        <th>Rating</th>
                        <th>Potential</th>
                        <th>Status</th>
                    </tr>
                </thead>
                <tbody>
                    {squad.map(p => (
                        <tr key={p.id} {...activateProps(() => onPlayerClick(p))}>
                            <td onClick={e => e.stopPropagation()}>
                                <input
                                    type="checkbox"
                                    title="Add to comparison"
                                    checked={compareIds?.includes(p.id) ?? false}
                                    onChange={() => onToggleCompare(p.id)}
                                />
                            </td>
                            <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                    <Face seed={`${p.id}-${p.name}`} age={p.age} size={30} title={p.name} />
                                    <span style={{ fontWeight: 700 }}>{p.name}</span>
                                    <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--paper-faint)' }}>#{shirtNumber(p)}</span>
                                </div>
                            </td>
                            <td><span className={posBadgeClass(p)}>{displayPosition(p)}</span></td>
                            <td>{p.age}</td>
                            <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                    <span className={`rating-badge ${getRatingBadgeClass(p.skill)}`}>{p.skill}</span>
                                    <div className="progress-bar" style={{ flexGrow: 1, height: '6px' }}>
                                        <div className="progress-fill" style={{ width: `${p.skill}%` }}></div>
                                    </div>
                                </div>
                            </td>
                            <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                    <span style={{ minWidth: '24px', fontWeight: 800, color: 'var(--text-secondary)' }}>{p.potential}</span>
                                    <div className="progress-bar" style={{ flexGrow: 1, height: '6px', background: 'rgba(255,255,255,0.02)' }}>
                                        <div className="progress-fill" style={{ width: `${p.potential}%`, background: 'var(--text-secondary)' }}></div>
                                    </div>
                                </div>
                            </td>
                            <td>
                                {p.injury && p.injury.weeksOut > 0
                                    ? <span className="status-pill status-warn">{p.injury.type} ({p.injury.weeksOut}w)</span>
                                    : (p.suspension ?? 0) > 0
                                        ? <span className="status-pill status-down">Suspended ({p.suspension}w)</span>
                                        : <span className="status-pill status-up">Match Ready</span>}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

export default Squad;
