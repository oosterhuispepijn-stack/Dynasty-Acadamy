// Makes every generated `src/port/pinned.rs` read the browser clock on wasm32, where
// `SystemTime::now` panics (ADR-023). `record` rewrites pinned.rs, so record-unit.sh runs this.
//   node rust/tools/patch-pinned.mjs
import fs from 'node:fs';
import path from 'node:path';

const root = path.dirname(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')));
let patched = 0;
for (const dir of fs.readdirSync(root)) {
    const file = path.join(root, dir, 'src', 'port', 'pinned.rs');
    if (!fs.existsSync(file)) continue;
    let s = fs.readFileSync(file, 'utf8');
    if (s.includes('js_sys::Date::now')) continue;
    s = s.replace(
        'use std::time::{SystemTime, UNIX_EPOCH};',
        '#[cfg(not(target_arch = "wasm32"))]\nuse std::time::{SystemTime, UNIX_EPOCH};'
    ).replace(
        /fn real_ms\(\) -> f64 \{\n([\s\S]*?)\n\}/,
        (_, body) => 'fn real_ms() -> f64 {\n    #[cfg(target_arch = "wasm32")]\n    return js_sys::Date::now();\n' +
            '    #[cfg(not(target_arch = "wasm32"))]\n' + body + '\n}'
    );
    fs.writeFileSync(file, s);
    patched++;
}
console.log(`patched ${patched} pinned.rs`);
