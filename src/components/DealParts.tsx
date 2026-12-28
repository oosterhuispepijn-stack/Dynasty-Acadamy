import React from 'react';
import { money } from '../logic/constants';
import { getRatingBadgeClass } from '../logic/playerDisplay';
import Face from './Face';
import { displayPosition, posBadgeClass } from './uiHelpers';
import type { Player } from '../types/game';

export interface MoneyStepperProps {
    value: number;
    onChange: (value: number) => void;
    step: number;
    min?: number;
    label: string;
    suffix?: string;
}

/** A money field with − and + buttons. */
export const MoneyStepper = ({ value, onChange, step, min = 0, label, suffix }: MoneyStepperProps) => {
    const set = (v: number) => onChange(Math.max(min, Math.round(v)));
    return (
        <div className="money-stepper">
            <button type="button" aria-label={`Lower the ${label}`} disabled={value <= min} onClick={() => set(Math.ceil(value / step) * step - step)}>−</button>
            <input
                className="text-input"
                type="number"
                min={min}
                step={step}
                aria-label={label}
                value={value}
                onChange={e => set(Number(e.target.value) || 0)}
            />
            {suffix && <span className="money-suffix">{suffix}</span>}
            <button type="button" aria-label={`Raise the ${label}`} onClick={() => set(Math.floor(value / step) * step + step)}>+</button>
        </div>
    );
};

/** Back to the list a deal page was opened from. */
export const BackLink = ({ label, onClick }: { label: string; onClick: () => void }) => (
    <button type="button" className="back-link" onClick={onClick}>
        <span aria-hidden="true">←</span> {label}
    </button>
);

export interface DealHeaderProps {
    player: Player;
    title: string;
    children?: React.ReactNode;
}

/** The player a deal page is about: portrait, position, age and rating. */
export const DealHeader = ({ player, title, children }: DealHeaderProps) => (
    <header className="deal-header">
        <Face seed={`${player.id}-${player.name}`} age={player.age} size={72} title={player.name} />
        <div className="deal-header-text">
            <span className="micro-label">{title}</span>
            <h2>{player.name}</h2>
            <span className="contract-sub">
                <span className={posBadgeClass(player)}>{displayPosition(player)}</span> {player.age} yrs
                <span className={`rating-badge ${getRatingBadgeClass(player.skill)}`} title="Current rating">{player.skill}</span>
                <span className="contract-pot" title="Potential">{player.potential}</span>
            </span>
        </div>
        {children && <div className="deal-header-facts">{children}</div>}
    </header>
);

export const Fact = ({ label, value, tone }: { label: string; value: React.ReactNode; tone?: string }) => (
    <div className="deal-fact">
        <span className="micro-label">{label}</span>
        <strong className={tone ? `tone-${tone}` : undefined}>{value}</strong>
    </div>
);

/** Round a money step to something a person would type. */
export function niceStep(amount: number): number {
    const raw = Math.max(50, amount);
    const magnitude = 10 ** Math.floor(Math.log10(raw));
    const n = raw / magnitude;
    return (n >= 5 ? 5 : n >= 2 ? 2 : 1) * magnitude;
}

export const perWeek = (v: number): string => `${money(v)}/w`;
