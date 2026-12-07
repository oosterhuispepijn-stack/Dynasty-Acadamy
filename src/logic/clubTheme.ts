// Derives a subtle club-coloured theme from the crest colours: the accent
// (`--spot*`) becomes the club colour, and the dark grounds get a faint wash
// of it. Colours are adjusted so text on the accent and the accent on the dark
// ground both stay readable, whatever the club picked (white, black, navy...).

import { normalizeIdentity } from './clubCreation';

type RGB = [number, number, number];

const GROUND: RGB = [10, 10, 10]; // --ink-850 of the active "match night" theme

export function hexToRgb(hex: string): RGB {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const toHex = ([r, g, b]: RGB) => `#${[r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;

function luminance([r, g, b]: RGB): number {
    const lin = (v: number) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrast(a: RGB, b: RGB): number {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
}

function rgbToHsl([r, g, b]: RGB): [number, number, number] {
    const [rn, gn, bn] = [r / 255, g / 255, b / 255];
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    const l = (max + min) / 2;
    if (max === min) return [0, 0, l];
    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    const h = max === rn ? (gn - bn) / d + (gn < bn ? 6 : 0) : max === gn ? (bn - rn) / d + 2 : (rn - gn) / d + 4;
    return [h / 6, s, l];
}

function hslToRgb([h, s, l]: [number, number, number]): RGB {
    if (s === 0) return [l * 255, l * 255, l * 255];
    const hue = (p: number, q: number, t: number) => {
        let x = t;
        if (x < 0) x += 1;
        if (x > 1) x -= 1;
        if (x < 1 / 6) return p + (q - p) * 6 * x;
        if (x < 1 / 2) return q;
        if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
        return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    return [hue(p, q, h + 1 / 3) * 255, hue(p, q, h) * 255, hue(p, q, h - 1 / 3) * 255];
}

const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rgba = ([r, g, b]: RGB, alpha: number) => `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${alpha})`;

/** The more colourful of the two club colours (white/black/grey lose to a real colour). */
export function accentSource(primary: string, secondary: string): RGB {
    const p = hexToRgb(primary);
    const s = hexToRgb(secondary);
    const sat = (c: RGB) => {
        const [, sv, l] = rgbToHsl(c);
        return sv * (1 - Math.abs(2 * l - 1)); // chroma: grey, white and black score ~0
    };
    return sat(s) > sat(p) + 0.15 ? s : p;
}

/** Lightens a colour (keeping its hue) until it reads on the dark ground. */
export function readableAccent(color: RGB, minContrast = 6): RGB {
    let [h, s, l] = rgbToHsl(color);
    s = Math.min(s, 0.85);
    let rgb = hslToRgb([h, s, l]);
    for (let i = 0; i < 40 && contrast(rgb, GROUND) < minContrast; i += 1) {
        l = Math.min(0.92, l + 0.02);
        rgb = hslToRgb([h, s, l]);
    }
    return rgb;
}

export type ThemeVars = Record<string, string>;

/** CSS custom properties for a club. Spread onto an element's style. */
export function clubThemeVars(rawIdentity: unknown): ThemeVars {
    const identity = normalizeIdentity(rawIdentity);
    const source = accentSource(identity.colors.primary, identity.colors.secondary);
    const accent = readableAccent(source);
    const bright = readableAccent(source, 8.5);
    const base = hexToRgb(identity.colors.primary);
    // Washes use the club's own colour, not the lightened accent, so a navy club gets a navy night.
    const wash = luminance(base) < 0.02 ? source : base;
    return {
        '--spot': toHex(accent),
        '--spot-bright': toHex(bright),
        '--spot-wash': rgba(accent, 0.12),
        '--spot-edge': rgba(accent, 0.42),
        '--club-primary': identity.colors.primary,
        '--club-secondary': identity.colors.secondary,
        '--club-glow': rgba(wash, 0.16),
        '--ink-800': toHex(mix([13, 13, 13], wash, 0.045)),
        '--ink-750': toHex(mix([23, 23, 23], wash, 0.035))
    };
}

/** Applies (or with `null` removes) the club theme on the document root. */
export function applyClubTheme(rawIdentity: unknown | null, root: HTMLElement = document.documentElement): void {
    const keys = Object.keys(clubThemeVars({}));
    if (!rawIdentity) {
        keys.forEach(k => root.style.removeProperty(k));
        root.classList.remove('club-themed');
        return;
    }
    Object.entries(clubThemeVars(rawIdentity)).forEach(([k, v]) => root.style.setProperty(k, v));
    root.classList.add('club-themed');
}
