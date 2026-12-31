import React, { useState } from 'react';
import { displayPositionForAge, positions as ALL_POSITIONS } from '../logic/player';
import { scoutAccuracy, accuracyTier, scoutedEstimate, recruitmentEstimate } from '../logic/scouting';
import { maskScoutedTarget } from '../logic/playerVisibility';
import { SCOUT_COUNTRIES, scoutMissionQuote, scoutCountryName, MISSION_DURATION_WEEKS, MIN_SCOUT_BUDGET } from '../logic/scoutingMissions';
import { money } from '../logic/constants';
import Face from './Face';
import { activateProps } from './a11y';
import type { Player } from '../types/game';

const REVEAL_LABELS = ['Unknown', 'Glimpsed', 'Assessed', 'Fully Scouted'];

interface ScoutMission {
    id: string | number;
    country: string;
    budget: number;
    positions?: string[];
    weeksRemaining: number;
}

interface StartMissionPayload {
    country: string;
    budget: number;
    positions: string[];
}

interface RecruitmentTargetItem {
    player: Player;
    status: string;
    currentClub?: string;
    watched?: number;
}

interface ScoutReportPlayer extends Player {
    watched?: number;
    scoutGrade?: number;
    askingPrice: number;
}

interface ScoutMissionsProps {
    missions: ScoutMission[];
    onStartMission?: (payload: StartMissionPayload) => void;
    message?: string;
    balance: number;
}

// Dispatch overseas scouts: pick a country, a budget, and a position brief; a
// report of prospects lands on the shortlist four weeks later.
const ScoutMissions = ({ missions, onStartMission, message, balance }: ScoutMissionsProps) => {
    const [country, setCountry] = useState<string>(SCOUT_COUNTRIES[0].id);
    const [budget, setBudget] = useState<string | number>(25000);
    const [brief, setBrief] = useState<string[]>([]);

    const numericBudget = Number(budget) || 0;
    const quote = scoutMissionQuote(numericBudget, country);
    const togglePosition = (pos: string) => setBrief(prev => prev.includes(pos) ? prev.filter(p => p !== pos) : [...prev, pos]);
    const canSend = numericBudget >= MIN_SCOUT_BUDGET && numericBudget <= balance;

    return (
        <div style={{ marginBottom: '40px' }}>
            <h3 style={{ marginBottom: '8px' }}>Overseas Scouting Missions</h3>
            <p style={{ color: 'var(--text-secondary)', margin: '0 0 16px', fontSize: '0.85rem' }}>
                Send scouts abroad with a budget and a position brief. They file a report in {MISSION_DURATION_WEEKS} weeks — more money finds more, and better, prospects. Markets vary: talent-rich nations cost more per find.
            </p>

            <div className="card" style={{ marginBottom: '16px', display: 'grid', gap: '16px' }}>
                <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                        Country
                        <select className="text-input" style={{ display: 'block', marginTop: '4px', minWidth: '200px' }} value={country} onChange={e => setCountry(e.target.value)}>
                            {SCOUT_COUNTRIES.map(c => <option key={c.id} value={c.id}>{c.name} — {c.region}</option>)}
                        </select>
                    </label>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                        Budget
                        <input className="text-input" style={{ display: 'block', width: '160px', marginTop: '4px' }} type="number" min={MIN_SCOUT_BUDGET} step={5000} value={budget} onChange={e => setBudget(e.target.value)} />
                    </label>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                        Expected report:<br />
                        <strong style={{ color: 'var(--accent-color)' }}>~{quote.count} prospect{quote.count === 1 ? '' : 's'} · {quote.qualityLabel}</strong>
                    </div>
                </div>

                <div>
                    <p style={{ margin: '0 0 6px', fontSize: '0.72rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 800 }}>
                        Position brief {brief.length === 0 && <span style={{ fontWeight: 400, textTransform: 'none' }}>(none selected = scout any position)</span>}
                    </p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {ALL_POSITIONS.map(pos => (
                            <button
                                key={pos}
                                type="button"
                                className="stat-badge"
                                onClick={() => togglePosition(pos)}
                                style={{
                                    cursor: 'pointer', fontSize: '0.7rem', padding: '4px 10px',
                                    background: brief.includes(pos) ? 'var(--accent-color)' : 'rgba(255,255,255,0.05)',
                                    color: brief.includes(pos) ? '#0a0e17' : 'var(--text-secondary)',
                                    fontWeight: brief.includes(pos) ? 800 : 600
                                }}
                            >
                                {pos}
                            </button>
                        ))}
                    </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                    <button
                        className="primary-action"
                        disabled={!canSend}
                        onClick={() => onStartMission?.({ country, budget: Number(budget), positions: brief })}
                    >
                        {numericBudget > balance ? 'Not enough funds' : `Send Scouts (${money(numericBudget)})`}
                    </button>
                    {message && <span style={{ color: 'var(--accent-color)', fontWeight: 700, fontSize: '0.85rem' }}>{message}</span>}
                </div>
            </div>

            {(missions || []).length > 0 && (
                <div className="card">
                    <p style={{ margin: '0 0 10px', fontSize: '0.72rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 800 }}>Active missions</p>
                    {missions.map(m => (
                        <div key={m.id} className="control-row">
                            <span>
                                <strong>{scoutCountryName(m.country)}</strong> · {money(m.budget)}
                                <span style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', marginLeft: '8px' }}>
                                    {m.positions?.length ? m.positions.join(', ') : 'Any position'}
                                </span>
                            </span>
                            <strong style={{ color: 'var(--accent-color)', fontSize: '0.8rem' }}>
                                {m.weeksRemaining} week{m.weeksRemaining === 1 ? '' : 's'} to report
                            </strong>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

interface ScoutingProps {
    reports: ScoutReportPlayer[];
    onGenerateReports: () => void;
    onShortlist: (playerId: number | string) => void;
    onDismiss: (playerId: number | string) => void;
    transferTargets: Player[];
    recruitmentTargets?: RecruitmentTargetItem[];
    staffRevealLevel?: number;
    onPlayerClick?: (player: Player) => void;
    missions?: ScoutMission[];
    onStartMission?: (payload: StartMissionPayload) => void;
    missionMessage?: string;
    balance?: number;
}

const Scouting = ({
    reports,
    onGenerateReports,
    onShortlist,
    onDismiss,
    transferTargets,
    recruitmentTargets,
    staffRevealLevel = 0,
    onPlayerClick,
    missions = [],
    onStartMission,
    missionMessage,
    balance = 0
}: ScoutingProps) => {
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

            <ScoutMissions missions={missions} onStartMission={onStartMission} message={missionMessage} balance={balance} />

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
                            const grade = scoutedEstimate(player.scoutGrade ?? player.skill, accuracy);
                            const potential = scoutedEstimate(player.potential, accuracy);
                            return (
                                <tr key={player.id} {...activateProps(() => onPlayerClick?.(maskScoutedTarget(player, staffRevealLevel)))} style={{ cursor: 'pointer' }}>
                                    <td><div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}><Face seed={`${player.id}-${player.name}`} age={player.age} size={28} title={player.name} /><strong>{player.name}</strong></div></td>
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
                            <tr key={target.player.id} {...activateProps(() => onPlayerClick?.({ ...target.player, watched: target.watched, isExternalRecruit: true }))} style={{ cursor: 'pointer' }}>
                                <td><div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}><Face seed={`${target.player.id}-${target.player.name}`} age={target.player.age} size={28} title={target.player.name} /><strong>{target.player.name}</strong></div></td>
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
