// Keeps at most CAP inputs per function, spread evenly over the run (first ones always kept),
// so recordings of units that take whole worlds stay small. ADR-022.
//   node rust/tools/cap-inputs.mjs <in.jsonl> <out.jsonl> [cap=150]
import fs from 'node:fs';
import readline from 'node:readline';

const [input, output, capArg] = process.argv.slice(2);
const cap = Number(capArg || 150);
const byFn = new Map();
const rl = readline.createInterface({ input: fs.createReadStream(input), crlfDelay: Infinity });
for await (const line of rl) {
    if (!line.trim()) continue;
    const fn = /"fn":"([^"]+)"/.exec(line)?.[1] ?? '?';
    if (!byFn.has(fn)) byFn.set(fn, []);
    byFn.get(fn).push(line);
}
const out = fs.createWriteStream(output);
for (const [, lines] of byFn) {
    const keep = lines.length <= cap ? lines
        : Array.from({ length: cap }, (_, i) => lines[Math.floor(i * lines.length / cap)]);
    for (const l of keep) out.write(l + '\n');
}
out.end();
