// Seedable RNG (mulberry32) so simulations and tests can be reproduced.
let state = null;

function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
        a |= 0;
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function setSeed(seed) {
    state = seed === null || seed === undefined ? null : mulberry32(Number(seed) || 1);
}

export function rand() {
    return state ? state() : Math.random();
}

export function randInt(min, max) {
    return Math.floor(rand() * (max - min + 1)) + min;
}

export function chance(probability) {
    return rand() < probability;
}

export function pick(list) {
    return list[Math.floor(rand() * list.length)];
}

export function pickWeighted(entries) {
    // entries: [{ value, weight }]
    const total = entries.reduce((sum, e) => sum + e.weight, 0);
    let roll = rand() * total;
    for (const entry of entries) {
        roll -= entry.weight;
        if (roll <= 0) return entry.value;
    }
    return entries[entries.length - 1].value;
}

export function shuffle(list) {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}
