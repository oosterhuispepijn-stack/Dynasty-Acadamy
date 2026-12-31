import React from 'react';
import { money, toGrade } from '../logic/constants';
import { visibilityForAge } from '../logic/player';
import { splitAcademyByAgeGroup } from '../logic/youth';
import type { Player, ScheduleWeek } from '../types/game.ts';
import { formatPotentialRange, gradeCenter } from './uiHelpers.ts';

// Charts follow one rule set (ADR-025 plus the readability pass):
//  - every SVG is drawn at the pixel width it is shown at, so text is always
//    its real size (12px axis labels, 13px names) instead of being scaled down;
//  - one accent per chart: the club colour (--spot) marks "us"; everything
//    else is ivory or grey, so the club colour can never clash with a series;
//  - grids and axes stay quiet, values are labelled directly where they matter,
//    and every mark has a hover title.

const CHALK = '#e9e6dc';
const GRID = 'rgba(255, 255, 255, 0.08)';
const AXIS = 'rgba(255, 255, 255, 0.22)';
const LABEL_STYLE: React.CSSProperties = {
    fill: 'var(--paper-faint)',
    fontFamily: 'var(--font-mono)',
    fontSize: '12px'
};
const NAME_STYLE: React.CSSProperties = {
    fill: 'var(--paper-dim)',
    fontFamily: 'var(--font-text)',
    fontSize: '13px',
    fontWeight: 500
};
const VALUE_STYLE: React.CSSProperties = {
    fill: 'var(--paper)',
    fontFamily: 'var(--font-text)',
    fontSize: '13px',
    fontWeight: 600
};

/** Measures the width a chart is shown at, so its SVG can be drawn 1:1. */
function useChartWidth(fallback: number): [React.RefObject<HTMLDivElement>, number] {
    const ref = React.useRef<HTMLDivElement>(null);
    const [width, setWidth] = React.useState(fallback);
    React.useLayoutEffect(() => {
        const el = ref.current;
        if (!el) return undefined;
        const measure = () => {
            const w = Math.round(el.clientWidth);
            if (w > 0) setWidth(w);
        };
        measure();
        if (typeof ResizeObserver === 'undefined') return undefined;
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        return () => observer.disconnect();
    }, []);
    return [ref, width];
}

/** Week labels that never crowd: MW 1, then every 5th (or 10th when narrow). */
function weekTicks(count: number, pxPerWeek: number): number[] {
    const step = pxPerWeek >= 22 ? 5 : 10;
    const ticks = [1];
    for (let w = step; w <= count; w += step) ticks.push(w);
    if (count - ticks[ticks.length - 1] >= step / 2) ticks.push(count);
    return ticks;
}

function ordinal(n: number): string {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

interface PipelineDot {
    player: Player;
    rating: number;
    runway: [number, number] | null;
    graded: boolean;
    title: string;
}

function dotFor(p: Player): PipelineDot {
    const visibility = visibilityForAge(p.age) as {
        showRating: boolean;
        showPotential: boolean | 'range';
        grades: boolean;
    };
    const skill = p.skill ?? 0;
    const potential = p.dynamicPotential ?? p.potential ?? skill;
    if (!visibility.showRating) {
        const grade = toGrade(skill);
        return {
            player: p,
            rating: gradeCenter(skill),
            runway: null,
            graded: true,
            title: `${p.name}, ${p.age} — graded ${grade}`
        };
    }
    let runway: [number, number] | null = null;
    if (visibility.showPotential === true) {
        runway = [potential, potential];
    } else if (visibility.showPotential === 'range') {
        runway = formatPotentialRange(p.potential ?? skill);
    }
    const reach = runway
        ? runway[0] === runway[1]
            ? `, potential ${runway[0]}`
            : `, potential ${runway[0]}–${runway[1]}`
        : '';
    return {
        player: p,
        rating: skill,
        runway,
        graded: false,
        title: `${p.name}, ${p.age} — rating ${skill}${reach}`
    };
}

/** 1. Academy pipeline: one row per prospect, grouped by age band, rating plus runway to potential. */
export const AcademyPipeline: React.FC<{
    academy: Player[];
    onSelectPlayer?: (player: Player) => void;
    width?: number;
}> = ({ academy, onSelectPlayer, width: fallbackWidth = 640 }) => {
    const [wrapRef, width] = useChartWidth(fallbackWidth);
    const groups = splitAcademyByAgeGroup(academy || []) as Record<string, Player[]>;
    const lanes = Object.entries(groups).map(([lane, list]) => ({
        lane,
        dots: (list || []).map(dotFor).sort((a, b) => b.rating - a.rating)
    }));

    let star: PipelineDot | null = null;
    for (const lane of lanes) {
        for (const dot of lane.dots) {
            if (dot.runway && (!star || dot.runway[1] > (star.runway?.[1] ?? -1))) star = dot;
        }
    }

    // Each prospect gets his own row, so dots and runways never sit on top of each other.
    const rowH = 10;
    const lanePad = 8;
    const emptyH = 24;
    let cursor = 6;
    const laid = lanes.map(({ lane, dots }) => {
        const h = dots.length ? Math.max(34, dots.length * rowH + lanePad * 2) : emptyH;
        const top = cursor;
        cursor += h;
        return { lane, dots, top, h };
    });
    const axisY = cursor + 2;
    const height = axisY + 26;

    const left = 64;
    const right = width - 14;
    const xPos = (v: number) => left + ((Math.max(20, Math.min(100, v)) - 20) / 80) * (right - left);
    const total = lanes.reduce((sum, l) => sum + l.dots.length, 0);
    const starText = star ? `${star.player.name} (${star.runway![1]})` : null;

    return (
        <div className="chart-panel">
            <div className="chart-head">
                <h3>Academy pipeline</h3>
                <span className="chart-note">{total} prospects · rating now, line to their potential</span>
            </div>
            <div ref={wrapRef} className="chart-wrap">
                <svg
                    className="chart"
                    width={width}
                    height={height}
                    viewBox={`0 0 ${width} ${height}`}
                    role="img"
                    aria-label={`Academy prospects by age group: rating and potential. ${total} prospects.`}
                >
                    {laid.map(({ lane, top, h }, i) => (
                        <rect key={`band-${lane}`} x={0} y={top} width={width} height={h} fill={i % 2 ? 'transparent' : 'rgba(255, 255, 255, 0.025)'} />
                    ))}
                    {[20, 40, 60, 80, 100].map((v) => (
                        <g key={v}>
                            <line x1={xPos(v)} x2={xPos(v)} y1={6} y2={axisY} stroke={GRID} strokeWidth={1} />
                            <text x={xPos(v)} y={axisY + 17} textAnchor="middle" style={LABEL_STYLE}>
                                {v}
                            </text>
                        </g>
                    ))}
                    <line x1={left} x2={right} y1={axisY} y2={axisY} stroke={AXIS} strokeWidth={1} />
                    {laid.map(({ lane, dots, top, h }) => (
                        <g key={lane}>
                            <text x={8} y={top + Math.min(h / 2, 18)} style={NAME_STYLE}>
                                {lane}
                            </text>
                            <text x={8} y={top + Math.min(h / 2, 18) + 15} style={LABEL_STYLE}>
                                {dots.length || 'none'}
                            </text>
                            {dots.map((d, j) => {
                                const y = top + lanePad + j * rowH + rowH / 2;
                                const lead = star === d;
                                const ink = lead ? 'var(--spot)' : CHALK;
                                return (
                                    <g
                                        key={String(d.player.id)}
                                        className="chart-dot"
                                        style={{ cursor: onSelectPlayer ? 'pointer' : 'default' }}
                                        role={onSelectPlayer ? 'button' : undefined}
                                        tabIndex={onSelectPlayer ? 0 : undefined}
                                        aria-label={onSelectPlayer ? d.title : undefined}
                                        onClick={() => onSelectPlayer?.(d.player)}
                                        onKeyDown={onSelectPlayer ? (event) => {
                                            if (event.key === 'Enter' || event.key === ' ') {
                                                event.preventDefault();
                                                onSelectPlayer(d.player);
                                            }
                                        } : undefined}
                                    >
                                        <title>{d.title}</title>
                                        <rect x={left} y={y - rowH / 2} width={right - left} height={rowH} fill="transparent" />
                                        {d.runway && (
                                            <>
                                                <line
                                                    x1={xPos(d.rating)}
                                                    x2={xPos(d.runway[1])}
                                                    y1={y}
                                                    y2={y}
                                                    stroke={lead ? 'var(--spot)' : 'rgba(255, 255, 255, 0.32)'}
                                                    strokeWidth={2}
                                                    strokeLinecap="round"
                                                    strokeDasharray={d.runway[0] === d.runway[1] ? undefined : '2 4'}
                                                />
                                                <circle cx={xPos(d.runway[1])} cy={y} r={2.5} fill={lead ? 'var(--spot)' : 'rgba(255, 255, 255, 0.5)'} />
                                            </>
                                        )}
                                        <circle
                                            cx={xPos(d.rating)}
                                            cy={y}
                                            r={4.5}
                                            fill={d.graded ? 'var(--ink-750)' : ink}
                                            stroke={d.graded ? ink : 'var(--ink-750)'}
                                            strokeWidth={d.graded ? 1.5 : 1.5}
                                        />
                                    </g>
                                );
                            })}
                        </g>
                    ))}
                </svg>
            </div>
            <div className="chart-legend">
                <span>
                    <i className="swatch dot" />
                    Rating now (1–99)
                </span>
                <span>
                    <i className="swatch runway" />
                    Line to potential (dashed: scouts' range)
                </span>
                <span>
                    <i className="swatch graded" />
                    U13: graded only
                </span>
                {starText && (
                    <span>
                        <i className="swatch lead" />
                        Highest ceiling: {starText}
                    </span>
                )}
            </div>
        </div>
    );
};

function pointsByWeek(schedule: ScheduleWeek[]): { table: Array<[string, number[]]>; weeks: number } {
    const rows = new Map<string, number[]>();
    let playedWeeks = 0;

    for (const w of schedule || []) {
        const matches = w.matches || [];
        if (!matches.some((m) => m.played)) continue;
        playedWeeks += 1;

        for (const pts of rows.values()) {
            pts.push(pts[pts.length - 1] ?? 0);
        }

        for (const m of matches) {
            if (!m.played) continue;
            const hg = m.homeGoals ?? 0;
            const ag = m.awayGoals ?? 0;
            const homePts = hg > ag ? 3 : hg === ag ? 1 : 0;
            const awayPts = ag > hg ? 3 : hg === ag ? 1 : 0;
            for (const [team, gain] of [
                [m.home, homePts],
                [m.away, awayPts]
            ] as const) {
                let series = rows.get(team);
                if (!series) {
                    series = new Array<number>(playedWeeks).fill(0);
                    rows.set(team, series);
                }
                series[series.length - 1] += gain;
            }
        }
    }

    const table = Array.from(rows.entries()).sort(
        (a, b) => (b[1][b[1].length - 1] ?? 0) - (a[1][a[1].length - 1] ?? 0)
    );
    return { table, weeks: playedWeeks };
}

/** Pushes end labels apart so two lines finishing close together stay readable. */
function spreadLabels<T extends { y: number }>(labels: T[], gap: number, min: number, max: number): T[] {
    const sorted = [...labels].sort((a, b) => a.y - b.y);
    for (let i = 1; i < sorted.length; i++) {
        if (sorted[i].y - sorted[i - 1].y < gap) sorted[i] = { ...sorted[i], y: sorted[i - 1].y + gap };
    }
    const overflow = (sorted[sorted.length - 1]?.y ?? 0) - max;
    if (overflow > 0) sorted.forEach((l, i) => { sorted[i] = { ...l, y: Math.max(min, l.y - overflow) }; });
    return sorted;
}

/** 2. Cumulative league points race: your club in the club colour, the leader in ivory, everyone else grey. */
export const PointsRace: React.FC<{
    schedule: ScheduleWeek[];
    clubName: string;
}> = ({ schedule, clubName }) => {
    const [wrapRef, width] = useChartWidth(1000);
    const [hover, setHover] = React.useState<number | null>(null);
    const { table, weeks } = pointsByWeek(schedule);
    if (weeks === 0) {
        return (
            <div className="chart-panel">
                <div className="chart-head">
                    <h3>Points race</h3>
                </div>
                <p className="chart-empty">The race starts with your first league result.</p>
                <div ref={wrapRef} />
            </div>
        );
    }

    const max = Math.max(3, ...table.map((r) => r[1][r[1].length - 1] ?? 0));
    const left = 40;
    const right = Math.max(left + 120, width - 170);
    const top = 12;
    const bottom = 214;
    const height = 244;
    const xPos = (i: number) => (weeks <= 1 ? left : left + (i / (weeks - 1)) * (right - left));
    const yPos = (v: number) => bottom - (v / max) * (bottom - top);
    const toPoints = (pts: number[]) => pts.map((v, i) => `${xPos(i).toFixed(1)},${yPos(v).toFixed(1)}`).join(' ');

    const mineIndex = table.findIndex(([name]) => name === clubName);
    const step = Math.max(1, Math.ceil(max / 4 / 3) * 3);
    const ticks = Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step);
    const leader = table[0];
    const myPts = mineIndex >= 0 ? table[mineIndex][1][weeks - 1] : null;
    const pxPerWeek = weeks > 1 ? (right - left) / (weeks - 1) : right - left;

    const endLabels = spreadLabels(
        [
            ...(mineIndex >= 0 ? [{ key: 'me', y: yPos(myPts ?? 0) + 4, text: `${clubName} ${myPts}`, mine: true }] : []),
            ...(leader && mineIndex !== 0 ? [{ key: 'leader', y: yPos(leader[1][weeks - 1] ?? 0) + 4, text: `${leader[0]} ${leader[1][weeks - 1] ?? 0}`, mine: false }] : [])
        ],
        16,
        top + 4,
        bottom + 4
    );

    const standingAt = (i: number) => {
        const order = [...table].sort((a, b) => (b[1][i] ?? 0) - (a[1][i] ?? 0));
        const pos = order.findIndex(([name]) => name === clubName) + 1;
        return { order, pos };
    };

    const onMove = (e: React.MouseEvent<SVGRectElement>) => {
        const rect = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * width;
        const i = weeks <= 1 ? 0 : Math.round(((x - left) / (right - left)) * (weeks - 1));
        setHover(Math.max(0, Math.min(weeks - 1, i)));
    };

    let tooltip: React.ReactNode = null;
    if (hover !== null) {
        const { order, pos } = standingAt(hover);
        const lines = [
            `Matchweek ${hover + 1}`,
            mineIndex >= 0 ? `${clubName}: ${table[mineIndex][1][hover] ?? 0} pts (${ordinal(pos)})` : null,
            order[0] && order[0][0] !== clubName ? `Leader ${order[0][0]}: ${order[0][1][hover] ?? 0} pts` : null
        ].filter(Boolean) as string[];
        const boxW = 230;
        const hx = xPos(hover);
        const bx = hx + 12 + boxW > width ? hx - 12 - boxW : hx + 12;
        tooltip = (
            <g pointerEvents="none">
                <line x1={hx} x2={hx} y1={top} y2={bottom} stroke="rgba(255, 255, 255, 0.35)" strokeWidth={1} />
                {mineIndex >= 0 && <circle cx={hx} cy={yPos(table[mineIndex][1][hover] ?? 0)} r={5} fill="var(--spot)" stroke="var(--ink-750)" strokeWidth={2} />}
                <rect x={bx} y={top} width={boxW} height={lines.length * 18 + 12} rx={6} fill="var(--ink-850)" stroke="var(--rule-strong)" />
                {lines.map((t, i) => (
                    <text key={t} x={bx + 10} y={top + 20 + i * 18} style={i === 0 ? LABEL_STYLE : { ...NAME_STYLE, fill: 'var(--paper)' }}>
                        {t}
                    </text>
                ))}
            </g>
        );
    }

    return (
        <div className="chart-panel">
            <div className="chart-head">
                <h3>Points race</h3>
                {myPts !== null && leader && (
                    <span className="chart-note">
                        {leader[0] === clubName
                            ? `You lead on ${myPts} points after ${weeks} matchweeks`
                            : `${(leader[1][weeks - 1] ?? 0) - myPts} behind ${leader[0]} after ${weeks} matchweeks`}
                    </span>
                )}
            </div>
            <div ref={wrapRef} className="chart-wrap">
                <svg
                    className="chart"
                    width={width}
                    height={height}
                    viewBox={`0 0 ${width} ${height}`}
                    role="img"
                    aria-label={`Cumulative league points by matchweek. ${clubName} ${myPts ?? 0} points; leader ${leader?.[0]} ${leader?.[1][weeks - 1] ?? 0}.`}
                >
                    {ticks.map((v) => (
                        <g key={v}>
                            <line x1={left} x2={right} y1={yPos(v)} y2={yPos(v)} stroke={v === 0 ? AXIS : GRID} strokeWidth={1} />
                            <text x={left - 8} y={yPos(v) + 4} textAnchor="end" style={LABEL_STYLE}>
                                {v}
                            </text>
                        </g>
                    ))}
                    {weekTicks(weeks, pxPerWeek).map((w) => (
                        <text key={w} x={xPos(w - 1)} y={bottom + 20} textAnchor={w === 1 ? 'start' : 'middle'} style={LABEL_STYLE}>
                            {w === 1 ? 'MW 1' : w}
                        </text>
                    ))}
                    {[...table.entries()]
                        .reverse()
                        .filter(([i]) => i !== mineIndex)
                        .map(([i, [name, pts]]) => (
                            <polyline
                                key={name}
                                points={toPoints(pts)}
                                fill="none"
                                strokeLinejoin="round"
                                stroke={i === 0 ? 'var(--paper)' : i < 3 ? 'rgba(255, 255, 255, 0.42)' : 'rgba(255, 255, 255, 0.12)'}
                                strokeWidth={i === 0 ? 2 : i < 3 ? 1.5 : 1}
                            >
                                <title>{`${name}: ${pts[pts.length - 1] ?? 0} pts`}</title>
                            </polyline>
                        ))}
                    {mineIndex >= 0 && (
                        <>
                            <polyline points={toPoints(table[mineIndex][1])} fill="none" stroke="var(--spot)" strokeWidth={2.5} strokeLinejoin="round" />
                            <circle cx={xPos(weeks - 1)} cy={yPos(myPts ?? 0)} r={4} fill="var(--spot)" />
                        </>
                    )}
                    {leader && mineIndex !== 0 && <circle cx={xPos(weeks - 1)} cy={yPos(leader[1][weeks - 1] ?? 0)} r={3.5} fill="var(--paper)" />}
                    {endLabels.map((l) => (
                        <text key={l.key} x={xPos(weeks - 1) + 10} y={l.y} style={l.mine ? { ...VALUE_STYLE, fill: 'var(--spot)' } : VALUE_STYLE}>
                            {l.text}
                        </text>
                    ))}
                    {tooltip}
                    <rect
                        x={left}
                        y={top}
                        width={right - left}
                        height={bottom - top}
                        fill="transparent"
                        onMouseMove={onMove}
                        onMouseLeave={() => setHover(null)}
                    />
                </svg>
            </div>
            <div className="chart-legend">
                <span>
                    <i className="swatch line mine" />
                    {clubName}
                </span>
                <span>
                    <i className="swatch line leader" />
                    Leader
                </span>
                <span>
                    <i className="swatch line" />
                    2nd and 3rd
                </span>
                <span>
                    <i className="swatch faint" />
                    Rest of the division
                </span>
            </div>
        </div>
    );
};

export interface PlayerScheduleMatch {
    week: number;
    played?: boolean;
    isHome?: boolean;
    opponent?: string | null;
    homeGoals?: number | null;
    awayGoals?: number | null;
}

/** 3. Results by goal difference: wins above the line, defeats below, draws on it, scores labelled. */
export const ResultsBars: React.FC<{
    playerSchedule: PlayerScheduleMatch[];
    width?: number;
}> = ({ playerSchedule, width: fallbackWidth = 1000 }) => {
    const [wrapRef, width] = useChartWidth(fallbackWidth);
    const rows = (playerSchedule || []).map((m) => {
        if (!m.played) return { week: m.week, gd: null as number | null, score: '', title: `Matchweek ${m.week}: to play${m.opponent ? ` vs ${m.opponent}` : ''}` };
        const ours = m.isHome ? (m.homeGoals ?? 0) : (m.awayGoals ?? 0);
        const theirs = m.isHome ? (m.awayGoals ?? 0) : (m.homeGoals ?? 0);
        const gd = ours - theirs;
        const outcome = gd > 0 ? 'won' : gd < 0 ? 'lost' : 'drew';
        return {
            week: m.week,
            gd,
            score: `${ours}–${theirs}`,
            title: `Matchweek ${m.week}: ${outcome} ${ours}–${theirs} ${m.isHome ? 'at home to' : 'away at'} ${m.opponent ?? 'opponent'}`
        };
    });

    const played = rows.filter((r) => r.gd !== null);
    if (played.length === 0) {
        return (
            <div className="chart-panel">
                <div className="chart-head">
                    <h3>Results by goal difference</h3>
                </div>
                <p className="chart-empty">Each league result lands here as a bar: above the line for a win, below for a defeat.</p>
                <div ref={wrapRef} />
            </div>
        );
    }

    const wins = played.filter((r) => (r.gd ?? 0) > 0).length;
    const draws = played.filter((r) => r.gd === 0).length;
    const losses = played.length - wins - draws;
    const max = Math.max(2, ...rows.map((r) => Math.abs(r.gd ?? 0)));
    const n = Math.max(1, rows.length);
    const left = 34;
    const right = width - 8;
    const top = 20;
    const half = 52;
    const mid = top + half;
    const height = mid + half + 40;
    const slot = (right - left) / n;
    const barW = Math.max(3, Math.min(22, slot * 0.6));
    const showScores = slot >= 24;
    const yFor = (gd: number) => (Math.abs(gd) / max) * half;
    const tickSet = new Set(weekTicks(n, slot));

    return (
        <div className="chart-panel">
            <div className="chart-head">
                <h3>Results by goal difference</h3>
                <span className="chart-note">
                    W{wins} D{draws} L{losses} · {played.length} of {rows.length} league matches played
                </span>
            </div>
            <div ref={wrapRef} className="chart-wrap">
                <svg
                    className="chart"
                    width={width}
                    height={height}
                    viewBox={`0 0 ${width} ${height}`}
                    role="img"
                    aria-label={`Goal difference in each league match: ${wins} wins, ${draws} draws, ${losses} defeats.`}
                >
                    {[max, -max].map((v) => (
                        <g key={v}>
                            <line x1={left} x2={right} y1={mid - (v / max) * half} y2={mid - (v / max) * half} stroke={GRID} strokeWidth={1} strokeDasharray="2 4" />
                            <text x={left - 6} y={mid - (v / max) * half + 4} textAnchor="end" style={LABEL_STYLE}>
                                {v > 0 ? `+${v}` : `−${Math.abs(v)}`}
                            </text>
                        </g>
                    ))}
                    <line x1={left} x2={right} y1={mid} y2={mid} stroke={AXIS} strokeWidth={1} />
                    <text x={left - 6} y={mid + 4} textAnchor="end" style={LABEL_STYLE}>
                        0
                    </text>
                    {rows.map(({ gd, score, title }, i) => {
                        const cx = left + slot * (i + 0.5);
                        let mark: React.ReactNode;
                        let labelY = mid - 8;
                        if (gd === null) {
                            mark = <circle cx={cx} cy={mid} r={1.5} fill="rgba(255, 255, 255, 0.25)" />;
                        } else if (gd === 0) {
                            mark = <rect x={cx - barW / 2} y={mid - 2} width={barW} height={4} rx={2} fill="var(--paper-dim)" />;
                        } else {
                            const h = yFor(gd);
                            labelY = gd > 0 ? mid - h - 6 : mid + h + 15;
                            mark = <rect x={cx - barW / 2} y={gd > 0 ? mid - h : mid} width={barW} height={h} rx={3} fill={gd > 0 ? 'var(--up)' : 'var(--down)'} />;
                        }
                        return (
                            <g key={i} className="result-slot">
                                <title>{title}</title>
                                <rect x={cx - slot / 2} y={top - 12} width={slot} height={half * 2 + 24} fill="transparent" />
                                {mark}
                                {showScores && gd !== null && (
                                    <text x={cx} y={labelY} textAnchor="middle" style={{ ...LABEL_STYLE, fill: 'var(--paper-dim)', fontSize: '11px' }}>
                                        {score}
                                    </text>
                                )}
                                {tickSet.has(i + 1) && (
                                    <text x={cx} y={height - 6} textAnchor="middle" style={LABEL_STYLE}>
                                        {i === 0 ? 'MW 1' : i + 1}
                                    </text>
                                )}
                            </g>
                        );
                    })}
                </svg>
            </div>
            <div className="chart-legend">
                <span>
                    <i className="swatch win" />
                    Win (height = goal margin)
                </span>
                <span>
                    <i className="swatch draw" />
                    Draw
                </span>
                <span>
                    <i className="swatch loss" />
                    Defeat
                </span>
                <span>
                    <i className="swatch todo" />
                    To play
                </span>
            </div>
        </div>
    );
};

const INCOME_SHADES = ['#4fd17b', '#3fae66', '#318c52', '#256b3f', '#1c5231', '#163f26', '#11321e'];
const EXPENSE_SHADES = ['#e5534b', '#c2453e', '#a03832', '#7f2c27', '#62221e', '#4b1a17', '#3a1412'];

/** 4. Weekly cash composition: stacked income vs expenses bars with ranked legend. */
export const CashComposition: React.FC<{
    income?: Record<string, number> | null;
    expenses?: Record<string, number> | null;
}> = ({ income, expenses }) => {
    if (!income || !expenses) return null;

    const part = (obj: Record<string, number>, keys: Array<[string, string]>) =>
        keys
            .map(([k, label]) => ({ label, value: obj[k] ?? 0 }))
            .filter((x) => x.value > 0)
            .sort((a, b) => b.value - a.value);

    const ins = part(income, [
        ['tickets', 'Ticket sales'],
        ['merchandise', 'Merchandise'],
        ['broadcast', 'Broadcast'],
        ['sponsorship', 'Sponsorship']
    ]);
    const outs = part(expenses, [
        ['squadWages', 'Player wages'],
        ['academyWages', 'Academy wages'],
        ['staffWages', 'Staff wages'],
        ['maintenance', 'Maintenance'],
        ['academyCosts', 'Academy running'],
        ['scoutingCosts', 'Scouting'],
        ['debtInterest', 'Debt interest']
    ]);

    const totalIn = ins.reduce((s, p) => s + p.value, 0);
    const totalOut = outs.reduce((s, p) => s + p.value, 0);
    const scale = Math.max(1, totalIn, totalOut);
    const net = totalIn - totalOut;

    const rows = [
        { title: 'Income', total: totalIn, parts: ins, shades: INCOME_SHADES },
        { title: 'Expenses', total: totalOut, parts: outs, shades: EXPENSE_SHADES }
    ];
    const pct = (v: number, total: number) => `${Math.round((v / Math.max(1, total)) * 100)}%`;

    return (
        <div className="chart-panel">
            <div className="chart-head">
                <h3>Weekly cash</h3>
                <span className="chart-note" style={{ color: net >= 0 ? 'var(--up)' : 'var(--down)' }}>
                    Net {net >= 0 ? '+' : '−'}{money(Math.abs(net))} a week
                </span>
            </div>
            {rows.map(({ title, total, parts, shades }) => (
                <div key={title} className="stack-row">
                    <span className="stack-label">{title}</span>
                    <div className="stack-track" role="img" aria-label={`${title} ${money(total)}: ${parts.map((p) => `${p.label} ${money(p.value)}`).join(', ')}`}>
                        {parts.map((p, idx) => (
                            <span
                                key={p.label}
                                className="stack-seg"
                                style={{
                                    width: `${(p.value / scale) * 100}%`,
                                    background: shades[idx % shades.length]
                                }}
                                title={`${p.label}: ${money(p.value)} (${pct(p.value, total)} of ${title.toLowerCase()})`}
                            />
                        ))}
                    </div>
                    <span className="stack-total">{money(total)}</span>
                </div>
            ))}
            <div className="stack-legend">
                {rows.map(({ title, total, parts, shades }) => (
                    <div key={title}>
                        <p className="stack-legend-title">{title}</p>
                        {parts.map((p, idx) => (
                            <div key={p.label} className="stack-legend-row">
                                <i className="swatch" style={{ background: shades[idx % shades.length] }} />
                                <span>{p.label}</span>
                                <span className="stack-legend-pct">{pct(p.value, total)}</span>
                                <strong>{money(p.value)}</strong>
                            </div>
                        ))}
                    </div>
                ))}
            </div>
        </div>
    );
};

export interface LegacySeasonEntry {
    season: number;
    tier: number;
    position: number;
    managerRep: number;
    trophies?: unknown[];
}

/** 5. Manager career reputation timeline across completed seasons. */
export const LegacyTimeline: React.FC<{
    seasonHistory: LegacySeasonEntry[];
}> = ({ seasonHistory }) => {
    const [wrapRef, width] = useChartWidth(680);
    const items = [...(seasonHistory || [])].sort((a, b) => a.season - b.season);

    if (items.length === 0) {
        return (
            <div className="chart-panel">
                <div className="chart-head">
                    <h3>Reputation timeline</h3>
                </div>
                <p className="chart-empty">Complete your first season to begin charting your managerial reputation across eras.</p>
                <div ref={wrapRef} />
            </div>
        );
    }

    const left = 40;
    const right = Math.max(left + 120, width - 24);
    const top = 16;
    const bottom = 180;
    const height = 212;
    const n = items.length;
    const xPos = (i: number) => (n <= 1 ? (left + right) / 2 : left + (i / (n - 1)) * (right - left));
    const yPos = (rep: number) => bottom - (Math.max(0, Math.min(100, rep)) / 100) * (bottom - top);
    const points = items.map((s, i) => `${xPos(i).toFixed(1)},${yPos(s.managerRep).toFixed(1)}`).join(' ');

    return (
        <div className="chart-panel">
            <div className="chart-head">
                <h3>Reputation timeline</h3>
                <span className="chart-note">{items.length} season{items.length === 1 ? '' : 's'} recorded · 0–100 scale</span>
            </div>
            <div ref={wrapRef} className="chart-wrap">
                <svg
                    className="chart"
                    width={width}
                    height={height}
                    viewBox={`0 0 ${width} ${height}`}
                    role="img"
                    aria-label={`Manager reputation over ${items.length} seasons`}
                >
                    {[0, 25, 50, 75, 100].map(v => (
                        <g key={v}>
                            <line x1={left} x2={right} y1={yPos(v)} y2={yPos(v)} stroke={v === 0 ? AXIS : GRID} strokeWidth={1} />
                            <text x={left - 8} y={yPos(v) + 4} textAnchor="end" style={LABEL_STYLE}>{v}</text>
                        </g>
                    ))}
                    {n > 1 && (
                        <polyline points={points} fill="none" stroke="var(--spot)" strokeWidth={2.5} strokeLinejoin="round" />
                    )}
                    {items.map((s, i) => {
                        const cx = xPos(i);
                        const cy = yPos(s.managerRep);
                        const wonTrophy = Array.isArray(s.trophies) && s.trophies.length > 0;
                        return (
                            <g key={s.season}>
                                <title>{`Season ${s.season}: Tier ${s.tier}, #${s.position}, Rep ${s.managerRep}${wonTrophy ? ` (${s.trophies!.length} trophy)` : ''}`}</title>
                                <circle cx={cx} cy={cy} r={wonTrophy ? 6 : 4} fill={wonTrophy ? 'var(--tier-good)' : 'var(--spot)'} stroke="var(--ink-750)" strokeWidth={1.5} />
                                {(n <= 12 || i === 0 || i === n - 1 || i % Math.ceil(n / 8) === 0) && (
                                    <text x={cx} y={bottom + 18} textAnchor="middle" style={LABEL_STYLE}>S{s.season}</text>
                                )}
                            </g>
                        );
                    })}
                </svg>
            </div>
            <div className="chart-legend">
                <span><i className="swatch line mine" />Manager reputation</span>
                <span><i className="swatch dot" style={{ background: 'var(--tier-good)' }} />Trophy season</span>
            </div>
        </div>
    );
};
