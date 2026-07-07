import React from 'react';
import { CUPS, LEAGUE_TIERS, money } from '../logic/constants';

const CupCard = ({ cup, clubName }) => {
    const config = CUPS[cup.id];
    return (
        <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <h3 style={{ margin: 0 }}>{cup.name}</h3>
                <span style={{ fontWeight: 800, color: cup.winner === clubName ? 'var(--success-color)' : cup.playerAlive ? 'var(--accent-color)' : 'var(--danger-color)' }}>
                    {cup.winner === clubName ? '🏆 WON' : cup.winner ? `Winner: ${cup.winner}` : cup.playerAlive ? 'Still in it' : 'Eliminated'}
                </span>
            </div>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '8px 0 16px' }}>
                Rounds on weeks {config.weeks.join(', ')} • Winner's prize path: {money(config.prize.reduce((a, b) => a + b, 0))}
            </p>
            {cup.playerResults.length === 0
                ? <p style={{ color: 'var(--text-secondary)', margin: 0, fontSize: '0.85rem' }}>Your first tie has not been played yet. Ties simulate automatically on cup weeks.</p>
                : cup.playerResults.map((tie, i) => (
                    <div key={i} className="control-row">
                        <span>{tie.round}: {tie.home ? 'vs' : 'at'} {tie.opponent}</span>
                        <strong style={{ color: tie.won ? 'var(--success-color)' : 'var(--danger-color)' }}>{tie.score}{tie.penalties ? ' (p)' : ''} {tie.won ? '✓' : '✗'}</strong>
                    </div>
                ))}
        </div>
    );
};

const Competitions = ({ world, clubName }) => {
    const continental = world.continental;
    return (
        <div>
            <h2 style={{ marginBottom: '8px' }}>Competitions</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>
                You compete in the {LEAGUE_TIERS[world.playerTier - 1].name} (Tier {world.playerTier}). Top 3 go up, bottom 3 go down.
                {world.playerTier === 1 && ' A top-5 finish qualifies for Europe.'}
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '24px' }}>
                {Object.values(world.cups || {}).map(cup => <CupCard key={cup.id} cup={cup} clubName={clubName} />)}

                {continental && (
                    <div className="card" style={{ borderColor: 'var(--accent-color)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                            <h3 style={{ margin: 0 }}>⭐ {continental.name}</h3>
                            <span style={{ fontWeight: 800, color: continental.winner ? 'var(--success-color)' : continental.eliminated ? 'var(--danger-color)' : 'var(--accent-color)' }}>
                                {continental.winner ? '🏆 CHAMPIONS' : continental.eliminated ? 'Eliminated' : continental.stage === 'group' ? 'Group stage' : 'Knockouts'}
                            </span>
                        </div>
                        <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '8px 0 16px' }}>Winner's prize: {money(continental.prize)}</p>
                        {continental.groupResults.map((r, i) => (
                            <div key={`g${i}`} className="control-row"><span>Group match {i + 1}</span><strong style={{ color: r.won ? 'var(--success-color)' : 'var(--danger-color)' }}>{r.score}</strong></div>
                        ))}
                        {continental.knockoutResults.map((r, i) => (
                            <div key={`k${i}`} className="control-row"><span>{['Round of 16', 'Quarter-Final', 'Semi-Final', 'Final'][i]}</span><strong style={{ color: r.won ? 'var(--success-color)' : 'var(--danger-color)' }}>{r.score}</strong></div>
                        ))}
                    </div>
                )}

                {!continental && (
                    <div className="card">
                        <h3>Continental Football</h3>
                        <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0 }}>
                            Not qualified this season. Win the Premier Division for the Champions League,
                            finish 2nd-3rd for the Europa League, or 4th-5th for the Conference League.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Competitions;
