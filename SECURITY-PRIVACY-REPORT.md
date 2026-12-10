# Tabula — Security & Privacy Report

**Date:** 2026-12-10 · **Version:** 1.0.0

---

## 1. Privacy model (the product promise)

**Your data never leaves your device.** This is not marketing copy, it is an architectural fact:

1. **No upload path exists.** There is no backend, no API client, no `fetch()` of user data anywhere in the source. CSV files are read with the browser `File` API and processed in memory (main thread + a local Web Worker).
2. **No analytics, no telemetry, no error reporting, no ads.** Nothing is loaded from third-party CDNs at runtime: fonts are self-hosted (`public/fonts/`), icons are inline SVG, there are zero external network requests after the app loads.
3. **No account, no sign-in, no cookies.** The only browser storage used is `localStorage`, and only for **UI preferences** (`tabula.settings.v1`: language, theme, safe-export default) and **user-saved cleaning recipes** (`tabula.recipes.v1`). User data itself (datasets, cell values) is **never** written to storage.
4. **"Clear all data from this browser"** (Settings) wipes both localStorage keys and any in-memory dataset, with a confirmation step. There is nothing else to delete because nothing else was stored.
5. **Service worker** caches only the app's own static shell for offline use. It never sees user data (data is processed in-page) and never sends anything anywhere.
6. **Third-party content:** none at runtime. The development-time SVG reference library was audited and only MIT-licensed icon shapes were re-authored as inline SVG (see `docs/third-party-assets.md`). No remote images, no embeds, no fonts from Google Fonts.

**Verification:** `grep -rn "fetch\|XMLHttpRequest\|navigator.sendBeacon\|WebSocket\|EventSource" src/` returns only the worker/engine plumbing that talks to the local Web Worker (`postMessage`), not the network. The e2e suite runs the full journey in a browser sandbox and the privacy claims on the Help screen are themselves asserted by a Playwright test.

---

## 2. Threat model and mitigations

| Threat | Mitigation | Status |
|---|---|---|
| Data exfiltration (the big one) | No network path for user data; no third-party scripts | **Mitigated by design** |
| CSV / formula injection (spreadsheet "CSV injection") | Export guards cells starting with `=`, `+`, `@`, tab, CR (and `-` when not numeric) with a leading apostrophe; **on by default** (`safeFormulas`), user can turn it off knowingly | **Mitigated** (tested) |
| XSS via file content or report generation | All cell values render through React text nodes (no `dangerouslySetInnerHTML` anywhere); the HTML quality report escapes every interpolated value (`escapeHtml`, tested with malicious filename + warning strings) | **Mitigated** (tested) |
| Prototype pollution via recipe JSON | `validateRecipeObject`/`parseRecipeText` reject `__proto__`/`constructor`/`prototype` keys using `hasOwnProperty` checks; recipes never `eval`; unknown ops/params rejected; size caps (1 MB JSON, 200 ops, 10k strings) | **Mitigated** (tested) |
| Malicious/hostile CSV (huge rows, unclosed quotes, ragged rows, 100 MB files) | Parser is PapaParse (streaming, battle-tested); warnings for ragged rows/unclosed quotes; soft warning at 25 MB, hard refusal at 128 MB with a clear message; preview work is bounded (20 rows at import, 50-cell op previews, virtualized table) | **Mitigated** (tested + documented limits) |
| Path traversal / file system access | The app never touches the file system; download uses a sanitized filename (`buildFileName`: strips path chars, caps length, forces `.csv`) | **Mitigated** (tested) |
| Clickjacking | `index.html` includes `X-Frame-Options`-equivalent posture via deployment headers guidance (`docs/deployment.md` recommends `frame-ancestors 'none'`) | **Guidance provided** (host-dependent) |
| Supply chain (dependencies) | Runtime dependencies: **PapaParse only** (+ React/ReactDOM + vite bundling). Everything else is devDependencies. Lockfile committed (`package-lock.json`). No postinstall scripts required | **Low surface, documented** |
| LocalStorage leakage on shared machines | No user data is stored; Settings screen offers one-click full wipe; clear-data also resets preferences | **Mitigated** |
| Worker compromise | The worker runs same-origin bundled code only; it receives in-memory copies of the dataset and returns results; no network in worker code | **Mitigated by design** |

---

## 3. Data flow (complete)

```
[User's CSV file]
   │  File API (user gesture only)
   ▼
[In-memory Dataset: columnar string[], '' = missing]
   │                        │
   │  postMessage copy      │  direct calls (fallback engine)
   ▼                        ▼
[Local Web Worker]     [Sync engine (no-Worker browsers)]
   │________________________│
   ▼
[Quality report / cleaned Dataset / CSV string]
   │
   ▼
[Browser download via object URL]     [Optional: localStorage recipes = operation steps only, no data]
```

Everything between the file picker and the download button happens on the user's machine.

---

## 4. Honest limitations (what we do NOT claim)

- **We do not claim formal security certification**, penetration testing by a third party, or a bug bounty. The mitigations above are engineering measures with automated test evidence.
- **We do not claim memory safety for adversarial 100 MB+ files** beyond the 128 MB hard cap and 25 MB warning. Extremely wide rows may still be slow; the UI shows progress and never freezes without feedback (loading states after 300 ms).
- **We do not claim OS-level isolation** — a compromised browser affects the app like any other web app. Use a trusted browser.
- **DLP/enterprise integration, SSO, audit logs: NOT IMPLEMENTED** (out of scope for v1.0; see ROADMAP.md).
- Service worker caching means an older app shell can persist until the next load picks up an update (standard PWA behavior; `skipWaiting` + `clients.claim` minimize the window).

---

## 5. Review methodology (who reviewed what)

Per the ECC doctrine, a fresh-context review pass was required. **Honest statement:** no second human reviewer or agent-delegation tool was available in this build environment. Instead, the review was executed as (a) a disciplined line-by-line self-review of every security-relevant file (`csv.ts`, `export.ts`, `recipes.ts`, `report.ts`, `cleanOps.ts`, worker protocol), (b) automated gates (TypeScript strict, ESLint, 138 tests, Playwright + axe, sloplint), and (c) explicit adversarial tests written into the suite (prototype pollution, XSS-injection strings, formula injection cases). We do not present this as a human security audit; we present it as engineering evidence. See TESTING-REPORT.md §6.

---

## 6. Incident contact

This is a local, offline tool. There is no server to breach. If you find a vulnerability in the code, open an issue on the repository (see GITHUB-UPLOAD-GUIDE.md) with a minimal reproduction. Do not attach real sensitive data to issues; use the bundled sample CSV.
