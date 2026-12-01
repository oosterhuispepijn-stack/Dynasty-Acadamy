import React, { useState } from 'react';
import { TRANSFER_WINDOWS } from '../logic/constants.js';
import { capacity, isClubTrained, isExempt, isHomegrown, windowKey } from '../logic/registration.ts';
import { LIST_CLUB_TRAINED_MIN, LIST_HOMEGROWN_MIN, SQUAD_LIST_PLACES } from '../logic/rules.ts';
import type { Club, Player, World } from '../types/game.ts';
import { displayPosition, posBadgeClass } from './uiHelpers.ts';

interface RegistrationProps {
    club: Club;
    world: World;
    season: number;
    week: number;
    onSetRegistered: (id: number | string, on: boolean, continental: boolean) => string;
    onAutoRegister: () => void;
    onConfirmRegistration: () => string;
    onPlayerClick?: (player: Player) => void;
}

const Registration: React.FC<RegistrationProps> = ({
    club,
    world,
    season,
    week,
    onSetRegistered,
    onAutoRegister,
    onConfirmRegistration,
    onPlayerClick
}) => {
    const [message, setMessage] = useState('');
    const squad = club.squad || [];
    const domestic = club.registration?.domestic || [];
    const continentalIds = club.registration?.continental || [];
    const hasContinental = Boolean(world.continental);

    const listed = squad.filter((p) => !isExempt(p) && domestic.includes(p.id));
    const cap = capacity(listed);
    const ct = listed.filter((p) => isClubTrained(p)).length;
    const hg = listed.filter((p) => isHomegrown(p)).length;

    const currentWindowKey = windowKey(season, week);
    const confirmed = club.registration?.confirmedWindow === currentWindowKey && currentWindowKey !== null;
    let status: string;
    if (currentWindowKey) {
        const win = TRANSFER_WINDOWS.find((w) => week >= w.from && week <= w.to);
        const endWeek = win?.to ?? week;
        status = confirmed
            ? `Lists confirmed for this window. You can still change them until the end of week ${endWeek}.`
            : `The window is open: confirm your lists by the end of week ${endWeek}, or the strongest legal lists are registered for you.`;
    } else {
        status = 'Lists are locked until the next transfer window. A player can only be added if a legal place is free.';
    }

    const rows = [...squad].sort((a, b) => (b.skill ?? 0) - (a.skill ?? 0));

    return (
        <div>
            <h2 style={{ marginBottom: '8px' }}>Squad registration</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '16px', maxWidth: '760px' }}>
                Up to {SQUAD_LIST_PLACES} senior places. A full list needs {LIST_HOMEGROWN_MIN} homegrown players, at least{' '}
                {LIST_CLUB_TRAINED_MIN} of them club-trained; every missing one costs a place. Players aged 21 or under need no
                place. Unregistered players cannot play.
            </p>

            <div
                className="card"
                style={{ marginBottom: '20px', display: 'flex', flexWrap: 'wrap', gap: '24px', alignItems: 'center' }}
            >
                <div>
                    <span className="stat-label">Places used </span>
                    <strong>
                        {listed.length} / {cap}
                    </strong>
                </div>
                <div>
                    <span className="stat-label">Homegrown listed </span>
                    <strong>{hg}</strong>
                </div>
                <div>
                    <span className="stat-label">Club-trained listed </span>
                    <strong>{ct}</strong>
                </div>
                <div style={{ flex: '1 1 280px', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>{status}</div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                        type="button"
                        className="table-action"
                        onClick={() => {
                            onAutoRegister();
                            setMessage('Strongest legal lists registered.');
                        }}
                    >
                        Auto-register
                    </button>
                    {currentWindowKey && (
                        <button
                            type="button"
                            className="primary-action"
                            onClick={() => setMessage(onConfirmRegistration())}
                        >
                            Confirm lists
                        </button>
                    )}
                </div>
            </div>

            {message && <p style={{ fontSize: '0.85rem', marginBottom: '12px' }}>{message}</p>}

            <table>
                <thead>
                    <tr>
                        <th>Player</th>
                        <th>Pos</th>
                        <th>Age</th>
                        <th>Rating</th>
                        <th>Status</th>
                        <th>League &amp; cups</th>
                        {hasContinental && <th>Continental</th>}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((p) => {
                        const exempt = isExempt(p);
                        const inDom = domestic.includes(p.id);
                        const inCont = continentalIds.includes(p.id);
                        const trained = isClubTrained(p)
                            ? 'Club-trained'
                            : isHomegrown(p)
                                ? 'Homegrown'
                                : '';
                        return (
                            <tr key={String(p.id)}>
                                <td>
                                    {onPlayerClick ? (
                                        <button
                                            type="button"
                                            className="row-button"
                                            style={{ fontWeight: 600, cursor: 'pointer' }}
                                            onClick={() => onPlayerClick(p)}
                                        >
                                            {p.name}
                                        </button>
                                    ) : (
                                        p.name
                                    )}
                                </td>
                                <td>
                                    <span className={posBadgeClass(p)}>{displayPosition(p)}</span>
                                </td>
                                <td>{p.age}</td>
                                <td>{p.skill}</td>
                                <td style={{ color: 'var(--text-secondary)' }}>{trained}</td>
                                <td>
                                    {exempt ? (
                                        <span style={{ color: 'var(--text-secondary)' }}>No place needed (U22)</span>
                                    ) : (
                                        <button
                                            type="button"
                                            className="table-action"
                                            style={{ color: inDom ? 'var(--up)' : 'var(--text-secondary)' }}
                                            onClick={() => setMessage(onSetRegistered(p.id, !inDom, false))}
                                        >
                                            {inDom ? 'Registered' : 'Not registered'}
                                        </button>
                                    )}
                                </td>
                                {hasContinental && (
                                    <td>
                                        {exempt ? (
                                            <span style={{ color: 'var(--text-secondary)' }}>U22</span>
                                        ) : (
                                            <button
                                                type="button"
                                                className="table-action"
                                                style={{ color: inCont ? 'var(--up)' : 'var(--text-secondary)' }}
                                                onClick={() => setMessage(onSetRegistered(p.id, !inCont, true))}
                                            >
                                                {inCont ? 'Registered' : 'Not registered'}
                                            </button>
                                        )}
                                    </td>
                                )}
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
};

export default Registration;
