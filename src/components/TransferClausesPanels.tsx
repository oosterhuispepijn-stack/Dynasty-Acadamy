import React, { useState } from 'react';
import { money } from '../logic/constants.js';
import { getRatingBadgeClass } from '../logic/playerDisplay.js';
import Face from './Face';
import { activateProps } from './a11y';
import type { Player, World } from '../types/game.ts';

interface FreeAgentsCardProps {
    world: World;
    onSignFreeAgent: (id: number | string) => string;
    onPlayerClick?: (player: Player) => void;
}

/** Free agent signing panel (unattached players, open windows, administration median wage cap). */
export const FreeAgentsCard: React.FC<FreeAgentsCardProps> = ({
    world,
    onSignFreeAgent,
    onPlayerClick
}) => {
    const [message, setMessage] = useState('');
    const pool = [...(world.freeAgents || [])].sort((a, b) => (b.skill ?? 0) - (a.skill ?? 0));
    if (pool.length === 0) return null;

    return (
        <div>
            <p className="field-note" style={{ marginBottom: '12px' }}>
                Unattached players: no transfer fee, only wages. A new group arrives when each window opens, and they need
                a registration place to play.
            </p>
            {message && <p className="screen-message" role="status">{message}</p>}
            <table className="contracts-table">
                <thead><tr><th>Player</th><th>Rating</th><th>Asks for</th><th><span className="sr-only">Sign</span></th></tr></thead>
                <tbody>
                    {pool.map((p) => (
                        <tr key={String(p.id)}>
                            <td>
                                <div className="contract-player">
                                    <Face seed={`${p.id}-${p.name}`} age={p.age} size={34} title={p.name} style={undefined} className={undefined} />
                                    <div>
                                        <span role="button" className="player-link" {...activateProps(() => onPlayerClick?.(p))}>{p.name}</span>
                                        <span className="contract-sub">{p.position} · {p.age} yrs</span>
                                    </div>
                                </div>
                            </td>
                            <td className="cell-rating"><span className={`rating-badge ${getRatingBadgeClass(p.skill)}`}>{p.skill}</span></td>
                            <td><span className="num-strong">{money(p.askingWage ?? p.contract?.wage ?? 250)}<small>/w</small></span></td>
                            <td className="cell-action">
                                <button type="button" className="table-action" onClick={() => setMessage(onSignFreeAgent(p.id))}>Sign</button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

interface ClausesCardProps {
    world: World;
    onActivateBuyBack: (clauseId: string) => string;
}

/** Appearance milestones, performance add-ons, buy-backs, and illegal approach fines (Phase H). */
export const ClausesCard: React.FC<ClausesCardProps> = ({ world, onActivateBuyBack }) => {
    const [message, setMessage] = useState('');
    const list = world.transferClauses || [];
    const log = world.disciplinary || [];
    if (list.length === 0 && log.length === 0) return null;

    const kind = (type?: string) => (type === 'buyBack' ? 'Buy-back' : type === 'addon' ? 'Add-on' : 'Appearances');

    return (
        <div>
            {message && <p className="screen-message" role="status">{message}</p>}
            {list.length > 0 && (
                <>
                    <div className="board-head">
                        <h3>Transfer clauses</h3>
                        <span className="contract-sub">Appearance payments and add-ons are paid once, at season end. A buy-back works in a window.</span>
                    </div>
                    <table className="contracts-table" style={{ marginBottom: '24px' }}>
                        <thead><tr><th>Player</th><th>Type</th><th>Terms</th><th><span className="sr-only">Action</span></th></tr></thead>
                        <tbody>
                            {list.map((c) => {
                                const paid = (c.paid || []).length;
                                const total = (c.milestones || []).length;
                                let detail: string;
                                if (c.type === 'buyBack') {
                                    detail = `${money(c.price ?? 0)}, until season ${c.expiresSeason}`;
                                } else if (c.type === 'addon') {
                                    const m = c.milestones?.[0];
                                    detail = `${money(m?.amount ?? 0)} at ${m?.apps ?? 25} apps (${c.apps ?? 0} so far)`;
                                } else {
                                    detail = `${paid} of ${total} paid (${c.apps ?? 0} apps so far)`;
                                }
                                return (
                                    <tr key={c.id}>
                                        <td><strong>{c.playerName}</strong> <span className="contract-sub">at {c.club}</span></td>
                                        <td><span className="status-pill status-neutral">{kind(c.type)}</span></td>
                                        <td>{detail}</td>
                                        <td className="cell-action">
                                            {c.type === 'buyBack' && (
                                                <button type="button" className="table-action" onClick={() => setMessage(onActivateBuyBack(c.id))}>Buy back</button>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </>
            )}
            {log.length > 0 && (
                <>
                    <div className="board-head">
                        <h3>Illegal approaches</h3>
                        <span className="contract-sub">Clubs fined for approaching your players, and what you received.</span>
                    </div>
                    <table className="contracts-table">
                        <thead><tr><th>When</th><th>Club</th><th>Player</th><th>Fine</th><th>You received</th></tr></thead>
                        <tbody>
                            {log.map((entry, idx) => (
                                <tr key={idx}>
                                    <td className="contract-sub">Season {entry.season}, week {entry.week}</td>
                                    <td><strong>{entry.offender}</strong></td>
                                    <td>{entry.player}</td>
                                    <td className="num-strong">{money(entry.fine)}</td>
                                    <td className="num-strong tone-up">{money(entry.compensation)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </>
            )}
        </div>
    );
};
