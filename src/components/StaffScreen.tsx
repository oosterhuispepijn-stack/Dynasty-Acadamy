import React, { useMemo, useState } from 'react';
import { STAFF_ROLES, money } from '../logic/constants';
import { STAFF_ATTRIBUTES, calculateStaffRating, migrateStaffMember, staffFitForClub } from '../logic/staff';
import Face from './Face';
import { COURSE_COST, coachingSlots, coachingStaffCount, isCoachingRole, renewalTerms, signingFee } from '../logic/coaching';
import type { Club, StaffMember, StaffTrait } from '../types/game';

const ROLE_KEY_ATTRIBUTES: Record<string, string[]> = {
    coach: ['coaching', 'tacticalKnowledge', 'motivation'],
    gkCoach: ['coaching', 'tacticalKnowledge', 'discipline'],
    defenceCoach: ['coaching', 'tacticalKnowledge', 'discipline'],
    attackCoach: ['coaching', 'tacticalKnowledge', 'motivation'],
    fitnessCoach: ['sportsScience', 'coaching', 'discipline'],
    youthCoachFoundation: ['youthDevelopment', 'coaching', 'manManagement'],
    youthCoachDevelopment: ['youthDevelopment', 'coaching', 'manManagement'],
    youthCoachProfessional: ['youthDevelopment', 'coaching', 'tacticalKnowledge'],
    headOfYouth: ['youthDevelopment', 'judgingPotential', 'manManagement'],
    recruiter: ['negotiation', 'judgingPotential', 'manManagement'],
    youthScout: ['judgingPotential', 'judgingAbility', 'tacticalKnowledge'],
    talentAnalyst: ['judgingAbility', 'judgingPotential', 'tacticalKnowledge'],
    sportsScientist: ['sportsScience', 'discipline', 'manManagement'],
    psychologist: ['manManagement', 'motivation', 'discipline'],
    mentor: ['manManagement', 'motivation', 'youthDevelopment']
};

const ratingBand = (rating: number): string => {
    if (rating >= 85) return 'Elite';
    if (rating >= 72) return 'Excellent';
    if (rating >= 60) return 'Good';
    if (rating >= 48) return 'Average';
    return 'Raw';
};

const personalityRisk = (staff: StaffMember): string => {
    const p = staff.personality || {};
    if (((p.ambition as number) || 0) >= 78 && ((p.loyalty as number) || 50) < 45) return 'Likely to chase bigger jobs';
    if (((p.professionalism as number) || 50) < 45) return 'Needs strong oversight';
    if (((p.adaptability as number) || 50) < 40) return 'May resist tactical changes';
    return 'Stable';
};

const AttributePill = ({ label, value }: { label: string; value: number }) => (
    <div style={{ display: 'grid', gap: '4px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '0.72rem' }}>
            <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
            <strong>{value}</strong>
        </div>
        <div className="progress-bar" style={{ height: '5px' }}>
            <div className="progress-fill" style={{ width: `${value}%` }} />
        </div>
    </div>
);

const TraitList = ({ title, traits, tone }: { title: string; traits?: StaffTrait[]; tone: 'positive' | 'negative' }) => (
    <div>
        <p style={{ margin: '0 0 6px', fontSize: '0.68rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 800 }}>{title}</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {(traits || []).length > 0 ? traits!.map(trait => (
                <span
                    key={trait.id || trait.name}
                    className="stat-badge"
                    title={trait.effect}
                    style={{
                        fontSize: '0.65rem',
                        background: tone === 'positive' ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)',
                        color: tone === 'positive' ? 'var(--success-color)' : 'var(--danger-color)'
                    }}
                >
                    {trait.name}
                </span>
            )) : (
                <span style={{ color: 'var(--text-secondary)', fontSize: '0.72rem' }}>None known</span>
            )}
        </div>
    </div>
);

interface StaffCardProps {
    staff: StaffMember;
    club: Club;
    action?: (staffId: number | string) => void;
    actionLabel?: string;
    muted?: boolean;
    season?: number;
    onRenew?: (staffId: number | string) => void;
    onCourse?: (staffId: number | string) => void;
    disabledReason?: string;
}

const StaffCard = ({ staff, club, action, actionLabel, muted, season, onRenew, onCourse, disabledReason }: StaffCardProps) => {
    const [confirmingRelease, setConfirmingRelease] = useState(false);
    const normalized = migrateStaffMember(staff);
    const rating = normalized.rating ?? calculateStaffRating(normalized);
    const fit = staffFitForClub(normalized, club);
    const keyAttrs = (normalized.role && ROLE_KEY_ATTRIBUTES[normalized.role]) || Object.keys(STAFF_ATTRIBUTES).slice(0, 3);
    const p = normalized.personality || {};
    const contract = normalized.contract as { years?: number } | undefined;

    return (
        <div className="card" style={{ display: 'grid', gap: '16px', opacity: muted ? 0.72 : 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px', alignItems: 'flex-start' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                    <Face seed={`${normalized.id}-${normalized.name}`} age={normalized.age} size={44} title={normalized.name} />
                    <div style={{ minWidth: 0 }}>
                        <h3 style={{ color: 'var(--text-color)', fontSize: '1rem', marginBottom: '4px' }}>{normalized.name}</h3>
                        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.78rem' }}>
                            {normalized.roleName || (normalized.role && STAFF_ROLES[normalized.role]?.name) || normalized.role} - {normalized.age}y - {money(normalized.wage)}/w
                        </p>
                    </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                    <p className="stat-value" style={{ margin: 0, fontSize: '1.6rem' }}>{rating}</p>
                    <p style={{ margin: 0, color: 'var(--accent-color)', fontSize: '0.68rem', fontWeight: 900, textTransform: 'uppercase' }}>{ratingBand(rating)}</p>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '10px' }}>
                {keyAttrs.map(key => (
                    <AttributePill key={key} label={STAFF_ATTRIBUTES[key]} value={normalized.attributes?.[key] || rating} />
                ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '8px' }}>
                <div>
                    <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.62rem', textTransform: 'uppercase', fontWeight: 800 }}>Personality</p>
                    <strong style={{ fontSize: '0.78rem' }}>{String(p.type || 'Professional')}</strong>
                </div>
                <div>
                    <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.62rem', textTransform: 'uppercase', fontWeight: 800 }}>Ambition</p>
                    <strong style={{ fontSize: '0.78rem' }}>{String(p.ambition ?? 50)}</strong>
                </div>
                <div>
                    <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.62rem', textTransform: 'uppercase', fontWeight: 800 }}>Loyalty</p>
                    <strong style={{ fontSize: '0.78rem' }}>{String(p.loyalty ?? 50)}</strong>
                </div>
                <div>
                    <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.62rem', textTransform: 'uppercase', fontWeight: 800 }}>Fit</p>
                    <strong style={{ fontSize: '0.78rem', color: fit.score >= 70 ? 'var(--success-color)' : fit.score < 45 ? 'var(--danger-color)' : 'var(--accent-color)' }}>
                        {fit.verdict}
                    </strong>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <TraitList title="Positive traits" traits={normalized.positiveTraits} tone="positive" />
                <TraitList title="Negative traits" traits={normalized.negativeTraits} tone="negative" />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'center' }}>
                <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.75rem' }}>
                    Market read: {personalityRisk(normalized)}. Fit score {fit.score}/99.
                    {contract && typeof contract.years === 'number' && <> Contract: <strong style={{ color: contract.years <= 1 ? 'var(--danger-color)' : undefined }}>{contract.years} season{contract.years === 1 ? '' : 's'}</strong>.</>}
                </p>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    {onRenew && (
                        <button className="table-action" title={`+2 seasons at ${money(renewalTerms(normalized).wage)}/w`} disabled={club.balance < renewalTerms(normalized).fee} onClick={() => onRenew(normalized.id!)}>
                            Renew ({money(renewalTerms(normalized).fee)})
                        </button>
                    )}
                    {onCourse && (
                        <button className="table-action" disabled={normalized.lastCourseSeason === season || club.balance < COURSE_COST} onClick={() => onCourse(normalized.id!)}>
                            {normalized.lastCourseSeason === season ? 'Course done' : `Course (${money(COURSE_COST)})`}
                        </button>
                    )}
                    {action && (
                        actionLabel === 'Release' && confirmingRelease ? (
                            <span className="inline-confirm-group">
                                <button
                                    type="button"
                                    className="table-action primary"
                                    onClick={() => { action(normalized.id!); setConfirmingRelease(false); }}
                                >
                                    Confirm
                                </button>
                                <button
                                    type="button"
                                    className="table-action ghost"
                                    onClick={() => setConfirmingRelease(false)}
                                >
                                    Cancel
                                </button>
                            </span>
                        ) : (
                            <button
                                type="button"
                                className="table-action"
                                disabled={Boolean(disabledReason)}
                                title={disabledReason || undefined}
                                onClick={() => {
                                    if (actionLabel === 'Release') setConfirmingRelease(true);
                                    else action(normalized.id!);
                                }}
                            >
                                {actionLabel}
                            </button>
                        )
                    )}
                </div>
            </div>
        </div>
    );
};

export interface StaffScreenProps {
    club: Club;
    season: number;
    staffMarket?: StaffMember[];
    onHire: (staffId: number | string) => void;
    onFire: (staffId: number | string) => void;
    onRenew: (staffId: number | string) => void;
    onCourse: (staffId: number | string) => void;
    message?: string;
}

const StaffScreen = ({ club, season, staffMarket, onHire, onFire, onRenew, onCourse, message }: StaffScreenProps) => {
    const coachingFull = coachingStaffCount(club) >= coachingSlots(club);
    const [roleFilter, setRoleFilter] = useState('all');
    const legacyStaff = useMemo(
        () => Object.entries(club.staff || {})
            .filter(([, s]) => Boolean(s && s.name))
            .map(([role, s]) => migrateStaffMember({ ...s, role, id: `legacy-${role}` })),
        [club.staff]
    );
    const hiredStaff = useMemo(() => (club.staffList || []).map(migrateStaffMember), [club.staffList]);
    const market = useMemo(() => (staffMarket || []).map(migrateStaffMember), [staffMarket]);
    const visibleMarket = roleFilter === 'all' ? market : market.filter(s => s.role === roleFilter);

    return (
        <div>
            <h2 style={{ marginBottom: '8px' }}>Staff Market</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>
                Staff have role attributes, personality, ambition, loyalty and traits. New hires sign a contract and take a signing fee of four weeks' wages; coaches also need a free coaching post (see Coaching).
            </p>
            {message && <p style={{ color: 'var(--accent-color)', fontWeight: 700, marginBottom: '16px' }}>{message}</p>}

            <div className="grid-container" style={{ marginBottom: '32px' }}>
                <div className="card">
                    <h3>Best Coach</h3>
                    <p className="stat-value">{Math.max(0, ...[...legacyStaff, ...hiredStaff].filter(s => s.role === 'coach').map(s => s.rating ?? 0))}</p>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>Improves senior training and match preparation.</p>
                </div>
                <div className="card">
                    <h3>Best Youth Eye</h3>
                    <p className="stat-value">{Math.max(0, ...[...legacyStaff, ...hiredStaff].filter(s => Boolean(s.role && ['headOfYouth', 'youthScout', 'talentAnalyst'].includes(s.role))).map(s => s.rating ?? 0))}</p>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>Affects intake quality, scouting reveals, and potential judgement.</p>
                </div>
                <div className="card">
                    <h3>Staff Wages</h3>
                    <p className="stat-value">{money([...legacyStaff, ...hiredStaff].reduce((sum, s) => sum + (s.wage || 0), 0))}</p>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>Weekly cost before facilities and scouting network expenses.</p>
                </div>
            </div>

            <h3 style={{ marginBottom: '16px' }}>Your Staff</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(340px, 100%), 1fr))', gap: '16px', marginBottom: '40px' }}>
                {legacyStaff.map(s => (
                    <StaffCard key={s.id} staff={s} club={club} muted />
                ))}
                {hiredStaff.map(s => (
                    <StaffCard key={s.id} staff={s} club={club} season={season} action={onFire} actionLabel="Release" onRenew={onRenew} onCourse={onCourse} />
                ))}
                {legacyStaff.length === 0 && hiredStaff.length === 0 && (
                    <div className="card"><p style={{ color: 'var(--text-secondary)', margin: 0 }}>No staff hired.</p></div>
                )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap' }}>
                <h3 style={{ margin: 0 }}>Manager Market <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 400 }}>(refreshes every 6 weeks)</span></h3>
                <select className="text-input" aria-label="Filter staff by role" style={{ maxWidth: '260px' }} value={roleFilter} onChange={event => setRoleFilter(event.target.value)}>
                    <option value="all">All roles</option>
                    {Object.entries(STAFF_ROLES).map(([id, role]) => (
                        <option key={id} value={id}>{role.name}</option>
                    ))}
                </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(340px, 100%), 1fr))', gap: '16px' }}>
                {visibleMarket.map(s => (
                    <StaffCard
                        key={s.id}
                        staff={s}
                        club={club}
                        action={onHire}
                        actionLabel={`Hire (${money(signingFee(s))})`}
                        disabledReason={s.role && isCoachingRole(s.role) && coachingFull ? 'No coaching post free' : club.balance < signingFee(s) ? 'Not enough money for the signing fee' : ''}
                    />
                ))}
                {visibleMarket.length === 0 && (
                    <div className="card"><p style={{ color: 'var(--text-secondary)', margin: 0 }}>No candidates match this role filter.</p></div>
                )}
            </div>
        </div>
    );
};

export default StaffScreen;
