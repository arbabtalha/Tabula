# Tabula — Roadmap

**Released (v1.0.0, 2026-12-10):** everything marked ✅ below ships in `Tabula-Complete-Project.zip`.

## v1.0.0 — released ✅

- CSV import (delimiter auto-detect, header toggle, size limits, warnings, sample dataset)
- Virtualized data preview (search, missing-only filter, row numbers)
- Data-quality profiling: 13 rules, findings with severity + examples, per-column statistics
- 21 cleaning operations, each with a **before/after preview of up to 50 cells** before applying
- Undo/redo history (50 steps) + reset to original
- Export: delimiter/quoting/EOL/BOM/columns, **CSV-injection guard on by default**, safe filenames
- Quality reports: machine-readable JSON + self-contained HTML (no HTML/script injection)
- 6 languages with real translations (English, اردو, العربية, Español, Français, Deutsch) + RTL
- Light/dark/system themes, reduced-motion support, WCAG 2.1 AA (axe-verified), touch-friendly targets
- Offline PWA (app shell caching only; no user data in cache)
- 138 automated tests + 4 Playwright e2e + sloplint design gate + perf bench (8.8 MB CSV ≈ 3.3 s)

## v1.1.0 — planned next

- **PDF quality report** (print-styled HTML → PDF via the browser's print pipeline; must remain no-upload)
- Formula-rule cleaning ops (up to 5 safe operations per cell, exactly as specified in the design brief)
- Column type conversion preview improvements (date locale picker before standardizing ambiguous dates)
- More date formats (ISO week dates, textual months like `05-Jan-2024`)
- Recipe sharing UX (import/export panel with schema validation, already engine-ready)
- Firefox + WebKit e2e matrix in CI
- Performance: move quality analysis fully into the worker with progress events for 50 MB+ files

## v1.2.0 — ideas

- Parquet/JSON-lines import (still local-only, pluggable parser)
- Saved workspace sessions (optional, encrypted in IndexedDB — opt-in only, clearly documented)
- Rule packs: community cleaning recipes with review badges
- Keyboard-first command palette (Ctrl+K)

## Explicitly out of scope (do not expect these)

- Any cloud sync, collaboration, or accounts (would break the privacy promise)
- Server-side processing of user data (never)
- Mobile native apps (the PWA is the mobile story)
- Excel `.xlsx` editing (import of CSV only; xlsx export is a *may* for v2)

## Known limitations (current release, stated honestly)

- PDF export **not implemented** (JSON/HTML reports instead; no UI element claims PDF)
- 128 MB hard file cap, 25 MB memory warning (browser-dependent)
- E2E runs on Chromium only in this build environment
- Undo history is capped at 50 steps (documented in the UI)
- Windows date ambiguity rule (DD/MM vs MM/DD) is applied consistently and documented in code; a UI picker is planned for v1.1
