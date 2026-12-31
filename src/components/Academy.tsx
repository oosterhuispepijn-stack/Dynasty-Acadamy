import React from 'react';
import { splitAcademyByAgeGroup, promotionCheck } from '../logic/youth';
import { toGrade } from '../logic/constants';
import { visibilityForAge } from '../logic/player';
import { canShowEliteBadge } from '../logic/playerVisibility';
import Face from './Face';
import Icon from './Icon';
import { activateProps } from './a11y';
import { displayPosition, posBadgeClass } from './uiHelpers';
import { AcademyPipeline } from './Charts';
import RetainReleasePanel from './RetainReleasePanel';
import type { Player } from '../types/game';

const GROUP_DESCRIPTIONS: Record<string, string> = {
    U13: 'Ages 13-14. Partial visibility: raw grades only. Potential unknown.',
    U15: 'Ages 15-16. Potential revealed as a range. Personalities are emerging.',
    U17: 'Ages 17-18. Mentoring, loans, professional contracts, and first-team promotion unlock here.',
    U19: 'Ages 19-20. Polished prospects on the cusp of senior football.',
    U21: 'Age 21. Reserve bridge to senior football.'
};

const PotentialCell = ({ player }: { player: Player }) => {
    const visibility = visibilityForAge(player.age);
    if (visibility.grades) {
        return <span className="stat-badge grade-pill">{toGrade(player.potential)}</span>;
    }
    if (visibility.showPotential === 'range') {
        const low = Math.max(1, Math.floor(player.potential / 10) * 10 - 5);
        return <span className="mono" style={{ color: 'var(--spot)', fontWeight: 700 }}>{low}–{Math.min(99, low + 15)}</span>;
    }
    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span className="mono" style={{ minWidth: '24px', fontWeight: 800, color: 'var(--spot)' }}>{player.dynamicPotential ?? player.potential}</span>
            <div className="progress-bar" style={{ flexGrow: 1, height: '6px' }}>
                <div className="progress-fill" style={{ width: `${player.dynamicPotential ?? player.potential}%`, background: 'var(--spot)' }}></div>
            </div>
        </div>
    );
};

const RatingCell = ({ player }: { player: Player }) => {
    const visibility = visibilityForAge(player.age);
    if (!visibility.showRating) {
        return <span className="stat-badge grade-pill">{toGrade(player.skill)}</span>;
    }
    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span className="mono" style={{ minWidth: '24px', fontWeight: 800 }}>{player.skill}</span>
            <div className="progress-bar" style={{ flexGrow: 1, height: '6px' }}>
                <div className="progress-fill" style={{ width: `${player.skill}%`, background: 'var(--up)' }}></div>
            </div>
        </div>
    );
};

export interface AcademyProps {
    academy: Player[];
    week?: number;
    onPlayerClick: (player: Player) => void;
    onPromote: (playerId: number | string) => void;
    onDecideYouth: (id: number | string, retain: boolean) => string;
    compareIds?: Array<number | string>;
    onToggleCompare: (playerId: number | string) => void;
}

const Academy = ({ academy, week, onPlayerClick, onPromote, onDecideYouth, compareIds, onToggleCompare }: AcademyProps) => {
    const groups = splitAcademyByAgeGroup(academy);
    const schoolAge = academy.filter(p => p.age <= 16);
    const avgAcademics = schoolAge.length
        ? Math.round(schoolAge.reduce((sum, p) => sum + (p.academics ?? 60), 0) / schoolAge.length)
        : 0;
    const atRiskStudents = schoolAge.filter(p => (p.academics ?? 60) < 55);

    return (
        <div>
            <h2 style={{ marginBottom: '8px' }}>Youth Academy</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>
                {academy.length} prospects across the age groups. Promotion requires age 17+, a professional contract, and a 45+ rating.
            </p>

            <div style={{ display: 'grid', gap: '24px', marginBottom: '28px' }}>
                <AcademyPipeline academy={academy} onSelectPlayer={onPlayerClick} width={1000} />
                {schoolAge.length > 0 && (
                    <div className="card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: atRiskStudents.length > 0 ? '12px' : 0 }}>
                            <div>
                                <h3 style={{ margin: 0 }}>Academic Welfare</h3>
                                <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                                    {schoolAge.length} school-age prospect{schoolAge.length === 1 ? '' : 's'} (U13–U16) · Avg standing: <strong>{avgAcademics}/100</strong>
                                </p>
                            </div>
                            <span className={`status-pill ${atRiskStudents.length > 0 ? 'status-warn' : 'status-up'}`}>
                                {atRiskStudents.length > 0 ? `${atRiskStudents.length} at risk (<55)` : 'All on track'}
                            </span>
                        </div>
                        {atRiskStudents.length > 0 && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                {atRiskStudents.map(p => (
                                    <button
                                        key={p.id}
                                        type="button"
                                        className="table-action"
                                        onClick={() => onPlayerClick(p)}
                                    >
                                        {p.name} ({p.age}y · {p.academics ?? 60})
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                )}
                <RetainReleasePanel academy={academy} week={week || 1} onDecideYouth={onDecideYouth} />
            </div>

            {Object.entries(groups).map(([groupId, players]) => players.length > 0 && (
                <div key={groupId} style={{ marginBottom: '36px' }}>
                    <h3 style={{ marginBottom: '4px' }}>{groupId} <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 400 }}>({players.length} players)</span></h3>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', marginBottom: '12px' }}>{GROUP_DESCRIPTIONS[groupId]}</p>
                    <table>
                        <thead>
                            <tr>
                                <th></th>
                                <th>Prospect</th>
                                <th>Pos</th>
                                <th>Age</th>
                                <th>Rating</th>
                                <th>Potential</th>
                                <th>Morale</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {players.map(p => {
                                const check = promotionCheck(p);
                                return (
                                    <tr key={p.id} {...activateProps(() => onPlayerClick(p))}>
                                        <td onClick={e => e.stopPropagation()}>
                                            <input
                                                type="checkbox"
                                                aria-label={`Compare ${p.name}`}
                                                title="Add to comparison"
                                                checked={compareIds?.includes(p.id) ?? false}
                                                onChange={() => onToggleCompare(p.id)}
                                            />
                                        </td>
                                        <td>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                <Face seed={`${p.id}-${p.name}`} age={p.age} size={30} title={p.name} />
                                                <div>
                                                    <div style={{ fontWeight: 700 }}>
                                                        {p.name}
                                                        {p.loanedTo && <span className="stat-badge" style={{ marginLeft: '8px', fontSize: '0.6rem' }}>ON LOAN</span>}
                                                        {p.injury && p.injury.weeksOut > 0 && <Icon name="injury" size={14} title="Injured" style={{ marginLeft: '8px', color: 'var(--down)', verticalAlign: 'middle' }} />}
                                                        {p.protection?.wonderkidStatus && <Icon name="shield" size={14} title="Wonderkid Protection" style={{ marginLeft: '6px', color: 'var(--up)', verticalAlign: 'middle' }} />}
                                                        {canShowEliteBadge(p) && p.potential >= 88 && <Icon name="star" size={14} title="Elite potential" style={{ marginLeft: '6px', color: 'var(--tier-good)', verticalAlign: 'middle' }} />}
                                                    </div>
                                                    <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                                                        {p.contract?.type === 'professional' ? 'Pro contract' : 'Scholarship'}
                                                        {p.development?.lastMatchRating ? ` • Last match: ${p.development.lastMatchRating}` : ''}
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                        <td><span className={posBadgeClass(p)}>{displayPosition(p)}</span></td>
                                        <td>{p.age}</td>
                                        <td><RatingCell player={p} /></td>
                                        <td><PotentialCell player={p} /></td>
                                        <td>
                                            <span style={{ fontWeight: 700, color: (p.morale ?? 75) >= 65 ? 'var(--success-color)' : (p.morale ?? 75) < 45 ? 'var(--danger-color)' : 'var(--text-color)' }}>
                                                {p.morale ?? 75}
                                            </span>
                                        </td>
                                        <td>
                                            <button
                                                title={check.allowed ? 'Promote to first team' : check.reason}
                                                disabled={!check.allowed}
                                                style={{
                                                    background: check.allowed ? 'var(--accent-color)' : 'rgba(255,255,255,0.06)',
                                                    color: check.allowed ? '#0a0e17' : 'var(--text-secondary)',
                                                    border: 'none', borderRadius: '10px', padding: '6px 14px',
                                                    fontSize: '0.75rem', fontWeight: 800,
                                                    cursor: check.allowed ? 'pointer' : 'not-allowed'
                                                }}
                                                onClick={(e) => { e.stopPropagation(); if (check.allowed) onPromote(p.id); }}
                                            >
                                                {check.allowed ? 'PROMOTE' : 'NOT READY'}
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            ))}
            {academy.length === 0 && (
                <div className="card"><p style={{ color: 'var(--text-secondary)', margin: 0 }}>The academy is empty. New intakes arrive each season.</p></div>
            )}
        </div>
    );
};

export default Academy;
