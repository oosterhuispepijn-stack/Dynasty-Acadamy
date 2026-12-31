import React from 'react';
import { useDialog } from './a11y';
import { ATTRIBUTE_GROUPS, toGrade, toTwentyScale, money } from '../logic/constants';
import { displayPositionForAge, isGoalkeeper, marketValue, potentialTier, visibilityForAge } from '../logic/player';
import { formatPlayerPotential, formatPlayerRating, isExternallyMasked } from '../logic/playerVisibility';
import { GROUP_LABELS, ATTRIBUTE_LABELS, PERSONALITY_LABELS, attrColor } from '../logic/playerDisplay';
import Face from './Face';
import type { Player } from '../types/game';

// One color per compared player, reused across the name headers, the group
// bars and the stat bars so a player is identifiable throughout the screen.
// Blue, orange and aqua pass the colour-blind checks against each other on the
// dark surface; no fourth hue does, so a fourth player gets neutral grey and
// is told apart by order and by the name and value on every bar.
export const PLAYER_COLORS = ['#338ced', '#e76624', '#00a888', '#bdbdbd'];

const SectionLabel = ({ children }: { children: React.ReactNode }) => (
    <h3 style={{ fontSize: '0.65rem', fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '1px', margin: '18px 0 6px' }}>
        {children}
    </h3>
);

const groupAverage = (player: Player, attrNames: string[]): number => {
    const attrs: Record<string, number> = player.attributes || {};
    const scores = attrNames.map(name => toTwentyScale(attrs[name] || 1));
    return scores.reduce((a, b) => a + b, 0) / scores.length;
};

interface GroupBarSeries {
    name: string;
    color: string;
    values: number[];
}

// ---------- Attribute groups: one row per group, one labelled bar per player ----------
const GroupBars = ({ categories, series }: { categories: string[]; series: GroupBarSeries[] }) => (
    <div className="group-bars" role="table" aria-label="Attribute group averages, 1 to 20">
        {categories.map((cat, c) => {
            const best = Math.max(...series.map(s => s.values[c]));
            return (
                <div key={cat} className="group-bars-row" role="row">
                    <span className="group-bars-label" role="rowheader">{cat}</span>
                    <div className="group-bars-set">
                        {series.map(s => {
                            const v = s.values[c];
                            return (
                                <div key={s.name} className="group-bars-bar" role="cell" title={`${s.name}: ${cat} ${v.toFixed(1)} / 20`}>
                                    <span className="group-bars-name">{s.name.split(' ').slice(-1)[0]}</span>
                                    <span className="group-bars-track">
                                        <span className="group-bars-fill" style={{ width: `${(v / 20) * 100}%`, background: s.color }} />
                                    </span>
                                    <span className={`group-bars-value${v === best && series.length > 1 ? ' best' : ''}`}>{v.toFixed(1)}</span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            );
        })}
        <p className="group-bars-scale">Average of each group's attributes, scale 1–20</p>
    </div>
);

interface CompareRowProps {
    label: string;
    players: Player[];
    getScore: (player: Player) => number | null | undefined;
    getDisplay?: (player: Player) => React.ReactNode;
    higherIsBetter?: boolean;
    showBar?: boolean;
    barMax?: number;
    colors?: string[];
}

const CompareRow = ({ label, players, getScore, getDisplay, higherIsBetter = true, showBar = false, barMax = 20, colors }: CompareRowProps) => {
    const scores = players.map(getScore);
    const known = scores.filter((s): s is number => typeof s === 'number');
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
                const diff = (i > 0 && typeof score === 'number' && typeof baseScore === 'number') ? Math.round((score - baseScore) * 10) / 10 : 0;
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

export interface PlayerCompareModalProps {
    players: Player[] | null | undefined;
    onClose: () => void;
    onRemove: (playerId: number | string) => void;
}

const PlayerCompareModal = ({ players, onClose, onRemove }: PlayerCompareModalProps) => {
    const dialogRef = useDialog(onClose, Boolean(players && players.length >= 2));
    if (!players || players.length < 2) return null;
    const colors = players.map((_, i) => PLAYER_COLORS[i % PLAYER_COLORS.length]);
    const anyGK = players.some(p => isGoalkeeper(p.position));
    const attributeColumns: Array<[string, string[]]> = [
        ['technical', ATTRIBUTE_GROUPS.technical],
        ['physical', ATTRIBUTE_GROUPS.physical],
        ['mental', ATTRIBUTE_GROUPS.mental],
        ...(anyGK ? [['goalkeeping', ATTRIBUTE_GROUPS.goalkeeping] as [string, string[]]] : [])
    ];

    const radarSeries: GroupBarSeries[] = players
        .filter(p => !isExternallyMasked(p))
        .map((p, i) => ({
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
                                {displayPositionForAge(player.position, player.age)} • {player.age}y • {isExternallyMasked(player) ? `Scouting ${player.scoutedLevel ?? 0}/3` : visibilityForAge(player.age).showPotential === true ? potentialTier(player) : visibilityForAge(player.age).grades ? `Grade ${toGrade(player.potential)}` : 'Assessing'}
                            </div>
                        </div>
                    ))}
                </div>

                {/* Attribute groups at a glance */}
                {radarSeries.length > 0 && (
                    <div style={{ margin: '4px 0 12px' }}>
                        <GroupBars categories={radarCategories} series={radarSeries} />
                    </div>
                )}

                <CompareRow
                    label="Overall"
                    players={players}
                    getScore={p => formatPlayerRating(p).numeric}
                    getDisplay={p => formatPlayerRating(p).label}
                />
                <CompareRow
                    label="Potential"
                    players={players}
                    getScore={p => formatPlayerPotential(p).numeric}
                    getDisplay={p => formatPlayerPotential(p).label}
                />
                <CompareRow
                    label="Market Value"
                    players={players}
                    getScore={p => isExternallyMasked(p) ? null : marketValue(p)}
                    getDisplay={p => isExternallyMasked(p) ? 'Unknown' : money(marketValue(p))}
                />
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
                                getScore={p => isExternallyMasked(p) ? null : toTwentyScale(((p.attributes || {}) as Record<string, number>)[key] || 1)}
                                getDisplay={p => {
                                    if (isExternallyMasked(p)) return '??';
                                    const score = toTwentyScale(((p.attributes || {}) as Record<string, number>)[key] || 1);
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
                    <CompareRow
                        key={key}
                        label={label}
                        players={players}
                        getScore={p => isExternallyMasked(p) ? null : (p.personality?.[key] ?? 1)}
                        getDisplay={p => isExternallyMasked(p) ? '??' : (p.personality?.[key] ?? 1)}
                        showBar
                        colors={colors}
                    />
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
