// One-off sweep for the Light matchday theme (ADR-027): white-on-dark tints in the components
// become ink-on-paper tints. The pitch keeps its white chalk (it is grass in every theme).
//   node rust/ui/tools/light-rsx.mjs
import fs from 'node:fs';
import path from 'node:path';

const dir = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..', 'src', 'components');
const INK = '31, 27, 22';
let changed = 0;
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.rs'))) {
    const file = path.join(dir, f);
    let s = fs.readFileSync(file, 'utf8');
    const before = s;
    // Faint white surfaces and hairlines (alpha <= 0.15) become ink at the same alpha; the pitch
    // file keeps its chalk entirely, the live pitch keeps lines (0.55) and its turf stripes.
    if (f !== 'formation_pitch.rs') {
        s = s.replace(/rgba\(255, ?255, ?255, ?(0?\.\d+)\)/g, (m, a) => {
            const alpha = Number(a);
            if (f === 'matchday.rs' && (alpha === 0.045 || alpha >= 0.5)) return m;
            return alpha <= 0.15 ? `rgba(${INK}, ${a})` : m;
        });
    }
    s = s.replace(/rgba\(237, ?237, ?237, ?(0?\.\d+)\)/g, `rgba(${INK}, $1)`);
    s = s.replace(/rgba\(233, ?230, ?220, ?(0?\.\d+)\)/g, `rgba(${INK}, $1)`);
    if (f === 'charts.rs') {
        s = s.replace('const CHALK: &str = "#e9e6dc";', 'const CHALK: &str = "#1f1b16";');
        s = s.replace(/let shades = \[[^\]]*\];/, 'let shades = ["#1f1b16", "#4a4239", "#7b7266", "#a39b8f", "#c9c2b6", "#ddd7cc", "#ebe6dd"];');
    }
    if (f === 'matchday.rs') {
        s = s.replace('background: {kit}; color: var(--plate-ink);', 'background: {kit}; color: {kit_ink};');
        s = s.replace(/(\n(\s*)let kit = if mine \{ "var\(--spot\)" \} else \{ "#e9e6dc" \};)/, '$1\n$2let kit_ink = if mine { "#ffffff" } else { "#1f1b16" };');
    }
    if (s !== before) { fs.writeFileSync(file, s); changed++; }
}
console.log(`light sweep: ${changed} files`);
