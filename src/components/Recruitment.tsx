import React from 'react';
import { RECRUIT_ACTIONS, PROTECTION_ACTIONS, canRecruitExternally, eliteStatus, wonderkidSlots, wonderkidCount } from '../logic/recruitment';
import { money } from '../logic/constants';
import { displayPositionForAge } from '../logic/player';
import { recruitmentEstimate } from '../logic/scouting';
import { formatPlayerPotential } from '../logic/playerVisibility';
import Face from './Face';
import Icon from './Icon';
import { activateProps } from './a11y';
import type { Club, Player } from '../types/game';

const REVEAL_LABELS = ['Unknown', 'Glimpsed', 'Assessed', 'Fully Scouted'];

interface RecruitmentTargetItem {
    player: Player;
    status: string;
    currentClub?: string;
    distanceKm?: number;
    watched?: number;
    interest?: number;
    rivalBidder?: string | null;
    rivalInterest?: number;
}

interface RecruitmentActionMeta {
    name: string;
    cost: number;
    needsAgent?: boolean;
}

interface ProtectionActionMeta {
    name: string;
    cost: number;
    needsMentor?: boolean;
    wonderkid?: boolean;
}

interface RecruitmentProps {
    club: Club;
    targets: RecruitmentTargetItem[];
    onFindTargets: () => void;
    onRecruitAction: (playerId: number | string, actionId: string) => void;
    onProtectionAction: (playerId: number | string, actionId: string) => void;
    onPlayerClick?: (player: Player) => void;
    hasMentor?: boolean;
    message?: string;
}

const Recruitment = ({ club, targets, onFindTargets, onRecruitAction, onProtectionAction, onPlayerClick, hasMentor, message }: RecruitmentProps) => {
    const unlocked = canRecruitExternally(club);
    const elite = eliteStatus(club);
    const activeTargets = targets.filter(t => t.status === 'monitoring' || t.status === 'battle');
    const protectables = [...club.academy].sort((a, b) => b.potential - a.potential).slice(0, 8);
    const wonderkidSlotsLeft = wonderkidSlots(club) - wonderkidCount(club.academy);

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <div>
                    <h2 style={{ marginBottom: '8px' }}>Recruitment & Poaching</h2>
                    <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
                        {elite ? 'Elite Academy Status: 50% cheaper actions, self-applications active.' : 'Win recruitment battles for external talent — and protect your own.'}
                    </p>
                </div>
                <button className="primary-action" disabled={!unlocked} onClick={onFindTargets}>
                    {unlocked ? 'Scout External Talent' : 'Requires Academy Level 3'}
                </button>
            </div>
            {message && <p style={{ color: 'var(--accent-color)', fontWeight: 700, marginBottom: '16px' }}>{message}</p>}

            {!unlocked && (
                <div className="card" style={{ marginBottom: '32px' }}>
                    <h3>External recruitment locked</h3>
                    <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                        Upgrade your academy to Level 3 (Elite Academy) in the Facilities screen to recruit players from other academies.
                        Your own prospects can still be poached - protect them below.
                    </p>
                </div>
            )}

            {unlocked && (
                <div style={{ marginBottom: '40px' }}>
                    <h3 style={{ marginBottom: '16px' }}>Recruitment Targets</h3>
                    {activeTargets.length === 0 ? (
                        <div className="card"><p style={{ color: 'var(--text-secondary)', margin: 0 }}>No active targets. Scout external talent to begin.</p></div>
                    ) : activeTargets.map(target => {
                        const scoutLevel = target.player.scoutedLevel ?? 0;
                        const rating = recruitmentEstimate(target.player.skill, scoutLevel);
                        const potential = recruitmentEstimate(target.player.dynamicPotential ?? target.player.potential, scoutLevel);
                        return (
                        <div key={target.player.id} className="card" style={{ marginBottom: '16px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                                <div>
                                    <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                                        <Face seed={`${target.player.id}-${target.player.name}`} age={target.player.age} size={36} title={target.player.name} />
                                        <span role="button" style={{ cursor: 'pointer' }} {...activateProps(() => onPlayerClick?.({ ...target.player, watched: target.watched, isExternalRecruit: true }))}>{target.player.name}</span>{' '}
                                        <span className="stat-badge">{displayPositionForAge(target.player.position, target.player.age)}</span> <span className="stat-badge" style={{ background: 'rgba(255,255,255,0.05)', color: 'var(--text-secondary)' }}>{target.player.age} yrs</span>
                                    </h3>
                                    <p style={{ color: 'var(--text-secondary)', margin: '8px 0 0', fontSize: '0.85rem' }}>
                                        Current club: {target.currentClub} • {target.distanceKm}km away
                                        {' • '}Rating: {rating.label}
                                        {' • '}Potential: {potential.label}
                                        {' • '}Scouting: {REVEAL_LABELS[scoutLevel] || REVEAL_LABELS[0]} (watched {target.watched || 0}w)
                                        {target.rivalBidder && <strong style={{ color: 'var(--down)' }}> • {target.rivalBidder} interest: {target.rivalInterest}</strong>}
                                    </p>
                                </div>
                                <div style={{ minWidth: '180px' }}>
                                    <div className="progress-label"><span>Interest</span><span style={{ fontWeight: 800 }}>{target.interest}</span></div>
                                    <div className="progress-bar"><div className="progress-fill" style={{ width: `${target.interest}%` }}></div></div>
                                </div>
                            </div>
                            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '16px' }}>
                                {(Object.entries(RECRUIT_ACTIONS) as Array<[string, RecruitmentActionMeta]>).map(([actionId, action]) => (
                                    <button
                                        key={actionId}
                                        className="table-action"
                                        disabled={(Boolean(action.needsAgent) && !target.player.agent) || club.balance < action.cost * (elite ? 0.5 : 1)}
                                        onClick={() => onRecruitAction(target.player.id, actionId)}
                                        style={actionId === 'offerScholarship' ? { background: 'transparent', border: '1px solid var(--accent-color)', color: 'var(--accent-color)' } : undefined}
                                    >
                                        {action.name} ({money(action.cost * (elite ? 0.5 : 1))})
                                    </button>
                                ))}
                            </div>
                        </div>
                        );
                    })}
                </div>
            )}

            <h3 style={{ marginBottom: '16px' }}>Anti-Poaching Protection</h3>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '16px', fontSize: '0.9rem' }}>
                Rival clubs target your best prospects every week. Attachment above ~70 makes a player very hard to poach.
            </p>
            <table>
                <thead>
                    <tr>
                        <th>Prospect</th>
                        <th>Age</th>
                        <th>Potential</th>
                        <th>Attachment</th>
                        <th>Protection</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    {protectables.map(p => (
                        <tr key={p.id} {...activateProps(() => onPlayerClick?.(p))} style={{ cursor: 'pointer' }}>
                            <td><div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}><Face seed={`${p.id}-${p.name}`} age={p.age} size={28} title={p.name} /><strong>{p.name}</strong></div></td>
                            <td>{p.age}</td>
                            <td>{formatPlayerPotential(p).label}</td>
                            <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                    <span style={{ fontWeight: 800, color: (p.homegrownAttachment || 50) >= 70 ? 'var(--success-color)' : (p.homegrownAttachment || 50) < 45 ? 'var(--danger-color)' : 'var(--text-color)' }}>{p.homegrownAttachment || 50}</span>
                                    <div className="progress-bar" style={{ flexGrow: 1, height: '6px' }}>
                                        <div className="progress-fill" style={{ width: `${p.homegrownAttachment || 50}%` }}></div>
                                    </div>
                                </div>
                            </td>
                            <td>
                                <div style={{ display: 'flex', gap: '7px', alignItems: 'center', color: 'var(--paper-dim)' }}>
                                    {p.protection?.loyaltyProgramme && <Icon name="handshake" size={14} title="Loyalty programme" />}
                                    {p.protection?.familySupport && <Icon name="squad" size={14} title="Family support" />}
                                    {p.mentorId && <Icon name="star" size={14} title="Mentored" />}
                                    {(p.promises || []).length > 0 && <Icon name="contracts" size={14} title="Promise made" />}
                                    {!p.protection?.loyaltyProgramme && !p.protection?.familySupport && !p.mentorId && (p.promises || []).length === 0 && <span style={{ color: 'var(--paper-faint)' }}>—</span>}
                                </div>
                            </td>
                            <td onClick={e => e.stopPropagation()}>
                                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                    {(Object.entries(PROTECTION_ACTIONS) as Array<[string, ProtectionActionMeta]>).map(([actionId, action]) => (
                                        <button
                                            key={actionId}
                                            className="table-action"
                                            style={{ fontSize: '0.68rem', padding: '4px 8px' }}
                                            disabled={(Boolean(action.needsMentor) && !hasMentor)
                                                || club.balance < action.cost
                                                || (Boolean(action.wonderkid) && (Boolean(p.protection?.wonderkidStatus) || wonderkidSlotsLeft <= 0))}
                                            onClick={() => onProtectionAction(p.id, actionId)}
                                            title={action.wonderkid
                                                ? (p.protection?.wonderkidStatus ? 'Already protected' : `${money(action.cost)} · ${wonderkidSlotsLeft} slot(s) left`)
                                                : action.cost ? money(action.cost) : 'Free'}
                                        >
                                            {action.wonderkid && p.protection?.wonderkidStatus ? 'Protected' : action.name}
                                        </button>
                                    ))}
                                </div>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

export default Recruitment;
