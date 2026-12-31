// Seedable RNG (mulberry32) so simulations and tests can be reproduced.
const INV_UINT32 = 2.3283064365386963e-10; // exact IEEE-754 2^-32
let seeded = false;
let rngA = 0;

export function setSeed(seed: number | string | null | undefined): void {
    if (seed === null || seed === undefined) {
        seeded = false;
        rngA = 0;
    } else {
        seeded = true;
        rngA = (Number(seed) || 1) >>> 0;
    }
}

export function rand(): number {
    if (!seeded) return Math.random();
    let a = (rngA + 0x6D2B79F5) | 0;
    rngA = a;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) * INV_UINT32;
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
    let total = 0;
    for (let i = 0; i < entries.length; i++) total += entries[i].weight;
    let roll = rand() * total;
    for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        roll -= entry.weight;
        if (roll <= 0) return entry.value;
    }
    return entries[entries.length - 1].value;
}

export function shuffle<T>(list: readonly T[]): T[] {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        const tmp = copy[i];
        copy[i] = copy[j];
        copy[j] = tmp;
    }
    return copy;
}
