import { useMemo } from 'react'
import { isPlayable } from '@/data/playback/types'
import { useParams, useSearchParams } from 'react-router-dom'
import { NotFound } from '@/components/NotFound'
import { Row } from '@/components/Row'
import { ErrorState, PendingState } from '@/components/states'
import { config } from '@/config'
import { usePlayableEpisodes, useSources } from '@/data/playback/hooks'
import { pickTrailer } from '@/data/playback/resolve'
import type { ProgressItem } from '@/data/repos'
import { isTmdbError } from '@/data/tmdb/client'
import { useTvDetail } from '@/data/tmdb/hooks'
import { tmdbImage } from '@/data/tmdb/images'
import { isFinished, useTitleProgress } from '@/data/user/hooks'
import { episodeLabel, formatDate } from '@/lib/format'
import { usePageMeta } from '@/lib/hooks'
import { watchHref, withSource } from '@/lib/links'
import { strings } from '@/lib/strings'
import { CastRow, DetailHeader, DetailSkeleton, Facts, LicenseNote, PlayActions, SourceNote, VideosRow, WhereToWatch } from './parts'
import { SeasonEpisodes } from './SeasonEpisodes'
import { SourcesPanel } from './SourcesPanel'

type Ep = { season: number; episode: number }

/** Which playable episode "Play" should start: resume the latest, or the next one after it. */
function nextEpisodeToPlay(playable: Ep[], progress: ProgressItem[]): { ep: Ep; resumeAt?: number } | null {
  if (!playable.length) return null
  const latest = progress[0]
  if (!latest) return { ep: playable[0]! }
  const idx = playable.findIndex((e) => e.season === latest.season && e.episode === latest.episode)
  if (idx >= 0 && !isFinished(latest)) {
    return { ep: playable[idx]!, resumeAt: latest.positionSec >= config.limits.resumeMinSec ? latest.positionSec : undefined }
  }
  return { ep: playable[Math.min(idx + 1, playable.length - 1)] ?? playable[0]! }
}

export default function TvDetailPage() {
  const id = Number(useParams().id)
  const [params, setParams] = useSearchParams()
  const q = useTvDetail(id)
  const progress = useTitleProgress(id, 'tv')
  const d = q.data
  usePageMeta(d ? `${d.title}${d.year ? ` (${d.year})` : ''}` : undefined, d?.overview, tmdbImage(d?.backdropPath, 'w780'))

  const playable = usePlayableEpisodes(d, id)
  const next = useMemo(() => nextEpisodeToPlay(playable.list, progress), [playable.list, progress])
  const { source, sources, statuses, checking } = useSources(d, 'tv', id, next?.ep.season, next?.ep.episode)

  const seasons = d?.tv?.seasons ?? []
  const defaultSeason =
    next?.ep.season ?? progress[0]?.season ?? seasons.find((s) => s.season_number >= 1)?.season_number ?? seasons[0]?.season_number
  const urlSeason = Number(params.get('season'))
  // No seasons listed: there is nothing to fetch (guessing season 1 just 404s).
  const season = !seasons.length
    ? null
    : seasons.some((s) => s.season_number === urlSeason)
      ? urlSeason
      : (defaultSeason ?? null)

  if (!Number.isFinite(id) || id <= 0) return <NotFound />
  if (q.isError) {
    if (isTmdbError(q.error) && q.error.isNotFound) return <NotFound />
    return <ErrorState error={q.error} onRetry={() => q.refetch()} className="py-24" />
  }
  if (!d) return <PendingState query={q} skeleton={<DetailSkeleton />} className="py-24" />

  const hasPlayable = playable.list.length > 0
  const trailer = pickTrailer(d.videos)
  const nextHref = next ? watchHref('tv', id, next.ep.season, next.ep.episode) : undefined
  const meta = (
    <>
      {d.tv && <span>{strings.common.seasons(d.tv.numberOfSeasons)}</span>}
      {next && <span className="font-medium text-text">{episodeLabel(next.ep.season, next.ep.episode)}</span>}
    </>
  )

  return (
    <article className="flex flex-col gap-10 pb-6">
      <DetailHeader
        d={d}
        meta={meta}
        actions={<PlayActions source={source} playHref={nextHref} resumeAt={next?.resumeAt} title={d.title} trailer={trailer} />}
      />
      <div className="px-4 sm:px-6 lg:px-10">
        {isPlayable(source) ? <LicenseNote entry={source.entry} /> : <SourceNote source={source} checking={checking} />}
      </div>
      <SeasonEpisodes
        d={d}
        season={season}
        progress={progress}
        isPlayable={playable.has}
        onSeasonChange={(n) =>
          setParams(
            (prev) => {
              const p = new URLSearchParams(prev)
              p.set('season', String(n))
              return p
            },
            { replace: true, preventScrollReset: true },
          )
        }
      />
      {next && (
        <SourcesPanel
          key={`${id}-${next.ep.season}-${next.ep.episode}`}
          mediaType="tv"
          id={id}
          season={next.ep.season}
          episode={next.ep.episode}
          sources={sources}
          statuses={statuses}
          playHref={(sid) => withSource(watchHref('tv', id, next.ep.season, next.ep.episode), sid)}
        />
      )}
      <CastRow d={d} linkable={!d.isOriginal} />
      <VideosRow d={d} />
      {!hasPlayable && <WhereToWatch providers={d.providers} />}
      <Row title={strings.detail.similar} items={d.similar} hideWhenEmpty />
      <Row title={strings.detail.recommendations} items={d.recommendations} hideWhenEmpty />
      <Facts
        items={[
          [strings.detail.status, d.status],
          [strings.detail.firstAired, formatDate(d.date)],
          [strings.detail.episodesHeading, d.tv?.numberOfEpisodes ?? ''],
          [strings.detail.networks, d.tv?.networks.map((n) => n.name).join(', ') ?? ''],
        ]}
      />
    </article>
  )
}
