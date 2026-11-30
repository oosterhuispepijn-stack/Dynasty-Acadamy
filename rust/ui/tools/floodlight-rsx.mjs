// One-off sweep of the Rust components' inline styles and interface copy for the Floodlight
// direction (ADR-025). Engine-generated text is untouched (it must match the recorded originals).
//   node rust/ui/tools/floodlight-rsx.mjs
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..', 'src');
const files = [...fs.readdirSync(path.join(root, 'components')).map(f => path.join(root, 'components', f)), path.join(root, 'app.rs'), path.join(root, 'state.rs')]
    .filter(f => f.endsWith('.rs'));

const literal = [
    ['"NOT READY"', '"Not ready"'], ['"PROMOTE"', '"Promote"'], ['"ON LOAN"', '"On loan"'], ['"SCHOLARSHIP"', '"Scholarship"'],
    ['"LISTED"', '"Listed"'], ['"DEVELOPING"', '"Developing"'], ['"HERE"', '"Here"'], ['"Today"', '"Today"'],
    ['"FULL TIME"', '"Full time"'], ['"KICK-OFF"', '"Kick-off"'], ['"WON"', '"Won"'], ['"CHAMPIONS"', '"Champions"'],
    ['"INCOME"', '"Income"'], ['"EXPENSES"', '"Expenses"'], ['"TODAY"', '"Today"'], [' YRS"', ' yrs"'],
    ['format!("SCOUTING {}/3"', 'format!("Scouting {}/3"'],
    ['engine::player::native::potential_tier(&player).to_uppercase()', 'engine::player::native::potential_tier(&player).to_string()'],
    ['"name"])).to_uppercase())', '"name"])))'],
    ['"✓ Today\'s tasks are complete - you can advance the day."', '"Today\'s tasks are done. You can advance the day."'],
    ['"✓ Compare"', '"In comparison"'], ['"+ Compare"', '"Compare"'],
    ['on {}/week!"', 'on {}/week"'],
    ['"Mandatory: complete today\'s tasks before you can advance the day."', '"Complete today\'s tasks to advance the day."'],
];

let changed = 0;
for (const file of files) {
    let s = fs.readFileSync(file, 'utf8');
    const before = s;
    s = s.replace(/ ?text-transform: uppercase;/g, '');
    s = s.replace(/ ?letter-spacing: [^;"]+;/g, '');
    s = s.replace(/font-weight: (800|900);/g, 'font-weight: 600;');
    s = s.replace(/font-weight: 700;/g, 'font-weight: 600;');
    s = s.replace(/\\"(800|900)\\"/g, '\\"600\\"');
    s = s.replace(/rgba\(6, ?182, ?212, ?([0-9.]+)\)/g, 'rgba(242, 181, 68, $1)');
    s = s.replace(/rgba\(45, 212, 191, ([0-9.]+)\)/g, 'rgba(237, 237, 237, $1)');
    s = s.replace(/rgba\(16,185,129,0\.12\)/g, 'var(--up-wash)').replace(/rgba\(239,68,68,0\.12\)/g, 'var(--down-wash)');
    s = s.replace(/#0a0e17/g, 'var(--plate-ink)');
    for (const [a, b] of literal) s = s.split(a).join(b);
    if (s !== before) { fs.writeFileSync(file, s); changed++; }
}
console.log(`swept ${changed} files`);
