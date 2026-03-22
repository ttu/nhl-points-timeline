# Architecture

## Stack

- **UI**: React 19 + TypeScript
- **Bundler / dev server**: Vite 8
- **Styling**: Tailwind CSS v4 (`@tailwindcss/vite`)
- **Data**: Static JSON under `public/data/`; no backend in production

## Repository layout

| Path | Role |
|------|------|
| `src/` | React app (`App.tsx`, `main.tsx`, styles) |
| `src/types/timeline.ts` | Shared types for timeline JSON |
| `src/loadData.ts` | Fetch + parse timeline JSON in the browser |
| `scripts/build-season-timeline.ts` | Node script: NHL API → timeline JSON |
| `public/data/` | Served as static files; default dataset for the app |

## Build vs dev (Vite)

- **Development**: `base` is `/` so asset paths and HMR stay reliable.
- **Production build**: `base` defaults to `./` for **GitHub Pages** project sites (`user.github.io/repo-name/`). Override with **`VITE_BASE`** when deploying elsewhere.

## Data flow

```mermaid
flowchart LR
  subgraph build [Build time optional]
    NHL[NHL Web API]
    GEN[build-season-timeline.ts]
    JSON["public/data/*.json"]
    NHL --> GEN --> JSON
  end
  subgraph runtime [Browser]
    JSON --> FETCH[loadData.ts]
    FETCH --> APP[React UI]
  end
```

## ESLint

- App sources use React + TypeScript recommended rules.
- `scripts/**/*.ts` is configured separately with **Node** globals (no React hooks rules).
