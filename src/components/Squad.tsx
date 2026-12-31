import React, { useMemo, useState } from 'react';
import { getRatingBadgeClass } from '../logic/playerDisplay';
import { POSITION_GROUPS } from '../logic/player';
import Face from './Face';
import { activateProps } from './a11y';
import { displayPosition, posBadgeClass, shirtNumber } from './uiHelpers';
import type { Player } from '../types/game';

export interface SquadProps {
    squad: Player[];
    onPlayerClick: (player: Player) => void;
    compareIds?: Array<number | string>;
    onToggleCompare: (playerId: number | string) => void;
}

const GROUP_FILTERS = ['ALL', 'GK', 'DEF', 'MID', 'FWD'] as const;
type GroupFilter = typeof GROUP_FILTERS[number];
type SortKey = 'default' | 'skill' | 'potential' | 'age' | 'fitness' | 'name';

const Squad = ({ squad, onPlayerClick, compareIds, onToggleCompare }: SquadProps) => {
    const [groupFilter, setGroupFilter] = useState<GroupFilter>('ALL');
    const [sortBy, setSortBy] = useState<SortKey>('default');
    const [query, setQuery] = useState('');

    const visibleSquad = useMemo(() => {
        const needle = query.trim().toLocaleLowerCase();
        const filtered = squad.filter(p => {
            if (groupFilter !== 'ALL' && POSITION_GROUPS[p.position] !== groupFilter) return false;
            if (needle && !p.name.toLocaleLowerCase().includes(needle) && !displayPosition(p).toLocaleLowerCase().includes(needle)) {
                return false;
            }
            return true;
        });
        if (sortBy === 'default') return filtered;
        return [...filtered].sort((a, b) => {
            switch (sortBy) {
                case 'skill': return b.skill - a.skill;
                case 'potential': return (b.dynamicPotential ?? b.potential) - (a.dynamicPotential ?? a.potential);
                case 'age': return a.age - b.age;
                case 'fitness': return (b.fitness ?? 100) - (a.fitness ?? 100);
                case 'name': return a.name.localeCompare(b.name);
            }
        });
    }, [squad, groupFilter, sortBy, query]);

    return (
        <div>
            <h2>First Team Squad</h2>
            <div className="squad-controls">
                <div className="squad-filter-pills" role="group" aria-label="Filter squad by position">
                    {GROUP_FILTERS.map(group => (
                        <button
                            key={group}
                            type="button"
                            className={`table-action${groupFilter === group ? ' primary' : ''}`}
                            aria-pressed={groupFilter === group}
                            onClick={() => setGroupFilter(group)}
                        >
                            {group === 'ALL' ? `All (${squad.length})` : group}
                        </button>
                    ))}
                </div>
                <div className="squad-filter-right">
                    <input
                        type="search"
                        className="text-input"
                        aria-label="Search squad players"
                        placeholder="Search name or pos…"
                        style={{ maxWidth: '180px', padding: '6px 10px' }}
                        value={query}
                        onChange={e => setQuery(e.target.value)}
                    />
                    <select
                        className="text-input"
                        aria-label="Sort squad players"
                        style={{ maxWidth: '150px', padding: '6px 10px' }}
                        value={sortBy}
                        onChange={e => setSortBy(e.target.value as SortKey)}
                    >
                        <option value="default">Default order</option>
                        <option value="skill">Rating (high)</option>
                        <option value="potential">Potential (high)</option>
                        <option value="age">Age (young)</option>
                        <option value="fitness">Fitness (high)</option>
                        <option value="name">Name (A–Z)</option>
                    </select>
                </div>
            </div>
            <table>
                <thead>
                    <tr>
                        <th></th>
                        <th>Player</th>
                        <th>Pos</th>
                        <th>Age</th>
                        <th>Rating</th>
                        <th>Potential</th>
                        <th>Status</th>
                    </tr>
                </thead>
                <tbody>
                    {visibleSquad.length === 0 ? (
                        <tr>
                            <td colSpan={7} style={{ color: 'var(--text-secondary)', textAlign: 'center', padding: '20px' }}>
                                No players match the current filter.
                            </td>
                        </tr>
                    ) : visibleSquad.map(p => {
                        const pot = p.dynamicPotential ?? p.potential;
                        return (
                            <tr key={p.id} {...activateProps(() => onPlayerClick(p))}>
                                <td onClick={e => e.stopPropagation()}>
                                    <input
                                        type="checkbox"
                                        aria-label={`Compare ${p.name}`}
                                        title="Add to comparison"
                                        checked={compareIds?.includes(p.id) ?? false}
                                        onChange={() => onToggleCompare(p.id)}
                                    />
                                </td>
                                <td>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                        <Face seed={`${p.id}-${p.name}`} age={p.age} size={30} title={p.name} />
                                        <span style={{ fontWeight: 700 }}>{p.name}</span>
                                        <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--paper-faint)' }}>#{shirtNumber(p)}</span>
                                    </div>
                                </td>
                                <td><span className={posBadgeClass(p)}>{displayPosition(p)}</span></td>
                                <td>{p.age}</td>
                                <td>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                        <span className={`rating-badge ${getRatingBadgeClass(p.skill)}`}>{p.skill}</span>
                                        <div className="progress-bar" style={{ flexGrow: 1, height: '6px' }}>
                                            <div className="progress-fill" style={{ width: `${p.skill}%` }}></div>
                                        </div>
                                    </div>
                                </td>
                                <td>
                                    <div
                                        style={{ display: 'flex', alignItems: 'center', gap: '12px' }}
                                        title={pot !== p.potential ? `Dynamic potential (started at ${p.potential})` : undefined}
                                    >
                                        <span style={{ minWidth: '24px', fontWeight: 800, color: 'var(--text-secondary)' }}>{pot}</span>
                                        <div className="progress-bar" style={{ flexGrow: 1, height: '6px', background: 'rgba(255,255,255,0.02)' }}>
                                            <div className="progress-fill" style={{ width: `${pot}%`, background: 'var(--text-secondary)' }}></div>
                                        </div>
                                    </div>
                                </td>
                                <td>
                                    {p.injury && p.injury.weeksOut > 0
                                        ? <span className="status-pill status-warn">{p.injury.type} ({p.injury.weeksOut}w)</span>
                                        : (p.suspension ?? 0) > 0
                                            ? <span className="status-pill status-down">Suspended ({p.suspension}w)</span>
                                            : <span className="status-pill status-up">Match Ready</span>}
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
};

export default Squad;
