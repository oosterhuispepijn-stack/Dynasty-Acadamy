import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useDialog } from './a11y';
import { displayPositionForAge } from '../logic/player';
import { formatPlayerRating, maskScoutedTarget } from '../logic/playerVisibility';
import type { Club, Player } from '../types/game';

const SCREEN_LABELS: Array<{ id: string; label: string; group: string }> = [
    { id: 'dashboard', label: 'Dashboard', group: 'Club' },
    { id: 'inbox', label: 'Inbox', group: 'Club' },
    { id: 'manager', label: 'Manager', group: 'Club' },
    { id: 'squad', label: 'First Team Squad', group: 'Club' },
    { id: 'registration', label: 'Registration', group: 'Club' },
    { id: 'tactics', label: 'Tactics', group: 'Club' },
    { id: 'training', label: 'Training Centre', group: 'Club' },
    { id: 'coaching', label: 'Coaching', group: 'Club' },
    { id: 'academy', label: 'Youth Academy', group: 'Academy' },
    { id: 'youth-competitions', label: 'Youth Competitions', group: 'Academy' },
    { id: 'recruitment', label: 'Recruitment & Poaching', group: 'Academy' },
    { id: 'map', label: 'Map', group: 'Academy' },
    { id: 'league', label: 'League', group: 'Competition' },
    { id: 'competitions', label: 'Cups & Europe', group: 'Competition' },
    { id: 'matchday', label: 'Matchday', group: 'Competition' },
    { id: 'scouting', label: 'Scouting', group: 'Business' },
    { id: 'shortlist', label: 'Shortlist', group: 'Business' },
    { id: 'transfers', label: 'Transfers', group: 'Business' },
    { id: 'contracts', label: 'Contracts', group: 'Business' },
    { id: 'staff', label: 'Staff Market', group: 'Business' },
    { id: 'finances', label: 'Finances', group: 'Business' },
    { id: 'facilities', label: 'Facilities', group: 'Business' },
    { id: 'analytics', label: 'Analytics & Report', group: 'Legacy' },
    { id: 'legacy', label: 'Legacy & History', group: 'Legacy' },
    { id: 'settings', label: 'Settings', group: 'Legacy' }
];

type SearchEntry =
    | { key: string; kind: 'Screen'; title: string; subtitle: string; viewId: string }
    | { key: string; kind: 'Squad' | 'Academy' | 'Shortlist' | 'Scout'; title: string; subtitle: string; player: Player };

export interface QuickSearchModalProps {
    club: Club;
    availableViews: readonly string[];
    scoutReports: Player[];
    transferTargets: Player[];
    staffRevealLevel: number;
    onNavigate: (viewId: string) => void;
    onSelectPlayer: (player: Player) => void;
    onClose: () => void;
}

const QuickSearchModal = ({
    club,
    availableViews,
    scoutReports,
    transferTargets,
    staffRevealLevel,
    onNavigate,
    onSelectPlayer,
    onClose
}: QuickSearchModalProps) => {
    const dialogRef = useDialog(onClose, true);
    const inputRef = useRef<HTMLInputElement>(null);
    const [query, setQuery] = useState('');
    const [activeIdx, setActiveIdx] = useState(0);

    useEffect(() => {
        inputRef.current?.focus();
    }, []);

    const results = useMemo<SearchEntry[]>(() => {
        const needle = query.trim().toLocaleLowerCase();
        const availableSet = new Set(availableViews);
        const screens: SearchEntry[] = SCREEN_LABELS
            .filter(s => availableSet.has(s.id))
            .map(s => ({
                key: `screen-${s.id}`,
                kind: 'Screen' as const,
                title: s.label,
                subtitle: s.group,
                viewId: s.id
            }));

        const players: SearchEntry[] = [];
        const seen = new Set<string>();
        const pushPlayer = (p: Player, kind: 'Squad' | 'Academy' | 'Shortlist' | 'Scout', masked: boolean) => {
            const idKey = String(p.id);
            if (seen.has(idKey)) return;
            seen.add(idKey);
            const resolved = masked ? maskScoutedTarget(p, staffRevealLevel) : p;
            const rating = formatPlayerRating(resolved);
            players.push({
                key: `${kind.toLowerCase()}-${idKey}`,
                kind,
                title: p.name,
                subtitle: `${displayPositionForAge(p.position, p.age)} • ${p.age}y • OVR ${rating.label}`,
                player: resolved
            });
        };

        club.squad.forEach(p => pushPlayer(p, 'Squad', false));
        club.academy.forEach(p => pushPlayer(p, 'Academy', false));
        transferTargets.forEach(p => pushPlayer(p, 'Shortlist', true));
        scoutReports.forEach(p => pushPlayer(p, 'Scout', true));

        const all = needle
            ? [...screens, ...players].filter(item =>
                item.title.toLocaleLowerCase().includes(needle)
                || item.subtitle.toLocaleLowerCase().includes(needle)
                || item.kind.toLocaleLowerCase().includes(needle)
            )
            : [...screens.slice(0, 6), ...players.slice(0, 6)];

        return all.slice(0, 12);
    }, [query, availableViews, club.squad, club.academy, transferTargets, scoutReports, staffRevealLevel]);

    useEffect(() => {
        setActiveIdx(0);
    }, [query]);

    const activate = (entry: SearchEntry | undefined) => {
        if (!entry) return;
        if (entry.kind === 'Screen') {
            onNavigate(entry.viewId);
        } else {
            onSelectPlayer(entry.player);
        }
        onClose();
    };

    const onKeyDown = (event: React.KeyboardEvent) => {
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            setActiveIdx(prev => (results.length ? (prev + 1) % results.length : 0));
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setActiveIdx(prev => (results.length ? (prev - 1 + results.length) % results.length : 0));
        } else if (event.key === 'Enter' && results[activeIdx]) {
            event.preventDefault();
            activate(results[activeIdx]);
        }
    };

    return (
        <div className="modal" onClick={onClose}>
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-label="Quick Search"
                tabIndex={-1}
                className="modal-content quick-search-modal"
                onClick={e => e.stopPropagation()}
                onKeyDown={onKeyDown}
            >
                <div className="quick-search-header">
                    <input
                        ref={inputRef}
                        type="search"
                        className="text-input quick-search-input"
                        aria-label="Quick search screens and players"
                        placeholder="Jump to screen or player…"
                        value={query}
                        onChange={e => setQuery(e.target.value)}
                    />
                    <button
                        type="button"
                        className="round-close-button"
                        aria-label="Close quick search"
                        onClick={onClose}
                    >
                        &times;
                    </button>
                </div>
                <div className="quick-search-list" role="listbox" aria-label="Search results">
                    {results.length === 0 ? (
                        <p className="quick-search-empty">No screens or players match "{query}".</p>
                    ) : results.map((entry, idx) => (
                        <button
                            key={entry.key}
                            type="button"
                            role="option"
                            aria-selected={idx === activeIdx}
                            className={`quick-search-item${idx === activeIdx ? ' active' : ''}`}
                            onMouseEnter={() => setActiveIdx(idx)}
                            onClick={() => activate(entry)}
                        >
                            <span className="quick-search-main">
                                <strong>{entry.title}</strong>
                                <small>{entry.subtitle}</small>
                            </span>
                            <span className="stat-badge">{entry.kind}</span>
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default QuickSearchModal;
