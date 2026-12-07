import React from 'react';
import { objectiveState } from '../logic/board.ts';
import type { Club, ScheduleWeek, World } from '../types/game.ts';

interface BoardPanelProps {
    club: Club;
    world: World;
    schedule: ScheduleWeek[];
    week: number;
    season: number;
}

/** Board objectives, confidence meter, long-term goal, and spending warning panel (Phase G). */
const BoardPanel: React.FC<BoardPanelProps> = ({ club, world, schedule, week, season }) => {
    const board = world.board;
    if (!board) return null;

    const confidence = world.boardConfidence ?? 60;
    const warning = board.warning || 'none';
    const [tone, note] =
        warning === 'final'
            ? ['var(--down)', 'Final warning: no transfer fees or upgrades']
            : warning === 'warning'
                ? ['var(--warn)', 'Warning: transfer fees capped, upgrades frozen']
                : ['var(--up)', 'No restrictions'];

    const rows = (board.objectives || []).map((o) => {
        const state = objectiveState(club, world, schedule, week, season, o, false);
        return {
            id: o.id,
            label: o.label,
            onTrack: state.onTrack,
            progress: state.progress
        };
    });

    const multi = board.multi?.label || '';

    return (
        <div className="card">
            <div
                style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    gap: '12px',
                    marginBottom: '14px'
                }}
            >
                <h3 style={{ margin: 0 }}>Board</h3>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px' }}>
                    <span className="stat-label">Confidence</span>
                    <strong style={{ fontSize: '1.4rem', color: tone }}>{Math.round(confidence)}</strong>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{note}</span>
                </div>
            </div>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '0 0 10px' }}>
                Reviews at weeks 12, 24 and 34.{multi ? ` Long-term: ${multi}.` : ''}
            </p>
            {rows.map((row) => (
                <div
                    key={row.id}
                    style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '12px',
                        padding: '8px 0',
                        borderTop: '1px solid var(--rule)',
                        fontSize: '0.86rem'
                    }}
                >
                    <span>{row.label}</span>
                    <span
                        style={{
                            whiteSpace: 'nowrap',
                            color: row.onTrack ? 'var(--up)' : 'var(--down)'
                        }}
                    >
                        {row.progress}
                    </span>
                </div>
            ))}
        </div>
    );
};

export default BoardPanel;
