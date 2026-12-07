import React from 'react';
import { getFinanceSummary } from '../logic/finance.ts';
import type { Club, World } from '../types/game.ts';

interface FinancialRegsCardProps {
    club: Club;
    world: World;
    week: number;
    season: number;
}

/** Squad cost ratio, wage-to-revenue ratio, and FFP/administration status card (Phase I). */
const FinancialRegsCard: React.FC<FinancialRegsCardProps> = ({ club, world, week, season }) => {
    const summary = getFinanceSummary(club, world, week, season);
    const pct = (v: number) => `${Math.round(v * 100)}%`;
    const over = summary.ratio > summary.limit;

    const notes: string[] = [];
    if (summary.grace) {
        notes.push('Grace season: this season\'s ratio is not sanctioned.');
    }
    if (summary.breaches > 0) {
        notes.push(`Consecutive breaches: ${summary.breaches}.`);
    }
    if (summary.restricted) {
        notes.push('Transfer fees are blocked this season.');
    }
    if (summary.administration) {
        notes.push('In administration: spending frozen, no wage rises, morale under pressure.');
    }
    if (summary.deduction && summary.deduction.season === season && summary.deduction.points > 0) {
        notes.push(`${summary.deduction.points} points deducted this season.`);
    }

    return (
        <div
            className="card"
            style={{
                marginBottom: '24px',
                display: 'flex',
                flexWrap: 'wrap',
                gap: '28px',
                alignItems: 'baseline'
            }}
        >
            <div>
                <h3 style={{ marginBottom: '4px' }}>Squad cost ratio</h3>
                <p
                    className="stat-value"
                    style={{ color: over ? 'var(--danger-color)' : 'var(--text-color)' }}
                >
                    {pct(summary.ratio)}
                </p>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    Limit {pct(summary.limit)} · wages, agent fees and spread transfer fees over revenue
                </p>
            </div>
            <div>
                <h3 style={{ marginBottom: '4px' }}>Wages to revenue</h3>
                <p className="stat-value">{pct(summary.wageRatio)}</p>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    Senior wages over revenue (no player sales)
                </p>
            </div>
            <div style={{ flex: '1 1 260px', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                {notes.length === 0 ? 'Within the rules.' : notes.join(' ')}
            </div>
        </div>
    );
};

export default FinancialRegsCard;
