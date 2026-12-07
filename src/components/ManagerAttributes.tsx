import React from 'react';
import {
    ATTRIBUTE_KEYS,
    ATTRIBUTE_MAX,
    ATTRIBUTE_MIN,
    ATTRIBUTE_NEUTRAL,
    COACHING_STYLES,
    LICENCES,
    LICENCE_ORDER,
    MANAGER_ATTRIBUTES,
    PLAYING_PAST,
    distribute,
    pointsBudget,
    pointsSpent,
    startingReputationBonus
} from '../logic/manager';
import type { LicenceId, ManagerAttributeKey, ManagerAttributes, PlayingPastId } from '../logic/manager';
import type { SetupManager } from '../logic/clubCreation';

const GROUPS = ['Coaching', 'Mental', 'Knowledge'] as const;

/** Colour band for a 1-20 value, matching the app's rating ramp. */
export const attributeBand = (value: number) => (value >= 16 ? 'elite' : value >= 13 ? 'good' : value >= 9 ? 'ok' : 'weak');

/** Read-only attribute bars (manager screen) or point-buy rows (setup). */
export function AttributeBars({
    attributes,
    onStep,
    canRaise
}: {
    attributes: ManagerAttributes;
    onStep?: (key: ManagerAttributeKey, delta: 1 | -1) => void;
    canRaise?: boolean;
}) {
    return (
        <div className="attr-groups">
            {GROUPS.map(group => (
                <div key={group} className="attr-group">
                    <h4 className="attr-group-title">{group}</h4>
                    {ATTRIBUTE_KEYS.filter(k => MANAGER_ATTRIBUTES[k].group === group).map(key => {
                        const value = attributes[key];
                        const meta = MANAGER_ATTRIBUTES[key];
                        return (
                            <div key={key} className="attr-row">
                                <span className="attr-name">
                                    {meta.name}
                                    <small>{meta.effect}</small>
                                </span>
                                <span className="attr-bar" aria-hidden="true">
                                    <i className={`band-${attributeBand(value)}`} style={{ width: `${(value / ATTRIBUTE_MAX) * 100}%` }} />
                                    <b style={{ left: `${(ATTRIBUTE_NEUTRAL / ATTRIBUTE_MAX) * 100}%` }} />
                                </span>
                                {onStep ? (
                                    <span className="attr-stepper">
                                        <button type="button" aria-label={`Lower ${meta.name}`} disabled={value <= ATTRIBUTE_MIN} onClick={() => onStep(key, -1)}>−</button>
                                        <output className={`attr-value band-${attributeBand(value)}`} aria-label={`${meta.name} ${value}`}>{value}</output>
                                        <button type="button" aria-label={`Raise ${meta.name}`} disabled={!canRaise || value >= ATTRIBUTE_MAX} onClick={() => onStep(key, 1)}>+</button>
                                    </span>
                                ) : (
                                    <output className={`attr-value band-${attributeBand(value)}`}>{value}</output>
                                )}
                            </div>
                        );
                    })}
                </div>
            ))}
        </div>
    );
}

/** Setup step: licence, playing past, coaching style and point-buy attributes. */
export default function ManagerBuilder({ manager, onChange }: { manager: SetupManager; onChange: (m: SetupManager) => void }) {
    const budget = pointsBudget(manager.licence, manager.playingPast);
    const left = budget - pointsSpent(manager.attributes);

    const reshape = (patch: Partial<SetupManager>) => {
        const next = { ...manager, ...patch };
        const nextBudget = pointsBudget(next.licence, next.playingPast);
        // Keep hand-tuned points when they still fit; otherwise re-spread in the chosen style.
        const attributes = pointsSpent(next.attributes) > nextBudget
            ? distribute(nextBudget, COACHING_STYLES[next.coachingStyle]?.weights || {})
            : next.attributes;
        onChange({ ...next, attributes });
    };

    const step = (key: ManagerAttributeKey, delta: 1 | -1) => {
        const value = manager.attributes[key] + delta;
        if (value < ATTRIBUTE_MIN || value > ATTRIBUTE_MAX || (delta > 0 && left <= 0)) return;
        onChange({ ...manager, attributes: { ...manager.attributes, [key]: value } });
    };

    return (
        <>
            <div className="setup-grid">
                <fieldset className="wizard-fieldset">
                    <legend>Coaching licence</legend>
                    <div className="segmented">
                        {LICENCE_ORDER.map(id => (
                            <button key={id} type="button" className={manager.licence === id ? 'selected' : ''} aria-pressed={manager.licence === id} onClick={() => reshape({ licence: id as LicenceId })}>
                                {id === 'none' ? 'None' : id === 'pro' ? 'Pro' : id.toUpperCase()}
                            </button>
                        ))}
                    </div>
                    <small className="wizard-field-note">{LICENCES[manager.licence].name} · +{LICENCES[manager.licence].points} points</small>
                </fieldset>
                <fieldset className="wizard-fieldset">
                    <legend>Playing past</legend>
                    <div className="segmented segmented-grid">
                        {(Object.keys(PLAYING_PAST) as PlayingPastId[]).map(id => (
                            <button key={id} type="button" className={manager.playingPast === id ? 'selected' : ''} aria-pressed={manager.playingPast === id} onClick={() => reshape({ playingPast: id })}>
                                {PLAYING_PAST[id].name}
                            </button>
                        ))}
                    </div>
                    <small className="wizard-field-note">+{PLAYING_PAST[manager.playingPast].points} points · starting reputation +{startingReputationBonus(manager.licence, manager.playingPast)}</small>
                </fieldset>
            </div>

            <fieldset className="wizard-fieldset">
                <legend>Coaching style (spreads your points for you)</legend>
                <div className="style-grid">
                    {Object.entries(COACHING_STYLES).map(([id, style]) => (
                        <button
                            key={id}
                            type="button"
                            className={`style-card${manager.coachingStyle === id ? ' selected' : ''}`}
                            aria-pressed={manager.coachingStyle === id}
                            onClick={() => onChange({ ...manager, coachingStyle: id, attributes: distribute(budget, style.weights) })}
                        >
                            <strong>{style.name}</strong>
                            <span>{style.description}</span>
                        </button>
                    ))}
                </div>
            </fieldset>

            <fieldset className="wizard-fieldset">
                <legend>
                    Attributes <span className={`points-left${left === 0 ? ' spent' : ''}`} role="status">{left} of {budget} points left</span>
                </legend>
                <p className="wizard-hint">10 is average. Each point above or below nudges the system listed under it for the whole game. You also grow a little every season.</p>
                <AttributeBars attributes={manager.attributes} onStep={step} canRaise={left > 0} />
            </fieldset>
        </>
    );
}
