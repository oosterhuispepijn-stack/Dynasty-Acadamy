import React from 'react';
import { useDialog } from './a11y';
import { ATTRIBUTE_GROUPS, toTwentyScale, money, STORY_ARCHETYPES } from '../logic/constants';
import { displayPositionForAge, isGoalkeeper, marketValue, potentialTier, visibilityForAge } from '../logic/player';
import { GROUP_LABELS, ATTRIBUTE_LABELS, PERSONALITY_LABELS, attrColor } from '../logic/playerDisplay';
import Face from './Face';

// One color per compared player, reused across the legend, radar chart, and
// name headers so a player is visually identifiable throughout the screen.
// Highly contrasting palette: Indigo Blue, Hot Pink, Warm Amber, Emerald Green
export const PLAYER_COLORS = ['#3b82f6', '#ec4899', '#f59e0b', '#10b981'];

const SectionLabel = ({ children }) => (
    <h3 style={{ fontSize: '0.65rem', fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '1px', margin: '18px 0 6px' }}>
        {children}
    </h3>
);

const groupAverage = (player, attrNames) => {
    const attrs = player.attributes || {};
    const scores = attrNames.map(name => toTwentyScale(attrs[name] || 1));
    return scores.reduce((a, b) => a + b, 0) / scores.length;
};

// ---------- FM-style radar/spider chart of attribute-group averages ----------

const RADAR_SIZE = 230;
const RADAR_CENTER = RADAR_SIZE / 2;
const RADAR_RADIUS = 84;

const polarPoint = (angleDeg, radius) => {
    const angleRad = (Math.PI / 180) * (angleDeg - 90);
    return { x: RADAR_CENTER + radius * Math.cos(angleRad), y: RADAR_CENTER + radius * Math.sin(angleRad) };
};

const RadarChart = ({ categories, series }) => {
    const angleStep = 360 / categories.length;
    const gridLevels = [0.25, 0.5, 0.75, 1];

    return (
        <svg width={RADAR_SIZE} height={RADAR_SIZE} style={{ overflow: 'visible', flexShrink: 0 }}>
            {gridLevels.map(level => (
                <polygon
                    key={level}
                    points={categories.map((_, i) => { const { x, y } = polarPoint(i * angleStep, RADAR_RADIUS * level); return `${x},${y}`; }).join(' ')}
                    fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={level === 1 ? "1.5" : "1"}
                />
            ))}
            {categories.map((cat, i) => {
                const outer = polarPoint(i * angleStep, RADAR_RADIUS);
                const labelPos = polarPoint(i * angleStep, RADAR_RADIUS + 16);
                return (
                    <g key={cat}>
                        <line x1={RADAR_CENTER} y1={RADAR_CENTER} x2={outer.x} y2={outer.y} stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
                        <text x={labelPos.x} y={labelPos.y} textAnchor="middle" dominantBaseline="middle" fontSize="9" fontWeight="700" fill="var(--text-secondary)">{cat}</text>
                    </g>
                );
            })}
            <circle cx={RADAR_CENTER} cy={RADAR_CENTER} r="2.5" fill="rgba(255,255,255,0.25)" />
            {series.map(s => {
                const points = s.values.map((v, i) => polarPoint(i * angleStep, RADAR_RADIUS * (v / 20)));
                const pointsStr = points.map(pt => `${pt.x},${pt.y}`).join(' ');
                return (
                    <g key={s.name}>
                        <polygon
                            points={pointsStr}
                            fill={s.color} fillOpacity="0.18" stroke={s.color} strokeWidth="2.5"
                        />
                        {points.map((pt, i) => (
                            <circle
                                key={i}
                                cx={pt.x}
                                cy={pt.y}
                                r="3"
                                fill={s.color}
                                stroke="#0f172a"
                                strokeWidth="1"
                            />
                        ))}
                    </g>
                );
            })}
        </svg>
    );
};

// ---------- Stat rows ----------

// One stat row: a label column plus one value per compared player, with the
// best value (per `higherIsBetter`) bolded and highlighted. When `showBar` is
// set (attribute/personality rows, all on a 1-20 scale) each value also gets
// a small horizontal bar so the gap between players reads at a glance -
// the classic FM "compare players" look.
const CompareRow = ({ label, players, getScore, getDisplay, higherIsBetter = true, showBar = false, barMax = 20, colors }) => {
    const scores = players.map(getScore);
    const known = scores.filter(s => s !== null && s !== undefined);
    const best = known.length > 0 ? (higherIsBetter ? Math.max(...known) : Math.min(...known)) : null;
    const tie = known.length > 0 && known.filter(s => s === best).length === known.length;

    const baseScore = scores[0];

    return (
        <div className="compare-row" style={{
            display: 'grid', gridTemplateColumns: `170px repeat(${players.length}, 1fr)`,
            alignItems: 'center', padding: '5px 0', fontSize: '0.78rem',
            borderBottom: '1px solid rgba(255,255,255,0.03)',
            borderRadius: '6px'
        }}>
            <span style={{ color: 'var(--text-secondary)', paddingLeft: '8px' }}>{label}</span>
            {players.map((p, i) => {
                const score = scores[i];
                const isBest = !tie && score !== null && score !== undefined && score === best;
                const display = getDisplay ? getDisplay(p) : score ?? '—';
                const diff = (i > 0 && typeof score === 'number' && typeof baseScore === 'number') ? score - baseScore : 0;
                return (
                    <div key={p.id} style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '4px',
                        padding: '6px 4px',
                        margin: '0 4px',
                        borderRadius: '8px',
                        background: isBest ? 'rgba(16, 185, 129, 0.08)' : 'transparent',
                        border: isBest ? '1px solid rgba(16, 185, 129, 0.22)' : '1px solid transparent',
                        transition: 'all 0.2s ease'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ fontWeight: isBest ? 900 : 600, color: isBest ? 'var(--success-color)' : 'var(--text-color)' }}>
                                {display}
                            </span>
                            {i > 0 && diff !== 0 && (
                                <span style={{
                                    fontSize: '0.65rem',
                                    fontWeight: 800,
                                    color: diff > 0 ? 'var(--success-color)' : 'var(--danger-color)'
                                }}>
                                    {diff > 0 ? `+${diff}` : diff}
                                </span>
                            )}
                        </div>
                        {showBar && score !== null && score !== undefined && (
                            <div style={{ width: '48px', height: '5px', background: 'rgba(255,255,255,0.08)', borderRadius: '2.5px', overflow: 'hidden' }}>
                                <div style={{
                                    width: `${Math.max(0, Math.min(100, (score / barMax) * 100))}%`, height: '100%',
                                    background: colors ? colors[i] : (isBest ? 'var(--success-color)' : 'var(--text-secondary)')
                                }} />
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
};

const PlayerCompareModal = ({ players, onClose, onRemove }) => {
    const dialogRef = useDialog(onClose, !!players && players.length >= 2);
    if (!players || players.length < 2) return null;
    const colors = players.map((_, i) => PLAYER_COLORS[i % PLAYER_COLORS.length]);
    const anyGK = players.some(p => isGoalkeeper(p.position));
    const attributeColumns = [
        ['technical', ATTRIBUTE_GROUPS.technical],
        ['physical', ATTRIBUTE_GROUPS.physical],
        ['mental', ATTRIBUTE_GROUPS.mental],
        ...(anyGK ? [['goalkeeping', ATTRIBUTE_GROUPS.goalkeeping]] : [])
    ];

    const radarSeries = players.map((p, i) => ({
        name: p.name,
        color: colors[i],
        values: attributeColumns.map(([, attrNames]) => groupAverage(p, attrNames))
    }));
    const radarCategories = attributeColumns.map(([group]) => GROUP_LABELS[group]);

    return (
        <div className="modal" onClick={onClose}>
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="compare-modal-title"
                tabIndex={-1}
                className="modal-content compare-modal-content"
                onClick={e => e.stopPropagation()}
            >
                <button
                    onClick={onClose}
                    aria-label="Close comparison"
                    className="round-close-button"
                    style={{
                        position: 'absolute', right: '20px', top: '20px', zIndex: 1
                    }}
                >
                    &times;
                </button>

                <h2 id="compare-modal-title" style={{ margin: '0 0 16px', fontSize: '1.4rem' }}>Compare Players</h2>

                {/* Player identity header row, color-coded to match the radar chart and bars */}
                <div style={{ display: 'grid', gridTemplateColumns: `170px repeat(${players.length}, 1fr)`, gap: '8px', marginBottom: '16px' }}>
                    <div />
                    {players.map((player, i) => (
                        <div key={player.id} style={{
                            textAlign: 'center',
                            position: 'relative',
                            background: 'rgba(255, 255, 255, 0.02)',
                            border: '1px solid rgba(255, 255, 255, 0.05)',
                            borderTop: `4px solid ${colors[i]}`,
                            borderRadius: '12px',
                            padding: '16px 8px 12px',
                            margin: '0 4px',
                            boxShadow: '0 4px 6px rgba(0, 0, 0, 0.15)',
                        }}>
                            <button
                                onClick={() => onRemove(player.id)}
                                title="Remove from comparison"
                                aria-label={`Remove ${player.name} from comparison`}
                                className="remove-player-button"
                                style={{
                                    position: 'absolute', top: '4px', right: '4px'
                                }}
                            >
                                &times;
                            </button>
                            <Face seed={`${player.id}-${player.name}`} age={player.age} size={40} title={player.name} style={{ margin: '0 auto 6px' }} />
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: colors[i], flexShrink: 0 }} />
                                <span style={{ fontWeight: 800, fontSize: '0.9rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{player.name}</span>
                            </div>
                            <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                                {displayPositionForAge(player.position, player.age)} • {player.age}y • {potentialTier(player)}
                            </div>
                        </div>
                    ))}
                </div>

                {/* Attribute profile radar - the classic FM at-a-glance playstyle comparison */}
                <div style={{ display: 'flex', justifyContent: 'center', margin: '4px 0 8px' }}>
                    <RadarChart categories={radarCategories} series={radarSeries} />
                </div>

                <CompareRow label="Overall" players={players} getScore={p => visibilityForAge(p.age).showRating ? p.skill : null} getDisplay={p => visibilityForAge(p.age).showRating ? p.skill : '?'} />
                <CompareRow
                    label="Potential"
                    players={players}
                    getScore={p => visibilityForAge(p.age).showPotential === true ? (p.dynamicPotential ?? p.potential) : null}
                    getDisplay={p => {
                        const v = visibilityForAge(p.age);
                        if (v.showPotential === true) return p.dynamicPotential ?? p.potential;
                        if (v.showPotential === 'range') return `~${Math.floor(p.potential / 10) * 10}`;
                        return '?';
                    }}
                />
                <CompareRow label="Market Value" players={players} getScore={p => marketValue(p)} getDisplay={p => money(marketValue(p))} />
                <CompareRow label="Wage/wk" players={players} getScore={p => p.contract?.wage || 0} getDisplay={p => p.contract?.type === 'youth-scholarship' ? '—' : money(p.contract?.wage || 0)} higherIsBetter={false} />
                <CompareRow label="Contract Left" players={players} getScore={p => p.contract?.years ?? 0} getDisplay={p => `${p.contract?.years ?? 0}y`} />
                <CompareRow label="Form" players={players} getScore={p => p.form ?? 50} showBar barMax={100} colors={colors} />
                <CompareRow label="Morale" players={players} getScore={p => p.morale ?? 75} showBar barMax={100} colors={colors} />
                <CompareRow label="Fitness" players={players} getScore={p => p.fitness ?? 100} showBar barMax={100} colors={colors} />

                {attributeColumns.map(([group, attrNames]) => (
                    <React.Fragment key={group}>
                        <SectionLabel>{GROUP_LABELS[group]}</SectionLabel>
                        {attrNames.map(key => (
                            <CompareRow
                                key={key}
                                label={ATTRIBUTE_LABELS[key]}
                                players={players}
                                getScore={p => toTwentyScale((p.attributes || {})[key] || 1)}
                                getDisplay={p => {
                                    const score = toTwentyScale((p.attributes || {})[key] || 1);
                                    return <span style={{ color: attrColor(score) }}>{score}</span>;
                                }}
                                showBar
                                colors={colors}
                            />
                        ))}
                    </React.Fragment>
                ))}

                <SectionLabel>Personality</SectionLabel>
                {Object.entries(PERSONALITY_LABELS).map(([key, label]) => (
                    <CompareRow key={key} label={label} players={players} getScore={p => p.personality?.[key] ?? 1} showBar colors={colors} />
                ))}

                <SectionLabel>Season / Career</SectionLabel>
                <CompareRow label="Appearances" players={players} getScore={p => p.stats?.appearances ?? 0} />
                <CompareRow label="Goals" players={players} getScore={p => p.stats?.goals ?? 0} />
                <CompareRow label="Assists" players={players} getScore={p => p.stats?.assists ?? 0} />
                <CompareRow label="Avg Rating" players={players} getScore={p => p.stats?.avgRating || null} getDisplay={p => p.stats?.avgRating || '—'} />
            </div>
        </div>
    );
};

export default PlayerCompareModal;
