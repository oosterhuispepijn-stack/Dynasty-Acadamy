// Recording shim for `MatchEngine` (src/logic/match.js), ADR-017. rust-anything records exported
// functions only, and the engine's methods change the match state in place, so each export here
// calls one method and returns what it returned plus the state afterwards. Methods that take a
// slot object take its index in `state[sideKey].eleven` instead (the Rust port does the same).
import { MatchEngine } from '../../src/logic/match';

const after = (state, result) => ({ result: result === undefined ? null : result, state });

export function getBestEleven(squad, formationId, lineupIds) { return MatchEngine.getBestEleven(squad, formationId, lineupIds); }
export function calculateStrength(elevenSlots) { return MatchEngine.calculateStrength(elevenSlots); }
export function tacticalModifiers(tactics, opponentTactics, dna, academyLevel) { return MatchEngine.tacticalModifiers(tactics, opponentTactics, dna, academyLevel); }
export function pickScorer(elevenSlots) { return MatchEngine.pickScorer(elevenSlots); }
export function pickAssister(elevenSlots, scorerId) { return MatchEngine.pickAssister(elevenSlots, scorerId); }
export function createLive(homeTeam, awayTeam, options) { return MatchEngine.createLive(homeTeam, awayTeam, options); }
export function refreshLiveStrengths(state) { return after(state, MatchEngine.refreshLiveStrengths(state)); }
export function stepLive(state, minutes) { MatchEngine.stepLive(state, minutes); return after(state, null); }
export function drainFitness(state) { return after(state, MatchEngine.drainFitness(state)); }
export function simulateLiveMinute(state) { return after(state, MatchEngine.simulateLiveMinute(state)); }
export function recordMinutes(state, sideKey, index) { return after(state, MatchEngine.recordMinutes(state, state[sideKey].eleven[index])); }
export function sendOff(state, sideKey, index) { return after(state, MatchEngine.sendOff(state, sideKey, state[sideKey].eleven[index])); }
export function forceInjurySub(state, sideKey, index) { return after(state, MatchEngine.forceInjurySub(state, sideKey, state[sideKey].eleven[index])); }
export function substituteLive(state, sideKey, outId, inId, forced) { return after(state, MatchEngine.substituteLive(state, sideKey, outId, inId, { forced: forced === true })); }
export function applyPresetLive(state, sideKey, presetId) { return after(state, MatchEngine.applyPresetLive(state, sideKey, presetId)); }
export function setLiveTactic(state, sideKey, field, value) { return after(state, MatchEngine.setLiveTactic(state, sideKey, field, value)); }
export function setLiveFormation(state, sideKey, formationId) { return after(state, MatchEngine.setLiveFormation(state, sideKey, formationId)); }
export function applyHalfTimeTalk(state, sideKey, talkId) { return after(state, MatchEngine.applyHalfTimeTalk(state, sideKey, talkId)); }
export function aiManage(state, sideKey) { return after(state, MatchEngine.aiManage(state, sideKey)); }
export function finalizeLive(state) { return MatchEngine.finalizeLive(state); }
export function simulate(homeTeam, awayTeam, options) { return MatchEngine.simulate(homeTeam, awayTeam, options); }
export function quickSimulate(homeStrength, awayStrength) { return MatchEngine.quickSimulate(homeStrength, awayStrength); }
