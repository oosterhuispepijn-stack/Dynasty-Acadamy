// Seedable RNG (mulberry32) so simulations and tests can be reproduced.
let state: (() => number) | null = null;

function mulberry32(seed: number): () => number {
    let a = seed >>> 0;
    return function (): number {
        a |= 0;
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function setSeed(seed: number | string | null | undefined): void {
    state = seed === null || seed === undefined ? null : mulberry32(Number(seed) || 1);
}

export function rand(): number {
    return state ? state() : Math.random();
}

export function randInt(min: number, max: number): number {
    return Math.floor(rand() * (max - min + 1)) + min;
}

export function chance(probability: number): boolean {
    return rand() < probability;
}

export function pick<T>(list: readonly T[]): T {
    return list[Math.floor(rand() * list.length)];
}

export interface WeightedEntry<T> {
    value: T;
    weight: number;
}

export function pickWeighted<T>(entries: readonly WeightedEntry<T>[]): T {
    // entries: [{ value, weight }]
    const total = entries.reduce((sum, e) => sum + e.weight, 0);
    let roll = rand() * total;
    for (const entry of entries) {
        roll -= entry.weight;
        if (roll <= 0) return entry.value;
    }
    return entries[entries.length - 1].value;
}

export function shuffle<T>(list: readonly T[]): T[] {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}
