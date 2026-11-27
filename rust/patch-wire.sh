#!/usr/bin/env bash
# Re-apply after `rust-anything refresh` (ADR-013): the generated binary-wire decoder (`rDyn`)
# does not revive one-key marker objects (`{"$date": ...}`) the way the JSON path does, so a
# Rust result holding a Date reaches JS as a plain object. Usage: rust/patch-wire.sh <crate>
set -euo pipefail
node -e '
const fs=require("fs");const f=process.argv[1]+"/index.cjs";let s=fs.readFileSync(f,"utf8");
const a="case 7: { const n = rU32(); const o = {}; for (let i = 0; i < n; i++) { const k = rUnits(false); o[k] = rDyn() } return o }";
if(!s.includes(a)){console.log("already patched or no dynamic wire: "+f);process.exit(0)}
s=s.replace(a,"case 7: { const n = rU32(); const o = {}; for (let i = 0; i < n; i++) { const k = rUnits(false); o[k] = rDyn() } return n === 1 && Object.keys(o)[0].startsWith(\"$\") ? revive(o) : o } // local patch (ADR-013)");
fs.writeFileSync(f,s);console.log("patched "+f)' "$1"
