import React from 'react';
import { money, toGrade } from '../logic/constants.js';
import { visibilityForAge } from '../logic/player.js';
import { splitAcademyByAgeGroup } from '../logic/youth.js';
import type { Player, ScheduleWeek } from '../types/game.ts';
import { formatPotentialRange, gradeCenter } from './uiHelpers.ts';

const CHALK = '#e9e6dc';
const GRID = 'rgba(255, 255, 255, 0.08)';
const LABEL_STYLE: React.CSSProperties = {
    fill: 'var(--paper-faint)',
    fontFamily: 'var(--font-mono)',
    fontSize: '11px'
};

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
            title: `${p.name} — graded ${grade}`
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
        title: `${p.name} — rating ${skill}${reach}`
    };
}

/** 1. Academy pipeline: prospects by age band showing current skill and runway to potential. */
export const AcademyPipeline: React.FC<{
    academy: Player[];
    onSelectPlayer?: (player: Player) => void;
    width?: number;
}> = ({ academy, onSelectPlayer, width = 640 }) => {
    const groups = splitAcademyByAgeGroup(academy || []) as Record<string, Player[]>;
    const lanes = Object.entries(groups).map(([lane, list]) => ({
        lane,
        dots: (list || []).map(dotFor)
    }));

    let starId: string | null = null;
    let bestHi = -1;
    for (const lane of lanes) {
        for (const dot of lane.dots) {
            if (dot.runway && dot.runway[1] > bestHi) {
                bestHi = dot.runway[1];
                starId = String(dot.player.id);
            }
        }
    }

    const left = 72;
    const right = width - 20;
    const laneH = 40;
    const top = 8;
    const xPos = (v: number) => left + ((Math.max(20, Math.min(100, v)) - 20) / 80) * (right - left);
    const axisY = top + lanes.length * laneH;
    const height = axisY + 28;
    const total = lanes.reduce((sum, l) => sum + l.dots.length, 0);

    return (
        <div className="chart-panel">
            <div className="chart-head">
                <h3>Academy pipeline</h3>
                <span className="chart-note">
                    {total} prospects · rating, with the runway to potential where scouting shows it
                </span>
            </div>
            <svg
                className="chart"
                viewBox={`0 0 ${width} ${height}`}
                role="img"
                aria-label="Academy prospects by age group, rating and potential"
            >
                {[40, 60, 80].map((v) => (
                    <g key={v}>
                        <line x1={xPos(v)} x2={xPos(v)} y1={top} y2={axisY} stroke={GRID} strokeWidth={1} />
                        <text x={xPos(v)} y={axisY + 18} textAnchor="middle" style={LABEL_STYLE}>
                            {v}
                        </text>
                    </g>
                ))}
                {lanes.map(({ lane, dots }, i) => {
                    const cy = top + i * laneH + laneH / 2;
                    return (
                        <g key={lane}>
                            <line x1={left} x2={right} y1={cy} y2={cy} stroke={GRID} strokeWidth={1} />
                            <text
                                x={0}
                                y={cy - 2}
                                style={{
                                    fill: 'var(--paper-dim)',
                                    fontFamily: 'var(--font-text)',
                                    fontSize: '13px',
                                    fontWeight: 500
                                }}
                            >
                                {lane}
                            </text>
                            <text x={0} y={cy + 13} style={LABEL_STYLE}>
                                {dots.length}
                            </text>
                            {dots.map((d, j) => {
                                const offset = [0, -9, 9, -4.5, 4.5][j % 5];
                                const y = cy + offset;
                                const lead = starId === String(d.player.id);
                                const ink = lead ? 'var(--spot)' : CHALK;
                                return (
                                    <g
                                        key={String(d.player.id)}
                                        className="chart-dot"
                                        style={{ cursor: onSelectPlayer ? 'pointer' : 'default' }}
                                        onClick={() => onSelectPlayer?.(d.player)}
                                    >
                                        <title>{d.title}</title>
                                        {d.runway && (
                                            <>
                                                <line
                                                    x1={xPos(d.rating)}
                                                    x2={xPos(d.runway[1])}
                                                    y1={y}
                                                    y2={y}
                                                    stroke={lead ? 'var(--spot)' : 'rgba(255, 255, 255, 0.28)'}
                                                    strokeWidth={2}
                                                    strokeLinecap="round"
                                                    strokeDasharray={d.runway[0] === d.runway[1] ? undefined : '2 4'}
                                                />
                                                <circle
                                                    cx={xPos(d.runway[1])}
                                                    cy={y}
                                                    r={2.5}
                                                    fill={lead ? 'var(--spot)' : 'rgba(255, 255, 255, 0.45)'}
                                                />
                                            </>
                                        )}
                                        <circle
                                            cx={xPos(d.rating)}
                                            cy={y}
                                            r={5.5}
                                            fill={d.graded ? 'var(--ink-750)' : ink}
                                            stroke={ink}
                                            strokeWidth={d.graded ? 1.5 : 0}
                                        />
                                    </g>
                                );
                            })}
                        </g>
                    );
                })}
                <text x={right} y={axisY + 18} textAnchor="end" style={LABEL_STYLE}>
                    rating
                </text>
            </svg>
            <div className="chart-legend">
                <span>
                    <i className="swatch dot" />
                    Current rating
                </span>
                <span>
                    <i className="swatch runway" />
                    Runway to potential
                </span>
                <span>
                    <i className="swatch graded" />
                    U13: graded only
                </span>
                <span>
                    <i className="swatch lead" />
                    Highest ceiling
                </span>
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

/** 2. Cumulative league points race: club highlighted vs leader & top 3. */
export const PointsRace: React.FC<{
    schedule: ScheduleWeek[];
    clubName: string;
}> = ({ schedule, clubName }) => {
    const { table, weeks } = pointsByWeek(schedule);
    if (weeks === 0) {
        return (
            <div className="chart-panel">
                <div className="chart-head">
                    <h3>Points race</h3>
                </div>
                <p className="chart-empty">The race starts with your first league result.</p>
            </div>
        );
    }

    const max = Math.max(3, ...table.map((r) => r[1][r[1].length - 1] ?? 0));
    const left = 36;
    const right = 960;
    const top = 8;
    const bottom = 196;
    const xPos = (i: number) => (weeks <= 1 ? left : left + (i / (weeks - 1)) * (right - left));
    const yPos = (v: number) => bottom - (v / max) * (bottom - top);
    const toPoints = (pts: number[]) =>
        pts.map((v, i) => `${xPos(i).toFixed(1)},${yPos(v).toFixed(1)}`).join(' ');

    const mineIndex = table.findIndex(([name]) => name === clubName);
    const step = Math.max(1, Math.ceil(max / 4));
    const ticks = [0, 1, 2, 3, 4].map((i) => i * step).filter((v) => v <= max);
    const leader = table[0];
    const myPts = mineIndex >= 0 ? table[mineIndex][1][weeks - 1] : null;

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
            <svg
                className="chart"
                viewBox="0 0 1000 224"
                role="img"
                aria-label="Cumulative league points by matchweek"
            >
                {ticks.map((v) => (
                    <g key={v}>
                        <line x1={left} x2={right} y1={yPos(v)} y2={yPos(v)} stroke={GRID} strokeWidth={1} />
                        <text x={left - 8} y={yPos(v) + 4} textAnchor="end" style={LABEL_STYLE}>
                            {v}
                        </text>
                    </g>
                ))}
                <text x={left} y={216} style={LABEL_STYLE}>
                    MW 1
                </text>
                <text x={right} y={216} textAnchor="end" style={LABEL_STYLE}>
                    MW {weeks}
                </text>
                {[...table.entries()]
                    .reverse()
                    .filter(([i]) => i !== mineIndex)
                    .map(([i, [name, pts]]) => (
                        <polyline
                            key={name}
                            points={toPoints(pts)}
                            fill="none"
                            strokeLinejoin="round"
                            stroke={
                                i === 0
                                    ? 'var(--c-def)'
                                    : i < 3
                                        ? 'rgba(255, 255, 255, 0.6)'
                                        : 'rgba(255, 255, 255, 0.14)'
                            }
                            strokeWidth={i === 0 ? 2 : i < 3 ? 1.5 : 1}
                        />
                    ))}
                {mineIndex >= 0 && (
                    <>
                        <polyline
                            points={toPoints(table[mineIndex][1])}
                            fill="none"
                            stroke="var(--spot)"
                            strokeWidth={2.5}
                            strokeLinejoin="round"
                        />
                        <circle
                            cx={xPos(weeks - 1)}
                            cy={yPos(table[mineIndex][1][weeks - 1] ?? 0)}
                            r={4}
                            fill="var(--spot)"
                        />
                    </>
                )}
            </svg>
            <div className="chart-legend">
                <span>
                    <i className="swatch lead" />
                    {clubName}
                </span>
                <span>
                    <i className="swatch line leader" />
                    Leader
                </span>
                <span>
                    <i className="swatch line" />
                    Top three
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
    homeGoals?: number | null;
    awayGoals?: number | null;
}

/** 3. Results by goal difference: positive green bars, negative red bars, draws as ticks. */
export const ResultsBars: React.FC<{
    playerSchedule: PlayerScheduleMatch[];
    width?: number;
}> = ({ playerSchedule, width = 1000 }) => {
    const rows = (playerSchedule || []).map((m) => {
        if (!m.played) return { week: m.week, gd: null as number | null };
        const ours = m.isHome ? (m.homeGoals ?? 0) : (m.awayGoals ?? 0);
        const theirs = m.isHome ? (m.awayGoals ?? 0) : (m.homeGoals ?? 0);
        return { week: m.week, gd: ours - theirs };
    });

    const played = rows.filter((r) => r.gd !== null).length;
    if (played === 0) {
        return (
            <div className="chart-panel">
                <div className="chart-head">
                    <h3>Results by goal difference</h3>
                </div>
                <p className="chart-empty">
                    Each league result lands here as a bar: above the line for a win, below for a defeat.
                </p>
            </div>
        );
    }

    const max = Math.max(2, ...rows.map((r) => Math.abs(r.gd ?? 0)));
    const n = Math.max(1, rows.length);
    const left = 8;
    const right = width - 8;
    const mid = 64;
    const half = 52;
    const slot = (right - left) / n;

    return (
        <div className="chart-panel">
            <div className="chart-head">
                <h3>Results by goal difference</h3>
                <span className="chart-note">
                    {played} of {rows.length} league matches played
                </span>
            </div>
            <svg
                className="chart"
                viewBox={`0 0 ${width} 140`}
                role="img"
                aria-label="Goal difference in each league match"
            >
                <line
                    x1={left}
                    x2={right}
                    y1={mid}
                    y2={mid}
                    stroke="rgba(255, 255, 255, 0.18)"
                    strokeWidth={1}
                />
                {rows.map(({ week, gd }, i) => {
                    const cx = left + slot * (i + 0.5);
                    const w = Math.max(3, slot * 0.56);
                    if (gd === null) {
                        return (
                            <circle
                                key={i}
                                cx={cx}
                                cy={mid}
                                r={1.5}
                                fill="rgba(255, 255, 255, 0.18)"
                            />
                        );
                    }
                    if (gd === 0) {
                        return (
                            <rect
                                key={i}
                                x={cx - w / 2}
                                y={mid - 1.5}
                                width={w}
                                height={3}
                                rx={1.5}
                                fill="var(--paper-dim)"
                            >
                                <title>{`Matchweek ${week}: draw`}</title>
                            </rect>
                        );
                    }
                    const h = (Math.abs(gd) / max) * half;
                    const y = gd > 0 ? mid - h : mid;
                    const fill = gd > 0 ? 'var(--up)' : 'var(--down)';
                    return (
                        <rect key={i} x={cx - w / 2} y={y} width={w} height={h} rx={2} fill={fill}>
                            <title>{`Matchweek ${week}: ${gd > 0 ? `+${gd}` : gd}`}</title>
                        </rect>
                    );
                })}
                <text x={left} y={134} style={LABEL_STYLE}>
                    MW 1
                </text>
                <text x={right} y={134} textAnchor="end" style={LABEL_STYLE}>
                    MW {rows.length}
                </text>
            </svg>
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

    return (
        <div className="chart-panel">
            <div className="chart-head">
                <h3>Weekly cash</h3>
                <span className="chart-note" style={{ color: net >= 0 ? 'var(--up)' : 'var(--down)' }}>
                    Net {money(net)} a week
                </span>
            </div>
            {rows.map(({ title, total, parts, shades }) => (
                <div key={title} className="stack-row">
                    <span className="stack-label">{title}</span>
                    <div className="stack-track">
                        {parts.map((p, idx) => (
                            <span
                                key={p.label}
                                className="stack-seg"
                                style={{
                                    width: `${(p.value / scale) * 100}%`,
                                    background: shades[idx % shades.length]
                                }}
                                title={p.label}
                            />
                        ))}
                    </div>
                    <span className="stack-total">{money(total)}</span>
                </div>
            ))}
            <div className="stack-legend">
                {rows.map(({ title, parts, shades }) => (
                    <div key={title}>
                        <p className="stack-legend-title">{title}</p>
                        {parts.map((p, idx) => (
                            <div key={p.label} className="stack-legend-row">
                                <i className="swatch" style={{ background: shades[idx % shades.length] }} />
                                <span>{p.label}</span>
                                <strong>{money(p.value)}</strong>
                            </div>
                        ))}
                    </div>
                ))}
            </div>
        </div>
    );
};
