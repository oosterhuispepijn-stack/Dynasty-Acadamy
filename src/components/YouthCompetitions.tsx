import React, { useState } from 'react';
import { MatchEvent } from './Icon';
import { sortTable } from '../logic/league';
import { splitAcademyByAgeGroup } from '../logic/youth';
import { FORMATIONS } from '../logic/constants';
import { lineupSize, roleForSlotIndex, assignSlot, clearSlot, buildAutoLineup } from '../logic/lineup';
import FormationPitch from './FormationPitch';
import LineupPickerModal from './LineupPickerModal';
import Face from './Face';
import { activateProps } from './a11y';
import type { Player } from '../types/game';

const HIGHLIGHT_TYPES = ['goal', 'red-card', 'injury'];

interface YouthTableRow {
    name: string;
    played: number;
    won: number;
    drawn: number;
    lost: number;
    gf: number;
    ga: number;
    points: number;
    [key: string]: unknown;
}

interface YouthMatchEvent {
    minute: number;
    type: string;
    team: string;
    text: string;
}

interface YouthMatchPreview {
    week?: number;
    opponent: string;
    isHome: boolean;
    report: {
        homeGoals: number;
        awayGoals: number;
        events: YouthMatchEvent[];
    };
}

interface YouthLeagueTable {
    name: string;
    region?: string;
    playerTeam: string;
    table: YouthTableRow[];
}

interface YouthCupState {
    id: string | number;
    name: string;
    week: number;
    played?: boolean;
    won?: boolean;
    roundsWon: number;
}

interface YouthState {
    region?: string;
    tables?: Record<string, YouthLeagueTable>;
    pendingResults?: Record<string, YouthMatchPreview>;
    cups?: YouthCupState[];
    awards?: Record<string, string | null | undefined>;
}

interface YouthTacticsConfig {
    formation?: string;
    lineup?: Array<number | string | null>;
}

interface RankedRow {
    row: YouthTableRow;
    pos: number;
}

// Show the top of the table plus a window around the manager's own row, so
// larger divisions still fit on one screen.
const visibleRows = (table: YouthTableRow[], playerTeam: string): { top: RankedRow[]; middle: RankedRow[]; showGap: boolean } => {
    const playerIndex = table.findIndex(r => r.name === playerTeam);
    const top = table.slice(0, 8).map((row, i) => ({ row, pos: i + 1 }));
    if (playerIndex < 0 || playerIndex < 8) return { top, middle: [], showGap: false };
    const windowStart = Math.max(8, playerIndex - 2);
    const windowEnd = Math.min(table.length, playerIndex + 3);
    const middle = table.slice(windowStart, windowEnd).map((row, i) => ({ row, pos: windowStart + i + 1 }));
    return { top, middle, showGap: windowStart > 8 };
};

interface MatchReportPanelProps {
    preview: YouthMatchPreview;
    mode: string;
    onModeChange: (mode: string) => void;
    playerTeamName: string;
}

const MatchReportPanel = ({ preview, mode, onModeChange, playerTeamName }: MatchReportPanelProps) => {
    const { report, opponent, isHome } = preview;
    const homeName = isHome ? playerTeamName : opponent;
    const awayName = isHome ? opponent : playerTeamName;
    const events = mode === 'highlights' ? report.events.filter(e => HIGHLIGHT_TYPES.includes(e.type)) : report.events;

    return (
        <div className="card" style={{ marginTop: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '8px' }}>
                <h3 style={{ margin: 0 }}>{homeName} {report.homeGoals} - {report.awayGoals} {awayName}</h3>
                <div style={{ display: 'flex', gap: '6px' }}>
                    <button className="table-action" style={mode === 'highlights' ? { background: 'var(--accent-color)', color: '#0a0e17', fontWeight: 800 } : undefined} onClick={() => onModeChange('highlights')}>Highlights</button>
                    <button className="table-action" style={mode === 'full' ? { background: 'var(--accent-color)', color: '#0a0e17', fontWeight: 800 } : undefined} onClick={() => onModeChange('full')}>Full Report</button>
                </div>
            </div>
            <div style={{ maxHeight: '260px', overflowY: 'auto', marginTop: '12px' }}>
                {events.length === 0 && <p style={{ color: 'var(--text-secondary)' }}>No major moments{mode === 'highlights' ? ' in the highlights reel' : ''}.</p>}
                {events.map((event, i) => (
                    <div key={i} style={{ display: 'flex', gap: '12px', marginBottom: '10px', fontSize: '0.82rem' }}>
                        <span style={{ minWidth: '38px', fontWeight: 800, color: 'var(--text-secondary)' }}>{event.minute}'</span>
                        <span><MatchEvent type={event.type} /></span>
                        <span style={{ color: event.team === 'home' ? 'var(--accent-color)' : 'var(--text-color)' }}>{event.text}</span>
                    </div>
                ))}
            </div>
        </div>
    );
};

interface YouthTacticsProps {
    groupId: string;
    players: Player[];
    tactics: YouthTacticsConfig;
    onChange: (groupId: string, field: string, value: unknown) => void;
    onPlayerClick?: (player: Player) => void;
}

const YouthTactics = ({ groupId, players, tactics, onChange, onPlayerClick }: YouthTacticsProps) => {
    const [editingSlot, setEditingSlot] = useState<number | null>(null);
    const formation = tactics.formation || '4-3-3';
    const currentLineup = Array.isArray(tactics.lineup) && tactics.lineup.length === lineupSize(formation)
        ? tactics.lineup
        : buildAutoLineup(players, formation);

    const handleSelectSlotPlayer = (playerId: number | string) => {
        if (editingSlot === null) return;
        onChange(groupId, 'lineup', assignSlot(currentLineup, editingSlot, playerId));
        setEditingSlot(null);
    };
    const handleClearSlot = () => {
        if (editingSlot === null) return;
        onChange(groupId, 'lineup', clearSlot(currentLineup, editingSlot));
        setEditingSlot(null);
    };

    return (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(240px, 340px) 1fr', gap: '20px', alignItems: 'start' }}>
            <div className="card" style={{ padding: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '12px' }}>
                    <h3 style={{ margin: 0 }}>{formation} on the Pitch</h3>
                    <button className="table-action" style={{ fontSize: '0.68rem', padding: '4px 10px' }} onClick={() => onChange(groupId, 'lineup', [])}>
                        Reset to Best XI
                    </button>
                </div>
                <FormationPitch squad={players} formationId={formation} lineupIds={currentLineup} onSlotClick={setEditingSlot} onPlayerClick={onPlayerClick} />
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.72rem', marginTop: '12px', lineHeight: 1.4 }}>
                    Click a player's circle to swap them out. This lineup is used both for the weekly result and for any match you choose to watch.
                </p>
            </div>
            <div className="card">
                <h3 style={{ marginBottom: '16px' }}>Formation</h3>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {Object.keys(FORMATIONS).map(id => (
                        <button
                            key={id}
                            className="table-action"
                            style={formation === id ? { background: 'var(--accent-color)', color: '#0a0e17', fontWeight: 800 } : undefined}
                            onClick={() => onChange(groupId, 'formation', id)}
                        >
                            {id}
                        </button>
                    ))}
                </div>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginTop: '16px' }}>
                    {players.length} player{players.length === 1 ? '' : 's'} registered in this age group.
                </p>
            </div>
            {editingSlot !== null && (
                <LineupPickerModal
                    squad={players}
                    role={roleForSlotIndex(formation, editingSlot)}
                    lineupIds={currentLineup}
                    currentPlayerId={currentLineup[editingSlot]}
                    onSelect={handleSelectSlotPlayer}
                    onClear={handleClearSlot}
                    onClose={() => setEditingSlot(null)}
                />
            )}
        </div>
    );
};

interface YouthCompetitionsProps {
    youth?: YouthState;
    academy: Player[];
    clubName?: string;
    week: number;
    youthTactics?: Record<string, YouthTacticsConfig>;
    onYouthTacticsChange: (groupId: string, field: string, value: unknown) => void;
    onPreviewMatch: (groupId: string) => { error?: string } | undefined;
    onPlayerClick?: (player: Player) => void;
}

const YouthCompetitions = ({ youth, academy, week, youthTactics, onYouthTacticsChange, onPreviewMatch, onPlayerClick }: YouthCompetitionsProps) => {
    const [activeGroup, setActiveGroup] = useState('u17');
    const [tab, setTab] = useState('standings');
    const [reportMode, setReportMode] = useState('highlights');
    const [previewError, setPreviewError] = useState('');
    const groups = splitAcademyByAgeGroup(academy);
    const league = youth?.tables?.[activeGroup];
    const table = league ? (sortTable(league.table) as unknown as YouthTableRow[]) : [];
    const { top, middle, showGap } = league ? visibleRows(table, league.playerTeam) : { top: [], middle: [], showGap: false };
    const pending = youth?.pendingResults?.[activeGroup];
    const alreadyWatched = Boolean(pending && pending.week === week);
    const groupTactics = youthTactics?.[activeGroup] || { formation: '4-3-3', lineup: [] };
    const groupPlayers = (groups as Record<string, Player[]>)[activeGroup.toUpperCase()] || [];

    const handleWatch = () => {
        setPreviewError('');
        const result = onPreviewMatch(activeGroup);
        if (result?.error) setPreviewError(result.error);
        else setReportMode('highlights');
    };

    const renderRow = ({ row, pos }: RankedRow) => {
        const isUser = league ? row.name === league.playerTeam : false;
        return (
            <tr key={row.name} style={{ background: isUser ? 'rgba(6,182,212,0.08)' : 'transparent', fontWeight: isUser ? 700 : 400 }}>
                <td>{pos}</td>
                <td style={{ color: isUser ? 'var(--accent-color)' : undefined }}>{row.name}</td>
                <td style={{ textAlign: 'center' }}>{row.played}</td>
                <td style={{ textAlign: 'center' }}>{row.gf - row.ga}</td>
                <td style={{ textAlign: 'center', fontWeight: 800 }}>{row.points}</td>
            </tr>
        );
    };

    return (
        <div>
            <h2 style={{ marginBottom: '8px' }}>Youth Competitions</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>
                Each age group plays a home-and-away season in your {youth?.region || 'regional'} division. A team needs at least 5 registered players or its fixtures are skipped.
            </p>

            <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
                {Object.entries(youth?.tables || {}).map(([id, comp]) => (
                    <button
                        key={id}
                        className="table-action"
                        style={activeGroup === id ? { background: 'var(--accent-color)', color: '#0a0e17', fontWeight: 800 } : undefined}
                        onClick={() => { setActiveGroup(id); setPreviewError(''); }}
                    >
                        {comp.name} ({((groups as Record<string, Player[]>)[id.toUpperCase()] || []).length} players)
                    </button>
                ))}
            </div>

            <div style={{ display: 'flex', gap: '8px', marginBottom: '24px' }}>
                <button className="table-action" style={tab === 'standings' ? { background: 'var(--accent-color)', color: '#0a0e17', fontWeight: 800 } : undefined} onClick={() => setTab('standings')}>Standings</button>
                <button className="table-action" style={tab === 'tactics' ? { background: 'var(--accent-color)', color: '#0a0e17', fontWeight: 800 } : undefined} onClick={() => setTab('tactics')}>Tactics</button>
            </div>

            {tab === 'tactics' && (
                <YouthTactics
                    groupId={activeGroup}
                    players={groupPlayers}
                    tactics={groupTactics}
                    onChange={onYouthTacticsChange}
                    onPlayerClick={onPlayerClick}
                />
            )}

            {tab === 'standings' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '32px' }}>
                    <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                        <div style={{ padding: '24px 24px 12px' }}>
                            <h3 style={{ margin: 0 }}>{league?.name || 'League'} Standings</h3>
                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', margin: '4px 0 0' }}>{league?.region || ''} Division • {table.length} teams</p>
                        </div>
                        <table style={{ border: 'none' }}>
                            <thead>
                                <tr><th>Pos</th><th>Team</th><th style={{ textAlign: 'center' }}>P</th><th style={{ textAlign: 'center' }}>GD</th><th style={{ textAlign: 'center' }}>Pts</th></tr>
                            </thead>
                            <tbody>
                                {top.map(renderRow)}
                                {showGap && (
                                    <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '6px 0' }}>⋯</td></tr>
                                )}
                                {middle.map(renderRow)}
                            </tbody>
                        </table>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                        <div className="card">
                            <h3 style={{ marginBottom: '8px' }}>This Week's Fixture</h3>
                            {previewError && <p style={{ color: 'var(--danger-color)', fontSize: '0.8rem', margin: '0 0 10px' }}>{previewError}</p>}
                            {!alreadyWatched && (
                                <button className="table-action" style={{ width: '100%' }} onClick={handleWatch}>
                                    Watch This Week's Fixture
                                </button>
                            )}
                            {alreadyWatched && pending && league && (
                                <MatchReportPanel preview={pending} mode={reportMode} onModeChange={setReportMode} playerTeamName={league.playerTeam} />
                            )}
                            {!alreadyWatched && (
                                <p style={{ color: 'var(--text-secondary)', fontSize: '0.72rem', marginTop: '10px', marginBottom: 0 }}>
                                    Unwatched fixtures still resolve automatically when the week advances.
                                </p>
                            )}
                        </div>

                        <div className="card">
                            <h3>Youth Cups</h3>
                            {(youth?.cups || []).map(cup => (
                                <div key={cup.id} className="control-row">
                                    <span>{cup.name} <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>(week {cup.week})</span></span>
                                    <strong style={{ color: cup.won ? 'var(--success-color)' : 'var(--text-secondary)' }}>
                                        {!cup.played ? 'Upcoming' : cup.won ? 'WON' : `Out (R${cup.roundsWon + 1})`}
                                    </strong>
                                </div>
                            ))}
                        </div>

                        <div className="card">
                            <h3>Squad Development Ratings</h3>
                            {groupPlayers.slice(0, 8).map(p => (
                                <div role="button" key={p.id} className="control-row" style={{ cursor: 'pointer' }} {...activateProps(() => onPlayerClick?.(p))}>
                                    <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><Face seed={`${p.id}-${p.name}`} age={p.age} size={24} title={p.name} /><span>{p.name} <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>({p.youthStats?.matches || 0} matches, {p.youthStats?.goals || 0} goals)</span></span></span>
                                    <strong>
                                        {p.youthStats?.avgRating ? `${p.youthStats.avgRating} avg` : '—'}
                                        <span style={{ marginLeft: '8px', fontSize: '0.7rem', color: 'var(--accent-color)' }}>T:{p.development?.tacticalGrade || '-'} M:{p.development?.mentalGrade || '-'}</span>
                                    </strong>
                                </div>
                            ))}
                            {groupPlayers.length === 0 && (
                                <p style={{ color: 'var(--text-secondary)', margin: 0 }}>No players in this age group.</p>
                            )}
                        </div>

                        {youth?.awards && (
                            <div className="card">
                                <h3>Last Season's Awards</h3>
                                {Object.entries(youth.awards).map(([award, name]) => name && (
                                    <div key={award} className="control-row"><span>{award}</span><strong>{name}</strong></div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default YouthCompetitions;
