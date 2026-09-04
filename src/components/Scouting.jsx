import React from 'react';
import { displayPositionForAge } from '../logic/player';
import { scoutAccuracy, accuracyTier, scoutedEstimate, recruitmentEstimate } from '../logic/scouting';

const REVEAL_LABELS = ['Unknown', 'Glimpsed', 'Assessed', 'Fully Scouted'];

const Scouting = ({ reports, onGenerateReports, onShortlist, onDismiss, transferTargets, recruitmentTargets, staffRevealLevel = 0, onPlayerClick }) => {
    const shortlistedIds = new Set(transferTargets.map(p => p.id));
    const activeRecruitmentTargets = (recruitmentTargets || []).filter(t => t.status === 'monitoring' || t.status === 'battle');

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
                <div>
                    <h2 style={{ marginBottom: '8px' }}>Scouting</h2>
                    <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
                        Find youth prospects and first-team targets. Scouting costs time, not money — reports sharpen every week a prospect stays on your radar.
                    </p>
                </div>
                <button className="primary-action" onClick={onGenerateReports}>Send Scouts Out</button>
            </div>

            {reports.length === 0 ? (
                <div className="card">
                    <h3>No Active Reports</h3>
                    <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>Send your scouts out to start tracking a fresh batch of players. Leave them on this list — accuracy improves with time, for free.</p>
                </div>
            ) : (
                <table>
                    <thead>
                        <tr>
                            <th>Player</th>
                            <th>Pos</th>
                            <th>Age</th>
                            <th>Grade</th>
                            <th>Potential</th>
                            <th>Price</th>
                            <th>Accuracy</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {reports.map(player => {
                            const accuracy = scoutAccuracy(player.watched, staffRevealLevel);
                            const grade = scoutedEstimate(player.scoutGrade, accuracy);
                            const potential = scoutedEstimate(player.potential, accuracy);
                            return (
                                <tr key={player.id} onClick={() => onPlayerClick?.(player)} style={{ cursor: 'pointer' }}>
                                    <td><strong>{player.name}</strong></td>
                                    <td><span className="stat-badge">{displayPositionForAge(player.position, player.age)}</span></td>
                                    <td>{player.age}</td>
                                    <td>{grade.label}</td>
                                    <td>{potential.label}</td>
                                    <td>${player.askingPrice.toLocaleString()}</td>
                                    <td>
                                        <span style={{ color: accuracy >= 85 ? 'var(--success-color)' : accuracy >= 50 ? 'var(--text-color)' : 'var(--text-secondary)', fontWeight: 700, fontSize: '0.75rem' }}>
                                            {accuracyTier(accuracy)} ({accuracy}%)
                                        </span>
                                    </td>
                                    <td onClick={e => e.stopPropagation()}>
                                        <div style={{ display: 'flex', gap: '6px' }}>
                                            <button
                                                className="table-action"
                                                disabled={shortlistedIds.has(player.id)}
                                                onClick={() => onShortlist(player.id)}
                                            >
                                                {shortlistedIds.has(player.id) ? 'Shortlisted' : 'Shortlist'}
                                            </button>
                                            <button className="table-action" onClick={() => onDismiss(player.id)} title="Say no — stop tracking this player">
                                                Say No
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            )}

            <h3 style={{ margin: '40px 0 12px' }}>Academy Recruitment Targets</h3>
            <p style={{ color: 'var(--text-secondary)', margin: '0 0 16px', fontSize: '0.85rem' }}>
                Prospects your academy is chasing (see Recruitment to act on them). Their hidden attributes reveal the same way — free, just watched over time.
            </p>
            {activeRecruitmentTargets.length === 0 ? (
                <div className="card">
                    <p style={{ color: 'var(--text-secondary)', margin: 0 }}>No active academy recruitment targets. Scout external talent from the Recruitment screen to begin.</p>
                </div>
            ) : (
                <table>
                    <thead>
                        <tr>
                            <th>Player</th>
                            <th>Pos</th>
                            <th>Age</th>
                            <th>Current Club</th>
                            <th>Rating / Potential</th>
                            <th>Scouting</th>
                        </tr>
                    </thead>
                    <tbody>
                        {activeRecruitmentTargets.map(target => {
                            const scoutLevel = target.player.scoutedLevel ?? 0;
                            const rating = recruitmentEstimate(target.player.skill, scoutLevel);
                            const potential = recruitmentEstimate(target.player.dynamicPotential ?? target.player.potential, scoutLevel);
                            return (
                            <tr key={target.player.id} onClick={() => onPlayerClick?.({ ...target.player, watched: target.watched, isExternalRecruit: true })} style={{ cursor: 'pointer' }}>
                                <td><strong>{target.player.name}</strong></td>
                                <td><span className="stat-badge">{displayPositionForAge(target.player.position, target.player.age)}</span></td>
                                <td>{target.player.age}</td>
                                <td>{target.currentClub}</td>
                                <td>{rating.label} / {potential.label}</td>
                                <td style={{ fontSize: '0.75rem' }}>{REVEAL_LABELS[scoutLevel] || REVEAL_LABELS[0]} (watched {target.watched || 0}w)</td>
                            </tr>
                            );
                        })}
                    </tbody>
                </table>
            )}
        </div>
    );
};

export default Scouting;
