// One-off redesign of rust/ui/style/App.css to the "Floodlight" direction (ADR-025): graphite
// surfaces, one floodlight-amber accent, Geist for the interface, Barlow Condensed for figures,
// sentence-case labels, weights 400-600. Rewrites the token block and sweeps the rules; the
// component changes live in a layer appended at the end.
//   node rust/ui/tools/floodlight.mjs
import fs from 'node:fs';
import path from 'node:path';

const dir = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..', 'style');
const file = path.join(dir, 'App.css');
let css = fs.readFileSync(file, 'utf8');
if (css.includes('FLOODLIGHT LAYER')) { console.log('already applied'); process.exit(0); }

const tokens = {
    '--ink-900': '#0f0f10', '--ink-850': '#141415', '--ink-800': '#111112', '--ink-750': '#19191b',
    '--ink-700': '#202022', '--ink-650': '#262628', '--ink-600': '#2e2e31',
    '--rule-faint': 'rgba(237, 237, 237, 0.06)', '--rule': 'rgba(237, 237, 237, 0.09)', '--rule-strong': 'rgba(237, 237, 237, 0.16)',
    '--paper': '#ededed', '--paper-dim': '#a1a1a6', '--paper-faint': '#85858b',
    '--spot': '#f2b544', '--spot-bright': '#f7c766', '--spot-wash': 'rgba(242, 181, 68, 0.12)', '--spot-edge': 'rgba(242, 181, 68, 0.42)',
    '--plate': '#ededed', '--plate-ink': '#141415',
    '--up': '#4cc38a', '--up-wash': 'rgba(76, 195, 138, 0.13)', '--down': '#e5484d', '--down-wash': 'rgba(229, 72, 77, 0.13)',
    '--warn': '#e8833a', '--warn-wash': 'rgba(232, 131, 58, 0.14)',
    '--font-display': "'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    '--font-text': "'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    '--font-mono': "'Geist Mono', ui-monospace, 'SFMono-Regular', Menlo, monospace",
    '--r-sm': '6px', '--r-md': '8px', '--r-lg': '12px',
    '--ease-out': 'cubic-bezier(0.22, 1, 0.36, 1)', '--dur-1': '140ms', '--dur-2': '200ms', '--dur-3': '360ms',
};
for (const [name, value] of Object.entries(tokens)) {
    css = css.replace(new RegExp(`(\\n\\s*${name}:\\s*)[^;]+;`), `$1${value};`);
}
css = css.replace(/(\n\s*--font-mono:[^;]+;)/, `$1\n  --font-figure: 'Barlow Condensed', 'Arial Narrow', sans-serif;`);

// Sentence case, no tracking on small text, weights 400-600.
css = css.replace(/\n\s*text-transform:\s*uppercase;/g, '');
css = css.replace(/letter-spacing:\s*[^;]+;/g, 'letter-spacing: 0;');
css = css.replace(/font-weight:\s*(800|900);/g, 'font-weight: 600;');
css = css.replace(/font-weight:\s*700;/g, 'font-weight: 600;');

css += `

/* ============================================================================
   FLOODLIGHT LAYER (ADR-025) — a youth ground at dusk. Graphite surfaces, one
   floodlight-amber accent for the action, the selection and one key figure,
   scoreboard figures in Barlow Condensed, shirt numbers as the signature.
   ========================================================================== */

/* Figures read like a scoreboard. */
.stat-value, .hero-match-teams, .countdown-box, .budget-badge strong, .shirt-number,
.calendar-day strong, .sidebar-calendar-day .day-number, .scoreline {
  font-family: var(--font-figure);
  font-variant-numeric: tabular-nums;
  letter-spacing: 0;
}
.stat-value { font-size: 2.25rem; font-weight: 600; line-height: 1; }

h1, h2, h3, h4 { font-weight: 600; }
h2 { letter-spacing: -0.01em; }
#home-screen h1 { font-weight: 600; letter-spacing: -0.03em; }

/* Quiet chrome: the active row is a surface step with an amber marker. */
#sidebar nav li.active {
  background-color: var(--ink-700);
  color: var(--paper);
  box-shadow: inset 2px 0 0 var(--spot), inset 0 1px 0 rgba(255, 255, 255, 0.06);
}
#sidebar nav li.active svg { color: var(--spot); }

/* Buttons: secondary by default, amber only for the main action. */
.table-action {
  background: var(--ink-700);
  color: var(--paper);
  border: 1px solid var(--rule-strong);
  font-family: var(--font-text);
  font-weight: 500;
  border-radius: var(--r-md);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06);
  transition: background-color var(--dur-1) var(--ease-out), border-color var(--dur-1) var(--ease-out);
}
.table-action:hover:not(:disabled) { background: var(--ink-650); border-color: var(--rule-strong); }
.primary-action, .home-menu-button.primary, .hero-card-button.primary, .compare-bar-btn.primary, .topbar-button.accent {
  background: var(--spot);
  color: var(--plate-ink);
  border-color: var(--spot);
  font-family: var(--font-text);
  font-weight: 600;
}
.primary-action:hover:not(:disabled), .home-menu-button.primary:hover, .hero-card-button.primary:hover { background: var(--spot-bright); border-color: var(--spot-bright); }
.home-menu-button, .hero-card-button, .compare-bar-btn, .topbar-button { font-family: var(--font-text); border-radius: var(--r-md); }

/* No accent rules on every panel: depth from surface steps and hairlines. */
.modal-content, .calendar-modal-content { border-top: 1px solid var(--rule); }
.home-menu { border-top: 1px solid var(--rule); }
.home-title-divider .divider-line { background: var(--rule-strong); }
.home-subtitle { color: var(--paper-dim); }
.mode-badge { border-color: var(--rule-strong); color: var(--paper-dim); }

/* The fixture as a matchday scoreboard. */
.hero-card {
  border: 1px solid var(--rule);
  border-top: 1px solid var(--rule);
  background: linear-gradient(180deg, #1c1c1e 0%, #19191b 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05);
}
.hero-match-teams { font-size: 3.5rem; font-weight: 600; line-height: 1.02; }
.countdown-box { background: var(--spot); color: var(--plate-ink); font-weight: 700; border-radius: var(--r-md); }

/* Stat cards: numbers only, the first one leads. */
.dashboard-view .grid-container { grid-template-columns: 1.6fr 1fr 1fr 1fr; }

/* Tables: header in sentence case, quiet; selection is a surface step. */
th { color: var(--paper-faint); font-family: var(--font-text); font-weight: 500; }
tbody tr { transition: background-color var(--dur-1) var(--ease-out); }

.text-input:focus { box-shadow: 0 0 0 3px var(--spot-wash); border-color: var(--spot-edge); }
.calendar-day.match { background: var(--ink-700); border-color: var(--rule-strong); }

/* Shirt numbers: the signature. */
.shirt-number {
  display: inline-flex; align-items: center; justify-content: center;
  min-width: 28px; height: 24px; padding: 0 6px; border-radius: var(--r-sm);
  background: var(--ink-650); color: var(--paper); font-size: 1rem; font-weight: 600;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06);
}
.shirt-number.large { min-width: 56px; height: 56px; font-size: 2.25rem; border-radius: var(--r-lg); background: var(--spot); color: var(--plate-ink); }
`;
fs.writeFileSync(file, css);
console.log('floodlight applied');
