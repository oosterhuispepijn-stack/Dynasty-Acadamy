// Registers ported component modules: adds `mod x; pub use x::{A, B};` to components/mod.rs and
// drops those components from stubs.rs.
//   node rust/ui/tools/register.mjs module:Component[,Component] ...
import fs from 'node:fs';
import path from 'node:path';

const dir = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..', 'src', 'components');
const modFile = path.join(dir, 'mod.rs');
const stubFile = path.join(dir, 'stubs.rs');
let mod = fs.readFileSync(modFile, 'utf8');
let stubs = fs.readFileSync(stubFile, 'utf8');
for (const arg of process.argv.slice(2)) {
    const [name, list] = arg.split(':');
    const comps = list.split(',');
    if (!mod.includes(`mod ${name};`)) {
        mod = mod.replace('mod stubs;', `mod ${name};\nmod stubs;`);
        mod = mod.replace('pub use stubs::*;', `pub use ${name}::{${comps.join(', ')}};\npub use stubs::*;`);
    }
    for (const c of comps) {
        stubs = stubs.replace(new RegExp(`#\\[component\\]\\npub fn ${c}\\([^)]*\\) -> Element \\{[\\s\\S]*?\\n\\}\\n\\n?`), '');
    }
}
fs.writeFileSync(modFile, mod);
fs.writeFileSync(stubFile, stubs);
console.log('registered', process.argv.slice(2).join(' '));
