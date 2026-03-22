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
| `npm run build:timeline` | Regenerate `public/data/<season>-regular.json` from the NHL API |

## Regenerating season data

1. Run `npm run build:timeline` (or `npx tsx scripts/build-season-timeline.ts`).
2. Wait for completion (full season is ~1,300 boxscore requests; **~10 minutes** is normal).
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
