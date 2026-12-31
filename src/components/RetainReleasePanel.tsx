import React, { useState } from 'react';
import { ACADEMY_RETAIN_POTENTIAL, RETAIN_DEADLINE_WEEK } from '../logic/rules.ts';
import { needsDecision } from '../logic/youthContracts.ts';
import { formatPlayerPotential } from '../logic/playerVisibility.ts';
import type { Player } from '../types/game.ts';

interface RetainReleasePanelProps {
    academy: Player[];
    week: number;
    onDecideYouth: (id: number | string, retain: boolean) => string;
}

/** Expiring academy youth deals panel before the week-30 retain/release deadline (Phase D). */
const RetainReleasePanel: React.FC<RetainReleasePanelProps> = ({ academy, week, onDecideYouth }) => {
    const [message, setMessage] = useState('');
    const expiring = (academy || []).filter((p) => needsDecision(p));
    if (expiring.length === 0) return null;

    const open = week <= RETAIN_DEADLINE_WEEK;
    const when = open
        ? `Decide by the end of week ${RETAIN_DEADLINE_WEEK} (now week ${week}). Undecided players are retained at potential ${ACADEMY_RETAIN_POTENTIAL}+ and released otherwise.`
        : 'The deadline has passed; decisions take effect at the end of the season.';

    return (
        <div className="card" style={{ marginBottom: '28px' }}>
            <h3 style={{ marginBottom: '4px' }}>Retain or release</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: '12px' }}>{when}</p>
            {message && <p style={{ fontSize: '0.82rem', marginBottom: '10px' }}>{message}</p>}
            <table>
                <thead>
                    <tr>
                        <th>Prospect</th>
                        <th>Age</th>
                        <th>Deal</th>
                        <th>Potential</th>
                        <th>Next season</th>
                    </tr>
                </thead>
                <tbody>
                    {expiring.map((p) => {
                        const leaving = Boolean(p.releaseAtSeasonEnd);
                        const pending = p.pendingContract;
                        return (
                            <tr key={String(p.id)}>
                                <td>
                                    {p.name}
                                    {p.approachedBy && (
                                        <span style={{ display: 'block', fontSize: '0.72rem', color: 'var(--warn)' }}>
                                            Approached by {p.approachedBy}
                                        </span>
                                    )}
                                </td>
                                <td>{p.age}</td>
                                <td>{p.contract?.type || 'registration'}</td>
                                <td>{formatPlayerPotential(p).label}</td>
                                <td>
                                    {leaving ? (
                                        <span style={{ color: 'var(--down)' }}>
                                            {p.releaseReason === 'rejected'
                                                ? 'Turned down the offer: leaves'
                                                : 'Released: leaves'}
                                        </span>
                                    ) : pending ? (
                                        <span style={{ color: 'var(--up)' }}>
                                            {pending.type}, {pending.years}y
                                        </span>
                                    ) : (
                                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                            <button
                                                type="button"
                                                className="table-action"
                                                disabled={!open}
                                                onClick={() => setMessage(onDecideYouth(p.id, true))}
                                            >
                                                Retain
                                            </button>
                                            <button
                                                type="button"
                                                className="table-action"
                                                disabled={!open}
                                                onClick={() => setMessage(onDecideYouth(p.id, false))}
                                            >
                                                Release
                                            </button>
                                        </div>
                                    )}
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
};

export default RetainReleasePanel;
