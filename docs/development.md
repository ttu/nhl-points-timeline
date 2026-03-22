# Development

## Prerequisites

- Node.js (LTS recommended)
- npm

## Commands

| Command | Purpose |
|---------|---------|
| `npm install` | Install dependencies |
| `npm run dev` | Vite dev server (default port `5173`) |
| `npm run dev:clean` | `vite --force` — clears optimized deps cache if you see **504 Outdated Optimize Dep** |
| `npm run build` | Typecheck + production bundle to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | ESLint |
| `npm run build:timeline` | Regenerate **`20252026-regular.json`** (default `NHL_SEASON`) |
| `npm run build:timeline:2425` | Regenerate **`20242025-regular.json`** |
| `npm run build:timeline:2526` | Regenerate **`20252026-regular.json`** (same default, explicit) |
| `npm run build:timeline:all` | Regenerate **both** season files sequentially |

## Regenerating season data

1. Run the script for the file you need (see table above). `npm run build:timeline` **only** updates 2025–26 unless you set `NHL_SEASON` or use `build:timeline:2425`.
2. Wait for completion (full season is ~1,300 boxscore requests; **~10 minutes** per season is normal).
3. Commit updated JSON if you want the site to ship new numbers.

Environment variables are documented in [data.md](./data.md).

### Quick test

```bash
NHL_MAX_GAMES=20 npm run build:timeline
```

## GitHub Pages (Actions)

The repo includes [`.github/workflows/deploy-pages.yml`](../.github/workflows/deploy-pages.yml): on every push to **`main`**, it runs `npm ci`, `npm run build`, and deploys **`dist/`** to GitHub Pages.

1. **Repository** → **Settings** → **Pages** → **Build and deployment** → **Source**: **GitHub Actions**.
2. Push to **`main`** (or run the workflow manually via **Actions** → **Deploy to GitHub Pages** → **Run workflow**).
3. Default Vite **`base`** is `./`, which works for project URLs like `https://<user>.github.io/<repo>/`. Override with **`VITE_BASE`** if needed.
4. Timeline JSON under `public/data/` is copied into `dist/` automatically.

A separate [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) runs **lint** + **build** on pushes to `main` and on **pull requests** (no deploy).

## Troubleshooting

### Vite 504 / “Outdated Optimize Dep”

Stop the dev server, run `npm run dev:clean` or delete `node_modules/.vite`, then `npm run dev` again. Hard-refresh the browser.

### HMR / WebSocket issues

Usually the same as above, or a port conflict. The dev server uses `base: '/'` in development to avoid broken module URLs.

### Generator hits HTTP 429

The script already spaces requests and retries. If 429 persists, increase the delay in `scripts/build-season-timeline.ts` (`DELAY_MS`) and rerun.
