// Captures real MatchEngine calls as inputs for the matchEngine shim (ADR-017).
//   node --import ./bench/ext-hook.mjs rust/shims/capture-match.mjs rust/matchengine-rs/inputs/all.jsonl
import fs from 'node:fs';
import { setSeed } from '../../src/logic/rng';
import { generateRandomPlayer } from '../../src/logic/player';
import { MatchEngine } from '../../src/logic/match';
import { DEFAULT_TACTICS } from '../../src/logic/constants';

const out = [];
const kept = {};
const seen = {};
const CAP = 24;
const keep = (fn) => {
    seen[fn] = (seen[fn] || 0) + 1;
    if ((kept[fn] || 0) >= CAP) return false;
    if (seen[fn] <= 8 || seen[fn] % 29 === 0) { kept[fn] = (kept[fn] || 0) + 1; return true; }
    return false;
};
const log = (fn, args) => { if (keep(fn)) out.push(JSON.stringify({ fn, args: structuredClone(args) })); };
const sideOf = (state, slot) => (state.home.eleven.includes(slot) ? 'home' : 'away');

const original = { ...MatchEngine };
const wrap = {
    getBestEleven: (a) => log('getBestEleven', a),
    calculateStrength: (a) => log('calculateStrength', a),
    tacticalModifiers: (a) => log('tacticalModifiers', a),
    pickScorer: (a) => log('pickScorer', a),
    pickAssister: (a) => log('pickAssister', a),
    createLive: (a) => log('createLive', a),
    refreshLiveStrengths: (a) => log('refreshLiveStrengths', a),
    stepLive: (a) => log('stepLive', [a[0], a[1] ?? 1]),
    drainFitness: (a) => log('drainFitness', a),
    simulateLiveMinute: (a) => log('simulateLiveMinute', a),
    recordMinutes: ([s, slot]) => log('recordMinutes', [s, sideOf(s, slot), s[sideOf(s, slot)].eleven.indexOf(slot)]),
    sendOff: ([s, k, slot]) => log('sendOff', [s, k, s[k].eleven.indexOf(slot)]),
    forceInjurySub: ([s, k, slot]) => log('forceInjurySub', [s, k, s[k].eleven.indexOf(slot)]),
    substituteLive: ([s, k, o, i, opts]) => log('substituteLive', [s, k, o, i, opts?.forced === true]),
    applyPresetLive: (a) => log('applyPresetLive', a),
    setLiveTactic: (a) => log('setLiveTactic', a),
    setLiveFormation: (a) => log('setLiveFormation', a),
    applyHalfTimeTalk: (a) => log('applyHalfTimeTalk', a),
    aiManage: (a) => log('aiManage', a),
    finalizeLive: (a) => log('finalizeLive', a),
    simulate: (a) => log('simulate', a),
    quickSimulate: (a) => log('quickSimulate', a),
};
for (const [name, before] of Object.entries(wrap)) {
    MatchEngine[name] = function (...args) { before(args); return original[name].apply(this, args); };
}

setSeed(31);
let id = 1;
const squad = (n, opts = {}) => Array.from({ length: n }, () => generateRandomPlayer(id++, 17, 33, false, opts));
const styles = ['tiki-taka', 'gegenpressing', 'possession', 'counter-attack', 'direct-play', 'defensive-block'];
const formations = ['4-3-3', '4-2-3-1', '4-4-2', '3-5-2', '5-3-2', '4-1-2-1-2', '4-5-1', '4-3-1-2', '3-4-3', '4-2-2-2'];
const talks = ['calm', 'motivational', 'demanding'];

for (let m = 0; m < 14; m++) {
    const home = { name: `Home ${m}`, squad: squad(m === 3 ? 9 : 16), academyLevel: 1 + (m % 5),
        dna: { type: ['technique', 'pace', 'mentality'][m % 3], secondaryTypes: ['creativity'] },
        tactics: { ...DEFAULT_TACTICS, formation: formations[m % 10], style: styles[m % 6], teamTalk: talks[m % 3], tempo: 30 + m * 4, pressingHeight: 80 - m * 3 } };
    if (m % 4 === 1) { home.squad[2].injury = { type: 'x', weeksOut: 2 }; home.squad[5].suspension = 1; home.squad[7].loanedTo = 'X'; home.squad[3].injuryRiskWeeks = 2; }
    if (m % 5 === 2) home.tactics.lineup = home.squad.slice(0, 11).map((p, i) => (i === 4 ? null : p.id));
    const away = m % 3 === 0
        ? { name: `Away ${m}`, squad: squad(15), dna: { attackingStyle: 70, type: 'pace' } }
        : { name: `Away ${m}`, squad: squad(16), tactics: { formation: formations[(m + 3) % 10], style: styles[(m + 2) % 6], teamTalk: talks[(m + 1) % 3] } };
    MatchEngine.simulate(home, away, { aiSides: m % 2 ? ['away'] : ['home', 'away'], bigMatch: m % 4 === 0, injuryMultiplier: 1 + m / 4, awayInjuryMultiplier: m % 3 ? 2 : undefined });
}

for (let m = 0; m < 6; m++) {
    const home = { name: 'Live Home', squad: squad(18), tactics: { ...DEFAULT_TACTICS, formation: formations[m] } };
    const away = { name: 'Live Away', squad: squad(16), tactics: { formation: formations[m + 4], style: styles[m] } };
    const s = MatchEngine.createLive(home, away, { aiSides: ['away'] });
    MatchEngine.setLiveTactic(s, 'home', 'style', styles[(m + 1) % 6]);
    MatchEngine.setLiveTactic(s, 'home', 'style', 'bogus');
    MatchEngine.setLiveTactic(s, 'home', 'tempo', 85 + m * 10);
    MatchEngine.setLiveTactic(s, 'home', 'teamWidth', '40');
    MatchEngine.setLiveTactic(s, 'home', 'formation', '4-4-2');
    MatchEngine.stepLive(s, 30);
    MatchEngine.applyPresetLive(s, 'home', ['chase-goal', 'protect-lead', 'all-out-attack', 'balanced', 'nope', 'chase-goal'][m]);
    MatchEngine.applyHalfTimeTalk(s, 'home', talks[m % 3]);
    MatchEngine.stepLive(s, 15);
    MatchEngine.applyHalfTimeTalk(s, 'home', talks[m % 3]);
    MatchEngine.applyHalfTimeTalk(s, 'away', 'shout');
    MatchEngine.setLiveFormation(s, 'home', formations[(m + 2) % 10]);
    MatchEngine.setLiveFormation(s, 'home', '9-9-9');
    MatchEngine.substituteLive(s, 'home', s.home.eleven[3].player.id, s.home.bench[0].player?.id ?? s.home.bench[0].id);
    MatchEngine.substituteLive(s, 'home', 'nobody', s.home.bench[0].id);
    MatchEngine.stepLive(s, 50);
    MatchEngine.finalizeLive(s);
    MatchEngine.substituteLive(s, 'home', s.home.eleven[1].player.id, s.home.bench[0]?.id);
    MatchEngine.setLiveTactic(s, 'home', 'tempo', 10);
    MatchEngine.stepLive(s, 1);
}
for (let i = 0; i < 12; i++) MatchEngine.quickSimulate(40 + i * 5, 90 - i * 4);

fs.writeFileSync(process.argv[2], out.join('\n') + '\n');
console.log(Object.entries(kept).map(([k, v]) => `${k}:${v}/${seen[k]}`).join(' '));
