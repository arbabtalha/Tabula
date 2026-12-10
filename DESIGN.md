# Tabula — Design System (locked)

<!-- Design Craft · DESIGN.md lock · v1.0.0 · built from the supplied Design Craft
     catalogs (styles.csv, colors.csv, typography.csv, ux-guidelines.csv,
     app-interface.csv) queried 2026-12-10. Dials: DESIGN_VARIANCE 4,
     MOTION_INTENSITY 3, VISUAL_DENSITY 6. -->

## Mission

Tabula is a local-first CSV cleaning and data-quality tool for people who do not
code. The interface must read as a **serious, calm, precise instrument** — a
workbench, not a marketing site. Trust comes from clarity: every number shown is
real, every change is previewable and reversible, and nothing on screen is
decoration pretending to be information.

## Product frame

- **Genre:** app / software UI (Data-Dense Dashboard + Minimalism/Swiss).
- **Macrostructure:** Workbench (`references/macrostructures/05-workbench.md`):
  persistent tool rail, central data surface, contextual side panel, status band.
- **Primary job:** import a CSV → understand it → fix it → export it safely.

## Tokens (the only source of color, type, spacing, radius, motion)

All component CSS uses these custom properties. No raw color or font literals
outside `src/styles/tokens.css`. (Floor rule 1.)

### Color — light (default)

| Token | Value | Use |
|---|---|---|
| `--color-primary` | `#0F172A` | app chrome ink, strong buttons |
| `--color-on-primary` | `#FFFFFF` | text on primary |
| `--color-accent` | `#0369A1` | primary actions, links, focus ring |
| `--color-on-accent` | `#FFFFFF` | text on accent |
| `--color-background` | `#F8FAFC` | app canvas |
| `--color-foreground` | `#020617` | body text |
| `--color-card` | `#FFFFFF` | panels, dialogs |
| `--color-card-foreground` | `#020617` | panel text |
| `--color-muted` | `#E8ECF1` | subtle fills, table stripes |
| `--color-muted-foreground` | `#475569` | secondary text |
| `--color-border` | `#E2E8F0` | hairlines, inputs |
| `--color-destructive` | `#DC2626` | destructive actions |
| `--color-on-destructive` | `#FFFFFF` | text on destructive |
| `--color-ring` | `#0369A1` | focus ring |

Status (data quality, never decorative): `--color-success` `#15803D`,
`--color-warning` `#B45309`, `--color-info` `#0369A1`,
`--color-error` `#DC2626`, each with a soft background variant
(`--color-success-soft` `#DCFCE7`, `--color-warning-soft` `#FEF3C7`,
`--color-info-soft` `#E0F2FE`, `--color-error-soft` `#FEE2E2`).

### Color — dark

| Token | Value |
|---|---|
| `--color-primary` | `#E2E8F0` |
| `--color-on-primary` | `#0B1220` |
| `--color-accent` | `#38BDF8` |
| `--color-on-accent` | `#04263B` |
| `--color-background` | `#0B1220` |
| `--color-foreground` | `#E2E8F0` |
| `--color-card` | `#111A2C` |
| `--color-card-foreground` | `#E2E8F0` |
| `--color-muted` | `#1B2740` |
| `--color-muted-foreground` | `#94A3B8` |
| `--color-border` | `#273449` |
| `--color-destructive` | `#F87171` |
| `--color-on-destructive` | `#2A0B0B` |
| `--color-ring` | `#38BDF8` |

Dark status: success `#4ADE80`, warning `#FBBF24`, info `#38BDF8`,
error `#F87171`; soft variants are translucent fills
(`--color-*-soft` at `#18263c`-family values). Dark mode is a real
re-mapping (never the light grays reused — app-interface.csv rule 29).

### Type

- `--font-ui`: `"Fira Sans", "Noto Sans Arabic", system-ui, sans-serif`
- `--font-data`: `"Fira Code", ui-monospace, monospace` (cells, numbers, codes)
- `--font-arabic`: `"Noto Sans Arabic", "Fira Sans", sans-serif` (Urdu/Arabic UI)
- Scale: 12 / 13 / 14 / 16 / 20 / 24 / 32 px. Body ≥ 14px; reading text 16px.
- Headings: one weight (600), one color (`--color-foreground`). No italic words
  inside headings (Floor rule 3). Labels are sentence case — **never tracked
  capitals or small caps** (Floor rule 9).
- Fonts are **self-hosted** (`public/fonts/`, woff2, latin/latin-ext/arabic
  subsets). No external font requests at runtime (privacy).

### Space / radius / layout

- Space scale: 4 / 8 / 12 / 16 / 24 / 32 / 48.
- Radius: `--radius-sm` 4px (inputs), `--radius-md` 8px (buttons, cards),
  `--radius-lg` 12px (dialogs) — one radius per nesting level (F15).
- Container: `--container-max` 1440px, centered; at wide screens the gutters
  grow, the content does not (Floor rule 14).
- Grid gaps: 8–12px in data areas (data-dense), 24–32px between sections.
- Table: `--table-row-height` 36px, sticky header, 13px data type.

### Motion

- Tokens: `--motion-fast` 120ms, `--motion-base` 200ms,
  `--motion-slow` 320ms, `--ease-out` `cubic-bezier(0.16, 1, 0.3, 1)`.
- Only `transform` and `opacity` are animated. Never `transition: all`,
  never `width/height/top/left` animation (Floor rule 2).
- Every animation has a `prefers-reduced-motion: reduce` fallback that renders
  the final state immediately (Floor rule 7).
- No continuous decorative animation; progress bars and spinners only.

## Component rules

- **Buttons:** one primary style (solid accent), one secondary (outline),
  one destructive, one quiet/ghost. ≥ 36px tall; ≥ 24×24 CSS px touch targets
  with ≥ 8px spacing (app-interface.csv rules 6–7). `cursor: pointer`.
  Eight states: default / hover / active / focus-visible / disabled /
  loading / pressed / selected.
- **Inputs:** visible label + accessible name; validate on blur/submit, not on
  every keystroke; inline error text next to the field plus a summary when the
  form is large (app-interface.csv rules 2, 15, 16).
- **Dialogs:** clear close affordance, Escape closes, focus trapped and
  restored, backdrop click closes non-destructive dialogs (rule 11).
- **Tables:** semantic table markup with `scope` headers, keyboard-navigable
  cells, virtualized rows beyond the viewport, horizontal scroll on small
  screens with a sticky first column where practical.
- **Icons:** inline SVG, 20px, `currentColor`, from Feather/Bootstrap Icons
  (MIT). Decorative icons are `aria-hidden`; meaningful ones carry labels.
  **No emoji as icons** (Floor rule 11).
- **Feedback:** brief toasts for success; inline errors for failures; loading
  states for anything > 300ms; empty states that say what to do next.
- **Status chips:** confirmed problem (error), possible problem (warning),
  observation (info) — color + icon + text, never color alone.

## Page invariants (F15)

- One primary button style, one container width, one column gap below headers.
- One radius per nesting level.
- Left-aligned heading groups dominate; centered groups are rare.
- `overflow-x: clip` on `html` and `body`; never `100vw` (Floor rule 4).
- Grid image/preview tracks use `minmax(0, 1fr)`; long values use
  `overflow-wrap: anywhere` (Floor rule 5).
- Every interactive element has an instant `:focus-visible` ring (Floor rule 6).

## Content rules

- **No invented metrics, testimonials, logo walls or case-study counts**
  (Floor rule 8). The welcome screen shows what the tool does, not fake praise.
- No eyebrow labels, no middle-dot meta strings, no arrows glued to link text,
  no decorative status dots (Floor rules 9–10).
- No purple-to-blue gradients, no card-in-card, no drawn fake browser windows
  (Floor rule 11).
- ~80 words max on one screen; UI copy is plain and specific.
- All visible strings come from the i18n catalog — never hard-coded.

## The three AI-made tells we avoid (and what we do instead)

1. **Purple gradient hero + centered headline + 3 icon cards** → the app opens
   on a working import screen (workbench); the welcome state is a functional
   drop zone with real controls, left-aligned.
2. **Fake dashboard screenshots / invented stats** → every number on screen is
   computed from the user's own file; no stock imagery anywhere.
3. **Default framework palette + emoji + oversized rounding** → a mixed neutral
   ink with a single trust-blue accent from the catalog, inline SVG icons,
   restrained 4–12px radii.

## Accessibility target

WCAG 2.2 AA where applicable: keyboard operation end-to-end, visible focus,
4.5:1 text contrast in both themes, labelled controls, live regions for async
status, reduced-motion support, RTL parity (Urdu/Arabic), 24px minimum touch
targets. Automated scanning assists; manual checks are listed in
`docs/testing.md` and never claimed as full compliance.

## Stamp

The main stylesheet begins with the Hallmark stamp block (required by Floor
rule 15), including the pre-emit critique line. Waivers/answers, if any, are
recorded there with gate id, guard evidence and reason.
