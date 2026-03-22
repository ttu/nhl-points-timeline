# NHL Points Timeline — description

## Purpose

The app turns the NHL scoring race into a **timeline**: instead of only seeing final season leaders, you move **backward and forward by ISO calendar week** and watch how the **top 20** skaters by points changed.

## What you see at each step

- **Top 20 skaters** by **points** (regular-season cumulative through that week).
- **League rank** among all skaters who have at least one point (ties use standard competition ranking).
- **Rank change vs the previous week** (`rankDelta`): movement in the **full-league** leaderboard, not only within the top 20.

The UI opens on the **last week in the dataset** (typically end of season) so you can replay the race backward; **Earlier / Later** steps week by week.

## Definitions

- **Calendar week**: **ISO 8601** week (Monday–Sunday), labeled like `2025-W16`.
- **Snapshot timing**: After the **last completed regular-season game** whose date falls in that ISO week. Cumulative points include all games played **up to and including** that game.
- **Skaters**: Forwards and defensemen only (same idea as typical “points” leaderboards; goalies are excluded).

## Data scope

- Built files (e.g. `20252026-regular.json`) cover **regular season** (`gameType` 2), **completed** games (`FINAL` / `OFF`).
- Early-season weeks may show leaders skewed toward teams that have already played; that matches reality.

## Limitations

- **Not live**: The site reads **static JSON** checked into `public/data/` (or produced by the build script). Refreshing data requires re-running the generator against the NHL API.
- **API dependency**: The generator uses the official **NHL Web API** (`api-web.nhle.com`). Endpoints or shapes can change; the script may need updates if the league changes their API.
- **Rate limits**: Regenerating a full season issues **one request per game** (~1,300 for a full schedule) plus schedule calls; the script throttles and retries to reduce **HTTP 429** responses.
