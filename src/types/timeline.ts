/** ISO week key, e.g. "2024-W03" (calendar week). */
export type IsoWeekKey = string

export type TimelinePlayer = {
  playerId: string
  name: string
  team: string
  points: number
  rank: number
  /** previous_rank − current_rank vs last week (positive = moved up); null on first week. */
  rankDelta: number | null
  /** Cumulative points gained since previous week snapshot; null on first week. */
  pointsDelta: number | null
}

export type WeekSnapshot = {
  isoWeek: IsoWeekKey
  label: string
  players: TimelinePlayer[]
}

export type SeasonTimeline = {
  seasonId: string
  label: string
  weeks: WeekSnapshot[]
}
