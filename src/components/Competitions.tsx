import React from 'react';
import { CONTINENTAL, CUPS, LEAGUE_TIERS, money } from '../logic/constants';
import type { World } from '../types/game';

interface CupTieResult {
    round: string;
    home?: boolean;
    opponent: string;
    score: string;
    penalties?: boolean;
    won?: boolean;
}

interface CupState {
    id: string;
    name: string;
    winner?: string | null;
    playerAlive?: boolean;
    playerResults: CupTieResult[];
}

const LeagueUniverseCard = ({ playerTier }: { playerTier: number }) => (
    <div className="card" style={{ gridColumn: '1 / -1' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <div>
                <h3 style={{ margin: 0 }}>League Universe</h3>
                <p style={{ color: 'var(--text-secondary)', margin: '8px 0 0', fontSize: '0.85rem', lineHeight: 1.5 }}>
                    Four-tier pyramid with promotion, relegation, domestic cups, European qualification, prize money, and trophy history.
                </p>
            </div>
            <span className="stat-badge">Your tier: {LEAGUE_TIERS[playerTier - 1]?.name || 'Unknown'}</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px', marginTop: '18px' }}>
            {LEAGUE_TIERS.map(tier => (
                <div
                    key={tier.tier}
                    style={{
                        border: tier.tier === playerTier ? '1px solid var(--accent-color)' : '1px solid rgba(255,255,255,0.08)',
                        borderRadius: '12px',
                        padding: '14px',
                        background: tier.tier === playerTier ? 'rgba(6, 182, 212, 0.08)' : 'rgba(255,255,255,0.03)'
                    }}
                >
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'center' }}>
                        <strong>{tier.name}</strong>
                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', fontWeight: 800 }}>Tier {tier.tier}</span>
                    </div>
                    <p style={{ color: 'var(--text-secondary)', margin: '10px 0 0', fontSize: '0.8rem', lineHeight: 1.5 }}>
                        {tier.promoted > 0 ? `${tier.promoted} promoted` : 'Top division'}
                        {' / '}
                        {tier.relegated > 0 ? `${tier.relegated} relegated` : 'No relegation below'}
                    </p>
                    <p style={{ color: 'var(--text-secondary)', margin: '6px 0 0', fontSize: '0.8rem' }}>
                        1st prize: {money(tier.prizeBase)}
                    </p>
                </div>
            ))}
        </div>
    </div>
);

const RulesCard = () => (
    <div className="card" style={{ gridColumn: '1 / -1' }}>
        <h3 style={{ marginTop: 0 }}>Implemented Competition Rules</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px' }}>
            <div>
                <strong>Domestic Cups</strong>
                <ul style={{ color: 'var(--text-secondary)', margin: '8px 0 0', paddingLeft: '18px', lineHeight: 1.6 }}>
                    <li>National Cup: 32-team knockout bracket.</li>
                    <li>League Cup: 16-team knockout bracket.</li>
                    <li>Prize money is paid per round.</li>
                    <li>Your ties can be played from Matchday on cup weeks.</li>
                </ul>
            </div>
            <div>
                <strong>Europe</strong>
                <ul style={{ color: 'var(--text-secondary)', margin: '8px 0 0', paddingLeft: '18px', lineHeight: 1.6 }}>
                    <li>{CONTINENTAL.champions.name}: win the Premier Division.</li>
                    <li>{CONTINENTAL.europa.name}: finish 2nd-3rd.</li>
                    <li>{CONTINENTAL.conference.name}: finish 4th-5th.</li>
                    <li>Campaigns have group and knockout stages.</li>
                </ul>
            </div>
            <div>
                <strong>Legacy</strong>
                <ul style={{ color: 'var(--text-secondary)', margin: '8px 0 0', paddingLeft: '18px', lineHeight: 1.6 }}>
                    <li>League titles are stored in Legacy.</li>
                    <li>Domestic cup wins are stored in Legacy.</li>
                    <li>European titles are stored in Legacy.</li>
                    <li>Season history records position, tier, trophies, and reputation.</li>
                </ul>
            </div>
            <div>
                <strong>Still Missing</strong>
                <ul style={{ color: 'var(--text-secondary)', margin: '8px 0 0', paddingLeft: '18px', lineHeight: 1.6 }}>
                    <li>Two-legged cup ties.</li>
                    <li>Neutral venue selection.</li>
                    <li>Expanded cup draws and replays.</li>
                </ul>
            </div>
        </div>
    </div>
);

const CupCard = ({ cup, clubName }: { cup: CupState; clubName: string }) => {
    const config = (CUPS as Record<string, { weeks: number[]; prize: number[] }>)[cup.id];
    return (
        <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <h3 style={{ margin: 0 }}>{cup.name}</h3>
                <span style={{ fontWeight: 800, color: cup.winner === clubName ? 'var(--success-color)' : cup.playerAlive ? 'var(--accent-color)' : 'var(--danger-color)' }}>
                    {cup.winner === clubName ? 'WON' : cup.winner ? `Winner: ${cup.winner}` : cup.playerAlive ? 'Still in it' : 'Eliminated'}
                </span>
            </div>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '8px 0 16px' }}>
                Rounds on weeks {config.weeks.join(', ')} • Winner's prize path: {money(config.prize.reduce((a, b) => a + b, 0))}
            </p>
            {cup.playerResults.length === 0
                ? <p style={{ color: 'var(--text-secondary)', margin: 0, fontSize: '0.85rem' }}>Your first tie has not been played yet. Open Matchday on a cup week to play it, or let it auto-simulate at week end.</p>
                : cup.playerResults.map((tie, i) => (
                    <div key={i} className="control-row">
                        <span>{tie.round}: {tie.home ? 'vs' : 'at'} {tie.opponent}</span>
                        <strong style={{ color: tie.won ? 'var(--success-color)' : 'var(--danger-color)' }}>{tie.score}{tie.penalties ? ' (p)' : ''} {tie.won ? 'W' : 'L'}</strong>
                    </div>
                ))}
        </div>
    );
};

interface CompetitionsProps {
    world: World;
    clubName: string;
}

const Competitions = ({ world, clubName }: CompetitionsProps) => {
    const continental = world.continental;
    const cups = Object.values(world.cups || {}).filter((cup): cup is Record<string, unknown> => Boolean(cup)) as unknown as CupState[];
    return (
        <div>
            <h2 style={{ marginBottom: '8px' }}>Competitions</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>
                You compete in the {LEAGUE_TIERS[world.playerTier - 1].name} (Tier {world.playerTier}). Top 3 go up, bottom 3 go down.
                {world.playerTier === 1 && ' A top-5 finish qualifies for Europe.'}
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '24px' }}>
                <LeagueUniverseCard playerTier={world.playerTier} />
                <RulesCard />

                {cups.map(cup => <CupCard key={cup.id} cup={cup} clubName={clubName} />)}

                {continental && (
                    <div className="card" style={{ borderColor: 'var(--accent-color)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                            <h3 style={{ margin: 0 }}>{continental.name}</h3>
                            <span style={{ fontWeight: 800, color: continental.winner ? 'var(--success-color)' : continental.eliminated ? 'var(--danger-color)' : 'var(--accent-color)' }}>
                                {continental.winner ? 'CHAMPIONS' : continental.eliminated ? 'Eliminated' : continental.stage === 'group' ? 'Group stage' : 'Knockouts'}
                            </span>
                        </div>
                        <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '8px 0 16px' }}>Winner's prize: {money(continental.prize ?? 0)}</p>
                        {(continental.groupResults || []).map((r, i) => (
                            <div key={`g${i}`} className="control-row"><span>Group match {i + 1}</span><strong style={{ color: r.won ? 'var(--success-color)' : 'var(--danger-color)' }}>{r.score}</strong></div>
                        ))}
                        {(continental.knockoutResults || []).map((r, i) => (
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
