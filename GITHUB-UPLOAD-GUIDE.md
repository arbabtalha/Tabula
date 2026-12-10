# Tabula — GitHub Upload Guide

**You said: "final me GitHub per upload nahi karna."** This guide is therefore **reference only** — do not run it unless you decide otherwise later. Nothing has been pushed to GitHub from this build.

## Before uploading (checklist)

1. Read `SECURITY-PRIVACY-REPORT.md` — nothing sensitive is in the repo, but the habit is good.
2. `Tabula-Complete-Project.zip` contains the full project including `node_modules` **excluded** (see .gitignore). Unzip to a fresh folder first.
3. Create a fresh repository (private recommended while you evaluate).

## Steps (when you want to)

```bash
cd tabula
git init                                  # only if .git is missing
git add .
git commit -m "Tabula v1.0.0: privacy-first CSV cleaning workbench"
git remote add origin https://github.com/<username>/<repo>.git
git branch -M main
git push -u origin main
```

## Suggested repo settings

- **Visibility:** Private until you have read through the docs.
- **Description:** "Tabula — analyze, clean and export CSV data locally in your browser. No uploads, no account, no cost."
- **Topics:** `csv`, `data-cleaning`, `privacy`, `pwa`, `typescript`, `react`, `offline-first`
- **Pages (optional, for the live demo):** Settings → Pages → Deploy from branch `main` / `dist` folder — or use the GitHub Actions workflow below.

## Optional GitHub Actions CI (`.github/workflows/ci.yml`)

```yaml
name: ci
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - run: npm ci
      - run: npm run typecheck
      - run: npm run lint
      - run: npm run test
      - run: npm run build
```

E2E on CI requires Playwright browsers (`npx playwright install --with-deps chromium`) — add as a separate job if desired.

## What NOT to upload

- Nothing in this project is secret (no keys, no tokens, no user data — by design).
- Keep the `test-evidence/` folder if you want the proof-of-work visible; it contains only synthetic sample outputs and screenshots of the bundled sample data.

## Releases

Create a GitHub Release tagged `v1.0.0` and attach `Tabula-Complete-Project.zip` plus the built `dist/` if you want a downloadable offline copy.
