# NHL Points Timeline

Replay the NHL **regular-season points race** week by week (ISO calendar weeks): **top 20** skaters, **league rank**, and **rank change vs the previous week**. Built as a static React app for **GitHub Pages**.

## Quick start

```bash
npm install
npm run dev
```

Open the dev server (default [http://localhost:5173](http://localhost:5173)). The app loads timeline data from `public/data/` (default: `20252026-regular.json`).

```bash
npm run build
```

## Documentation

| | |
|---|---|
| **[docs/README.md](./docs/README.md)** | Documentation index |
| **[Data pipeline](./docs/data.md)** | NHL API endpoints, parsing, weekly aggregation, JSON format |
| **[App overview](./docs/description.md)** | Features, definitions, limitations |
| **[Architecture](./docs/architecture.md)** | Stack, folders, Vite/GitHub Pages |
| **[Development](./docs/development.md)** | Commands, regenerating data, troubleshooting |

## GitHub Actions

- **Deploy to GitHub Pages**: push to `main` (workflow: `.github/workflows/deploy-pages.yml`). Enable **Settings → Pages → Source: GitHub Actions** first.
- **CI**: `.github/workflows/ci.yml` runs lint and build on pushes and PRs.

## Regenerate season JSON

Requires network access to the NHL API (~10 minutes for a full season):

```bash
npm run build:timeline
```

See [docs/data.md](./docs/data.md) for environment variables and [docs/development.md](./docs/development.md) for troubleshooting.

## License

Add a license if you open-source the repo.
