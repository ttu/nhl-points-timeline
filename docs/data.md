# Data pipeline

This document describes **where** data is fetched, **how** it is turned into weekly snapshots, and the **JSON** the app loads.

## Overview

| Phase | Where it runs | Output |
|-------|----------------|--------|
| **Build-time (generator)** | Node: `scripts/build-season-timeline.ts` | `public/data/<season>-regular.json` |
| **Runtime (browser)** | React app | `fetch()` on that JSON via `src/loadData.ts` |

The app does **not** call the NHL API in the browser (avoids CORS, rate limits, and keeps GitHub Pages simple).

## NHL API base

All generator requests go to:

`https://api-web.nhle.com/v1`

Reference material: community docs such as [NHL API Reference](https://github.com/Zmalski/NHL-API-Reference) (unofficial but useful for endpoints).

## Endpoints used by the generator

### 1. Team abbreviations

- **GET** `/standings/now`  
- **Why**: Resolves the current set of NHL team abbreviations (follows redirects to a dated standings URL).
- **Parsing**: Collects `standings[].teamAbbrev.default` into a sorted list.

### 2. Per-team season schedule

- **GET** `/club-schedule-season/{team}/{season}`  
- **Parameters**: `season` is eight digits, e.g. `20252026` for 2025–26.
- **Parsing**:
  - Keeps games with `gameType === 2` (regular season).
  - Keeps games with `gameState` in `FINAL` or `OFF` (completed).
  - Uses `id`, `gameDate`, `startTimeUTC` for ordering.

Schedules are merged across all teams into a **unique set of game IDs** (the same game appears on two teams’ schedules).

### 3. Boxscore per game

- **GET** `/gamecenter/{gameId}/boxscore`  
- **Parsing**:
  - Reads `playerByGameStats.awayTeam` and `.homeTeam`.
  - For each side, walks **`forwards`** and **`defense`** arrays (not goalies).
  - Each skater line includes `playerId`, `name.default`, `points`, `goals`.
  - Team code comes from top-level `awayTeam.abbrev` / `homeTeam.abbrev`.

Per-game points are **added** into a **season-long cumulative** map keyed by `playerId`. Names and team abbreviations are updated from the latest game processed (for display at snapshot time).

## Weekly aggregation

1. Sort all unique games by `gameDate`, then `startTimeUTC`.
2. Walk games in order, adding each game’s skater points into cumulative totals.
3. After processing the **last game whose calendar date falls in ISO week W**, take a **snapshot** for week `W`:
   - Consider only skaters with **points > 0**.
   - Sort by **points** descending, then **goals** descending, then **name** ascending (tiebreaker).
   - Assign **league ranks** with competition-style ties (tied skaters share the same rank; the next rank skips).
   - Keep the **top 20** skaters.
   - For each, set **`rank`** to that skater’s **league rank** (not 1–20 by row index).

### Week boundaries and labels

- **ISO week key**: `getISOWeekYear` + `getISOWeek` from `date-fns`, formatted as `YYYY-Www` (e.g. `2025-W16`).
- **Game date**: `gameDate` is parsed at **local noon** (`YYYY-MM-DD` + `T12:00:00`) to reduce timezone edge cases when assigning an ISO week.
- **Label**: Human-readable range like `Week of Apr 14 – Apr 20, 2025` from the Monday–Sunday span of that ISO week.

### Rank delta (`rankDelta`)

For each skater in the current top 20:

- Look up **league rank** in the **previous** week’s full leaderboard (all skaters with points).
- `rankDelta = previousRank - currentRank` (positive ⇒ moved up).
- First week in the file: `rankDelta` is **`null`** for everyone.
- If a skater was not ranked last week (e.g. had zero points): no previous rank → **`null`** (rare in mid/late season for top scorers).

### Points delta (`pointsDelta`)

For each skater in the current top 20:

- **Generator** (`build-season-timeline.ts`): `pointsDelta = currentCumulativePoints - cumulativePointsAtEndOfPreviousWeek`, using the full in-memory cumulative map (correct even if the skater was outside last week’s top 20).
- First ISO week in the season: **`null`** for everyone (same idea as `rankDelta`).
- **Older JSON** without `pointsDelta`: the app’s `parseSeasonTimeline()` in `src/loadData.ts` can infer it when the skater appears in **both** the current and previous week’s `players` arrays: `current.points - previous.points`. If they were not in last week’s top-20 snapshot, it stays **`null`** until you regenerate with the script.

## HTTP behavior (generator)

- **Sequential** boxscore fetches with a **delay** between requests to limit **429 Too Many Requests**.
- **Retries** with exponential backoff; **429** may honor `Retry-After` when present.

Full-season regeneration typically takes **on the order of ~10 minutes**, depending on network latency.

## JSON shape (app contract)

The file must match what `parseSeasonTimeline()` expects in `src/loadData.ts`:

```json
{
  "seasonId": "20252026",
  "label": "Human-readable title",
  "weeks": [
    {
      "isoWeek": "2025-W16",
      "label": "Week of Apr 14 – Apr 20, 2025",
      "players": [
        {
          "playerId": "8476453",
          "name": "N. Kucherov",
          "team": "TBL",
          "points": 121,
          "rank": 1,
          "rankDelta": 0,
          "pointsDelta": 3
        }
      ]
    }
  ]
}
```

- **`weeks`**: Oldest → newest is not required by the parser; the UI sorts by index and defaults the selected week to the **last** entry.

## Environment variables (generator only)

| Variable | Meaning |
|----------|---------|
| `NHL_SEASON` | Eight-digit season id (default **`20252026`**). Use **`20242025`** to build 2024–25 → `20242025-regular.json`. |
| `OUT_FILE` | Filename under `public/data/` (default `<season>-regular.json`). |
| `NHL_MAX_GAMES` | If set, only the first *N* games after sorting (smoke tests). |

**Note:** `npm run build:timeline` uses the default season only. For 2024–25 run `npm run build:timeline:2425` or `NHL_SEASON=20242025 npm run build:timeline`.

## Runtime loading (browser)

- **`src/loadData.ts`**: `fetch(import.meta.env.BASE_URL + 'data/' + filename)`.
- **Default file**: `20252026-regular.json` (see `loadSeasonTimeline()` and `DEFAULT_SEASON_FILE` in `src/seasons.ts`).
- **Season UI**: `src/App.tsx` loads the file chosen in the **Season** control; options are listed in `SEASON_OPTIONS` in `src/seasons.ts` (add an entry when you ship a new `*-regular.json`).
- **Validation**: JSON is parsed and validated in TypeScript; malformed files throw a clear error in the UI.
