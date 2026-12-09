import React, { useId, useMemo } from 'react';

// Deterministic illustrated portrait for any person in the game (players and
// staff). Everything is derived from a stable seed (the person's id/name), so a
// face never changes between sessions and nothing is stored in the save.
//
// Drawn as smooth vector shapes on a 100x100 canvas: a head with its own jaw,
// cheek and chin proportions, ears, eyes with irises, brows, nose and mouth,
// one of eleven hairstyles, facial hair for adults, and a football shirt in a
// club's colours. Age shapes the face: under-17s are rounder with no beard,
// veterans can grey and recede.

// --- deterministic RNG ---------------------------------------------------
const hashSeed = (seed) => {
    const str = String(seed ?? '');
    let h = 2166136261 >>> 0; // FNV-1a
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
};

// mulberry32, seeded from the hash, for independent rolls.
const makeRng = (seed) => {
    let a = hashSeed(seed);
    return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
};

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
const between = (rng, lo, hi) => lo + rng() * (hi - lo);

const mix = (a, b, t) => {
    const pa = parseInt(a.slice(1), 16);
    const pb = parseInt(b.slice(1), 16);
    const ch = (s) => [(s >> 16) & 255, (s >> 8) & 255, s & 255];
    const [r1, g1, b1] = ch(pa);
    const [r2, g2, b2] = ch(pb);
    const c = (x, y) => Math.round(x + (y - x) * t);
    return `#${((1 << 24) | (c(r1, r2) << 16) | (c(g1, g2) << 8) | c(b1, b2)).toString(16).slice(1)}`;
};
const darken = (hex, t) => mix(hex, '#000000', t);
const lighten = (hex, t) => mix(hex, '#ffffff', t);

// --- palettes ------------------------------------------------------------
// Skin tones from light to deep; hair and eye colours are drawn to match.
const SKIN = ['#f6d9c6', '#efc4a4', '#e2ae88', '#cf946b', '#b47650', '#93593a', '#714329', '#53301e'];
const HAIR_LIGHT_SKIN = ['#1c1410', '#2f2119', '#4a3222', '#6b4529', '#8c5a32', '#b48450', '#d6b072', '#e8cd94', '#9c4a2c', '#2a2a2a'];
const HAIR_MID_SKIN = ['#140f0c', '#1f1611', '#2e2018', '#3f2b1d', '#56391f', '#1a1a1a'];
const HAIR_DEEP_SKIN = ['#0f0b09', '#16100c', '#1d1510', '#231a13'];
const EYES_LIGHT = ['#5b3a22', '#6e4a2b', '#3f6c8f', '#5a7f9c', '#5f7b4a', '#7b6a3c'];
const EYES_DARK = ['#2e1c12', '#3a2416', '#4a2f1c'];
// Football kits: [shirt, trim].
const KITS = [
    ['#c8102e', '#ffffff'], ['#0b1f4b', '#ffffff'], ['#87ceeb', '#0b1f4b'], ['#f4f4f4', '#0b1f4b'],
    ['#00843d', '#ffffff'], ['#151515', '#e8c547'], ['#ffd100', '#151515'], ['#7a263a', '#87ceeb'],
    ['#1e4fd8', '#ffffff'], ['#e35205', '#151515'], ['#5b2a86', '#f4f4f4'], ['#2b2f36', '#c8102e']
];
const BACKDROPS = [['#26303f', '#161b24'], ['#2c2a33', '#18171d'], ['#233430', '#141c1a'], ['#33291f', '#1b1611'], ['#2a2f3a', '#15181f']];

const HAIRSTYLES = ['buzz', 'crop', 'sidePart', 'quiff', 'curls', 'afro', 'mop', 'locs', 'cornrows', 'bun', 'shaved'];

function rollFace(seed, age) {
    const rng = makeRng(seed);
    const youth = typeof age === 'number' && age < 17;
    const veteran = typeof age === 'number' && age >= 33;
    const skinIndex = Math.floor(rng() * SKIN.length);
    const skin = SKIN[skinIndex];
    const deep = skinIndex >= 5;
    let hair = pick(rng, skinIndex <= 2 ? HAIR_LIGHT_SKIN : skinIndex <= 4 ? HAIR_MID_SKIN : HAIR_DEEP_SKIN);
    const greying = veteran && rng() < 0.45 ? between(rng, 0.25, 0.7) : 0;
    if (greying) hair = mix(hair, '#b9b9b9', greying);

    let style = pick(rng, HAIRSTYLES);
    if (!deep && (style === 'afro' || style === 'cornrows' || style === 'locs') && rng() < 0.7) style = pick(rng, ['crop', 'sidePart', 'quiff', 'mop']);
    const receding = veteran && rng() < 0.4 && style !== 'afro' && style !== 'locs';

    const facialRoll = rng();
    const facial = youth ? 'none'
        : facialRoll < 0.16 ? 'stubble'
            : facialRoll < 0.26 ? 'beard'
                : facialRoll < 0.33 ? 'goatee'
                    : facialRoll < 0.38 ? 'moustache'
                        : 'none';

    return {
        skin,
        hair,
        eye: pick(rng, deep || skinIndex >= 4 ? EYES_DARK : EYES_LIGHT),
        kit: pick(rng, KITS),
        backdrop: pick(rng, BACKDROPS),
        style,
        receding,
        facial,
        youth,
        veteran,
        // Proportions
        headW: youth ? between(rng, 16.5, 18) : between(rng, 16.5, 19.5),
        jawW: youth ? between(rng, 11, 12.5) : between(rng, 11, 15),
        chinW: between(rng, 3.5, 6.5),
        chinY: youth ? between(rng, 64, 66) : between(rng, 65.5, 69.5),
        topY: youth ? between(rng, 22, 24) : between(rng, 20.5, 23.5),
        eyeGap: between(rng, 6.8, 8.2),
        eyeSize: youth ? between(rng, 1.15, 1.3) : between(rng, 0.95, 1.15),
        browTilt: between(rng, -1.2, 1.4),
        browThick: between(rng, 1.3, 2.2),
        noseW: between(rng, 2.2, 3.8),
        noseLen: between(rng, 5.5, 8),
        mouthW: between(rng, 4, 6),
        smile: between(rng, -0.4, 1.6),
        lipFull: deep ? between(rng, 0.8, 1.4) : between(rng, 0.2, 0.8),
        collar: rng() < 0.5 ? 'crew' : 'vee',
        stripe: rng() < 0.3
    };
}

/** The head outline: temples, cheekbones, jaw corner and chin, mirrored. */
function headPath(f) {
    const cx = 50;
    const { headW: hw, jawW: jw, chinW: cw, chinY: chin, topY: top } = f;
    const r = (x) => (cx + x).toFixed(2);
    const l = (x) => (cx - x).toFixed(2);
    return [
        `M${cx},${top}`,
        `C${r(hw * 0.8)},${top} ${r(hw)},${top + 9} ${r(hw)},${top + 19}`,
        `C${r(hw)},${top + 27} ${r(jw + 2.5)},${chin - 10} ${r(jw)},${chin - 6}`,
        `C${r(jw * 0.7)},${chin - 1.5} ${r(cw + 1.5)},${chin} ${cx},${chin}`,
        `C${l(cw + 1.5)},${chin} ${l(jw * 0.7)},${chin - 1.5} ${l(jw)},${chin - 6}`,
        `C${l(jw + 2.5)},${chin - 10} ${l(hw)},${top + 27} ${l(hw)},${top + 19}`,
        `C${l(hw)},${top + 9} ${l(hw * 0.8)},${top} ${cx},${top} Z`
    ].join(' ');
}

/** Hair cap over the skull down to a hairline at `line` (lower = more forehead covered). */
function capPath(f, line, lift = 1.5, sideDrop = 6) {
    const cx = 50;
    const hw = f.headW + 0.8;
    const top = f.topY - lift;
    return [
        `M${cx - hw},${line + sideDrop}`,
        `C${cx - hw - 0.6},${top + 6} ${cx - hw * 0.6},${top} ${cx},${top}`,
        `C${cx + hw * 0.6},${top} ${cx + hw + 0.6},${top + 6} ${cx + hw},${line + sideDrop}`,
        `C${cx + hw - 3},${line + 1} ${cx + 6},${line - 1} ${cx},${line}`,
        `C${cx - 6},${line - 1} ${cx - hw + 3},${line + 1} ${cx - hw},${line + sideDrop} Z`
    ].join(' ');
}

function Hair({ f, layer }) {
    const { hair, style, receding } = f;
    const hairline = f.topY + (receding ? 9 : 6.5);
    const hi = lighten(hair, 0.18);
    const back = layer === 'back';

    switch (style) {
        case 'afro': {
            if (!back) return <path d={capPath(f, hairline - 0.5, 2.5, 4)} fill={hair} />;
            const blobs = [];
            for (let i = 0; i < 13; i++) {
                const a = Math.PI * (0.95 + (i / 12) * 1.1);
                blobs.push(<circle key={i} cx={50 + Math.cos(a) * (f.headW + 2)} cy={f.topY + 15 + Math.sin(a) * 15} r={7.5} fill={hair} />);
            }
            return <g>{blobs}<ellipse cx={50} cy={f.topY + 9} rx={f.headW + 5} ry={14} fill={hair} /></g>;
        }
        case 'curls': {
            if (back) return null;
            const curls = [];
            for (let i = 0; i < 9; i++) {
                const x = 50 - f.headW + 2 + (i * (f.headW * 2 - 4)) / 8;
                curls.push(<circle key={i} cx={x} cy={hairline - 1 + (i % 2) * 1.2} r={3.6} fill={hair} />);
            }
            return (
                <g>
                    <path d={capPath(f, hairline - 1, 4, 5)} fill={hair} />
                    {curls}
                    <circle cx={44} cy={f.topY + 1} r={2} fill={hi} opacity={0.35} />
                    <circle cx={55} cy={f.topY + 3} r={1.6} fill={hi} opacity={0.3} />
                </g>
            );
        }
        case 'mop': {
            if (back) return <path d={`M${50 - f.headW - 2},${f.topY + 12} C${50 - f.headW - 3},${f.topY + 34} ${50 - f.headW},${f.topY + 38} ${50 - f.headW + 2},${f.topY + 38} L${50 + f.headW - 2},${f.topY + 38} C${50 + f.headW},${f.topY + 38} ${50 + f.headW + 3},${f.topY + 34} ${50 + f.headW + 2},${f.topY + 12} Z`} fill={darken(hair, 0.15)} />;
            return (
                <g>
                    <path d={capPath(f, hairline + 3, 3, 9)} fill={hair} />
                    <path d={`M${50 - f.headW + 2},${hairline + 5} Q${44},${hairline + 9} ${40},${hairline + 4} Q${48},${hairline + 7} ${54},${hairline + 2} Q${60},${hairline + 6} ${50 + f.headW - 1},${hairline + 3}`} fill={hair} />
                </g>
            );
        }
        case 'locs': {
            if (back) {
                const strands = [];
                for (let i = 0; i < 10; i++) {
                    const x = 50 - f.headW - 1 + (i * (f.headW * 2 + 2)) / 9;
                    strands.push(<path key={i} d={`M${x},${f.topY + 8} Q${x + (i < 5 ? -2 : 2)},${f.topY + 30} ${x + (i < 5 ? -1 : 1)},${f.topY + 44}`} stroke={hair} strokeWidth={3.4} strokeLinecap="round" fill="none" />);
                }
                return <g>{strands}</g>;
            }
            return (
                <g>
                    <path d={capPath(f, hairline, 2.5, 6)} fill={hair} />
                    {[-8, -3, 2, 7].map(x => <path key={x} d={`M${50 + x},${f.topY} L${50 + x * 1.15},${hairline}`} stroke={hi} strokeWidth={0.8} opacity={0.35} />)}
                </g>
            );
        }
        case 'cornrows': {
            if (back) return null;
            return (
                <g>
                    <path d={capPath(f, hairline, 1, 5)} fill={hair} />
                    {[-10, -5, 0, 5, 10].map(x => <path key={x} d={`M${50 + x * 0.8},${hairline} Q${50 + x},${f.topY + 2} ${50 + x * 0.6},${f.topY - 0.5}`} stroke={lighten(hair, 0.22)} strokeWidth={0.9} fill="none" opacity={0.7} />)}
                </g>
            );
        }
        case 'bun':
            return back
                ? <circle cx={50} cy={f.topY - 3} r={5.2} fill={hair} />
                : <path d={capPath(f, hairline, 1.5, 6)} fill={hair} />;
        case 'quiff':
            if (back) return null;
            return (
                <g>
                    <path d={capPath(f, hairline, 2, 5)} fill={hair} />
                    <path d={`M${50 - 9},${hairline} C${50 - 10},${f.topY - 7} ${50 + 8},${f.topY - 8} ${50 + 11},${f.topY + 1} C${50 + 8},${f.topY - 2} ${50 - 2},${f.topY - 1} ${50 - 3},${hairline} Z`} fill={hair} />
                    <path d={`M${50 - 5},${f.topY - 3} C${50},${f.topY - 6} ${50 + 6},${f.topY - 5} ${50 + 9},${f.topY}`} stroke={hi} strokeWidth={1} fill="none" opacity={0.45} />
                </g>
            );
        case 'sidePart':
            if (back) return null;
            return (
                <g>
                    <path d={capPath(f, hairline, 2.6, 6)} fill={hair} />
                    <path d={`M${50 - 6},${f.topY - 1.5} C${50 - 2},${hairline - 3} ${50 + 8},${hairline - 2} ${50 + f.headW},${hairline + 3}`} stroke={hi} strokeWidth={1} fill="none" opacity={0.4} />
                    <path d={`M${50 - 6},${f.topY - 1} L${50 - 7},${hairline - 1}`} stroke={darken(hair, 0.4)} strokeWidth={0.7} opacity={0.7} />
                </g>
            );
        case 'crop':
            if (back) return null;
            return (
                <g>
                    <path d={capPath(f, hairline + 0.5, 1.8, 5)} fill={hair} />
                    <path d={`M${50 - 8},${hairline + 1} L${50 - 6},${hairline + 2.6} L${50 - 3},${hairline + 1.2} L${50},${hairline + 2.8} L${50 + 3},${hairline + 1.2} L${50 + 6},${hairline + 2.4} L${50 + 8},${hairline + 1}`} fill={hair} />
                </g>
            );
        case 'shaved':
            return back ? null : <path d={capPath(f, hairline, 0.4, 5)} fill={hair} opacity={0.32} />;
        case 'buzz':
        default:
            return back ? null : <path d={capPath(f, hairline, 0.8, 5)} fill={hair} opacity={0.85} />;
    }
}

function FacialHair({ f }) {
    const { facial, hair, jawW: jw, chinY: chin, chinW: cw } = f;
    if (facial === 'none') return null;
    const cx = 50;
    const mouthY = chin - 10;
    if (facial === 'stubble') {
        return (
            <path
                d={`M${cx - jw - 1},${chin - 13} C${cx - jw},${chin - 3} ${cx - cw},${chin + 0.3} ${cx},${chin + 0.3} C${cx + cw},${chin + 0.3} ${cx + jw},${chin - 3} ${cx + jw + 1},${chin - 13} C${cx + 6},${mouthY + 4} ${cx - 6},${mouthY + 4} ${cx - jw - 1},${chin - 13} Z`}
                fill={hair}
                opacity={0.28}
            />
        );
    }
    if (facial === 'beard') {
        return (
            <g>
                <path
                    d={`M${cx - jw - 2.5},${chin - 16} C${cx - jw - 1},${chin - 1} ${cx - cw - 2},${chin + 3} ${cx},${chin + 3.5} C${cx + cw + 2},${chin + 3} ${cx + jw + 1},${chin - 1} ${cx + jw + 2.5},${chin - 16} C${cx + 8},${mouthY - 1} ${cx + 4},${mouthY - 3.5} ${cx},${mouthY - 3} C${cx - 4},${mouthY - 3.5} ${cx - 8},${mouthY - 1} ${cx - jw - 2.5},${chin - 16} Z`}
                    fill={hair}
                />
                <ellipse cx={cx} cy={mouthY + 0.6} rx={f.mouthW + 0.6} ry={1.9} fill={darken(f.skin, 0.25)} />
            </g>
        );
    }
    if (facial === 'goatee') {
        return (
            <g fill={hair}>
                <path d={`M${cx - 5.5},${mouthY - 1.6} C${cx - 2},${mouthY - 3.6} ${cx + 2},${mouthY - 3.6} ${cx + 5.5},${mouthY - 1.6} C${cx + 2},${mouthY - 2.2} ${cx - 2},${mouthY - 2.2} ${cx - 5.5},${mouthY - 1.6} Z`} />
                <path d={`M${cx - 4},${mouthY + 2.5} C${cx - 4},${chin + 1.5} ${cx + 4},${chin + 1.5} ${cx + 4},${mouthY + 2.5} Z`} />
            </g>
        );
    }
    return <path d={`M${cx - f.mouthW - 0.5},${mouthY - 0.5} C${cx - 3},${mouthY - 4} ${cx + 3},${mouthY - 4} ${cx + f.mouthW + 0.5},${mouthY - 0.5} C${cx + 2},${mouthY - 2} ${cx - 2},${mouthY - 2} ${cx - f.mouthW - 0.5},${mouthY - 0.5} Z`} fill={hair} />;
}

/** @param {{ seed: unknown, size?: number, age?: number, title?: string, style?: React.CSSProperties, className?: string }} props */
const Face = ({ seed, size = 40, age, title, style, className }) => {
    const f = useMemo(() => rollFace(seed, age), [seed, age]);
    const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
    const cx = 50;
    const skinShade = darken(f.skin, 0.22);
    const skinLine = darken(f.skin, 0.45);
    const lip = mix(f.skin, '#8c3b3b', 0.35);
    const [shirt, trim] = f.kit;
    const shirtShade = darken(shirt, 0.25);
    const head = headPath(f);
    const eyeY = f.topY + 21.5;
    const browY = eyeY - 4.6;
    const noseTop = eyeY + 1;
    const mouthY = f.chinY - 10;
    const earY = eyeY + 2;
    const shoulderY = f.youth ? 80 : 78;

    const eye = (side) => {
        const ex = cx + side * f.eyeGap;
        const w = 3.1 * f.eyeSize;
        const h = 1.75 * f.eyeSize;
        return (
            <g key={side}>
                <path d={`M${ex - w},${eyeY} Q${ex},${eyeY - h * 1.5} ${ex + w},${eyeY} Q${ex},${eyeY + h * 1.2} ${ex - w},${eyeY} Z`} fill="#f3efe9" />
                <circle cx={ex + side * -0.2} cy={eyeY - 0.1} r={1.45 * f.eyeSize} fill={f.eye} />
                <circle cx={ex + side * -0.2} cy={eyeY - 0.1} r={0.7 * f.eyeSize} fill="#120d0b" />
                <circle cx={ex + side * -0.2 + 0.5} cy={eyeY - 0.7} r={0.35} fill="#ffffff" opacity={0.8} />
                <path d={`M${ex - w - 0.3},${eyeY + 0.1} Q${ex},${eyeY - h * 1.65} ${ex + w + 0.3},${eyeY + 0.1}`} stroke={skinLine} strokeWidth={0.9} fill="none" strokeLinecap="round" />
                {f.veteran && <path d={`M${ex + side * (w + 1)},${eyeY + 0.2} l${side * 1.6},${-0.8} M${ex + side * (w + 1)},${eyeY + 1.2} l${side * 1.6},${0.5}`} stroke={skinShade} strokeWidth={0.5} opacity={0.8} />}
            </g>
        );
    };
    const brow = (side) => {
        const bx = cx + side * f.eyeGap;
        const inner = bx - side * 3.6;
        const outer = bx + side * 3.8;
        return (
            <path
                key={`b${side}`}
                d={`M${inner},${browY + f.browTilt * 0.5} Q${bx},${browY - 1.4} ${outer},${browY + 0.6 - f.browTilt * 0.3}`}
                stroke={darken(f.hair, 0.1)}
                strokeWidth={f.browThick}
                strokeLinecap="round"
                fill="none"
            />
        );
    };

    return (
        <svg
            width={size}
            height={size}
            viewBox="14 11 72 72"
            className={className}
            style={{ display: 'block', flexShrink: 0, borderRadius: '22%', border: '1px solid rgba(255,255,255,0.12)', ...style }}
            role="img"
            aria-label={title || 'portrait'}
        >
            {title && <title>{title}</title>}
            <defs>
                <linearGradient id={`bg${uid}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor={f.backdrop[0]} />
                    <stop offset="1" stopColor={f.backdrop[1]} />
                </linearGradient>
                <linearGradient id={`shade${uid}`} x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0" stopColor="#ffffff" stopOpacity="0.10" />
                    <stop offset="0.55" stopColor="#ffffff" stopOpacity="0" />
                    <stop offset="1" stopColor="#000000" stopOpacity="0.20" />
                </linearGradient>
                <clipPath id={`head${uid}`}><path d={head} /></clipPath>
            </defs>
            <rect width="100" height="100" fill={`url(#bg${uid})`} />

            {/* shirt */}
            <path d={`M4,100 C6,${shoulderY + 6} 18,${shoulderY - 1} 35,${shoulderY - 4} L65,${shoulderY - 4} C82,${shoulderY - 1} 94,${shoulderY + 6} 96,100 Z`} fill={shirt} />
            <path d={`M4,100 C6,${shoulderY + 6} 12,${shoulderY + 2} 20,${shoulderY}  L22,100 Z`} fill={shirtShade} opacity={0.5} />
            <path d={`M78,${shoulderY} C88,${shoulderY + 2} 94,${shoulderY + 6} 96,100 L80,100 Z`} fill={shirtShade} opacity={0.6} />
            {f.stripe && <path d={`M46,${shoulderY - 4} L54,${shoulderY - 4} L54,100 L46,100 Z`} fill={trim} opacity={0.9} />}

            {/* hair behind the head */}
            <Hair f={f} layer="back" />

            {/* neck */}
            <path d={`M${cx - 8},${f.chinY - 6} L${cx - 8.5},${shoulderY - 2} C${cx - 4},${shoulderY + 2} ${cx + 4},${shoulderY + 2} ${cx + 8.5},${shoulderY - 2} L${cx + 8},${f.chinY - 6} Z`} fill={f.skin} />
            <path d={`M${cx - 8},${f.chinY - 3} C${cx - 4},${f.chinY + 3} ${cx + 4},${f.chinY + 3} ${cx + 8},${f.chinY - 3} L${cx + 8},${f.chinY + 2} C${cx + 4},${f.chinY + 6} ${cx - 4},${f.chinY + 6} ${cx - 8},${f.chinY + 2} Z`} fill={skinShade} opacity={0.6} />

            {/* collar */}
            {f.collar === 'crew'
                ? <path d={`M${cx - 10},${shoulderY - 3.5} C${cx - 5},${shoulderY + 3} ${cx + 5},${shoulderY + 3} ${cx + 10},${shoulderY - 3.5}`} stroke={trim} strokeWidth={2.6} fill="none" strokeLinecap="round" />
                : <path d={`M${cx - 10},${shoulderY - 3.5} L${cx},${shoulderY + 7} L${cx + 10},${shoulderY - 3.5}`} stroke={trim} strokeWidth={2.4} fill="none" strokeLinejoin="round" strokeLinecap="round" />}

            {/* ears */}
            {[-1, 1].map(side => (
                <g key={`ear${side}`}>
                    <ellipse cx={cx + side * (f.headW + 0.4)} cy={earY} rx={3} ry={4.8} fill={f.skin} />
                    <ellipse cx={cx + side * (f.headW + 0.6)} cy={earY} rx={1.4} ry={2.8} fill={skinShade} opacity={0.6} />
                </g>
            ))}

            {/* head with soft side light */}
            <path d={head} fill={f.skin} />
            <rect x="20" y="10" width="60" height="70" fill={`url(#shade${uid})`} clipPath={`url(#head${uid})`} />
            {f.youth && [-1, 1].map(side => <ellipse key={`cheek${side}`} cx={cx + side * 10} cy={eyeY + 9} rx={3.2} ry={2} fill="#e06a5a" opacity={0.12} />)}
            {f.veteran && <path d={`M${cx - 7},${f.topY + 8} q7,-1.5 14,0 M${cx - 5},${f.topY + 10.5} q5,-1 10,0`} stroke={skinShade} strokeWidth={0.6} fill="none" opacity={0.7} />}

            <FacialHair f={f} />

            {/* features */}
            {[-1, 1].map(eye)}
            {[-1, 1].map(brow)}
            <path
                d={`M${cx - 0.6},${noseTop} C${cx - 1},${noseTop + f.noseLen * 0.6} ${cx - f.noseW},${noseTop + f.noseLen - 0.5} ${cx - f.noseW * 0.6},${noseTop + f.noseLen + 0.6} Q${cx},${noseTop + f.noseLen + 1.6} ${cx + f.noseW * 0.6},${noseTop + f.noseLen + 0.6}`}
                stroke={skinLine}
                strokeWidth={0.9}
                fill="none"
                strokeLinecap="round"
                opacity={0.75}
            />
            <path d={`M${cx - f.mouthW},${mouthY} Q${cx},${mouthY + f.smile + 1} ${cx + f.mouthW},${mouthY} Q${cx},${mouthY + f.smile + 1.4 + f.lipFull * 1.6} ${cx - f.mouthW},${mouthY} Z`} fill={lip} />
            <path d={`M${cx - f.mouthW},${mouthY} Q${cx},${mouthY + f.smile + 1} ${cx + f.mouthW},${mouthY}`} stroke={darken(lip, 0.45)} strokeWidth={0.8} fill="none" strokeLinecap="round" />

            {/* hair over the head */}
            <Hair f={f} layer="front" />
        </svg>
    );
};

export default React.memo(Face);
