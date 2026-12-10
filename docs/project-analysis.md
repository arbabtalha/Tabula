# Tabula — Project Analysis (Phase 1)

Date: 2026-12-10 · Prepared before implementation, per MASTER PROJECT INSTRUCTIONS §3 and §22.

## 1. What the supplied repository actually does

Repository inspected (read-only): `https://github.com/arbabtalha/slopless`

- **Real purpose:** "Slopless" is a **design toolkit / design skill for coding agents**
  (anti-AI-slop design workflow). It ships 50 visual "materials" (themes), a
  job-first page workflow, a static design linter (`sloplint.mjs`), installers for
  Claude Code / Codex / Cursor / OpenCode, and a plain static website
  (`arbabtalha.github.io/slopless/`).
- Structure: `.claude-plugin/`, `skills/slopless/`, `scripts/`, `site/`, `docs/`,
  `eval/`, `tests/`, `.github/workflows/`, `README.md`, `LICENSE` (MIT),
  `NOTICE.md`, `ROADMAP.md`.
- Lineage: built on Nutlope/hallmark (MIT) and related open-source design repos,
  rebranded as an independent identity ("Slopless").
- Current state: active (last commits Dec 2026), 3 branches, GitHub Pages site,
  unit/browser test suites, MIT license.

**Conclusion:** the repository is **not** a data-cleaning product and must not be
replaced. `Tabula` is delivered as a **separate project**. The repository's design
doctrine (deliberate design, anti-slop checks, "never invent metrics or
testimonials") and its sibling package *Design Craft* are used as the **design
methodology** for Tabula. Nothing in the repository was modified.

## 2. What the Design Craft package requires

Package inspected: `design-craft.zip` (312 files, ~11.8 MB extracted).

- `SKILL.md` — merged design skill: **the Floor** (16 non-waivable rules),
  pre-emit critique (PHESRV 1–5), the 8-step Page Run, system selection via
  CSV catalogs, the three dials, and the `DESIGN.md` lock.
- `system/data/` catalogs (UI/UX Pro Max): `styles.csv`, `colors.csv`,
  `typography.csv`, `products.csv`, `ux-guidelines.csv`, `app-interface.csv`,
  `motion.csv`, `icons.csv`, 22 stack recipes, etc.
- `references/`: layout, anatomy, craft, dark-mode, interaction-and-states,
  responsive, gates (~90 machine-checked rules), patterns, themes (50 specs).
- `scripts/`: `sloplint.mjs` (design linter), `theme.mjs`, `capture.mjs`.
- Everything MIT-licensed (upstream licenses preserved in `LICENSE-*.txt`).

**How it is applied to Tabula (not just cited):**
- The 16 Floor rules are treated as build constraints (tokens only, no
  `transition:all`, `:focus-visible` on every control, `prefers-reduced-motion`,
  no invented metrics/testimonials/logos, no emoji icons, capped container,
  no purple-to-blue gradients, CSS stamp on line 1 of the stylesheet).
- The catalogs were queried with `system/scripts/search.py`:
  - Product match: *Analytics Dashboard / Productivity Tool* →
    style **Data-Dense Dashboard + Minimalism/Swiss**.
  - Colors: *B2B Service* palette (professional neutral + trust-blue accent).
  - Typography: *Dashboard Data* pairing (Fira Code + Fira Sans).
- Dials set explicitly: `DESIGN_VARIANCE 4`, `MOTION_INTENSITY 3`,
  `VISUAL_DENSITY 6`.
- `ux-guidelines.csv` + `app-interface.csv` rules inform the UI review
  (touch targets, validation on blur, virtualized lists, reduced motion,
  light/dark contrast, modal escape, loading states).
- The design is locked in a project `DESIGN.md` (Design Craft §5 structure).
- `sloplint.mjs` (static tier) is run against the built UI as the design sweep.
  The `--render` tier requires Chrome/Puppeteer; if unavailable it is reported
  as NOT RUN (never as PASS).

## 3. Which ECC engineering rules apply

Package inspected: `ecc-engineering-system.zip` (11 files, MIT, from affaan-m/ECC
v2.2.3 analysis). It is an **instruction/reference package**. The 71 agents /
314 skills / 98 commands / hooks it describes are **not installed** in this
environment; per the master instructions this limitation is reported and an
equivalent process that can actually run here is used instead.

Applied doctrine (SKILL.md "Core doctrine"):

1. **Plan before execute** — this document + per-module plans (goal, files,
   risks, acceptance criteria, test plan).
2. **Prove RED before GREEN** — tests are written and *run* first; the real
   failure output is recorded in `TESTING-REPORT.md`.
3. **Review from fresh context** — a deliberate second read-only review pass
   over each module's files (no separate reviewer agents exist here; this is
   stated honestly and not claimed as an independent agent review).
4. **Verify with a gate** — build → typecheck → lint → unit/integration tests →
   security grep → diff review, with PASS / FAIL / NOT RUN / BLOCKED / PARTIAL
   labels. Never a fabricated pass.
5. **Persist what mattered** — decisions and limitations recorded in `docs/`.
6. **Improve** — fix-and-repeat; failing tests are never deleted to look green.

## 4. What useful information exists in the SVG archive

Archive inspected: `SVG.zip` (53.1 MB compressed, 84.5 MB extracted, 72,155 files).

| Family | Files | License | Verdict |
|---|---|---|---|
| Bootstrap Icons v1.13.2 | 2,078 | MIT | usable (curated subset) |
| Feather v4.29.2 | 287 | MIT | usable (curated subset) |
| Streamline (21 sets) | 22,491 | CC BY 4.0 | usable with attribution; not needed |
| svgl logo library | 1,128 | brand logos | **excluded** (third-party brand rights unclear) |
| by-topic (copies) | 46,125 | as above | duplicate copies; not shipped |

Inspection performed (all steps from §2.C):

1. ZIP contents listed and counted (72,155 entries).
2. File types confirmed: 72,109 `.svg`, 41 `.txt`, 3 `.csv`, 2 `.md`.
3. Sizes: 53.1 MB archive / 84.5 MB uncompressed.
4. Folder + naming patterns mapped (`by-topic/`, `streamline/<set>/`,
   `bootstrap-icons/`, `feather/`, `svgl-logos/`, `LICENSES/`, `CATALOG.csv`,
   `TOPICS.csv`, `SEQUENCE.csv`).
5. Representative samples read in full (Bootstrap `house.svg`, Feather set,
   svgl `lua.svg`, `litecoin.svg`, `google-maps.svg`).
6. XML structure / viewBox checked **byte-wise across all 72,155 files**:
   4 files missing `viewBox` (documented upstream in `KNOWN-DEFECTS.md`).
7. Duplicates: by-topic copies are documented intentional duplicates;
   md5 scan of bootstrap+feather+svgl found **0** exact duplicates.
8. Safety scan of every file: **5 files** contain `<script>` tags (all in
   `svgl-logos/`: `426-litecoin.svg`, `614-google-maps.svg` + their by-topic
   copies) → **excluded and not used**. 1 file (`041-lua.svg`) has a DOCTYPE
   with an external DTD reference → not used. No event-handler attributes,
   no external `href`s, no `data:text/html` payloads were found anywhere.
9. PII/metadata: no email addresses or personal data in the CSV/MD metadata;
   some Illustrator generator comments in logo files (harmless; those files
   are excluded anyway).
10. Licensing: verified per family (table above). No logo is included in the
    product. Icons used in the app are a hand-picked set of **Feather + Bootstrap
    Icons (MIT)**, re-authored as small inline React SVG components (paths only,
    original licenses kept in `docs/third-party-assets.md`).

The archive is treated as **research and test material**. It is not bundled
into the application. Synthetic SVG fixtures are used for tests.

## 5. What product should be built

**Tabula** (working name; the repository holds no competing product identity):
a professional, local-first **CSV data-cleaning and data-quality web application**.

- Runs 100% in the browser (static site; GitHub Pages-ready).
- No backend, no paid API, no AI API, no analytics, no trackers.
- Deterministic, explainable cleaning rules (never advertised as "AI").
- CSV in → understand quality → find problems → preview fixes → clean with
  undo/redo → export clean CSV + quality report.

## 6. Who will use it

Students, researchers, data analysts, small businesses, developers, freelancers,
business owners, spreadsheet users — anyone who receives messy CSV files and has
no programming background. The user works from an Android phone (Vivo Y83,
4 GB RAM, ~25 Mbps), so mobile-first usability and low memory use are core
constraints, not afterthoughts.

## 7. Real-world problems it solves

- Messy exports from other tools (duplicate rows, padded spaces, broken casing).
- Missing/invalid values found before they corrupt an analysis.
- Inconsistent dates/emails/numbers across sources.
- Fear of "cleaning" data irreversibly (undo/redo + previews + reset).
- Privacy fear of uploading data to online cleaners (everything stays local).
- Rework cost of repeating the same cleaning steps (reusable recipes).

## 8. Essential features (v1)

Import (CSV, drag&drop, delimiter/header/encoding detection, preview),
virtualized data preview, quality analysis dashboard, 25 cleaning operations
with before/after previews, operation history with undo/redo/reset, column
profiling, custom rule recipes (export/import, validated), CSV export with
formula-injection protection and full value preservation, JSON + HTML reports,
light/dark themes, 6 complete languages with RTL, settings + help, PWA shell,
local-only privacy, mobile-responsive layout.

## 9. Features that can wait (v2+)

Excel workbook import/export, PDF reports, fuzzy duplicate matching, regex
rule builder, custom scripting (deliberately rejected for security), cloud
sync, collaborative editing, chart builder beyond the quality dashboard.

## 10. Technical risks and how they are handled

| Risk | Handling |
|---|---|
| Low-RAM device (4 GB) | Web Workers, chunked parsing, virtualized table, capped history via copy-on-write columns, documented file-size warnings (warn > 25 MB, hard cap 128 MB) |
| Browser main-thread blocking | parse/profile/clean/export run in a worker with progress + cancel |
| XSS from imported data | all cell values rendered as text nodes only; strict CSP; no `dangerouslySetInnerHTML`; escape-on-export |
| CSV formula injection | safe-export quoting/prefixing, default ON, tested with `=`, `+`, `-`, `@`, tab, CR payloads |
| Unsafe imported recipes | schema-validated operation whitelist; no `eval`; unknown ops rejected |
| Stale PWA cache after update | network-first for app shell, versioned caches, update toast + reload |
| Playwright browsers not installable here | E2E marked NOT RUN with a real-device manual checklist (never faked) |
| Device testing impossible here | no claims of Vivo testing; manual mobile checklist delivered |

## 11. How the application is tested

- **Unit (Vitest):** CSV parsing/detection, quality rules, every cleaning op,
  export (values, quoting, delimiters, BOM, formula-guard), recipes, history,
  i18n integrity (key parity across 6 locales), security helpers.
- **Integration (Vitest + jsdom):** import → profile → clean → undo/redo →
  export journeys; recipe round-trip; report generation.
- **E2E (Playwright):** main journey (upload fixture → dashboard → clean →
  export), mobile viewport, themes, language switch, RTL — run when a browser
  is available; otherwise NOT RUN + manual checklist.
- **Performance:** `tests/performance/` benchmark script with recorded
  timings for import/profile/clean/export on generated fixtures of stated
  sizes (results in `TESTING-REPORT.md`).
- **Design sweep:** `sloplint.mjs` static tier on the built UI.
- **Security review:** static greps + fixture-driven tests + dependency audit.

## 12. How the finished application is delivered

`Tabula-Complete-Project.zip`: full source, configs, lockfile, tests, fixtures,
docs, reports, GitHub Actions (test-only, deploy disabled), example files.
Plus standalone `TESTING-REPORT.md`, `SECURITY-PRIVACY-REPORT.md`,
`GITHUB-UPLOAD-GUIDE.md` (smartphone-friendly), `ROADMAP.md`, final file map
and honest final status. **Nothing is ever pushed to GitHub**; the user uploads
manually through the GitHub website.
