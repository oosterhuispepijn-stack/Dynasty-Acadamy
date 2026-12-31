import React from 'react';
import { money } from '../logic/constants';
import { formatPlayerPotential } from '../logic/playerVisibility';
import Face from './Face';
import { activateProps } from './a11y';
import { ResultsBars } from './Charts';
import type { Club, Player } from '../types/game';

interface AnalyticsScheduleItem {
    week?: number;
    played?: boolean;
    isHome?: boolean;
    homeGoals?: number | null;
    awayGoals?: number | null;
    opponent?: string;
    result?: string;
}

interface WeeklyReportFinance {
    income: { total: number };
    expenses: { total: number };
    extraIncome?: number;
    net: number;
    debt?: number;
}

interface WeeklyReport {
    season: number;
    week: number;
    development?: string[];
    youth?: string[];
    transfers?: string[];
    injuries?: string[];
    alerts?: string[];
    finance?: WeeklyReportFinance | null;
}

interface AnalyticsProps {
    club: Club;
    schedule: AnalyticsScheduleItem[];
    weeklyWageBill: number;
    report?: WeeklyReport | null;
    onPlayerClick?: (player: Player) => void;
}

const ReportList = ({ title, items, empty }: { title: string; items?: string[]; empty: string }) => (
    <div className="card">
        <h3>{title}</h3>
        {(!items || items.length === 0)
            ? <p style={{ color: 'var(--text-secondary)', margin: 0, fontSize: '0.85rem' }}>{empty}</p>
            : items.slice(0, 10).map((line, i) => (
                <p key={i} style={{ margin: '0 0 8px', fontSize: '0.85rem', lineHeight: 1.5 }}>• {line}</p>
            ))}
    </div>
);

const Analytics = ({ club, schedule, weeklyWageBill, report, onPlayerClick }: AnalyticsProps) => {
    const played = schedule.filter(m => m.played);
    const ourGoals = (m: AnalyticsScheduleItem) => (m.isHome ? m.homeGoals : m.awayGoals) ?? 0;
    const theirGoals = (m: AnalyticsScheduleItem) => (m.isHome ? m.awayGoals : m.homeGoals) ?? 0;
    const wins = played.filter(m => ourGoals(m) > theirGoals(m)).length;
    const draws = played.filter(m => ourGoals(m) === theirGoals(m)).length;
    const losses = played.length - wins - draws;
    const topScorer = [...club.squad].sort((a, b) => b.stats.goals - a.stats.goals)[0];
    const averageAge = club.squad.length ? Math.round(club.squad.reduce((sum, p) => sum + p.age, 0) / club.squad.length) : 0;
    const injured = [...club.squad, ...club.academy].filter(p => p.injury && p.injury.weeksOut > 0);

    return (
        <div>
            <h2>Analytics & Weekly Report</h2>
            <div className="grid-container" style={{ marginBottom: '32px' }}>
                <div className="card"><h3>Record</h3><p className="stat-value">{wins}-{draws}-{losses}</p></div>
                <div className="card"><h3>Weekly Wage Bill</h3><p className="stat-value">{money(weeklyWageBill)}</p></div>
                <div className="card"><h3>Average Squad Age</h3><p className="stat-value">{averageAge}</p></div>
                <div className="card"><h3>Top Scorer</h3><p className="stat-value">{topScorer ? topScorer.stats.goals : 0}</p><p style={{ color: 'var(--text-secondary)' }}>{topScorer ? topScorer.name : 'No players'}</p></div>
            </div>

            <div style={{ marginBottom: '32px' }}>
                <ResultsBars playerSchedule={schedule as Parameters<typeof ResultsBars>[0]['playerSchedule']} />
            </div>

            {report ? (
                <>
                    <h3 style={{ marginBottom: '16px' }}>Weekly Report — Season {report.season}, Week {report.week}</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(320px, 100%), 1fr))', gap: '20px', marginBottom: '32px' }}>
                        <ReportList title="Development" items={report.development} empty="No attribute gains this week." />
                        <ReportList title="Youth Matches" items={report.youth} empty="No youth fixtures this week." />
                        <ReportList title="Transfer Activity" items={report.transfers} empty="No transfer movement." />
                        <ReportList title="Injury Report" items={report.injuries} empty="Fully fit squad." />
                        <ReportList title="Alerts" items={report.alerts} empty="No recruitment or poaching alerts." />
                        {report.finance && (
                            <div className="card">
                                <h3>Finance Summary</h3>
                                <div className="control-row"><span>Income</span><strong style={{ color: 'var(--success-color)' }}>+{money(report.finance.income.total)}</strong></div>
                                <div className="control-row"><span>Expenses</span><strong style={{ color: 'var(--danger-color)' }}>-{money(report.finance.expenses.total)}</strong></div>
                                {(report.finance.extraIncome ?? 0) > 0 && <div className="control-row"><span>Prizes & compensation</span><strong style={{ color: 'var(--success-color)' }}>+{money(report.finance.extraIncome ?? 0)}</strong></div>}
                                <div className="control-row"><span>Net</span><strong style={{ color: report.finance.net >= 0 ? 'var(--success-color)' : 'var(--danger-color)' }}>{money(report.finance.net + (report.finance.extraIncome || 0))}</strong></div>
                                {(report.finance.debt ?? 0) > 0 && <div className="control-row"><span>Debt</span><strong style={{ color: 'var(--danger-color)' }}>{money(report.finance.debt ?? 0)}</strong></div>}
                            </div>
                        )}
                    </div>
                </>
            ) : (
                <div className="card" style={{ marginBottom: '32px' }}>
                    <h3>Weekly Report</h3>
                    <p style={{ color: 'var(--text-secondary)', margin: 0 }}>Advance to the end of the week (Sunday) to generate your first full report.</p>
                </div>
            )}

            <div className="two-col-grid">
                <div className="card">
                    <h3>Top Potential Prospects</h3>
                    {[...club.academy]
                        .map(player => ({ player, pot: formatPlayerPotential(player) }))
                        .sort((a, b) => b.pot.barPct - a.pot.barPct)
                        .slice(0, 5)
                        .map(({ player, pot }) => (
                            <div role="button" key={player.id} className="progress-item" style={{ cursor: 'pointer' }} {...activateProps(() => onPlayerClick?.(player))}>
                                <div className="progress-label"><span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><Face seed={`${player.id}-${player.name}`} age={player.age} size={22} title={player.name} />{player.name}</span><span>{pot.label}</span></div>
                                <div className="progress-bar"><div className="progress-fill" style={{ width: `${pot.barPct}%` }}></div></div>
                            </div>
                        ))}
                </div>
                <div className="card">
                    <h3>Development Trends (last youth ratings)</h3>
                    {club.academy.filter(p => (p.development?.trend || []).length > 0).slice(0, 5).map(p => (
                        <div role="button" key={p.id} className="control-row" style={{ cursor: 'pointer' }} {...activateProps(() => onPlayerClick?.(p))}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><Face seed={`${p.id}-${p.name}`} age={p.age} size={24} title={p.name} />{p.name}</span>
                            <strong style={{ letterSpacing: '2px', fontSize: '0.8rem' }}>{(p.development?.trend || []).slice(-6).join(' · ')}</strong>
                        </div>
                    ))}
                    {injured.length > 0 && <p style={{ marginTop: '16px', fontSize: '0.8rem', color: 'var(--danger-color)' }}>{injured.length} player(s) currently injured.</p>}
                </div>
            </div>
        </div>
    );
};

export default Analytics;
