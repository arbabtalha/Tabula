# Tabula

**Analyze, clean, and export CSV data locally in your browser. Your data never leaves your device. No uploads, no account, no cost.**

Tabula is a privacy-first data-cleaning workbench: import a CSV, see what's wrong with it (missing values, duplicate rows, bad emails, mixed date formats, outliers…), fix it with 21 cleaning tools that show you exactly what will change *before* they change it, undo anything, and export a clean, injection-safe CSV. Runs completely offline after first load.

![Tabula quality screen](test-evidence/quality-light.png)

## Highlights

- **100% local.** No server, no analytics, no CDN fonts, no third-party requests. Verified and documented in [SECURITY-PRIVACY-REPORT.md](SECURITY-PRIVACY-REPORT.md).
- **Quality profiling:** 13 rules with severity labels (confirmed / possible / observation), affected row numbers and sample values, plus per-column statistics.
- **21 cleaning operations**, every one with a preview of up to 50 affected cells (before → after) before you commit. Full undo/redo (50 steps).
- **Safe export:** CSV formula-injection guarding on by default, UTF-8 BOM toggle (Excel/Urdu/Arabic friendly), delimiter/quoting/EOL control, column selection.
- **Reports:** machine-readable JSON + self-contained HTML quality reports. *(PDF is not implemented and not claimed — see [ROADMAP.md](ROADMAP.md).)*
- **6 languages:** English, اردو, العربية, Español, Français, Deutsch — with proper RTL for Urdu and Arabic.
- **Fast:** 8.8 MB / 120k-row CSV analyzed, cleaned and exported in ≈ 3.3 s. Large tables are virtualized. Offline PWA.

## Quick start

```bash
npm install
npm run dev        # development server
npm run build      # production build into dist/
npm run preview    # serve the production build
```

Open the app, click **Load sample data** to explore with a deliberately messy demo dataset (clearly labeled as sample), or drop your own CSV on the import screen.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | typecheck + build + design-stamp postbuild |
| `npm run check` | typecheck + lint + full test suite |
| `npm run test` | 138 Vitest tests (unit + integration + performance bench) |
| `npm run test:e2e` | Playwright e2e in real Chromium (build first) |
| `npm run typecheck` / `npm run lint` | strict TypeScript / ESLint |

## Documentation

| Document | Contents |
|---|---|
| [DESIGN.md](DESIGN.md) | The design lock: colors, type, spacing, motion (single source of truth) |
| [TESTING-REPORT.md](TESTING-REPORT.md) | Real RED→GREEN evidence, all quality gates, perf numbers |
| [SECURITY-PRIVACY-REPORT.md](SECURITY-PRIVACY-REPORT.md) | Threat model, data flow, honest limitations |
| [ROADMAP.md](ROADMAP.md) | What shipped, what's next, what is out of scope |
| [GITHUB-UPLOAD-GUIDE.md](GITHUB-UPLOAD-GUIDE.md) | Reference-only upload steps (nothing was pushed) |
| [docs/architecture.md](docs/architecture.md) | Code structure, module map, data flow |
| [docs/quality-rules.md](docs/quality-rules.md) | Every quality rule with its exact thresholds |
| [docs/testing.md](docs/testing.md) | Testing strategy and how to add tests |
| [docs/deployment.md](docs/deployment.md) | Hosting options + security headers |
| [docs/third-party-assets.md](docs/third-party-assets.md) | Licenses of every asset/dependency |
| `test-evidence/` | RED run log, gate run log, screenshots, example reports |

## Browser support

Modern evergreen browsers (Chrome/Edge/Firefox/Safari). Chromium is the tested e2e target in this release. Needs JavaScript (an offline message is shown otherwise). The app is a PWA: installable, works offline.

## License

MIT — see [LICENSE](LICENSE). Fonts and icons: see [docs/third-party-assets.md](docs/third-party-assets.md).
