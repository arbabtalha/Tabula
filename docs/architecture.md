# Tabula — Architecture

## Shape

A static single-page app (React 18 + TypeScript + Vite). No backend. The only runtime dependency is PapaParse (CSV parsing).

```
src/
  types/index.ts        shared model: Dataset, Column, CleaningOp (21 ops), QualityReport, Recipe…
  lib/                  pure, unit-tested logic (no React, no DOM)
    csv.ts              parsing, delimiter detection, warnings
    quality.ts          13 quality rules + column profiling
    cleanOps.ts         applyOp / previewOp for every operation
    export.ts           CSV serialization, injection guard, safe filenames
    recipes.ts          JSON recipe validation/serialization (prototype-pollution safe)
    history.ts          undo/redo state machine (50 steps)
    report.ts           JSON + self-contained HTML quality reports
    sample.ts           bundled sample dataset (labeled sample data)
    engine.ts           Engine facade: worker-backed or sync fallback
  workers/
    process.worker.ts   parse/profile/apply/export off the main thread
    protocol.ts         typed request/response messages
  app/                  shell, routing (9 screens), global store (reducer + context)
  features/             one folder per screen (import, preview, profiling, cleaning,
                        history, export, reports, settings, help)
  components/           Icon set (inline SVG), UI kit (Button, Field, Dialog, StatTile…)
  i18n/                 6 locale dictionaries + provider (t, fmtNumber, fmtDate, dir)
  styles/               tokens.css (design lock) → base.css → components.css
```

## Data flow

`File → parseCsvText/parseCsvBytes → Dataset {columns: Column[], rowCount, meta}` where a `Column` is `{name, values: string[]}` and **`''` means missing**. Every downstream module (quality, cleaning, export, reports) speaks this one shape. Cleaning returns `{dataset, stats}` and never mutates its input. History wraps `applyOp` and records steps; undo/redo are pure state pointer moves.

## Engine abstraction

`createEngine()` returns a **worker-backed engine** when `Worker` exists, else a **sync engine** with identical semantics (this is how tests run in jsdom). The worker handles `parse`, `profile`, `apply`, `export` messages; if the worker construction fails at runtime, the facade falls back to sync automatically. Engine calls have a 5-minute timeout that resolves with a "large file may still be processing" warning instead of hanging.

## Rendering strategy

- Tabular data is **virtualized** (fixed 36 px rows, 8-row overscan) so 100k+ row datasets scroll smoothly.
- Op previews cap at 50 sample cells; quality findings cap row-index lists at 100 (UI shows the first 20) and examples at 5 — honest caps, documented in the UI copy.
- All user-facing text goes through `t()`; RTL is applied via `document.documentElement.dir` for `ur`/`ar`.

## State

One `useReducer` store (`app/store.tsx`): view, dataset, history manager, quality report, toasts, settings. Settings persist to `localStorage['tabula.settings.v1']`; saved recipes to `tabula.recipes.v1`. **Datasets never persist.**

## Build

Vite with `base: './'` (works from any subpath or `file://`-adjacent hosting), manual chunk for PapaParse, `process.worker` emitted as its own asset. `scripts/postbuild.mjs` re-attaches the design stamp to minified CSS. PWA: `manifest.webmanifest` + `sw.js` (app-shell cache only).
