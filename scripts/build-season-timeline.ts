/**
 * Builds public/data/<season>-regular.json from NHL Web API boxscores.
 * Calendar weeks use ISO-8601 (Monday–Sunday). Snapshots are taken after
 * each week's last completed regular-season game.
 */

import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  format,
  getISOWeek,
  getISOWeekYear,
  parseISO,
  startOfISOWeek,
} from 'date-fns'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')

const NHL_API = 'https://api-web.nhle.com/v1'

const DEFAULT_SEASON = 20252026
/** Sequential fetches + delay avoid NHL API 429 rate limits. */
const DELAY_MS = 90
const RETRIES = 8
const RETRY_MS = 500

type ScheduleGame = {
  id: number
  season: number
  gameType: number
  gameDate: string
  startTimeUTC: string
  gameState: string
}

type ScheduleResponse = {
  games: ScheduleGame[]
}

type SkaterLine = {
  playerId: number
  name?: { default?: string }
  points?: number
  goals?: number
}

type BoxTeam = {
  forwards?: SkaterLine[]
  defense?: SkaterLine[]
}

type Boxscore = {
  id: number
  gameState?: string
  playerByGameStats?: {
    awayTeam?: BoxTeam
    homeTeam?: BoxTeam
  }
  awayTeam?: { abbrev?: string }
  homeTeam?: { abbrev?: string }
}

type Agg = {
  playerId: number
  name: string
  team: string
  points: number
  goals: number
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

async function fetchJson<T>(url: string): Promise<T> {
  let lastErr: unknown
  for (let attempt = 0; attempt < RETRIES; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { Accept: 'application/json' },
        redirect: 'follow',
      })
      if (res.status === 429) {
        const ra = res.headers.get('retry-after')
        const sec = ra ? Number(ra) : NaN
        const waitMs = Number.isFinite(sec)
          ? Math.min(sec * 1000, 120_000)
          : RETRY_MS * 2 ** attempt
        await sleep(waitMs)
        continue
      }
      if (res.status >= 500) {
        throw new Error(`HTTP ${res.status}`)
      }
      if (!res.ok) {
        throw new Error(`${url}: ${res.status} ${res.statusText}`)
      }
      return (await res.json()) as T
    } catch (e) {
      lastErr = e
      await sleep(RETRY_MS * 2 ** attempt)
    }
  }
  throw lastErr
}

async function getTeamAbbrevs(): Promise<string[]> {
  const data = await fetchJson<{ standings: { teamAbbrev: { default: string } }[] }>(
    `${NHL_API}/standings/now`,
  )
  const set = new Set<string>()
  for (const row of data.standings) {
    set.add(row.teamAbbrev.default)
  }
  return [...set].sort()
}

async function loadRegularSeasonGameIds(season: number): Promise<ScheduleGame[]> {
  const teams = await getTeamAbbrevs()
  const byId = new Map<number, ScheduleGame>()

  for (const team of teams) {
    const data = await fetchJson<ScheduleResponse>(
      `${NHL_API}/club-schedule-season/${team}/${season}`,
    )
    for (const g of data.games) {
      if (g.gameType !== 2) continue
      if (g.gameState !== 'OFF' && g.gameState !== 'FINAL') continue
      if (!byId.has(g.id)) {
        byId.set(g.id, g)
      }
    }
    await sleep(80)
  }

  return [...byId.values()].sort((a, b) => {
    const da = a.gameDate.localeCompare(b.gameDate)
    if (da !== 0) return da
    return a.startTimeUTC.localeCompare(b.startTimeUTC)
  })
}

function parseGameDate(dateStr: string): Date {
  return parseISO(`${dateStr}T12:00:00`)
}

function isoWeekKey(d: Date): string {
  const y = getISOWeekYear(d)
  const w = getISOWeek(d)
  return `${y}-W${String(w).padStart(2, '0')}`
}

function weekLabelForGameDate(dateStr: string): string {
  const d = parseGameDate(dateStr)
  const start = startOfISOWeek(d)
  const end = new Date(start)
  end.setDate(end.getDate() + 6)
  return `Week of ${format(start, 'MMM d')} – ${format(end, 'MMM d, yyyy')}`
}

function addSkaters(
  lines: SkaterLine[] | undefined,
  teamAbbrev: string,
  into: Map<number, Agg>,
): void {
  if (!lines) return
  for (const s of lines) {
    if (s.playerId == null || s.points == null) continue
    const cur = into.get(s.playerId)
    const name = s.name?.default ?? 'Unknown'
    const goals = s.goals ?? 0
    if (!cur) {
      into.set(s.playerId, {
        playerId: s.playerId,
        name,
        team: teamAbbrev,
        points: s.points,
        goals,
      })
    } else {
      cur.points += s.points
      cur.goals += goals
      cur.name = name
      cur.team = teamAbbrev
    }
  }
}

async function boxscoreToPoints(gameId: number): Promise<Map<number, Agg>> {
  const box = await fetchJson<Boxscore>(`${NHL_API}/gamecenter/${gameId}/boxscore`)
  const out = new Map<number, Agg>()
  const p = box.playerByGameStats
  if (!p) return out
  const away = box.awayTeam?.abbrev ?? 'AWY'
  const home = box.homeTeam?.abbrev ?? 'HOM'
  addSkaters(p.awayTeam?.forwards, away, out)
  addSkaters(p.awayTeam?.defense, away, out)
  addSkaters(p.homeTeam?.forwards, home, out)
  addSkaters(p.homeTeam?.defense, home, out)
  return out
}

function compareAgg(a: Agg, b: Agg): number {
  if (b.points !== a.points) return b.points - a.points
  if (b.goals !== a.goals) return b.goals - a.goals
  return a.name.localeCompare(b.name)
}

function assignGlobalRanks(players: Agg[]): Map<number, number> {
  const sorted = [...players].filter((p) => p.points > 0).sort(compareAgg)
  const ranks = new Map<number, number>()
  let i = 0
  while (i < sorted.length) {
    let j = i + 1
    while (j < sorted.length && compareAgg(sorted[i], sorted[j]) === 0) j++
    const rank = i + 1
    for (let k = i; k < j; k++) ranks.set(sorted[k].playerId, rank)
    i = j
  }
  return ranks
}

function seasonLabel(season: number): string {
  const s = String(season)
  const a = s.slice(0, 4)
  const b = s.slice(4, 8)
  return `${a}–${b.slice(2)}`
}

async function main(): Promise<void> {
  const season = Number(process.env.NHL_SEASON) || DEFAULT_SEASON
  const outName = process.env.OUT_FILE ?? `${season}-regular.json`
  const outPath = join(ROOT, 'public', 'data', outName)
  const maxGames = process.env.NHL_MAX_GAMES
    ? Math.max(1, Number(process.env.NHL_MAX_GAMES))
    : undefined

  console.error(
    `Season ${season} (${seasonLabel(season)}) → public/data/${outName} — loading schedules…`,
  )
  let games = await loadRegularSeasonGameIds(season)
  if (maxGames != null && games.length > maxGames) {
    games = games.slice(0, maxGames)
    console.error(`NHL_MAX_GAMES=${maxGames}: using first ${games.length} games only.`)
  }
  console.error(`Found ${games.length} regular-season games (final). Fetching boxscores…`)

  const gamePoints: Map<number, Agg>[] = []
  for (let i = 0; i < games.length; i++) {
    const m = await boxscoreToPoints(games[i].id)
    gamePoints.push(m)
    if (i % 100 === 0 || i === games.length - 1) {
      console.error(`Boxscores ${i + 1}/${games.length}`)
    }
    await sleep(DELAY_MS)
  }

  const cumulative = new Map<number, Agg>()
  const weeks: {
    isoWeek: string
    label: string
    ranks: Map<number, number>
    top20: { playerId: number; name: string; team: string; points: number; rank: number }[]
    /** Cumulative points for every skater at this week end (for Δpts vs prior week). */
    pointsByPlayer: Map<number, number>
  }[] = []

  for (let gi = 0; gi < games.length; gi++) {
    const g = games[gi]
    const next = games[gi + 1]
    const gp = gamePoints[gi]
    for (const [, row] of gp) {
      const cur = cumulative.get(row.playerId)
      if (!cur) cumulative.set(row.playerId, { ...row })
      else {
        cur.points += row.points
        cur.goals += row.goals
        cur.name = row.name
        cur.team = row.team
      }
    }

    const thisWeek = isoWeekKey(parseGameDate(g.gameDate))
    const nextWeek = next ? isoWeekKey(parseGameDate(next.gameDate)) : null
    const isWeekEnd = !next || nextWeek !== thisWeek

    if (isWeekEnd) {
      const all = [...cumulative.values()]
      const ranks = assignGlobalRanks(all)
      const sorted = [...all].filter((p) => p.points > 0).sort(compareAgg)
      const top20 = sorted.slice(0, 20).map((p) => {
        const gr = ranks.get(p.playerId)
        return {
          playerId: p.playerId,
          name: p.name,
          team: p.team,
          points: p.points,
          rank: gr ?? 0,
        }
      })

      const pointsByPlayer = new Map<number, number>()
      for (const [id, a] of cumulative) {
        pointsByPlayer.set(id, a.points)
      }

      weeks.push({
        isoWeek: thisWeek,
        label: weekLabelForGameDate(g.gameDate),
        ranks,
        top20,
        pointsByPlayer,
      })
    }
  }

  const timelineWeeks = weeks.map((w, wi) => {
    const prev = wi > 0 ? weeks[wi - 1] : null
    const players = w.top20.map((row) => {
      const globalRank = w.ranks.get(row.playerId)
      let rankDelta: number | null = null
      if (prev && globalRank != null) {
        const pr = prev.ranks.get(row.playerId)
        if (pr != null) rankDelta = pr - globalRank
      }
      let pointsDelta: number | null = null
      if (prev) {
        const before = prev.pointsByPlayer.get(row.playerId) ?? 0
        pointsDelta = row.points - before
      }
      return {
        playerId: String(row.playerId),
        name: row.name,
        team: row.team,
        points: row.points,
        rank: row.rank,
        rankDelta,
        pointsDelta,
      }
    })
    return {
      isoWeek: w.isoWeek,
      label: w.label,
      players,
    }
  })

  const timeline = {
    seasonId: `${season}`,
    label: `${seasonLabel(season)} regular season (NHL API)`,
    weeks: timelineWeeks,
  }

  mkdirSync(dirname(outPath), { recursive: true })
  writeFileSync(outPath, `${JSON.stringify(timeline, null, 2)}\n`, 'utf8')
  console.error(`Wrote ${outPath} (${timelineWeeks.length} ISO weeks).`)
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.stack ?? e.message : e)
  process.exit(1)
})
