import React, { useEffect, useReducer, useState } from 'react';
import { MatchEngine } from '../logic/match';
import { MATCH_PRESETS } from '../logic/constants';
import { displayPositionForAge } from '../logic/player';

const EVENT_ICONS = { goal: '⚽', 'yellow-card': '🟨', 'red-card': '🟥', injury: '🤕', chance: '💥', sub: '🔁', tactic: '📋' };

// Layout coords are vertical (x = lateral, y = 0 attacking end .. 100 own goal).
// The live pitch is horizontal: home defends the left goal, away the right.
const toPitchXY = (slot, sideKey) => {
    if (!slot.pitch) return { x: 50, y: 50 };
    const depth = slot.pitch.y;
    const lateral = slot.pitch.x;
    return sideKey === 'home'
        ? { x: (100 - depth) / 2, y: lateral }
        : { x: (100 + depth) / 2, y: 100 - lateral };
};

const PlayerDot = ({ slot, sideKey, isPlayerSide, onClick, selected }) => {
    const { x, y } = toPitchXY(slot, sideKey);
    const shortName = slot.player.name.split(' ').slice(-1)[0];
    return (
        <div
            onClick={onClick}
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

const LivePitch = ({ state, playerSideKey, subOutId, onPickOut }) => (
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

const LiveStatRow = ({ label, home, away }) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', padding: '3px 0' }}>
        <strong style={{ minWidth: '36px' }}>{home}</strong>
        <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
        <strong style={{ minWidth: '36px', textAlign: 'right' }}>{away}</strong>
    </div>
);

// The live matchday screen: a watchable 2D match the manager can pause,
// substitute in, and steer with tactical presets.
const LiveMatch = ({ live, onFinish }) => {
    const { engineState: state, prep } = live;
    const playerSideKey = prep.isPlayerHome ? 'home' : 'away';
    const playerSide = state[playerSideKey];
    const [, force] = useReducer(x => x + 1, 0);
    const [speed, setSpeed] = useState(0); // simulated minutes per tick; 0 = paused
    const [subOutId, setSubOutId] = useState(null);
    const [notice, setNotice] = useState('');

    useEffect(() => {
        if (speed <= 0 || state.finished) return undefined;
        const timer = setInterval(() => {
            MatchEngine.stepLive(state, speed);
            if (state.finished) setSpeed(0);
            force();
        }, 400);
        return () => clearInterval(timer);
    }, [speed, state]);

    const instant = () => {
        MatchEngine.stepLive(state, 90 - state.minute);
        setSpeed(0);
        force();
    };

    const pickOut = (playerId) => {
        setSubOutId(prev => (prev === playerId ? null : playerId));
        setNotice('');
    };

    const bringOn = (benchId) => {
        if (!subOutId) {
            setNotice('Pick the player coming off first (click a dot or XI row).');
            return;
        }
        const outcome = MatchEngine.substituteLive(state, playerSideKey, subOutId, benchId);
        setNotice(outcome.ok ? '' : outcome.message);
        if (outcome.ok) setSubOutId(null);
        force();
    };

    const applyPreset = (presetId) => {
        MatchEngine.applyPresetLive(state, playerSideKey, presetId);
        force();
    };

    const kickedOff = state.minute > 0;
    const latestEvents = [...state.events].slice(-14).reverse();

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
                        <button className="topbar-button" onClick={() => setSpeed(0)} disabled={speed === 0} style={{ opacity: speed === 0 ? 0.5 : 1 }}>⏸ Pause</button>
                        <button className="topbar-button" onClick={() => setSpeed(1)} disabled={speed === 1} style={{ opacity: speed === 1 ? 0.5 : 1 }}>▶ Play</button>
                        <button className="topbar-button" onClick={() => setSpeed(3)} disabled={speed === 3} style={{ opacity: speed === 3 ? 0.5 : 1 }}>⏩ Fast</button>
                        <button className="topbar-button" onClick={instant}>⚡ Instant Result</button>
                    </>
                )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: '20px', alignItems: 'start' }}>
                <div>
                    <LivePitch state={state} playerSideKey={playerSideKey} subOutId={subOutId} onPickOut={pickOut} />

                    <div className="card" style={{ marginTop: '16px' }}>
                        <LiveStatRow label="Shots" home={state.home.shots} away={state.away.shots} />
                        <LiveStatRow label="On target" home={state.home.onTarget} away={state.away.onTarget} />
                        <LiveStatRow label="xG" home={Math.round(state.home.xg * 100) / 100} away={Math.round(state.away.xg * 100) / 100} />
                        <LiveStatRow label="Subs used" home={state.home.subsUsed} away={state.away.subsUsed} />
                    </div>
                </div>

                <div>
                    {/* Tactical presets */}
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
                                <div
                                    key={slot.player.id}
                                    onClick={() => pickOut(slot.player.id)}
                                    style={{
                                        display: 'flex', justifyContent: 'space-between', padding: '3px 6px', fontSize: '0.76rem',
                                        cursor: 'pointer', borderRadius: '6px',
                                        background: subOutId === slot.player.id ? 'rgba(6,182,212,0.18)' : 'transparent'
                                    }}
                                >
                                    <span>{slot.player.name}{slot.enteredMinute > 0 ? ` (on ${slot.enteredMinute}')` : ''}</span>
                                    <span style={{ color: 'var(--text-secondary)' }}>{displayPositionForAge(slot.player.position, slot.player.age)} · {slot.player.skill}</span>
                                </div>
                            ))}
                        </div>
                        <h3 style={{ fontSize: '0.8rem', marginBottom: '6px' }}>Bench</h3>
                        <div style={{ maxHeight: '130px', overflowY: 'auto' }}>
                            {playerSide.bench.length === 0 && <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Bench is empty.</p>}
                            {playerSide.bench.map(p => (
                                <div
                                    key={p.id}
                                    onClick={() => bringOn(p.id)}
                                    style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 6px', fontSize: '0.76rem', cursor: 'pointer', borderRadius: '6px' }}
                                >
                                    <span>🔁 {p.name}</span>
                                    <span style={{ color: 'var(--text-secondary)' }}>{displayPositionForAge(p.position, p.age)} · {p.skill}</span>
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
                                    <span>{EVENT_ICONS[event.type] || '•'}</span>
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
