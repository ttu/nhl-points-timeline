import { useCallback, useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { loadSeasonTimeline } from './loadData'
import { DEFAULT_SEASON_FILE, SEASON_OPTIONS } from './seasons'
import type { SeasonTimeline, WeekSnapshot } from './types/timeline'

const PLAY_INTERVAL_MS = 1100

function formatRankDelta(delta: number | null): string {
  if (delta === null) return '—'
  if (delta === 0) return '·'
  if (delta > 0) return `▲ ${delta}`
  return `▼ ${Math.abs(delta)}`
}

function deltaClass(delta: number | null): string {
  if (delta === null) return 'text-dim'
  if (delta === 0) return 'text-muted'
  if (delta > 0) return 'text-positive'
  return 'text-negative'
}

function formatPointsDelta(delta: number | null): string {
  if (delta === null) return '—'
  return String(delta)
}

function pointsDeltaClass(delta: number | null): string {
  if (delta === null) return 'text-dim'
  if (delta === 0) return 'text-muted'
  return 'text-positive'
}

function WeekControls(props: {
  weekIndex: number
  weekCount: number
  snapshot: WeekSnapshot | undefined
  onPrev: () => void
  onNext: () => void
}) {
  const { weekIndex, weekCount, snapshot, onPrev, onNext } = props
  const atStart = weekIndex <= 0
  const atEnd = weekIndex >= weekCount - 1

  return (
    <div className="flex min-w-0 w-full flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent/90">
          Calendar week
        </p>
        <p className="text-lg font-semibold text-balance text-text break-words">
          {snapshot?.label}
        </p>
        <p className="font-mono-ui text-sm text-dim">{snapshot?.isoWeek}</p>
      </div>
      <div className="flex min-w-0 w-full flex-col gap-2 sm:w-auto sm:shrink-0 sm:flex-row sm:gap-2">
        <button
          type="button"
          className="w-full min-w-0 rounded-lg border border-border bg-elevated px-3 py-2.5 text-sm font-medium text-text shadow-sm transition hover:border-border-light hover:bg-card-hover disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto sm:px-4 sm:py-2"
          onClick={onPrev}
          disabled={atStart}
          aria-label="Earlier week"
        >
          <span className="sm:hidden">← Prev</span>
          <span className="hidden sm:inline">← Earlier</span>
        </button>
        <button
          type="button"
          className="w-full min-w-0 rounded-lg border border-border bg-elevated px-3 py-2.5 text-sm font-medium text-text shadow-sm transition hover:border-border-light hover:bg-card-hover disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto sm:px-4 sm:py-2"
          onClick={onNext}
          disabled={atEnd}
          aria-label="Later week"
        >
          <span className="sm:hidden">Next →</span>
          <span className="hidden sm:inline">Later →</span>
        </button>
      </div>
    </div>
  )
}

function TimelineTransport(props: {
  weekIndex: number
  weekCount: number
  playingForward: boolean
  onScrub: (index: number) => void
  onPlayFromBeginning: () => void
}) {
  const { weekIndex, weekCount, playingForward, onScrub, onPlayFromBeginning } = props

  const max = Math.max(0, weekCount - 1)
  const position = weekCount > 0 ? weekIndex + 1 : 0

  return (
    <div className="min-w-0 w-full space-y-3 rounded-2xl border border-border bg-card/70 p-4 shadow-[0_0_0_1px_rgba(0,212,255,0.04)] backdrop-blur-sm sm:p-5">
      <button
        type="button"
        className={`flex w-full min-w-0 items-center justify-center gap-2 whitespace-normal rounded-xl border px-3 py-3 text-center text-sm font-semibold leading-snug tracking-wide transition disabled:cursor-not-allowed disabled:opacity-40 sm:px-4 ${
          playingForward
            ? 'border-accent bg-accent-soft text-accent shadow-[0_0_28px_-6px_var(--color-accent)]'
            : 'border-accent/45 bg-accent/12 text-accent hover:border-accent/70 hover:bg-accent/20'
        }`}
        onClick={onPlayFromBeginning}
        disabled={weekCount <= 1}
        aria-label={
          playingForward
            ? 'Pause playback'
            : 'Play timeline from the first week through the end of the season'
        }
        title={
          playingForward
            ? 'Pause playback'
            : 'Jump to week 1 and play forward to the last week'
        }
      >
        {playingForward ? (
          <>
            <span className="text-base leading-none" aria-hidden>
              ⏸
            </span>
            Pause
          </>
        ) : (
          <>
            <span className="text-base leading-none" aria-hidden>
              ▶
            </span>
            Play from beginning
          </>
        )}
      </button>

      <div className="flex min-w-0 flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-between sm:gap-3">
        <p className="shrink-0 text-xs font-semibold uppercase tracking-[0.2em] text-muted">
          Timeline
        </p>
        <p className="min-w-0 font-mono-ui text-sm tabular-nums text-muted">
          {weekCount > 0 ? (
            <>
              Week <span className="text-text">{position}</span>
              <span className="text-dim"> / </span>
              {weekCount}
            </>
          ) : (
            '—'
          )}
        </p>
      </div>

      <div className="min-w-0">
        <label className="sr-only" htmlFor="week-scrub">
          Week position
        </label>
        <input
          id="week-scrub"
          type="range"
          className="h-2 w-full cursor-pointer appearance-none rounded-full bg-elevated accent-accent disabled:cursor-not-allowed disabled:opacity-40"
          min={0}
          max={max}
          step={1}
          value={weekCount > 0 ? weekIndex : 0}
          disabled={weekCount <= 1}
          aria-valuemin={0}
          aria-valuemax={max}
          aria-valuenow={weekIndex}
          aria-valuetext={`Week ${position} of ${weekCount}`}
          onChange={(e) => {
            onScrub(Number(e.target.value))
          }}
        />
      </div>
      <p className="text-xs leading-relaxed text-dim">
        Play from beginning runs the full season forward week by week. Drag the bar to jump
        weeks; playback stops at the last week.
      </p>
    </div>
  )
}

/** Team is `auto` (content-sized); only Player uses `1fr` — two equal `1fr` cols were stretching Team and leaving a gap before Pts. +wk column is sm+ only. */
const ROW_GRID =
  'grid grid-cols-[2.25rem_minmax(0,1fr)_auto_3.5rem_5.5rem] sm:grid-cols-[2.25rem_minmax(0,1fr)_auto_3.5rem_3.5rem_5.5rem] items-center gap-x-2 px-3 text-sm sm:gap-x-3'

const ROW_SPRING = { type: 'spring' as const, stiffness: 380, damping: 32, mass: 0.85 }

function LeaderboardTable(props: { snapshot: WeekSnapshot | undefined }) {
  const { snapshot } = props
  if (!snapshot) return null

  return (
    <div className="min-w-0 w-full max-w-full overflow-x-auto overscroll-x-contain rounded-2xl border border-border bg-card/40 shadow-[0_0_0_1px_rgba(0,212,255,0.04)] backdrop-blur-sm">
      <div
        role="table"
        className="w-full min-w-0 text-left sm:min-w-[28rem]"
        aria-label="Points leaderboard"
      >
        <div
          role="rowgroup"
          className={`border-b border-border bg-elevated/85 ${ROW_GRID} py-3.5 text-xs font-semibold uppercase tracking-wide text-muted`}
        >
          <div role="columnheader">#</div>
          <div role="columnheader">Player</div>
          <div role="columnheader">Team</div>
          <div role="columnheader" className="text-right">
            Pts
          </div>
          <div
            role="columnheader"
            className="hidden text-right sm:block"
            title="Points gained since the previous calendar week"
          >
            +wk
          </div>
          <div role="columnheader" className="text-right">
            Rank Δ
          </div>
        </div>
        <div role="rowgroup" className="relative">
          {snapshot.players.map((row) => (
            <motion.div
              key={row.playerId}
              role="row"
              layout="position"
              transition={ROW_SPRING}
              className={`${ROW_GRID} border-b border-border/80 py-2.5 transition-colors last:border-0 hover:bg-card-hover/40`}
            >
              <div role="cell" className="font-mono-ui text-dim">
                {row.rank}
              </div>
              <div
                role="cell"
                className="min-w-0 truncate font-medium text-text"
                title={row.name}
              >
                {row.name}
              </div>
              <div role="cell" className="text-muted">
                {row.team}
              </div>
              <div
                role="cell"
                className="text-right font-mono-ui tabular-nums text-text"
              >
                {row.points}
              </div>
              <div
                role="cell"
                className={`hidden text-right font-mono-ui text-sm tabular-nums sm:block ${pointsDeltaClass(row.pointsDelta)}`}
              >
                {formatPointsDelta(row.pointsDelta)}
              </div>
              <div
                role="cell"
                className={`text-right font-mono-ui text-sm tabular-nums ${deltaClass(row.rankDelta)}`}
              >
                {formatRankDelta(row.rankDelta)}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  )
}

function App() {
  const [seasonFile, setSeasonFile] = useState(DEFAULT_SEASON_FILE)
  const [timeline, setTimeline] = useState<SeasonTimeline | null>(null)
  const [weekIndex, setWeekIndex] = useState(0)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [playingForward, setPlayingForward] = useState(false)

  const selectSeason = useCallback((file: string) => {
    setLoadError(null)
    setPlayingForward(false)
    setTimeline(null)
    setSeasonFile(file)
  }, [])

  useEffect(() => {
    let cancelled = false
    loadSeasonTimeline(seasonFile)
      .then((data) => {
        if (!cancelled) {
          setTimeline(data)
          setWeekIndex(data.weeks.length - 1)
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Failed to load data')
        }
      })
    return () => {
      cancelled = true
    }
  }, [seasonFile])

  const weekCount = timeline?.weeks.length ?? 0
  const snapshot = timeline?.weeks[weekIndex]

  useEffect(() => {
    if (!playingForward || weekCount <= 1) return
    const id = window.setInterval(() => {
      setWeekIndex((i) => {
        if (i >= weekCount - 1) {
          queueMicrotask(() => {
            setPlayingForward(false)
          })
          return i
        }
        const next = i + 1
        if (next >= weekCount - 1) {
          queueMicrotask(() => {
            setPlayingForward(false)
          })
        }
        return next
      })
    }, PLAY_INTERVAL_MS)
    return () => window.clearInterval(id)
  }, [playingForward, weekCount])

  const goPrev = useCallback(() => {
    setPlayingForward(false)
    setWeekIndex((i) => Math.max(0, i - 1))
  }, [])

  const goNext = useCallback(() => {
    setPlayingForward(false)
    setWeekIndex((i) => Math.min(weekCount - 1, i + 1))
  }, [weekCount])

  const onScrub = useCallback((index: number) => {
    setPlayingForward(false)
    setWeekIndex(index)
  }, [])

  const onPlayFromBeginning = useCallback(() => {
    if (playingForward) {
      setPlayingForward(false)
      return
    }
    setWeekIndex(0)
    setPlayingForward(true)
  }, [playingForward])

  return (
    <div className="mx-auto flex min-h-dvh min-w-0 max-w-3xl flex-col gap-10 px-4 pb-16 pt-12 sm:px-6">
      <header className="min-w-0 space-y-3 text-left">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent/90">
          NHL points race
        </p>
        <h1 className="text-balance text-3xl font-bold tracking-tight text-text sm:text-[2.25rem] sm:leading-tight">
          {timeline?.label ?? 'Timeline'}
        </h1>
        <p className="max-w-prose text-sm leading-relaxed text-muted">
          Step backward or forward by ISO calendar week. On wider screens, +wk shows points gained since the prior
          week; Rank Δ is global rank change vs last week (▲ moved up).
        </p>
        <div className="flex flex-col gap-2 pt-1 sm:max-w-md sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <label
            htmlFor="season-select"
            className="shrink-0 text-xs font-semibold uppercase tracking-[0.2em] text-accent/90"
          >
            Season
          </label>
          <select
            id="season-select"
            className="min-w-0 w-full rounded-lg border border-border bg-elevated px-3 py-2 text-sm font-medium text-text shadow-sm transition hover:border-border-light hover:bg-card-hover focus:outline-none focus:ring-2 focus:ring-accent/35 sm:w-auto sm:min-w-[10rem]"
            value={seasonFile}
            onChange={(e) => selectSeason(e.target.value)}
            aria-label="Season"
          >
            {SEASON_OPTIONS.map((o) => (
              <option key={o.file} value={o.file}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </header>

      {loadError ? (
        <p className="rounded-xl border border-negative/35 bg-negative/10 px-4 py-3 text-sm text-negative">
          {loadError}
        </p>
      ) : null}

      {!timeline && !loadError ? (
        <p className="text-sm text-muted">Loading schedule…</p>
      ) : null}

      {timeline ? (
        <div className="flex min-w-0 w-full flex-col gap-10">
          <TimelineTransport
            weekIndex={weekIndex}
            weekCount={weekCount}
            playingForward={playingForward}
            onScrub={onScrub}
            onPlayFromBeginning={onPlayFromBeginning}
          />
          <WeekControls
            weekIndex={weekIndex}
            weekCount={weekCount}
            snapshot={snapshot}
            onPrev={goPrev}
            onNext={goNext}
          />
          <LeaderboardTable snapshot={snapshot} />
        </div>
      ) : null}
    </div>
  )
}

export default App
