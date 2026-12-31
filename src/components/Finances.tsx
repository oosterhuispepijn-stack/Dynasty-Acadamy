import React from 'react';
import { money } from '../logic/constants';
import { stadiumExpansionCost, stadiumExpansionSeats } from '../logic/economy';
import { CashComposition } from './Charts';
import FinancialRegsCard from './FinancialRegsCard';
import type { Club, World } from '../types/game';

interface FinanceIncome {
    tickets: number;
    merchandise: number;
    broadcast: number;
    sponsorship: number;
    [key: string]: number;
}

interface FinanceExpenses {
    squadWages: number;
    academyWages: number;
    staffWages: number;
    maintenance: number;
    academyCosts: number;
    scoutingCosts: number;
    debtInterest: number;
    [key: string]: number;
}

interface FinancesSummary {
    income?: FinanceIncome;
    expenses?: FinanceExpenses;
    net?: number;
}

interface FinancesProps {
    club: Club;
    world: World;
    finances?: FinancesSummary | null;
    week?: number;
    season?: number;
    onAcceptSponsor: (offerId: string | number) => void;
    onExpandStadium: () => void;
}

const Row = ({ label, value, negative }: { label: string; value: number; negative?: boolean }) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
        <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
        <span style={{ fontWeight: 700, color: negative ? 'var(--danger-color)' : 'var(--success-color)' }}>
            {negative ? '-' : '+'}{money(value)}
        </span>
    </div>
);

const Finances = ({ club, world, finances, week, season, onAcceptSponsor, onExpandStadium }: FinancesProps) => {
    const expansionCost = stadiumExpansionCost(club.stadium.capacity);
    const expansionSeats = stadiumExpansionSeats(club.stadium.capacity);
    const income = finances?.income;
    const expenses = finances?.expenses;

    return (
        <div>
            <h2 style={{ marginBottom: '24px' }}>Finances</h2>
            <div className="grid-container" style={{ marginBottom: '32px' }}>
                <div className="card">
                    <h3>Balance</h3>
                    <p className="stat-value" style={{ color: 'var(--success-color)' }}>{money(club.balance)}</p>
                </div>
                <div className="card">
                    <h3>Debt</h3>
                    <p className="stat-value" style={{ color: (club.debt || 0) > 0 ? 'var(--danger-color)' : 'var(--text-color)' }}>{money(club.debt || 0)}</p>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>0.5% weekly interest</p>
                </div>
                <div className="card">
                    <h3>Weekly Net</h3>
                    <p className="stat-value" style={{ color: (finances?.net ?? 0) >= 0 ? 'var(--success-color)' : 'var(--danger-color)' }}>{money(finances?.net ?? 0)}</p>
                </div>
                <div className="card">
                    <h3>Board Confidence</h3>
                    <p className="stat-value">{world.boardConfidence ?? 60}</p>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Results, finances, and progress</p>
                </div>
            </div>

            <FinancialRegsCard club={club} world={world} week={week || 1} season={season || 1} />

            <div style={{ marginBottom: '24px' }}>
                <CashComposition income={income} expenses={expenses} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(340px, 100%), 1fr))', gap: '24px' }}>
                <div className="card">
                    <h3 style={{ marginBottom: '20px' }}>Weekly Income</h3>
                    {income ? (
                        <>
                            <Row label="Ticket sales" value={income.tickets} />
                            <Row label="Merchandise" value={income.merchandise} />
                            <Row label="Broadcast / TV rights" value={income.broadcast} />
                            <Row label="Sponsorship" value={income.sponsorship} />
                        </>
                    ) : <p style={{ color: 'var(--text-secondary)' }}>Advance a week to generate a report.</p>}
                </div>
                <div className="card">
                    <h3 style={{ marginBottom: '20px' }}>Weekly Expenses</h3>
                    {expenses ? (
                        <>
                            <Row label="Player wages" value={expenses.squadWages} negative />
                            <Row label="Academy wages" value={expenses.academyWages} negative />
                            <Row label="Staff wages" value={expenses.staffWages} negative />
                            <Row label="Stadium & facility maintenance" value={expenses.maintenance} negative />
                            <Row label="Academy running costs" value={expenses.academyCosts} negative />
                            <Row label="Scouting network" value={expenses.scoutingCosts} negative />
                            {expenses.debtInterest > 0 && <Row label="Debt interest" value={expenses.debtInterest} negative />}
                        </>
                    ) : <p style={{ color: 'var(--text-secondary)' }}>Advance a week to generate a report.</p>}
                </div>

                <div className="card">
                    <h3>Sponsorship</h3>
                    {club.sponsorDeal ? (
                        <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                            Current deal: <strong style={{ color: 'var(--text-color)' }}>{club.sponsorDeal.name}</strong> — {money(club.sponsorDeal.weekly)}/week until season {club.sponsorDeal.expiresSeason}.
                        </p>
                    ) : (
                        <>
                            <p style={{ color: 'var(--text-secondary)', marginBottom: '16px' }}>No main sponsor. Offers on the table:</p>
                            {(world.sponsorOffers || []).map(offer => (
                                <div key={offer.id} className="control-row">
                                    <span>{offer.name} — {money(offer.weekly)}/w for {offer.seasons} season(s)<br /><small style={{ color: 'var(--text-secondary)' }}>{offer.description}</small></span>
                                    <button className="table-action" onClick={() => onAcceptSponsor(offer.id)}>Sign</button>
                                </div>
                            ))}
                        </>
                    )}
                </div>

                <div className="card">
                    <h3>Stadium Expansion</h3>
                    <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                        {club.stadium.name}: <strong style={{ color: 'var(--text-color)' }}>{club.stadium.capacity.toLocaleString()}</strong> seats.
                    </p>
                    {world.stadiumUpgrade ? (
                        <p style={{ color: 'var(--accent-color)', fontWeight: 700 }}>+{world.stadiumUpgrade.seats.toLocaleString()} seats — {world.stadiumUpgrade.weeksLeft} week(s) left</p>
                    ) : (
                        <button className="table-action" disabled={club.balance < expansionCost} onClick={onExpandStadium}>
                            Add {expansionSeats.toLocaleString()} seats — {money(expansionCost)} (8 weeks)
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Finances;
