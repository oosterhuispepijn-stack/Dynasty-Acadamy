import React, { useState } from 'react';
import { money } from '../logic/constants.js';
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
        <div className="card" style={{ marginBottom: '32px' }}>
            <h3 style={{ marginBottom: '8px' }}>Free agents</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', margin: '0 0 10px' }}>
                Unattached players: no fee, only wages. A new group arrives when each window opens; they need a
                registration place to play.
            </p>
            {message && <p style={{ fontSize: '0.82rem', marginBottom: '10px' }}>{message}</p>}
            {pool.map((p) => (
                <div key={String(p.id)} className="control-row">
                    <span>
                        <strong
                            style={{ cursor: onPlayerClick ? 'pointer' : 'default' }}
                            onClick={() => onPlayerClick?.(p)}
                        >
                            {p.name}
                        </strong>{' '}
                        {p.position}, {p.age}{' '}
                        <small style={{ color: 'var(--text-secondary)' }}>
                            rating {p.skill} · asks {money(p.askingWage ?? p.contract?.wage ?? 250)}/week
                        </small>
                    </span>
                    <button
                        type="button"
                        className="table-action"
                        onClick={() => setMessage(onSignFreeAgent(p.id))}
                    >
                        Sign
                    </button>
                </div>
            ))}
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

    return (
        <div className="card" style={{ marginBottom: '32px' }}>
            <h3 style={{ marginBottom: '8px' }}>Clauses and compensation</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', margin: '0 0 10px' }}>
                Appearance payments and add-ons are checked at each season&apos;s end and paid once. A buy-back can be
                used in a transfer window.
            </p>
            {message && <p style={{ fontSize: '0.82rem', marginBottom: '10px' }}>{message}</p>}
            {list.map((c) => {
                const paid = (c.paid || []).length;
                const total = (c.milestones || []).length;
                let detail: string;
                if (c.type === 'buyBack') {
                    detail = `Buy back for ${money(c.price ?? 0)} until season ${c.expiresSeason}`;
                } else if (c.type === 'addon') {
                    const m = c.milestones?.[0];
                    detail = `Add-on: ${money(m?.amount ?? 0)} at ${m?.apps ?? 25} apps (${c.apps ?? 0} so far)`;
                } else {
                    detail = `Appearance payments: ${paid} of ${total} paid (${c.apps ?? 0} apps so far)`;
                }

                return (
                    <div key={c.id} className="control-row">
                        <span>
                            <strong>{c.playerName}</strong> at {c.club}{' '}
                            <small style={{ color: 'var(--text-secondary)' }}>{detail}</small>
                        </span>
                        {c.type === 'buyBack' && (
                            <button
                                type="button"
                                className="table-action"
                                onClick={() => setMessage(onActivateBuyBack(c.id))}
                            >
                                Buy back
                            </button>
                        )}
                    </div>
                );
            })}
            {log.length > 0 && (
                <>
                    <h4 style={{ margin: '14px 0 6px', fontSize: '0.85rem' }}>Disciplinary</h4>
                    {log.map((entry, idx) => (
                        <div key={idx} className="control-row">
                            <span style={{ fontSize: '0.82rem' }}>
                                S{entry.season} W{entry.week}: {entry.offender} approached {entry.player} (fined{' '}
                                {money(entry.fine)}, you received {money(entry.compensation)})
                            </span>
                        </div>
                    ))}
                </>
            )}
        </div>
    );
};
