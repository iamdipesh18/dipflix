import { Link } from 'react-router-dom'
import { CheckCircle2, Play } from 'lucide-react'
import { TmdbImage } from '@/components/TmdbImage'
import { ErrorState, PendingState } from '@/components/states'
import { Select } from '@/components/ui/Select'
import { ProgressBar, Skeleton } from '@/components/ui/misc'
import { useNavigate } from 'react-router-dom'
import { FolderOpen } from 'lucide-react'
import { addDeviceFile, titleKey, VIDEO_ACCEPT } from '@/data/playback/localProviders'
import { useSeason } from '@/data/tmdb/hooks'
import type { TitleDetail } from '@/data/tmdb/types'
import type { ProgressItem } from '@/data/repos'
import { isFinished } from '@/data/user/hooks'
import { formatDate, formatRuntime } from '@/lib/format'
import { watchHref } from '@/lib/links'
import { strings } from '@/lib/strings'
import { cn } from '@/lib/utils'

/** Season selector and episode list with thumbnails, runtime, overview and watched markers. */
export function SeasonEpisodes({
  d,
  season,
  onSeasonChange,
  progress,
  isPlayable,
}: {
  d: TitleDetail
  isPlayable: (season: number, episode: number) => boolean
  /** null when the series lists no seasons: nothing is fetched. */
  season: number | null
  onSeasonChange: (n: number) => void
  progress: ProgressItem[]
}) {
  const seasons = d.tv?.seasons ?? []
  const q = useSeason(d.id, season)
  const episodes = q.data?.episodes ?? []
  const navigate = useNavigate()

  return (
    <section aria-labelledby="episodes-heading" className="px-4 sm:px-6 lg:px-10">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h2 id="episodes-heading" className="font-display text-xl font-semibold">
          {strings.detail.episodesHeading}
        </h2>
        {seasons.length > 1 ? (
          <Select
            label={strings.detail.seasons}
            value={String(season)}
            onValueChange={(v) => onSeasonChange(Number(v))}
            options={seasons.map((s) => ({
              value: String(s.season_number),
              label: `${s.name || strings.detail.season(s.season_number)} · ${strings.common.episodes(s.episode_count)}`,
            }))}
          />
        ) : seasons[0] ? (
          <p className="text-sm text-muted">{seasons[0].name}</p>
        ) : null}
      </div>

      {q.data?.overview && <p className="mb-4 max-w-3xl text-sm text-muted">{q.data.overview}</p>}

      {season == null ? (
        <p className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted">{strings.detail.noSeasons}</p>
      ) : q.isError ? (
        <ErrorState compact error={q.error} onRetry={() => q.refetch()} />
      ) : !q.data ? (
        <PendingState compact query={q} skeleton={<EpisodesSkeleton />} />
      ) : !episodes.length ? (
        <p className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted">{strings.detail.noEpisodes}</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {episodes.map((ep) => {
            const p = progress.find((x) => x.season === ep.season_number && x.episode === ep.episode_number)
            const watched = p ? isFinished(p) : false
            const playable = isPlayable(ep.season_number, ep.episode_number)
            const body = (
              <>
                <div className="relative aspect-video w-36 shrink-0 overflow-hidden rounded-xl sm:w-48">
                  <TmdbImage path={ep.still_path} kind="still" alt="" label={ep.name} seed={ep.id} width={300} height={169} className="size-full" />
                  {playable && (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                      <span className="flex size-10 items-center justify-center rounded-full bg-black/60 text-white">
                        <Play className="ml-0.5 size-4 fill-current" aria-hidden />
                      </span>
                    </span>
                  )}
                  {p && !watched && (
                    <div className="absolute inset-x-2 bottom-2">
                      <ProgressBar value={p.durationSec ? p.positionSec / p.durationSec : 0} label={strings.detail.inProgress} />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1 py-0.5">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <h3 className="font-semibold">
                      <span className="text-muted">{ep.episode_number}.</span> {ep.name}
                    </h3>
                    {watched && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-link">
                        <CheckCircle2 className="size-3.5" aria-hidden /> {strings.detail.watched}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted">
                    {[formatRuntime(ep.runtime), formatDate(ep.air_date)].filter(Boolean).join(' · ')}
                  </p>
                  {ep.overview && <p className="mt-1 line-clamp-2 text-sm text-text/85 sm:line-clamp-3">{ep.overview}</p>}
                </div>

              </>
            )
            return (
              <li key={ep.id}>
                {playable ? (
                  <Link
                    to={watchHref('tv', d.id, ep.season_number, ep.episode_number)}
                    className="group flex gap-3 rounded-2xl border border-border bg-surface p-3 transition-colors hover:border-muted hover:bg-surface-2 sm:gap-4"
                  >
                    <span className="sr-only">{strings.detail.playEpisode(ep.episode_number)}: </span>
                    {body}
                  </Link>
                ) : (
                  <div className={cn('flex gap-3 rounded-2xl border border-border bg-surface/60 p-3 sm:gap-4')}>
                    {body}
                    <label
                      className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center self-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-text focus-within:ring-2 focus-within:ring-[var(--focus)]"
                      title={strings.player.playDeviceFile}
                    >
                      <FolderOpen className="size-5" aria-hidden />
                      <input
                        type="file"
                        accept={VIDEO_ACCEPT}
                        className="sr-only"
                        aria-label={`${strings.player.playDeviceFile}: ${ep.name}`}
                        onChange={(e) => {
                          const f = e.target.files?.[0]
                          if (!f) return
                          addDeviceFile(titleKey('tv', d.id, ep.season_number, ep.episode_number), f)
                          navigate(watchHref('tv', d.id, ep.season_number, ep.episode_number))
                        }}
                      />
                    </label>
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}

function EpisodesSkeleton() {
  return (
    <ol className="flex flex-col gap-3" aria-busy="true" aria-label={strings.app.loading}>
      {Array.from({ length: 4 }, (_, i) => (
        <li key={i} className="flex gap-4 rounded-2xl border border-border p-3">
          <Skeleton className="aspect-video w-36 shrink-0 rounded-xl sm:w-48" />
          <div className="flex flex-1 flex-col gap-2 py-1">
            <Skeleton className="h-4 w-1/2 rounded-md" />
            <Skeleton className="h-3 w-1/4 rounded-md" />
            <Skeleton className="h-10 w-full rounded-md" />
          </div>
        </li>
      ))}
    </ol>
  )
}
