import type { SeasonTimeline } from './types/timeline'
import { DEFAULT_SEASON_FILE } from './seasons'

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function parseSeasonTimeline(raw: unknown): SeasonTimeline {
  if (!isRecord(raw)) {
    throw new Error('Timeline root must be an object')
  }
  const seasonId = raw.seasonId
  const label = raw.label
  const weeks = raw.weeks
  if (typeof seasonId !== 'string' || typeof label !== 'string') {
    throw new Error('Timeline must include seasonId and label strings')
  }
  if (!Array.isArray(weeks) || weeks.length === 0) {
    throw new Error('Timeline must include a non-empty weeks array')
  }

  const parsedWeeks = weeks.map((w, i) => {
    if (!isRecord(w)) {
      throw new Error(`weeks[${i}] must be an object`)
    }
    const isoWeek = w.isoWeek
    const weekLabel = w.label
    const players = w.players
    if (typeof isoWeek !== 'string' || typeof weekLabel !== 'string') {
      throw new Error(`weeks[${i}] must include isoWeek and label strings`)
    }
    if (!Array.isArray(players)) {
      throw new Error(`weeks[${i}].players must be an array`)
    }
    const parsedPlayers = players.map((p, j) => {
      if (!isRecord(p)) {
        throw new Error(`weeks[${i}].players[${j}] must be an object`)
      }
      const rankDelta = p.rankDelta
      return {
        playerId: String(p.playerId),
        name: String(p.name),
        team: String(p.team),
        points: Number(p.points),
        rank: Number(p.rank),
        rankDelta:
          rankDelta === null || rankDelta === undefined
            ? null
            : Number(rankDelta),
      }
    })
    return { isoWeek, label: weekLabel, players: parsedPlayers }
  })

  return { seasonId, label, weeks: parsedWeeks }
}

/** Public assets live under `public/`; path is relative to site base. */
export function publicDataUrl(filename: string): string {
  const base = import.meta.env.BASE_URL
  const path = `data/${filename}`.replace(/^\/+/, '')
  return base.endsWith('/') ? `${base}${path}` : `${base}/${path}`
}

export async function loadSeasonTimeline(
  filename: string = DEFAULT_SEASON_FILE,
): Promise<SeasonTimeline> {
  const url = publicDataUrl(filename)
  const res = await fetch(url)
  if (!res.ok) {
    throw new Error(`Failed to load ${url}: ${res.status} ${res.statusText}`)
  }
  const json: unknown = await res.json()
  return parseSeasonTimeline(json)
}
