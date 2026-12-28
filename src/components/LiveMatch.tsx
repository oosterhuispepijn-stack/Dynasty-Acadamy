import React, { useEffect, useReducer, useState } from 'react';
import Icon, { MatchEvent } from './Icon';
import { MatchEngine } from '../logic/match';
import { MATCH_PRESETS, PLAYING_STYLES, TEAM_TALKS, FORMATIONS } from '../logic/constants';
import { displayPositionForAge } from '../logic/player';
import Face from './Face';
import { activateProps } from './a11y';
import type { Player } from '../types/game';

const LIVE_SLIDERS = [
    { field: 'tempo', label: 'Tempo' },
    { field: 'pressingHeight', label: 'Pressing' },
    { field: 'defensiveLine', label: 'Def. Line' },
    { field: 'teamWidth', label: 'Width' },
    { field: 'passRisk', label: 'Pass Risk' }
] as const;

type SideKey = 'home' | 'away';

interface LiveSlot {
    player: Player;
    pitch?: { x: number; y: number } | null;
    enteredMinute: number;
    matchFitness?: number;
}

interface LiveSide {
    name: string;
    goals: number;
    shots: number;
    onTarget: number;
    xg: number;
    subsUsed: number;
    strength?: number;
    mods?: { control?: number };
    halfTimeTalk?: string | null;
    preset?: string | null;
    tactics: {
        formation: string;
        style?: string;
        tempo: number;
        pressingHeight: number;
        defensiveLine: number;
        teamWidth: number;
        passRisk: number;
        [key: string]: unknown;
    };
    eleven: LiveSlot[];
    bench: Player[];
}

interface LiveEvent {
    minute: number;
    type: string;
    team: string;
    text: string;
}

interface LiveEngineState {
    home: LiveSide;
    away: LiveSide;
    ball: { x: number; y: number };
    minute: number;
    finished: boolean;
    events: LiveEvent[];
    momentum: number[];
    segmentSwing?: number;
}

interface LiveMatchSession {
    engineState: LiveEngineState;
    prep: {
        isPlayerHome: boolean;
    };
}

// Live match-fitness readout: green when fresh, amber when tiring, red when spent.
// This is the manager's key substitution signal, so it appears on every XI row.
const fitnessColor = (pct: number) => (pct >= 75 ? '#4ade80' : pct >= 55 ? '#fbbf24' : '#ef4444');
const FitnessPill = ({ value }: { value?: number }) => {
    const pct = Math.round(value ?? 100);
    return (
        <span style={{
            display: 'inline-flex', alignItems: 'center', gap: '4px', minWidth: '58px', justifyContent: 'flex-end'
        }}>
            <span style={{ position: 'relative', width: '30px', height: '5px', borderRadius: '3px', background: 'rgba(255,255,255,0.15)' }}>
                <span style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${pct}%`, borderRadius: '3px', background: fitnessColor(pct) }} />
            </span>
            <span style={{ fontSize: '0.66rem', fontWeight: 800, color: fitnessColor(pct), minWidth: '22px', textAlign: 'right' }}>{pct}%</span>
        </span>
    );
};

// Layout coords are vertical (x = lateral, y = 0 attacking end .. 100 own goal).
// The live pitch is horizontal: home defends the left goal, away the right.
const toPitchXY = (slot: LiveSlot, sideKey: SideKey) => {
    if (!slot.pitch) return { x: 50, y: 50 };
    const depth = slot.pitch.y;
    const lateral = slot.pitch.x;
    return sideKey === 'home'
        ? { x: (100 - depth) / 2, y: lateral }
        : { x: (100 + depth) / 2, y: 100 - lateral };
};

interface PlayerDotProps {
    slot: LiveSlot;
    sideKey: SideKey;
    isPlayerSide: boolean;
    onClick?: () => void;
    selected?: boolean;
}

const PlayerDot = ({ slot, sideKey, isPlayerSide, onClick, selected }: PlayerDotProps) => {
    const { x, y } = toPitchXY(slot, sideKey);
    const shortName = slot.player.name.split(' ').slice(-1)[0];
    return (
        <div
            {...(onClick ? { role: 'button', 'aria-pressed': !!selected, ...activateProps(onClick) } : {})}
            title={`${slot.player.name} (${slot.player.skill} OVR)${onClick ? ' — click to substitute' : ''}`}
            style={{
                position: 'absolute', left: `${x}%`, top: `${y}%`, transform: 'translate(-50%, -50%)',
                textAlign: 'center', cursor: onClick ? 'pointer' : 'default', zIndex: 2, transition: 'left 0.4s, top 0.4s'
            }}
        >
            <div style={{
                width: '18px', height: '18px', borderRadius: '50%', margin: '0 auto',
                background: isPlayerSide ? 'var(--accent-color)' : '#ef4444',
                border: selected ? '2px solid #fff' : '2px solid rgba(0,0,0,0.4)',
                boxShadow: selected ? '0 0 8px #fff' : '0 2px 5px rgba(0,0,0,0.5)'
            }} />
            <span style={{
                fontSize: '0.55rem', fontWeight: 800, color: 'white',
                textShadow: '0 1px 3px rgba(0,0,0,0.9)', whiteSpace: 'nowrap'
            }}>{shortName}</span>
        </div>
    );
};

interface LivePitchProps {
    state: LiveEngineState;
    playerSideKey: SideKey;
    subOutId: number | string | null;
    onPickOut: (playerId: number | string) => void;
}

const LivePitch = ({ state, playerSideKey, subOutId, onPickOut }: LivePitchProps) => (
    <div style={{
        position: 'relative', width: '100%', paddingTop: '58%', borderRadius: '16px', overflow: 'hidden',
        background: 'linear-gradient(90deg, #1f7a3f 0%, #1a6b37 50%, #1f7a3f 100%)', border: '2px solid rgba(255,255,255,0.15)'
    }}>
        <div style={{ position: 'absolute', inset: 0 }}>
            <div style={{
                position: 'absolute', inset: 0,
                background: 'repeating-linear-gradient(90deg, rgba(255,255,255,0.035) 0, rgba(255,255,255,0.035) 10%, transparent 10%, transparent 20%)'
            }} />
            <div style={{ position: 'absolute', left: '2%', right: '2%', top: '4%', bottom: '4%', border: '2px solid rgba(255,255,255,0.28)' }} />
            <div style={{ position: 'absolute', left: '50%', top: '4%', bottom: '4%', width: '2px', background: 'rgba(255,255,255,0.28)' }} />
            <div style={{
                position: 'absolute', left: '50%', top: '50%', width: '13%', paddingTop: '13%',
                transform: 'translate(-50%, -50%)', border: '2px solid rgba(255,255,255,0.28)', borderRadius: '50%'
            }} />
            <div style={{ position: 'absolute', left: '2%', top: '28%', bottom: '28%', width: '11%', border: '2px solid rgba(255,255,255,0.28)', borderLeft: 'none' }} />
            <div style={{ position: 'absolute', right: '2%', top: '28%', bottom: '28%', width: '11%', border: '2px solid rgba(255,255,255,0.28)', borderRight: 'none' }} />

            {state.home.eleven.map(slot => (
                <PlayerDot
                    key={slot.player.id} slot={slot} sideKey="home"
                    isPlayerSide={playerSideKey === 'home'}
                    selected={subOutId === slot.player.id}
                    onClick={playerSideKey === 'home' ? () => onPickOut(slot.player.id) : undefined}
                />
            ))}
            {state.away.eleven.map(slot => (
                <PlayerDot
                    key={slot.player.id} slot={slot} sideKey="away"
                    isPlayerSide={playerSideKey === 'away'}
                    selected={subOutId === slot.player.id}
                    onClick={playerSideKey === 'away' ? () => onPickOut(slot.player.id) : undefined}
                />
            ))}

            <div style={{
                position: 'absolute', left: `${state.ball.x}%`, top: `${state.ball.y}%`,
                width: '10px', height: '10px', borderRadius: '50%', background: '#fff',
                border: '1px solid rgba(0,0,0,0.5)', transform: 'translate(-50%, -50%)',
                boxShadow: '0 1px 4px rgba(0,0,0,0.6)', transition: 'left 0.4s ease, top 0.4s ease', zIndex: 3
            }} />
        </div>
    </div>
);

const LiveStatRow = ({ label, home, away }: { label: string; home: React.ReactNode; away: React.ReactNode }) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', padding: '3px 0' }}>
        <strong style={{ minWidth: '36px' }}>{home}</strong>
        <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
        <strong style={{ minWidth: '36px', textAlign: 'right' }}>{away}</strong>
    </div>
);

interface LiveMatchProps {
    live: LiveMatchSession;
    onFinish: () => void;
}

// The live matchday screen: a watchable 2D match the manager can pause,
// substitute in, and steer with tactical presets.
const LiveMatch = ({ live, onFinish }: LiveMatchProps) => {
    const { engineState: state, prep } = live;
    const rawState = state as unknown as Parameters<typeof MatchEngine.stepLive>[0];
    const playerSideKey: SideKey = prep.isPlayerHome ? 'home' : 'away';
    const playerSide = state[playerSideKey];
    const [, force] = useReducer((x: number) => x + 1, 0);
    const [speed, setSpeed] = useState(0); // simulated minutes per tick; 0 = paused
    const [subOutId, setSubOutId] = useState<number | string | null>(null);
    const [notice, setNotice] = useState('');
    // Auto-pause once when the clock first reaches half-time, so the team-talk
    // window is never blown past at Fast speed or via Instant Result. Tracked in
    // the UI (not the engine) so bulk simulate()/stepLive stay full-length.
    const [halfTimeSeen, setHalfTimeSeen] = useState(false);

    // Advance the clock, but never step across 45' until the manager has paused
    // there once. Returns true if it stopped early for half-time.
    const stepCapped = (mins: number) => {
        if (!halfTimeSeen && state.minute < 45) {
            const capped = Math.min(mins, 45 - state.minute);
            MatchEngine.stepLive(rawState, capped);
            if (state.minute >= 45) { setHalfTimeSeen(true); return true; }
            return false;
        }
        MatchEngine.stepLive(rawState, mins);
        return false;
    };

    useEffect(() => {
        if (speed <= 0 || state.finished) return undefined;
        const timer = setInterval(() => {
            const stoppedForHalfTime = stepCapped(speed);
            if (stoppedForHalfTime || state.finished) setSpeed(0);
            force();
        }, 400);
        return () => clearInterval(timer);
    }, [speed, state, halfTimeSeen]);

    const instant = () => {
        // Stops at half-time the first time so the manager still gets the talk;
        // a second click plays the match out to full time.
        const stoppedForHalfTime = stepCapped(90 - state.minute);
        setSpeed(0);
        force();
        return stoppedForHalfTime;
    };

    const pickOut = (playerId: number | string) => {
        setSubOutId(prev => (prev === playerId ? null : playerId));
        setNotice('');
    };

    const bringOn = (benchId: number | string) => {
        if (!subOutId) {
            setNotice('Pick the player coming off first (click a dot or XI row).');
            return;
        }
        const outcome = MatchEngine.substituteLive(rawState, playerSideKey, subOutId, benchId);
        setNotice(outcome.ok ? '' : (outcome.message || ''));
        if (outcome.ok) setSubOutId(null);
        force();
    };

    const applyPreset = (presetId: string) => {
        MatchEngine.applyPresetLive(rawState, playerSideKey, presetId);
        force();
    };

    const changeFormation = (formationId: string) => {
        MatchEngine.setLiveFormation(rawState, playerSideKey, formationId);
        force();
    };

    const changeTactic = (field: string, value: string | number) => {
        MatchEngine.setLiveTactic(rawState, playerSideKey, field, value);
        force();
    };

    const giveTeamTalk = (talkId: string) => {
        const outcome = MatchEngine.applyHalfTimeTalk(rawState, playerSideKey, talkId);
        setNotice(outcome.ok ? '' : (outcome.message || ''));
        force();
    };

    const kickedOff = state.minute > 0;
    const atHalfTime = state.minute >= 44 && state.minute <= 46 && !state.finished;
    const latestEvents = [...state.events].slice(-14).reverse();

    // Live possession + momentum, derived from the same signals the final report
    // uses, so the manager can read the flow of the game (not just the score).
    const homeStrength = state.home.strength || 1;
    const awayStrength = state.away.strength || 1;
    const homeShare = homeStrength / (homeStrength + awayStrength);
    const controlEdge = (state.home.mods?.control ?? 0) - (state.away.mods?.control ?? 0);
    const possHome = kickedOff ? Math.max(25, Math.min(75, Math.round(50 + controlEdge * 30 + (homeShare - 0.5) * 40))) : 50;
    // -1 (away) .. +1 (home): blend the running segment swing with the last logged bar.
    const lastMomentum = state.momentum.length ? state.momentum[state.momentum.length - 1] : 0;
    const momentum = Math.max(-1, Math.min(1, (state.segmentSwing || 0) * 0.5 + lastMomentum * 0.5));
    const momentumPct = Math.round((momentum + 1) * 50); // 0..100, 50 = even

    return (
        <div>
            {/* Scoreboard */}
            <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
                <h3 style={{ margin: 0, flex: 1 }}>{state.home.name}</h3>
                <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '2rem', fontWeight: 900 }}>{state.home.goals} - {state.away.goals}</div>
                    <div style={{ fontWeight: 800, color: state.finished ? 'var(--accent-color)' : 'var(--text-secondary)' }}>
                        {state.finished ? 'FULL TIME' : kickedOff ? `${state.minute}'` : 'KICK-OFF'}
                    </div>
                </div>
                <h3 style={{ margin: 0, flex: 1, textAlign: 'right' }}>{state.away.name}</h3>
            </div>

            {/* Playback controls */}
            <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
                {state.finished ? (
                    <button className="home-menu-button primary" style={{ flex: 1 }} onClick={onFinish}>
                        Continue — Full-Time Report
                    </button>
                ) : (
                    <>
                        <button className="topbar-button" onClick={() => setSpeed(0)} disabled={speed === 0} style={{ opacity: speed === 0 ? 0.5 : 1 }}>Pause</button>
                        <button className="topbar-button" onClick={() => setSpeed(1)} disabled={speed === 1} style={{ opacity: speed === 1 ? 0.5 : 1 }}>Play</button>
                        <button className="topbar-button" onClick={() => setSpeed(3)} disabled={speed === 3} style={{ opacity: speed === 3 ? 0.5 : 1 }}>Fast</button>
                        <button className="topbar-button accent" onClick={instant}>Instant Result</button>
                    </>
                )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: '20px', alignItems: 'start' }}>
                <div>
                    <LivePitch state={state} playerSideKey={playerSideKey} subOutId={subOutId} onPickOut={pickOut} />

                    <div className="card" style={{ marginTop: '16px' }}>
                        <LiveStatRow label="Possession" home={`${possHome}%`} away={`${100 - possHome}%`} />
                        <LiveStatRow label="Shots" home={state.home.shots} away={state.away.shots} />
                        <LiveStatRow label="On target" home={state.home.onTarget} away={state.away.onTarget} />
                        <LiveStatRow label="xG" home={Math.round(state.home.xg * 100) / 100} away={Math.round(state.away.xg * 100) / 100} />
                        <LiveStatRow label="Subs used" home={state.home.subsUsed} away={state.away.subsUsed} />
                        {/* Momentum bar: fills toward whichever side is on top right now. */}
                        <div style={{ marginTop: '8px' }}>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', textAlign: 'center', marginBottom: '4px' }}>Momentum</div>
                            <div style={{ position: 'relative', height: '8px', borderRadius: '4px', background: '#ef4444', overflow: 'hidden' }}>
                                <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${momentumPct}%`, background: 'var(--accent-color)', transition: 'width 0.4s ease' }} />
                                <div style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: '2px', background: 'rgba(255,255,255,0.5)' }} />
                            </div>
                        </div>
                    </div>
                </div>

                <div>
                    {/* Half-time team talk */}
                    {atHalfTime && (
                        <div className="card" style={{ marginBottom: '16px', border: '2px solid var(--accent-color)' }}>
                            <h3 style={{ marginBottom: '4px' }}>Half-Time Team Talk</h3>
                            <p style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', margin: '0 0 10px' }}>
                                {playerSide.halfTimeTalk ? 'Talk delivered — the players are heading back out.' : 'Steady heads respond to a push; hot-heads can down tools if leaned on too hard.'}
                            </p>
                            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                {Object.entries(TEAM_TALKS).map(([id, talk]) => (
                                    <button
                                        key={id}
                                        className="topbar-button"
                                        disabled={!!playerSide.halfTimeTalk}
                                        onClick={() => giveTeamTalk(id)}
                                        style={{ opacity: playerSide.halfTimeTalk ? 0.5 : 1 }}
                                    >
                                        {talk.name}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Tactical presets + live controls */}
                    <div className="card" style={{ marginBottom: '16px' }}>
                        <h3 style={{ marginBottom: '12px' }}>Touchline Instructions</h3>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                            {Object.entries(MATCH_PRESETS).map(([id, preset]) => (
                                <button
                                    key={id}
                                    className="topbar-button"
                                    onClick={() => applyPreset(id)}
                                    style={{
                                        border: playerSide.preset === id ? '2px solid var(--accent-color)' : undefined,
                                        fontWeight: playerSide.preset === id ? 900 : undefined
                                    }}
                                >
                                    {preset.name}
                                </button>
                            ))}
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '14px' }}>
                            <label style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                                Formation
                                <select
                                    className="text-input"
                                    style={{ display: 'block', width: '100%', marginTop: '4px' }}
                                    value={playerSide.tactics.formation}
                                    onChange={e => changeFormation(e.target.value)}
                                >
                                    {Object.keys(FORMATIONS).map(id => <option key={id} value={id}>{id}</option>)}
                                </select>
                            </label>
                            <label style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                                Playing Style
                                <select
                                    className="text-input"
                                    style={{ display: 'block', width: '100%', marginTop: '4px' }}
                                    value={playerSide.tactics.style}
                                    onChange={e => changeTactic('style', e.target.value)}
                                >
                                    {Object.entries(PLAYING_STYLES).map(([id, s]) => <option key={id} value={id}>{s.name}</option>)}
                                </select>
                            </label>
                        </div>

                        <div style={{ marginTop: '12px' }}>
                            {LIVE_SLIDERS.map(({ field, label }) => (
                                <div key={field} style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                                    <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', minWidth: '64px' }}>{label}</span>
                                    <input
                                        type="range" min="0" max="100" step="5"
                                        aria-label={label}
                                        value={Number(playerSide.tactics[field] ?? 50)}
                                        onChange={e => changeTactic(field, Number(e.target.value))}
                                        style={{ flex: 1 }}
                                    />
                                    <span style={{ fontSize: '0.7rem', fontWeight: 800, minWidth: '26px', textAlign: 'right' }}>{Number(playerSide.tactics[field] ?? 50)}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Substitutions */}
                    <div className="card" style={{ marginBottom: '16px' }}>
                        <h3 style={{ marginBottom: '4px' }}>Substitutions ({playerSide.subsUsed}/5)</h3>
                        <p style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', margin: '0 0 10px' }}>
                            {subOutId
                                ? `Coming off: ${playerSide.eleven.find(s => s.player.id === subOutId)?.player.name || '—'}. Now pick from the bench.`
                                : 'Click a player on the pitch (or below), then a bench player.'}
                        </p>
                        {notice && <p style={{ fontSize: '0.75rem', color: '#fdba74', fontWeight: 700 }}>{notice}</p>}
                        <div style={{ maxHeight: '150px', overflowY: 'auto', marginBottom: '10px' }}>
                            {playerSide.eleven.map(slot => (
                                <div role="button"
                                    key={slot.player.id}
                                    {...activateProps(() => pickOut(slot.player.id))}
                                    aria-pressed={subOutId === slot.player.id}
                                    style={{
                                        display: 'flex', justifyContent: 'space-between', padding: '3px 6px', fontSize: '0.76rem',
                                        cursor: 'pointer', borderRadius: '6px',
                                        background: subOutId === slot.player.id ? 'rgba(6,182,212,0.18)' : 'transparent'
                                    }}
                                >
                                    <span>{slot.player.name}{slot.enteredMinute > 0 ? ` (on ${slot.enteredMinute}')` : ''}</span>
                                    <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <span style={{ color: 'var(--text-secondary)' }}>{displayPositionForAge(slot.player.position, slot.player.age)} · {slot.player.skill}</span>
                                        <FitnessPill value={slot.matchFitness ?? slot.player.fitness} />
                                    </span>
                                </div>
                            ))}
                        </div>
                        <h3 style={{ fontSize: '0.8rem', marginBottom: '6px' }}>Bench</h3>
                        <div style={{ maxHeight: '130px', overflowY: 'auto' }}>
                            {playerSide.bench.length === 0 && <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Bench is empty.</p>}
                            {playerSide.bench.map(p => (
                                <div role="button"
                                    key={p.id}
                                    {...activateProps(() => bringOn(p.id))}
                                    style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 6px', fontSize: '0.76rem', cursor: 'pointer', borderRadius: '6px' }}
                                >
                                    <span style={{ display: 'flex', alignItems: 'center', gap: '7px' }}><Icon name="swap" size={14} style={{ color: 'var(--paper-dim)' }} /><Face seed={`${p.id}-${p.name}`} age={p.age} size={22} title={p.name} />{p.name}</span>
                                    <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <span style={{ color: 'var(--text-secondary)' }}>{displayPositionForAge(p.position, p.age)} · {p.skill}</span>
                                        <FitnessPill value={p.fitness} />
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Event feed */}
                    <div className="card">
                        <h3 style={{ marginBottom: '10px' }}>Commentary</h3>
                        <div style={{ maxHeight: '220px', overflowY: 'auto' }}>
                            {latestEvents.length === 0 && <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{kickedOff ? 'A quiet spell…' : 'The teams are in the tunnel.'}</p>}
                            {latestEvents.map((event, i) => (
                                <div key={`${event.minute}-${i}`} style={{ display: 'flex', gap: '8px', marginBottom: '8px', fontSize: '0.78rem' }}>
                                    <span style={{ minWidth: '30px', fontWeight: 800, color: 'var(--text-secondary)' }}>{event.minute}'</span>
                                    <span><MatchEvent type={event.type} /></span>
                                    <span style={{ color: event.team === playerSideKey ? 'var(--accent-color)' : 'var(--text-color)' }}>{event.text}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default LiveMatch;
