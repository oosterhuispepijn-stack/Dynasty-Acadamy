import React from 'react';
import Crest from './Crest';
import { AttributeBars } from './ManagerAttributes';
import { normalizeManager } from '../logic/clubCreation';
import {
    COACHING_STYLES,
    LICENCES,
    MANAGER_ATTRIBUTES,
    PLAYING_PAST,
    managerEdge,
    nextLicence
} from '../logic/manager';
import type { ManagerAttributeKey } from '../logic/manager';

interface Props {
    club: { name: string; managerName?: string; balance: number; manager?: unknown; identity?: unknown; gameMode?: string };
    season: number;
    managerRep: number;
    onEnrol: () => void;
    message?: string;
}

const pct = (n: number) => `${n > 0 ? '+' : ''}${n.toFixed(1)}%`;

/** Plain-language size of each attribute's current effect. */
function effectLine(key: ManagerAttributeKey, edge: number): string {
    switch (key) {
        case 'coaching': return `${pct(edge * 0.4)} pts senior growth per week`;
        case 'youthDevelopment': return `${pct(edge * 0.5)} pts academy growth per week`;
        case 'tacticalKnowledge': return `${pct(edge * 3)} match control`;
        case 'motivation': return `${pct(edge * 50)} team-talk lift`;
        case 'manManagement': return `${pct(edge * 12)} mentor and psychologist results`;
        case 'judgingAbility': {
            const steps = Math.round(edge * 2);
            if (steps === 0) return 'Average opponent estimates';
            return `${Math.abs(steps)} opponent-estimate step${Math.abs(steps) === 1 ? '' : 's'} ${steps > 0 ? 'sharper' : 'vaguer'}`;
        }
        case 'judgingPotential': {
            const q = Math.round(edge * 2);
            return q === 0 ? 'Average scouted prospect quality' : `${q > 0 ? '+' : ''}${q} scouted prospect quality`;
        }
        case 'negotiation': return `${pct(-edge * 5)} wage demands`;
        default: return '';
    }
}

export default function ManagerScreen({ club, season, managerRep, onEnrol, message }: Props) {
    const manager = normalizeManager(club.manager, club.managerName || 'Academy Director');
    const next = nextLicence(manager.licence);
    const fee = LICENCES[manager.licence].courseFee;
    const inCourse = Boolean(manager.course);
    const style = COACHING_STYLES[manager.coachingStyle];

    return (
        <div className="manager-screen">
            <header className="manager-hero card">
                <Crest identity={club.identity} clubName={club.name} size={72} />
                <div>
                    <p className="eyebrow">{club.name} · Manager</p>
                    <h1>{manager.name}</h1>
                    <p className="manager-hero-meta">
                        Age {manager.age} · {manager.nationality} · {PLAYING_PAST[manager.playingPast].name} playing past
                    </p>
                </div>
                <dl className="manager-hero-stats">
                    <div><dt>Licence</dt><dd>{LICENCES[manager.licence].name}</dd></div>
                    <div><dt>Style</dt><dd>{style?.name}</dd></div>
                    <div><dt>Reputation</dt><dd>{managerRep}</dd></div>
                </dl>
            </header>

            <div className="grid-container manager-grid">
                <section className="card">
                    <h3>Attributes</h3>
                    <p className="card-hint">1–20, 10 is average. They grow by one in the two areas your job uses most each season, until age 64.</p>
                    <AttributeBars attributes={manager.attributes} />
                </section>

                <section className="card">
                    <h3>What they do right now</h3>
                    <ul className="effect-list">
                        {(Object.keys(MANAGER_ATTRIBUTES) as ManagerAttributeKey[]).map(key => {
                            const edge = managerEdge({ manager }, key);
                            return (
                                <li key={key} className={edge > 0 ? 'up' : edge < 0 ? 'down' : ''}>
                                    <span>{MANAGER_ATTRIBUTES[key].name}</span>
                                    <strong>{effectLine(key, edge)}</strong>
                                </li>
                            );
                        })}
                    </ul>

                    <h3 className="licence-title">Coaching education</h3>
                    {next ? (
                        inCourse ? (
                            <p className="card-hint">
                                Enrolled on the {LICENCES[manager.course!.target].name}. You qualify at the end of season {manager.course!.season}:
                                Tactical knowledge +2, Coaching +1, reputation +3.
                            </p>
                        ) : (
                            <div className="licence-offer">
                                <p className="card-hint">
                                    Next: <strong>{LICENCES[next].name}</strong>. Finishes at the end of this season (season {season}).
                                    Tactical knowledge +2, Coaching +1, reputation +3.
                                </p>
                                <button type="button" className="primary-action" disabled={club.balance < fee} onClick={onEnrol}>
                                    Enrol · ${fee.toLocaleString()}
                                </button>
                                {club.balance < fee && <p className="card-hint">The club can't afford the course fee yet.</p>}
                            </div>
                        )
                    ) : (
                        <p className="card-hint">You hold the highest licence there is.</p>
                    )}
                    {message && <p className="save-message" role="status">{message}</p>}
                </section>
            </div>
        </div>
    );
}
