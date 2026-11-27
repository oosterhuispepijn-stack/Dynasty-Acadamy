# Design — Dynasty Academy

<!-- impeccable:design-doc 1 -->

**World: "Back Page."** The football results section, read at night. Dynasty Academy
is built like a newspaper sports page — ruled tables of tabular figures under condensed
knockout headlines — translated to a dark press ground. Structure comes from real
hairline rules and mono micro-labels, not card chrome or glow. One reserved signal red
does semantic work; a dedicated data-color ramp lets a rating be read by its colour.

Mode: **Operate** (a management sim; scanability and data legibility lead). Dark-only, with
tokens structured so a light theme can be added later. Everything lives in one global
`src/App.css` as CSS variables; `src/components/Icon.jsx` holds the drawn icon set.

## Principles

1. **Numbers are results.** Tabular figures everywhere data lives; rank by weight, case,
   and rule rather than an ever-growing size ramp.
2. **Rules, not chrome.** Panels and tables are built from 1px hairlines + mono labels.
   Elevation is declared once (a hairline *or* a soft press-shadow, never a glow).
3. **One spot, one region.** Signal red marks the live/alert thing of the moment — never
   scattered as generic accent.
4. **Colour carries data meaning.** The tier ramp (elite→green … weak→red) encodes ratings
   so a squad reads at a glance.
5. **No emoji as icons.** A drawn SVG set in one stroke weight; emoji were removed.

## Color (dark-only)

Press grounds, warm-neutral near-black:

| Token | Hex | Use |
|---|---|---|
| `--ink-900` | `#0b0c0e` | deepest ground, scrollbar track |
| `--ink-850` | `#0e1013` | app background, inputs |
| `--ink-800` | `#111317` | sidebar rail, modals |
| `--ink-750` | `#15181d` | panel / card surface |
| `--ink-700` | `#191d23` | raised surface, table head |
| `--ink-650` | `#1f242b` | hover / selected |

Rules: `--rule-faint #1b1f25`, `--rule #2a2f38`, `--rule-strong #3a414c`.
Text (newsprint ivory, secondary tinted warm — never flat gray): `--paper #f3f0e7`,
`--paper-dim #a6a59b`, `--paper-faint #76756c`.

Spot ink (one reserved red): `--spot #e8392f`, `--spot-bright #ff5248`, plus
`--spot-wash` / `--spot-edge`. Reversed plate (newspaper knockout — ivory field, ink
text; used for the active nav item and primary buttons): `--plate #f3f0e7` / `--plate-ink #0b0c0e`.

Semantic movement: `--up #42b45f` (gains/wins/positive balance), `--down #e5544a`
(losses/debt), `--warn #e0923a` (caution), each with a `-wash` tint.

**Data ramp — rating / attribute tiers** (read a number by its band):
`--tier-elite #46c76a` (85+) · `--tier-good #a7d34a` (70–84) · `--tier-avg #d8c98a`
(55–69) · `--tier-fair #e0923a` (40–54) · `--tier-weak #e5544a` (<40). Exposed as
`.tier-*` helpers and the `.rating-badge` chips (`getRatingBadgeClass` in
`logic/playerDisplay.js` drives the class).

## Typography

- **Display** `--font-display: Archivo` — headings, scorelines, masthead, stat values,
  buttons. Weights 700–900, tracking `-0.02em` to `-0.03em`, uppercase for the masthead.
- **Text/data** `--font-text: Hanken Grotesk` — body, UI, tables; `tabular-nums` on data.
- **Mono** `--font-mono: Spline Sans Mono` — micro-labels (`.kicker` / `.micro-label`),
  tags, fixture codes, timestamps; `0.6875rem`, `letter-spacing 0.1–0.14em`, uppercase.

Scale (`--t-micro` 11px → `--t-3xl` 3.25rem). Loaded via Google Fonts in `index.html`.

## Space / radius / elevation / motion

- Spacing: 4px base, `--s1`…`--s10` (4/8/12/16/20/24/32/40/48/64).
- Radius: `--r-sm 4` (controls), `--r-md 6`, `--r-lg 10` (panels/modals), `--r-pill`
  (small pills only); **tables are square**.
- Shadow: `--shadow-1/2/pop` — soft offset + blur, no colored halos.
- Motion: `--ease-out cubic-bezier(.2,.8,.2,1)`, `--dur-1/2/3` (120/200/320ms).
  `prefers-reduced-motion` honoured globally.

## Components & signature move

- **Signature: the ruled results board.** Standings, fixtures, squad lists, and scout
  reports all render as disciplined hairline-ruled tables with mono heads and tabular
  figures; `.board-head` is the ruled section header (mono kicker + condensed title).
  A changed/live row tints with `--spot-wash` (`tr.row-live`).
- **Match ledger** (`.hero-card`): the next fixture as a results line at display scale on a
  dark press panel with a spot top-rule and a spot countdown chip — not a glossy hero.
- **Buttons**: primary = the ivory plate (`.primary-action`, `.hero-card-button.primary`,
  `.topbar-button.accent`, `.home-menu-button.primary`); secondary = hairline outline;
  destructive/live = spot outline (`.danger`).
- **Status pill** (`.status-pill.status-{up,warn,down,neutral}`): mono caps + leading dot,
  colour carries meaning (match-ready / injured / suspended).
- **Icons** (`Icon.jsx`): one-stroke 24-grid SVG set for nav and inline marks;
  `MatchEvent` draws live-feed marks (cards as filled colour chips, goal/sub/injury icons).
- **Browser surfaces** themed from the palette: selection, scrollbars, and `:focus-visible`
  rings (2px spot, 2px offset).

## Conventions

- Game logic (`src/logic/`) is out of scope for visual work and must be preserved.
- Legacy CSS var aliases (`--accent-color` → `--spot`, `--card-color` → `--ink-750`, etc.)
  remain at the bottom of `:root` so older class references resolve to the new world.
- No real clubs/players/leagues — all names stay fabricated.

## Finish

Verified live across Dashboard, Squad, Youth Competitions, Inbox, and the Player modal;
`vite build` and 127 vitest unit tests pass; `impeccable detect` returns clean. Direction
contract in `.impeccable/surfaces/src-app-jsx.md`.
