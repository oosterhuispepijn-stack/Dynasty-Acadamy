// Moves a port.rs from serde_json::Value to jsv::Value (ADR-019).
//   node rust/tools/to-jsv.mjs rust/<unit>-rs/src/port.rs
// Bridged functions (top-level `pub fn` with a "Port of" doc) keep serde_json at the bridge: each
// becomes a private `<name>_impl` on jsv values behind a wrapper that converts once.
import fs from 'node:fs';

const file = process.argv[2];
let s = fs.readFileSync(file, 'utf8');

// 1. Imports and JS helpers.
s = s.replace(/use serde_json::\{([^}]*)\};/g, (_, names) => `use jsv::{${names}};`)
    .replace(/use serde_json::json;/g, 'use jsv::json;')
    .replace(/use serde_json::Value;/g, 'use jsv::Value;')
    .replace(/Map<String, Value>/g, 'Map')
    .replace(/serde_json::Map/g, 'jsv::Map')
    .replace(/crate::js::as_number\b/g, 'jsv::as_num')
    .replace(/crate::js::math_round\(/g, 'jsv::round(')
    .replace(/crate::js::number_to_string\(/g, 'jsv::number_to_string(')
    .replace(/crate::js::number\(/g, 'jsv::number(')
    .replace(/crate::js::is_undefined\(/g, 'jsv::is_undefined(')
    .replace(/crate::js::undefined\(\)/g, 'jsv::undefined()')
    .replace(/crate::js::undefined\b/g, 'jsv::undefined')
    .replace(/&\*jsv::UNDEFINED/g, '&jsv::UNDEFINED');

// 2. Constructors (not patterns): Value::Object(x) / Value::Array(x) -> Value::from(x).
s = s.replace(/Value::(Object|Array)\((?!\s*(?:_|[a-z_][a-z0-9_]*)\)\)*\s*(?:=>|if\b|\||\)))/g, 'Value::from(');
s = s.replace(/Value::from\(([^;\n]*?)\.collect\(\)\)/g, 'Value::from($1.collect::<Vec<_>>())');

// 3. Bridged functions.
const lines = s.split('\n');
const out = [];
for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // The "Port of" line may start a doc comment of several lines.
    let d = i - 1;
    while (d > 0 && /^\/\/\//.test(lines[d - 1] || '') && !/^\/\/\/ Port of/.test(lines[d] || '')) d--;
    const isBridged = /^pub fn \w+/.test(line) && /^\/\/\/ Port of/.test(lines[d] || '');
    if (!isBridged) { out.push(line); continue; }
    // Gather the signature up to the opening brace.
    let sig = line, j = i;
    while (!/\{\s*$/.test(sig)) sig += '\n' + lines[++j];
    const m = sig.match(/^pub fn (\w+)\(([\s\S]*?)\)\s*->\s*([\s\S]*?)\s*\{\s*$/);
    if (!m) { out.push(line); continue; }
    const [, name, paramText, ret] = m;
    const params = paramText.split(',').map(p => p.trim()).filter(Boolean).map(p => {
        const [pname, ...rest] = p.split(':');
        const name = pname.trim();
        return { name: name.replace(/^mut /, ''), binding: name, type: rest.join(':').trim() };
    });
    const bridgeType = (t) => t === 'Value' ? 'serde_json::Value'
        : t === 'Option<Value>' ? 'Option<serde_json::Value>'
        : t === 'Vec<Value>' ? 'Vec<serde_json::Value>' : t;
    const convert = (p) => p.type === 'Value' ? `${p.name}.into()`
        : p.type === 'Option<Value>' ? `${p.name}.map(Value::from)`
        : p.type === 'Vec<Value>' ? `${p.name}.into_iter().map(Value::from).collect()` : p.name;
    const retBridge = ret.replace(/^Result<Value,/, 'Result<serde_json::Value,').replace(/^Result<Vec<Value>,/, 'Result<Vec<serde_json::Value>,');
    const mapOut = /^Result<Value,/.test(ret) ? '.map(serde_json::Value::from)'
        : /^Result<Vec<Value>,/.test(ret) ? '.map(|v| v.into_iter().map(serde_json::Value::from).collect())' : '';
    const touches = params.some(p => bridgeType(p.type) !== p.type) || mapOut;
    if (!touches) { out.push(...lines.slice(i, j + 1)); i = j; continue; }
    out.push(`pub fn ${name}(${params.map(p => `${p.name}: ${bridgeType(p.type)}`).join(', ')}) -> ${retBridge} {`);
    out.push(`    ${name}_impl(${params.map(convert).join(', ')})${mapOut}`);
    out.push('}');
    out.push('');
    out.push(`fn ${name}_impl(${params.map(p => `${p.binding}: ${p.type}`).join(', ')}) -> ${ret} {`);
    i = j;
}
s = out.join('\n');
fs.writeFileSync(file, s);
console.log(`converted ${file}`);
