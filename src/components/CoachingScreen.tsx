import React, { useMemo, useState } from 'react';
import { money, STAFF_ROLES } from '../logic/constants';
import { migrateStaffMember } from '../logic/staff';
import {
    COACHING_ROLES,
    COURSE_COST,
    coachingCoverage,
    coachingSlots,
    coachingStaffCount,
    renewalTerms,
    signingFee
} from '../logic/coaching';
import Face from './Face';
import type { Club, StaffMember } from '../types/game';

const Stars = ({ value }: { value: number }) => {
    if (!value) return <span style={{ color: 'var(--danger-color)', fontWeight: 700, fontSize: '0.75rem' }}>No coach</span>;
    const full = Math.floor(value);
    const half = value - full >= 0.5;
    return (
        <span aria-label={`${value} out of 5 stars`} title={`${value} / 5`} style={{ color: 'var(--accent-color)', letterSpacing: '1px' }}>
            {'★'.repeat(full)}{half ? '½' : ''}
            <span style={{ color: 'var(--text-secondary)', opacity: 0.4 }}>{'★'.repeat(5 - full - (half ? 1 : 0))}</span>
        </span>
    );
};

const roleName = (role: string | undefined): string => (role && STAFF_ROLES[role]?.name) || role || '';

export interface CoachingScreenProps {
    club: Club;
    season: number;
    staffMarket?: StaffMember[];
    onHire: (staffId: number | string) => void;
    onFire: (staffId: number | string) => void;
    onRenew: (staffId: number | string) => void;
    onCourse: (staffId: number | string) => void;
    message?: string;
}

const CoachingScreen = ({ club, season, staffMarket, onHire, onFire, onRenew, onCourse, message }: CoachingScreenProps) => {
    const [confirmReleaseId, setConfirmReleaseId] = useState<number | string | null>(null);
    const coverage = useMemo(() => coachingCoverage(club), [club]);
    const slots = coachingSlots(club);
    const used = coachingStaffCount(club);
    const permanent = useMemo(
        () => Object.entries(club.staff || {})
            .filter(([role, s]) => Boolean(s && s.name && COACHING_ROLES.includes(role as never)))
            .map(([role, s]) => migrateStaffMember({ ...s, role, id: `legacy-${role}` })),
        [club.staff]
    );
    const hired = useMemo(
        () => (club.staffList || []).filter(s => Boolean(s.role && COACHING_ROLES.includes(s.role as never))).map(migrateStaffMember),
        [club.staffList]
    );
    const market = useMemo(() => (staffMarket || []).map(migrateStaffMember), [staffMarket]);
    const bestCandidate = (role: string) => market
        .filter(s => s.role === role)
        .sort((a, b) => (b.rating || 0) - (a.rating || 0))[0];
    const covered = coverage.filter(c => c.ability > 0).length;
    const wages = [...permanent, ...hired].reduce((sum, s) => sum + (s.wage || 0), 0);
    const full = used >= slots;

    return (
        <div>
            <h2 style={{ marginBottom: '8px' }}>Coaching</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '24px', maxWidth: '72ch' }}>
                Each area needs its own coach. Specialists add growth for the players they work with on top of the first-team coach,
                and age-group coaches do the same in the academy — a full department beats one star coach.
                Your Training Ground and Youth Campus decide how many coaches you can employ.
            </p>
            {message && <p style={{ color: 'var(--accent-color)', fontWeight: 700, marginBottom: '16px' }}>{message}</p>}

            <div className="grid-container" style={{ marginBottom: '32px' }}>
                <div className="card">
                    <h3>Coaching posts</h3>
                    <p className="stat-value">{used} / {slots}</p>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>3 + Training Ground level + Youth Campus level.</p>
                </div>
                <div className="card">
                    <h3>Areas covered</h3>
                    <p className="stat-value">{covered} / {coverage.length}</p>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>Uncovered areas get no specialist growth.</p>
                </div>
                <div className="card">
                    <h3>Coaching wages</h3>
                    <p className="stat-value">{money(wages)}</p>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>Per week, across the department.</p>
                </div>
            </div>

            <h3 style={{ marginBottom: '12px' }}>Coverage</h3>
            <table style={{ marginBottom: '32px' }}>
                <thead>
                    <tr><th>Area</th><th>Coach</th><th>Quality</th><th>Works with</th><th>Effect</th><th>Fill the gap</th></tr>
                </thead>
                <tbody>
                    {coverage.map(({ area, ability, stars, coach, players }) => {
                        const candidate = ability ? null : bestCandidate(area.role);
                        return (
                            <tr key={area.id}>
                                <td><strong>{area.label}</strong><div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>{roleName(area.role)}</div></td>
                                <td>{coach || <span style={{ color: 'var(--text-secondary)' }}>—</span>}</td>
                                <td><Stars value={stars} /></td>
                                <td>{players} {area.squad === 'senior' ? 'senior' : 'academy'} player{players === 1 ? '' : 's'}</td>
                                <td style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{area.effect}</td>
                                <td>
                                    {ability ? (
                                        <span style={{ fontSize: '0.75rem', color: 'var(--success-color)', fontWeight: 700 }}>Covered</span>
                                    ) : candidate ? (
                                        <button
                                            className="table-action"
                                            disabled={full || club.balance < signingFee(candidate)}
                                            title={full ? 'No coaching post free' : `Signing fee ${money(signingFee(candidate))}, ${money(candidate.wage)}/w`}
                                            onClick={() => onHire(candidate.id!)}
                                        >
                                            Hire {candidate.name} ({candidate.rating})
                                        </button>
                                    ) : (
                                        <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>No one on the market</span>
                                    )}
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>

            <h3 style={{ marginBottom: '12px' }}>Your coaches</h3>
            <table>
                <thead>
                    <tr><th>Coach</th><th>Role</th><th>Rating</th><th>Wage</th><th>Contract</th><th>Actions</th></tr>
                </thead>
                <tbody>
                    {permanent.map(s => (
                        <tr key={s.id}>
                            <td><div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}><Face seed={`${s.id}-${s.name}`} age={s.age} size={28} title={s.name} /><strong>{s.name}</strong></div></td>
                            <td>{roleName(s.role)}</td>
                            <td>{s.rating}</td>
                            <td>{money(s.wage)}/w</td>
                            <td style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Club staff</td>
                            <td style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>—</td>
                        </tr>
                    ))}
                    {hired.map(s => {
                        const contract = s.contract as { years?: number } | undefined;
                        const years = contract?.years ?? 2;
                        const terms = renewalTerms(s);
                        const coursed = s.lastCourseSeason === season;
                        return (
                            <tr key={s.id}>
                                <td><div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}><Face seed={`${s.id}-${s.name}`} age={s.age} size={28} title={s.name} /><strong>{s.name}</strong></div></td>
                                <td>{roleName(s.role)}</td>
                                <td>{s.rating}</td>
                                <td>{money(s.wage)}/w</td>
                                <td style={{ color: years <= 1 ? 'var(--danger-color)' : undefined, fontWeight: years <= 1 ? 700 : 400 }}>
                                    {years} season{years === 1 ? '' : 's'}{years <= 1 ? ' — final year' : ''}
                                </td>
                                <td>
                                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                        <button className="table-action" title={`+2 seasons at ${money(terms.wage)}/w, fee ${money(terms.fee)}`} disabled={club.balance < terms.fee} onClick={() => onRenew(s.id!)}>
                                            Renew ({money(terms.fee)})
                                        </button>
                                        <button className="table-action" title="+4 to the two attributes that matter most for the role, once a season" disabled={coursed || club.balance < COURSE_COST} onClick={() => onCourse(s.id!)}>
                                            {coursed ? 'Course done' : `Course (${money(COURSE_COST)})`}
                                        </button>
                                        {confirmReleaseId === s.id ? (
                                            <span className="inline-confirm-group">
                                                <button
                                                    type="button"
                                                    className="table-action primary"
                                                    onClick={() => { onFire(s.id!); setConfirmReleaseId(null); }}
                                                >
                                                    Confirm
                                                </button>
                                                <button
                                                    type="button"
                                                    className="table-action ghost"
                                                    onClick={() => setConfirmReleaseId(null)}
                                                >
                                                    Cancel
                                                </button>
                                            </span>
                                        ) : (
                                            <button type="button" className="table-action" onClick={() => setConfirmReleaseId(s.id!)}>Release</button>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        );
                    })}
                    {permanent.length === 0 && hired.length === 0 && (
                        <tr><td colSpan={6} style={{ color: 'var(--text-secondary)' }}>No coaches yet — hire from the gaps above or the Staff screen.</td></tr>
                    )}
                </tbody>
            </table>
        </div>
    );
};

export default CoachingScreen;
