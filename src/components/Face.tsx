import React, { useMemo } from 'react';

// Deterministic retro pixel-art portrait for any "person" in the game
// (players & staff). Inspired by the chunky look of old-school handheld sports
// games — all designs here are original. Faces are derived purely from a stable
// seed (the person's id/name) at render time, so they stay identical across
// sessions without touching the save model. Many independent feature rolls keep
// the population varied rather than samey.

// --- deterministic RNG ---------------------------------------------------
const hashSeed = (seed: string | number | undefined): number => {
    const str = String(seed ?? '');
    let h = 2166136261 >>> 0; // FNV-1a
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
};

// mulberry32 — a tiny PRNG seeded from the hash, for independent rolls.
const makeRng = (seed: string | number | undefined): (() => number) => {
    let a = hashSeed(seed);
    return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
};

// --- palettes ------------------------------------------------------------
const SKIN = ['#f7d2ac', '#f0bd87', '#e3a76b', '#cf9057', '#b4753f', '#8a5a33', '#6b4426', '#513220'];
const HAIR = ['#1b120d', '#2b2b2b', '#3b2a1d', '#5a3a22', '#7a4a24', '#8a5a2b', '#b07a3c', '#d8b56a', '#e7c98a', '#dfe3ea', '#b0453a'];
// Jersey tints — lean into the "Dynasty Navy / Cyan" palette, with a couple of accents.
const JERSEY = ['#06b6d4', '#0ea5e9', '#1e293b', '#334155', '#475569', '#0891b2', '#b45309', '#155e75', '#7c3aed', '#be123c', '#047857'];
const BG = ['#0f1726', '#131d31', '#162238', '#101a2c', '#182a3f', '#14243a'];
const BAND = ['#06b6d4', '#ef4444', '#f8fafc', '#facc15', '#22d3ee'];

const pick = <T,>(rng: () => number, arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];
const chance = (rng: () => number, p: number): boolean => rng() < p;

// Shift a hex colour lighter(+)/darker(-) for shading.
const shade = (hex: string, amt: number): string => {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amt));
    const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
    const b = Math.max(0, Math.min(255, (n & 255) + amt));
    return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
};

const COLS = 16;
const ROWS = 16;

// Build the pixel grid as a 2D array of colour strings.
const buildGrid = (seed: string | number | undefined, age: number | undefined): { grid: string[][]; base: string } => {
    const rng = makeRng(seed);

    // --- independent feature rolls ---
    const skin = pick(rng, SKIN);
    const hair = pick(rng, HAIR);
    const jersey = pick(rng, JERSEY);
    const bgTop = pick(rng, BG);
    const style = Math.floor(rng() * 9);   // hairstyle 0..8
    const browStyle = Math.floor(rng() * 3);
    const eyeWide = chance(rng, 0.4);
    const eyeNarrow = chance(rng, 0.35);
    const noseStyle = Math.floor(rng() * 3);
    const mouthStyle = Math.floor(rng() * 3);
    const collar = Math.floor(rng() * 3);
    const hasHeadband = chance(rng, 0.08);
    const hasFreckles = chance(rng, 0.14);

    const bald = style === 7;
    const skinShadow = shade(skin, -24);
    const skinDark = shade(skin, -44);
    const mouthCol = shade(skin, -62);
    const brow = shade(hair, -16);
    const hairHi = shade(hair, 26);
    const eyeWhite = '#eef2f8';
    const pupil = '#222a33';
    const jerseyShade = shade(jersey, -28);
    const collarCol = shade(jersey, 34);
    const band = pick(rng, BAND);

    const facialRoll = rng();
    const isYouth = typeof age === 'number' && age < 17;
    // 0 none, 1 stubble, 2 moustache, 3 beard, 4 goatee
    const facial = isYouth ? 0
        : facialRoll < 0.12 ? 1
        : facialRoll < 0.20 ? 2
        : facialRoll < 0.30 ? 3
        : facialRoll < 0.37 ? 4
        : 0;

    const bgBot = shade(bgTop, -12);
    const grid: string[][] = Array.from({ length: ROWS }, (_, r) => Array<string>(COLS).fill(r < 8 ? bgTop : bgBot));
    const set = (c: number, r: number, color: string) => { if (r >= 0 && r < ROWS && c >= 0 && c < COLS) grid[r][c] = color; };
    const row = (r: number, c0: number, c1: number, color: string) => { for (let c = c0; c <= c1; c++) set(c, r, color); };

    // --- jersey / shoulders ---
    row(14, 1, 14, jersey);
    row(15, 0, 15, jersey);
    row(13, 2, 13, jersey);
    set(1, 13, jersey); set(14, 13, jersey);
    set(2, 12, jersey); set(3, 12, jersey); set(12, 12, jersey); set(13, 12, jersey);
    // side shading on the jersey for a bit of form
    for (let r = 13; r <= 15; r++) { set(1, r, jerseyShade); set(14, r, jerseyShade); }
    // neck
    set(7, 11, skinShadow); set(8, 11, skinShadow);
    set(7, 12, skinDark); set(8, 12, skinDark);
    // collar styles
    if (collar === 0) { row(12, 6, 9, collarCol); } // crew
    else if (collar === 1) { set(6, 12, collarCol); set(9, 12, collarCol); set(7, 13, jerseyShade); set(8, 13, jerseyShade); } // v-neck
    else { row(14, 1, 14, collarCol); } // stripe

    // --- face ---
    const faceRows: Array<[number, number, number]> = [
        [3, 6, 9], [4, 5, 10], [5, 4, 11], [6, 4, 11], [7, 4, 11],
        [8, 4, 11], [9, 4, 11], [10, 5, 10], [11, 6, 9]
    ];
    faceRows.forEach(([r, c0, c1]) => row(r, c0, c1, skin));
    // gentle shadow down the right side + under the chin for form
    for (let r = 5; r <= 9; r++) set(11, r, skinShadow);
    set(10, 10, skinShadow); set(9, 11, skinShadow);
    // ears
    set(3, 7, skin); set(12, 7, skin);
    set(3, 8, skinShadow); set(12, 8, skinShadow);

    // --- hair ---
    const cap = () => { row(2, 6, 9, hair); row(3, 5, 10, hair); row(4, 4, 11, hair); };
    if (!bald) {
        if (style === 0) { // short neat
            cap(); set(4, 5, hair); set(11, 5, hair);
        } else if (style === 1) { // buzz / low fade
            row(3, 5, 10, hair); row(4, 4, 11, hair);
        } else if (style === 2) { // flat top
            row(1, 5, 10, hair); row(2, 5, 10, hair); cap();
        } else if (style === 3) { // side part
            cap(); set(4, 5, hair); set(4, 6, hairHi); // parting highlight
            set(4, 5, hair); set(4, 6, hair); set(5, 5, hairHi);
            set(4, 5, hair); set(4, 6, hair); set(4, 7, hair);
            set(4, 6, hairHi);
        } else if (style === 4) { // spiky
            set(5, 0, hair); set(7, 0, hair); set(9, 0, hair); set(11, 0, hair);
            row(1, 5, 10, hair); row(2, 5, 10, hair); cap();
        } else if (style === 5) { // curly / afro (wide, covers ears)
            row(0, 6, 9, hair); row(1, 4, 11, hair); row(2, 3, 12, hair);
            row(3, 3, 12, hair); row(4, 3, 12, hair);
            set(3, 5, hair); set(12, 5, hair); set(3, 6, hair); set(12, 6, hair);
        } else if (style === 6) { // mop / long sides
            row(2, 5, 10, hair); row(3, 4, 11, hair); row(4, 3, 12, hair);
            for (let r = 5; r <= 9; r++) { set(3, r, hair); set(12, r, hair); }
        } else { // style 8 — top knot / bun
            set(7, 0, hair); set(8, 0, hair); set(7, 1, hair); set(8, 1, hair);
            cap(); set(4, 5, hair); set(11, 5, hair); set(4, 6, hair); set(11, 6, hair);
        }
        // scattered highlight pixels for texture (deterministic)
        if (chance(rng, 0.6)) { set(6, 3, hairHi); set(9, 2, hairHi); }
    } else {
        // bald — horseshoe side hair only
        set(3, 6, hair); set(12, 6, hair);
        set(3, 7, hair); set(12, 7, hair);
        set(4, 5, hair); set(11, 5, hair);
    }

    // optional headband over the hairline
    if (hasHeadband && !bald) { row(4, 4, 11, band); }

    // --- eyebrows ---
    const browRow = browStyle === 1 ? 5 : 6; // raised vs normal
    set(5, browRow, brow); set(6, browRow, brow);
    set(9, browRow, brow); set(10, browRow, brow);
    if (browStyle === 2) { set(6, browRow + 1, brow); set(9, browRow + 1, brow); } // angled

    // --- eyes ---
    // spacing: narrow -> inset, wide -> toward edges
    const lx = eyeWide ? 4 : 5;
    const rx = eyeWide ? 10 : 9;
    const eyeW = eyeNarrow ? 1 : 2;
    for (let i = 0; i < eyeW; i++) { set(lx + i, 7, eyeWhite); set(rx - i, 7, eyeWhite); }
    // pupils look slightly inward
    set(eyeNarrow ? lx : lx + 1, 7, pupil);
    set(eyeNarrow ? rx : rx - 1, 7, pupil);

    // --- nose ---
    if (noseStyle === 0) { set(8, 8, skinShadow); set(8, 9, skinDark); }
    else if (noseStyle === 1) { set(7, 8, skinShadow); set(7, 9, skinDark); }
    else { set(8, 9, skinDark); }

    // --- mouth ---
    if (mouthStyle === 0) { row(10, 7, 8, mouthCol); } // neutral
    else if (mouthStyle === 1) { row(10, 6, 9, mouthCol); set(6, 9, mouthCol); set(9, 9, mouthCol); } // smile
    else { set(7, 10, mouthCol); set(8, 10, mouthCol); set(7, 11, shade(skin, -30)); } // small

    if (hasFreckles) { set(5, 9, skinShadow); set(10, 9, skinShadow); }

    // --- facial hair (adults only) ---
    if (facial === 1) { // stubble
        row(10, 5, 10, skinShadow); row(11, 6, 9, skinShadow);
        set(4, 9, skinShadow); set(11, 9, skinShadow);
    } else if (facial === 2) { // moustache
        row(9, 6, 9, hair);
    } else if (facial === 3) { // full beard
        set(4, 8, hair); set(11, 8, hair);
        set(4, 9, hair); set(11, 9, hair);
        row(10, 5, 10, hair); row(11, 6, 9, hair);
        row(9, 6, 9, hair);
    } else if (facial === 4) { // goatee
        row(9, 6, 9, hair); set(7, 10, hair); set(8, 10, hair);
        set(7, 11, hair); set(8, 11, hair);
    }

    return { grid, base: bgTop };
};

export interface FaceProps {
    seed?: string | number;
    size?: number;
    age?: number;
    title?: string;
    style?: React.CSSProperties;
    className?: string;
}

const Face = ({ seed, size = 40, age, title, style, className }: FaceProps) => {
    const { grid, base } = useMemo(() => buildGrid(seed, age), [seed, age]);

    const rects: React.ReactNode[] = [];
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const color = grid[r][c];
            if (color === base) continue; // background handled by the base rect
            rects.push(<rect key={`${c}-${r}`} x={c} y={r} width="1" height="1" fill={color} />);
        }
    }

    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 16 16"
            className={className}
            style={{
                display: 'block',
                flexShrink: 0,
                borderRadius: '22%',
                border: '1px solid rgba(255,255,255,0.12)',
                imageRendering: 'pixelated',
                ...style
            }}
            shapeRendering="crispEdges"
            role="img"
            aria-label={title || 'portrait'}
        >
            {title && <title>{title}</title>}
            <rect x="0" y="0" width="16" height="16" fill={base} />
            {rects}
        </svg>
    );
};

export default React.memo(Face);
