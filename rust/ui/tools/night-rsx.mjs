// One-off sweep for the Floodlit Lime theme (ADR-028): back to a near-black ground, so the ink
// tints light-rsx.mjs wrote become white tints again, the charts get their chalk back, and your
// side wears the lime accent with ink numbers.
//   node rust/ui/tools/night-rsx.mjs
import fs from 'node:fs';
import path from 'node:path';

const dir = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..', 'src', 'components');
let changed = 0;
const swap = (s, from, to) => {
    if (!s.includes(from)) throw new Error(`night-rsx: "${from}" not found`);
    return s.replace(from, to);
};
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.rs'))) {
    const file = path.join(dir, f);
    let s = fs.readFileSync(file, 'utf8');
    const before = s;
    s = s.replace(/rgba\(31, 27, 22, (0?\.\d+)\)/g, 'rgba(255, 255, 255, $1)');
    if (f === 'charts.rs') {
        s = swap(s, 'const CHALK: &str = "#1f1b16";', 'const CHALK: &str = "#e9e6dc";');
        s = s.replace(/let shades = \[[^\]]*\];/, 'let shades = ["#ededed", "#c4c4c8", "#9b9ba1", "#76767c", "#5a5a5f", "#45454a", "#36363a"];');
    }
    if (f === 'matchday.rs') {
        s = swap(s, 'let kit = if mine { "#ffffff" } else { "#1f1b16" };', 'let kit = if mine { "var(--spot)" } else { "#0f0f0f" };');
        s = swap(s, 'let kit_ink = if mine { "var(--spot)" } else { "#ffffff" };', 'let kit_ink = if mine { "var(--plate-ink)" } else { "#ffffff" };');
        s = swap(s, 'background: var(--spot); color: #ffffff; font-weight: 600;', 'background: var(--spot); color: var(--plate-ink); font-weight: 600;');
    }
    if (f === 'formation_pitch.rs') {
        s = swap(s, '("#ffffff", "var(--spot)", "2px solid rgba(255,255,255,0.9)")', '("var(--spot)", "var(--plate-ink)", "2px solid rgba(15,15,15,0.55)")');
    }
    if (s !== before) { fs.writeFileSync(file, s); changed++; }
}
console.log(`night sweep: ${changed} files`);
