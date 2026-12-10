# Tabula — Deployment

Tabula is a static site. Any static host works: GitHub Pages, Netlify, Cloudflare Pages, Vercel, an S3 bucket, or a plain nginx directory. `vite.config.ts` uses `base: './'` so the build works from a subpath.

## Build

```bash
npm ci
npm run build      # outputs dist/ (already includes PWA manifest + service worker + stamped CSS)
```

Upload `dist/` as-is. No server-side code, no environment variables, no secrets.

## Recommended security headers

```
Content-Security-Policy: default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
Permissions-Policy: geolocation=(), camera=(), microphone=(), interest-cohort=()
Cross-Origin-Opener-Policy: same-origin
```

(One `'unsafe-inline'` for styles is needed for the small inline `<style>` guard in `index.html` and React style attributes; no inline script is used.)

## Offline / PWA notes

- `sw.js` caches the app shell (same-origin static assets only) with a network-first navigation strategy and cache-first assets. Bump `CACHE = 'tabula-v1'` when shipping breaking asset changes to force a refresh.
- The service worker sees no user data (all processing is in-page).

## CI suggestion

Run `npm run check && npm run build` on every push (see GITHUB-UPLOAD-GUIDE.md for a workflow file). Optionally run `npx playwright test` with `npx playwright install --with-deps chromium`.

## Health checks

There is no backend to monitor. A reasonable uptime check is simply `GET /` returning 200 with the app shell.
