import { toGrade } from '../logic/constants.js';
import { displayPositionForAge, isGoalkeeper } from '../logic/player.js';
import type { Player } from '../types/game.ts';

/** Age-appropriate display position for any player/prospect. */
export function displayPosition(player: Pick<Player, 'position' | 'age'>): string {
    return String(displayPositionForAge(player.position, player.age));
}

/** Deterministic shirt number (display-only, matches Match Night style; GKs wear 1, 13, or 25). */
export function shirtNumber(player: Pick<Player, 'id' | 'position'>): number {
    let h = 2166136261 >>> 0;
    const str = String(player.id ?? '');
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
    }
    if (isGoalkeeper(player.position)) {
        return [1, 13, 25][h % 3];
    }
    let n = 2 + (h % 98);
    if (n === 13 || n === 25) n += 1;
    return n;
}

/** Maps a position code onto Football Manager's four line classes. */
export function posLine(pos: string): string {
    const code = (pos || '').trim().toUpperCase();
    if (code === 'GK') return 'pos-gk';
    if (['CB', 'LB', 'RB', 'LWB', 'RWB', 'SW', 'DEF', 'D'].includes(code)) return 'pos-def';
    if (['CDM', 'DM', 'CM', 'LM', 'RM', 'CAM', 'AM', 'MID', 'M'].includes(code)) return 'pos-mid';
    if (['ST', 'CF', 'LW', 'RW', 'LF', 'RF', 'FW', 'ATT', 'F'].includes(code)) return 'pos-att';
    return '';
}

/** `stat-badge pos-chip <line>` class for position badges. */
export function posBadgeClass(player: Pick<Player, 'position' | 'age'>): string {
    const line = posLine(displayPosition(player));
    return `stat-badge pos-chip${line ? ` ${line}` : ''}`;
}

/** Grade midpoint used when positioning U13 graded-only prospects on the pipeline chart. */
export function gradeCenter(skill: number): number {
    const grade = toGrade(skill);
    if (grade === 'A') return 90;
    if (grade === 'B') return 77;
    if (grade === 'C') return 62;
    if (grade === 'D') return 47;
    return 32;
}

/** U15 visible potential range `[low, high]`. */
export function formatPotentialRange(potential: number): [number, number] {
    const low = Math.max(1, Math.floor(potential / 10) * 10 - 5);
    return [low, Math.min(99, low + 15)];
}
