import React from 'react';
import { useDialog } from './a11y';
import { ATTRIBUTE_GROUPS, toTwentyScale, money, STORY_ARCHETYPES, ownLookup } from '../logic/constants';
import { displayPositionForAge, isGoalkeeper, marketValue, potentialTier, visibilityForAge } from '../logic/player';
import { GROUP_LABELS, ATTRIBUTE_LABELS, PERSONALITY_LABELS, attrColor, deriveProsAndCons } from '../logic/playerDisplay';
import { recruitmentEstimate } from '../logic/scouting';
import { activePromises, promiseLabel } from '../logic/promises';
import { isClubTrained, isHomegrown, isExempt } from '../logic/registration';
import Icon from './Icon';
import Face from './Face';
import { posBadgeClass } from './uiHelpers';
import type { Player, PlayerAttributes } from '../types/game';

const SectionLabel = ({ children }: { children: React.ReactNode }) => (
    <h3 style={{ fontSize: '0.65rem', fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '1px', margin: '0 0 6px' }}>
        {children}
    </h3>
);

const AttrRow = ({ label, value, score, display }: { label: string; value?: number; score?: number; display?: React.ReactNode }) => {
    const displayScore = score ?? toTwentyScale(value);
    const shown = display ?? displayScore;
    return (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '2px 0', fontSize: '0.76rem' }}>
            <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
            <span style={{ fontWeight: 800, color: typeof shown === 'number' ? attrColor(shown) : 'var(--text-secondary)', minWidth: '18px', textAlign: 'right' }}>{shown}</span>
        </div>
    );
};

const KeyFact = ({ label, value, accent }: { label: string; value: React.ReactNode; accent?: boolean }) => (
    <div style={{ textAlign: 'center', padding: '6px 4px', background: 'rgba(255,255,255,0.02)', borderRadius: '10px' }}>
        <p style={{ fontSize: '0.95rem', fontWeight: 800, margin: 0, color: accent ? 'var(--accent-color)' : 'var(--text-color)' }}>{value}</p>
        <p style={{ fontSize: '0.58rem', color: 'var(--text-secondary)', margin: 0, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{label}</p>
    </div>
);

const RatingDial = ({ label, display, accent }: { label: string; display: React.ReactNode; accent?: boolean }) => (
    <div style={{
        width: '64px', height: '64px', borderRadius: '16px',
        background: accent ? 'var(--accent-gradient)' : 'rgba(255,255,255,0.05)',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flexShrink: 0
    }}>
        <span style={{ fontSize: '1.3rem', fontWeight: 900, color: accent ? '#0a0e17' : 'var(--text-color)', lineHeight: 1 }}>{display}</span>
        <span style={{ fontSize: '0.55rem', fontWeight: 700, color: accent ? '#0a0e17' : 'var(--text-secondary)', textTransform: 'uppercase', marginTop: '2px' }}>{label}</span>
    </div>
);

const AttributeRadar = ({ attributes }: { attributes: Partial<PlayerAttributes> | undefined }) => {
    if (!attributes) return null;
    const pace = attributes.pace || 50;
    const shooting = attributes.shooting || 50;
    const passing = attributes.passing || 50;
    const dribbling = attributes.dribbling || 50;
    const defending = attributes.defending || 50;
    const physical = attributes.physical || 50;

    const values = [pace, shooting, passing, dribbling, defending, physical];
    const labels = ['PAC', 'SHO', 'PAS', 'DRI', 'DEF', 'PHY'];
    const center = 65;
    const radius = 42;

    const getCoordinates = (index: number, val: number) => {
        const angle = (Math.PI / 3) * index - Math.PI / 2;
        const normalized = Math.max(10, Math.min(100, val)) / 100;
        const x = center + radius * normalized * Math.cos(angle);
        const y = center + radius * normalized * Math.sin(angle);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
    };

    const points = values.map((val, i) => getCoordinates(i, val)).join(' ');
    const outerGrid = [0, 1, 2, 3, 4, 5].map(i => getCoordinates(i, 100)).join(' ');

    return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <SectionLabel>Hex Radar</SectionLabel>
            <svg width="130" height="130" viewBox="0 0 130 130" style={{ overflow: 'visible' }}>
                <polygon points={outerGrid} fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="1" />
                <polygon points={points} fill="rgba(6, 182, 212, 0.25)" stroke="var(--accent-color)" strokeWidth="2" />
                {labels.map((lbl, i) => {
                    const angle = (Math.PI / 3) * i - Math.PI / 2;
                    const lx = center + (radius + 12) * Math.cos(angle);
                    const ly = center + (radius + 12) * Math.sin(angle);
                    return (
                        <text key={lbl} x={lx} y={ly} fill="var(--text-secondary)" fontSize="8" fontWeight="800" textAnchor="middle" dominantBaseline="middle">
                            {lbl}
                        </text>
                    );
                })}
            </svg>
        </div>
    );
};

export interface PlayerModalProps {
    player: Player | null | undefined;
    onClose: () => void;
    isInCompare?: boolean;
    onToggleCompare?: (playerId: number | string) => void;
    origin?: string | null;
}

const PlayerModal = ({ player, onClose, isInCompare, onToggleCompare, origin }: PlayerModalProps) => {
    const dialogRef = useDialog(onClose, Boolean(player));
    if (!player) return null;
    const attributes: Record<string, number> = player.attributes || {};
    const visibility = visibilityForAge(player.age);
    const scoutLevel = player.scoutedLevel ?? 3;
    const externalMasked = Boolean(player.isExternalRecruit && scoutLevel < 3);
    const hidden = player.hidden || {};
    const displayPosition = displayPositionForAge(player.position, player.age);
    const registrationBadge = isClubTrained(player)
        ? 'CLUB-TRAINED'
        : isHomegrown(player)
            ? 'HOMEGROWN'
            : isExempt(player)
                ? 'U21 EXEMPT'
                : null;
    const isGK = isGoalkeeper(player.position);
    const columnGroups: Array<[string, string[]]> = [
        ['technical', ATTRIBUTE_GROUPS.technical],
        ['physical', isGK ? [...ATTRIBUTE_GROUPS.physical, 'goalkeeping'] : ATTRIBUTE_GROUPS.physical],
        ['mental', ATTRIBUTE_GROUPS.mental]
    ];

    const { pros, cons, note: prosConsNote } = externalMasked
        ? { pros: [], cons: [], note: 'Scout this player further before drawing firm strengths and weaknesses.' }
        : deriveProsAndCons(player);
    const overallDisplay = externalMasked
        ? recruitmentEstimate(player.skill, scoutLevel).label
        : visibility.showRating ? player.skill : '?';
    const potentialDisplay = externalMasked
        ? recruitmentEstimate(player.dynamicPotential ?? player.potential, scoutLevel).label
        : visibility.showPotential === true
            ? (player.dynamicPotential ?? player.potential)
            : visibility.showPotential === 'range' ? `~${Math.floor(player.potential / 10) * 10}` : '?';
    const attrDisplay = (value: number): string | undefined => {
        if (!externalMasked) return undefined;
        if (scoutLevel <= 0) return '??';
        const estimate = recruitmentEstimate(value, scoutLevel);
        if (estimate.unknown) return '??';
        if (estimate.exact) return undefined;
        const [low, high] = estimate.label.split('-').map(Number);
        return `${toTwentyScale(low)}-${toTwentyScale(high)}`;
    };
    const personalityDisplay = externalMasked ? '??' : undefined;

    const seasonCareerRows: Array<[string, React.ReactNode]> = [
        ['Apps', `${player.stats?.appearances ?? 0} / ${(player.careerStats?.appearances ?? 0) + (player.stats?.appearances ?? 0)}`],
        ['Goals', `${player.stats?.goals ?? 0} / ${(player.careerStats?.goals ?? 0) + (player.stats?.goals ?? 0)}`],
        ['Assists', `${player.stats?.assists ?? 0} / ${(player.careerStats?.assists ?? 0) + (player.stats?.assists ?? 0)}`],
        ['Avg Rating', player.stats?.avgRating || '—'],
        ['Cards', (
            <span key="cards" style={{ display: 'inline-flex', gap: '10px' }}>
                <span style={{ color: 'var(--warn)' }}>{player.stats?.yellowCards ?? 0} YC</span>
                <span style={{ color: 'var(--down)' }}>{player.stats?.redCards ?? 0} RC</span>
            </span>
        )]
    ];

    return (
        <div className="modal" onClick={onClose}>
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="player-modal-title"
                tabIndex={-1}
                className="modal-content player-modal-content"
                onClick={e => e.stopPropagation()}
            >
                {/* Header: badge, name/tags, headline ratings, and the compare/close actions */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '20px', marginBottom: '14px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px', minWidth: 0 }}>
                        <Face seed={`${player.id}-${player.name}`} age={player.age} size={56} title={player.name} />
                        <div style={{ minWidth: 0 }}>
                            <h2 id="player-modal-title" style={{ margin: 0, fontSize: '1.6rem', letterSpacing: '-0.5px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{player.name}</h2>
                            <div style={{ display: 'flex', gap: '6px', marginTop: '6px', flexWrap: 'nowrap', alignItems: 'center' }}>
                                <span className={posBadgeClass(player)} style={{ padding: '2px 8px', fontSize: '0.65rem' }}>{displayPosition}</span>
                                <span className="stat-badge" style={{ padding: '2px 8px', fontSize: '0.65rem' }}>{player.age} YRS</span>
                                <span className="stat-badge" style={{ padding: '2px 8px', fontSize: '0.65rem', background: 'rgba(6,182,212,0.12)' }}>{externalMasked ? `SCOUTING ${scoutLevel}/3` : potentialTier(player).toUpperCase()}</span>
                                {!externalMasked && player.archetype && ownLookup(STORY_ARCHETYPES, player.archetype) && <span className="stat-badge" style={{ padding: '2px 8px', fontSize: '0.65rem', background: 'rgba(255,255,255,0.05)', color: 'var(--accent-color)' }}>{ownLookup(STORY_ARCHETYPES, player.archetype)!.name.toUpperCase()}</span>}
                                {registrationBadge && <span className="stat-badge" style={{ padding: '2px 8px', fontSize: '0.65rem', background: 'rgba(79,209,123,0.12)', color: 'var(--up)' }}>{registrationBadge}</span>}
                            </div>
                            {origin && <p className="player-origin">{origin}</p>}
                        </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexShrink: 0 }}>
                        <div style={{ display: 'flex', gap: '10px' }}>
                            <RatingDial label="Overall" display={overallDisplay} />
                            <RatingDial label="Potential" display={potentialDisplay} accent />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {onToggleCompare && (
                                <button
                                    onClick={() => onToggleCompare(player.id)}
                                    className="compare-toggle-button"
                                    style={{
                                        background: isInCompare ? 'var(--accent-color)' : 'rgba(255,255,255,0.05)',
                                        color: isInCompare ? '#0a0e17' : 'var(--text-secondary)'
                                    }}
                                >
                                    {isInCompare ? '✓ Compare' : '+ Compare'}
                                </button>
                            )}
                            <button
                                onClick={onClose}
                                aria-label="Close player profile"
                                className="round-close-button"
                                style={{
                                    width: '28px', height: '28px', fontSize: '16px', alignSelf: 'flex-end'
                                }}
                            >
                                &times;
                            </button>
                        </div>
                    </div>
                </div>

                {/* Key facts strip */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '8px', marginBottom: '16px' }}>
                    <KeyFact label="Value" value={externalMasked ? 'Unknown' : money(marketValue(player))} accent />
                    <KeyFact label={player.contract?.type === 'youth-scholarship' ? 'Scholarship' : 'Wage/wk'} value={player.contract?.type === 'youth-scholarship' ? '—' : money(player.contract?.wage || 0)} />
                    <KeyFact label="Contract" value={`${player.contract?.years ?? 0}y`} />
                    <KeyFact label="Form" value={player.form ?? 50} />
                    <KeyFact label="Morale" value={player.morale ?? 75} />
                    <KeyFact label="Fitness" value={player.fitness ?? 100} />
                    <KeyFact label="Agent" value={player.agent ? player.agent.name.split(' ')[0] : 'None'} />
                </div>

                {/* Attributes: dense FM-style columns */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr) 1.1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                    {columnGroups.map(([group, attrNames]) => (
                        <div key={group}>
                            <SectionLabel>{GROUP_LABELS[group]}</SectionLabel>
                            {attrNames.map(key => (
                                <AttrRow key={key} label={ATTRIBUTE_LABELS[key]} value={attributes[key] || 1} display={attrDisplay(attributes[key] || 1)} />
                            ))}
                        </div>
                    ))}

                    <div>
                        <SectionLabel>Personality</SectionLabel>
                        {Object.entries(PERSONALITY_LABELS).map(([key, label]) => (
                            <AttrRow key={key} label={label} score={player.personality?.[key] ?? 1} display={personalityDisplay} />
                        ))}
                    </div>

                    {!externalMasked && <AttributeRadar attributes={attributes} />}
                </div>

                {/* Hidden attributes + pros/cons + season stats + story footer */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.2fr 0.9fr', gap: '18px' }}>
                    <div>
                        <SectionLabel>Hidden {scoutLevel < 3 ? `(scouting ${scoutLevel}/3)` : ''}</SectionLabel>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', padding: '2px 0' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Work Rate</span>
                            <strong>{scoutLevel >= 1 ? ((hidden.workRate ?? 0) >= 70 ? 'High' : (hidden.workRate ?? 0) >= 40 ? 'Average' : 'Low') : '???'}</strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', padding: '2px 0' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Big Match</span>
                            <strong>{scoutLevel >= 2 ? ((hidden.bigMatchMentality ?? 0) >= 65 ? 'Thrives' : (hidden.bigMatchMentality ?? 0) >= 40 ? 'Steady' : 'Shrinks') : '???'}</strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', padding: '2px 0' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Injury Risk</span>
                            <strong>{scoutLevel >= 2 ? ((hidden.injurySusceptibility ?? 0) >= 65 ? 'Fragile' : (hidden.injurySusceptibility ?? 0) >= 35 ? 'Normal' : 'Iron man') : '???'}</strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', padding: '2px 0' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Chemistry</span>
                            <strong>{scoutLevel >= 3 ? hidden.teamChemistry : '???'}</strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', padding: '2px 0' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>Media Risk</span>
                            <strong>{scoutLevel >= 3 ? ((hidden.controversy ?? 0) >= 40 ? 'Newsworthy' : (hidden.controversy ?? 0) >= 20 ? 'Normal' : 'Model Citizen') : '???'}</strong>
                        </div>
                        {player.injury && player.injury.weeksOut > 0 && (
                            <p style={{ marginTop: '8px' }}>
                                <span className="status-pill status-down">{player.injury.type} ({player.injury.weeksOut}w)</span>
                            </p>
                        )}
                        {activePromises(player).length > 0 && (
                            <div style={{ marginTop: '8px' }}>
                                {activePromises(player).map(pr => (
                                    <p key={pr.id} style={{ margin: '0 0 2px', fontSize: '0.7rem', color: 'var(--paper-dim)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <Icon name="handshake" size={13} style={{ color: 'var(--paper-faint)' }} /> {promiseLabel(pr.type)} — due S{pr.deadlineSeason} W{pr.deadlineWeek}
                                    </p>
                                ))}
                            </div>
                        )}
                        {(player.promises || []).some(p => p.kept === false) && (
                            <p style={{ marginTop: '4px', fontSize: '0.68rem', color: 'var(--down)' }}>
                                {(player.promises || []).filter(p => p.kept === false).length} broken promise(s)
                            </p>
                        )}
                    </div>

                    <div>
                        <SectionLabel>Season / Career</SectionLabel>
                        {seasonCareerRows.map(([label, value]) => (
                            <div key={label} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', padding: '2px 0' }}>
                                <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
                                <strong>{value}</strong>
                            </div>
                        ))}
                    </div>

                    <div style={{ padding: '12px 16px', background: 'rgba(255,255,255,0.02)', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.05)' }}>
                        <SectionLabel>Pros &amp; Cons</SectionLabel>
                        {prosConsNote ? (
                            <p style={{ margin: 0, fontSize: '0.74rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>{prosConsNote}</p>
                        ) : (
                            <>
                                {pros.length === 0 && cons.length === 0 && (
                                    <p style={{ margin: 0, fontSize: '0.74rem', color: 'var(--text-secondary)' }}>A steady, unremarkable profile — nothing stands out either way.</p>
                                )}
                                {pros.map((text, i) => (
                                    <p key={`pro-${i}`} style={{ margin: '0 0 4px', fontSize: '0.76rem', color: 'var(--success-color)', fontWeight: 600 }}>+ {text}</p>
                                ))}
                                {cons.map((text, i) => (
                                    <p key={`con-${i}`} style={{ margin: '0 0 4px', fontSize: '0.76rem', color: 'var(--danger-color)', fontWeight: 600 }}>− {text}</p>
                                ))}
                            </>
                        )}
                    </div>

                    <div style={{ padding: '12px 16px', background: 'rgba(255,255,255,0.02)', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.05)' }}>
                        <SectionLabel>Personal Story</SectionLabel>
                        <p style={{ margin: 0, fontStyle: 'italic', lineHeight: 1.35, fontSize: '0.72rem' }}>"{player.story}"</p>
                        {(player.storyLog || []).slice(-2).map((entry, i) => (
                            <p key={i} style={{ margin: '6px 0 0', fontSize: '0.65rem', color: 'var(--text-secondary)', lineHeight: 1.3 }}>• {typeof entry === 'string' ? entry : String(entry)}</p>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PlayerModal;
