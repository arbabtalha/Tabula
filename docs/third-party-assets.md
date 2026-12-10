# Tabula — Third-party assets and licenses

Everything shipped in `Tabula-Complete-Project.zip` is listed here. Runtime third-party requests: **none**.

## Code dependencies (shipped)

| Package | License | Role |
|---|---|---|
| papaparse (^5.5.3) | MIT | CSV parsing (the only non-UI runtime dependency) |
| react, react-dom (^18.3.1) | MIT | UI |

## Dev/build dependencies (not shipped to users)

typescript, vite, vitest, @vitejs/plugin-react, eslint + typescript-eslint + @eslint/js + eslint-plugin-react-hooks, @types/*, @playwright/test, @axe-core/playwright, @testing-library/* — all MIT (or BSD-3 for `@types/*`/testing-library's dom package: MIT). Full list in `package.json`.

## Fonts (self-hosted in `public/fonts/`, no Google Fonts at runtime)

| Family | Weights/subsets | License |
|---|---|---|
| Fira Sans | 400/600/700, latin + latin-ext (woff2, subsetted) | SIL Open Font License 1.1 |
| Fira Code | 400/500/600/700, latin + latin-ext (woff2, subsetted) | SIL Open Font License 1.1 |
| Noto Sans Arabic | 400/600/700, arabic + latin (woff2, subsetted) | SIL Open Font License 1.1 |

License text: https://openfontlicense.org — required copyright notices: Fira Sans/Fira Code © The Mozilla Foundation and Carrois Type Design; Noto Sans Arabic © Google. Both obligations are satisfied by this document and the `public/fonts/fonts.css` header comment. Files were subsetted and are served from the app's own origin; **no runtime font requests go to Google or any CDN.**

## Icons

All icons are hand-authored inline SVG (React components in `src/components/Icon.tsx`), drawn after MIT-licensed reference sets:

- **Feather Icons** (MIT, https://feathericons.com)
- **Bootstrap Icons** (MIT, https://icons.getbootstrap.com)

MIT permits reuse with attribution; this document is the attribution. The app icon (`public/icons/icon.svg`, `public/icon-*.png`) is an original mark (rounded square + table glyph) created for this project.

## Design/tooling inputs (not shipped)

- The project's design direction and metrics (colors, type scale, spacing, motion) are recorded in `DESIGN.md`; they are project inputs, not distributed assets.
- The design-craft skill (sloplint.mjs, gate references) and ECC engineering skill were used as **build-time tooling** to enforce design and engineering gates. Their license files remain with their sources; none of their code is redistributed inside the app bundle (sloplint runs from `materials/` and is not part of `dist/`).
- The large SVG reference library (SVG.zip, 72,155 files) was audited for this project. Only MIT-licensed icon sets (Feather, Bootstrap Icons) informed the hand-authored icons above. **Excluded entirely:** Streamline (CC BY — would require attribution/credit we do not show), svgl logo collection (third-party trademark rights + `<script/>` payloads found and reported). None of those files are present in this repository or the ZIP.

## Test fixtures

All test data is synthetic (including `src/lib/sample.ts`, which is clearly labeled sample data in the UI). No real personal data appears in tests, screenshots, or example reports.

## Trademarks

"Tabula" is the project name chosen for this work; no trademark claim is made. Excel and Windows are trademarks of Microsoft; mentioned only descriptively.
