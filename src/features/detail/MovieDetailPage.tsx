import { useParams } from 'react-router-dom'
import { NotFound } from '@/components/NotFound'
import { Row } from '@/components/Row'
import { ErrorState, PendingState } from '@/components/states'
import { config } from '@/config'
import { usePlaybackSource } from '@/data/playback/hooks'
import { pickTrailer } from '@/data/playback/resolve'
import { isTmdbError } from '@/data/tmdb/client'
import { useMovieDetail } from '@/data/tmdb/hooks'
import { tmdbImage } from '@/data/tmdb/images'
import { isFinished, useTitleProgress } from '@/data/user/hooks'
import { formatDate } from '@/lib/format'
import { usePageMeta } from '@/lib/hooks'
import { watchHref, withSource } from '@/lib/links'
import { strings } from '@/lib/strings'
import { SourcesPanel } from './SourcesPanel'
import { CastRow, DetailHeader, DetailSkeleton, Facts, languageName, money, PlayActions, SourceNote, VideosRow, WhereToWatch } from './parts'

export default function MovieDetailPage() {
  const id = Number(useParams().id)
  const q = useMovieDetail(id)
  const progress = useTitleProgress(id, 'movie')[0]
  const d = q.data
  const { source, checking, sources, statuses } = usePlaybackSource(d, 'movie', id)
  usePageMeta(d ? `${d.title}${d.year ? ` (${d.year})` : ''}` : undefined, d?.overview, tmdbImage(d?.backdropPath, 'w780'))

  if (!Number.isFinite(id) || id <= 0) return <NotFound />
  if (q.isError) {
    if (isTmdbError(q.error) && q.error.isNotFound) return <NotFound />
    return <ErrorState error={q.error} onRetry={() => q.refetch()} className="py-24" />
  }
  if (!d) return <PendingState query={q} skeleton={<DetailSkeleton />} className="py-24" />

  const trailer = pickTrailer(d.videos)
  const resumeAt =
    progress && !isFinished(progress) && progress.positionSec >= config.limits.resumeMinSec ? progress.positionSec : undefined

  return (
    <article className="flex flex-col gap-10 pb-6">
      <DetailHeader
        d={d}
        actions={<PlayActions source={source} playHref={watchHref('movie', id)} resumeAt={resumeAt} title={d.title} trailer={trailer} />}
      />
      <div className="px-4 sm:px-6 lg:px-10">
        <SourceNote source={source} checking={checking} />
      </div>
      <SourcesPanel
        // Keyed so typed link text and fold state do not carry over to the next title.
        key={id}
        mediaType="movie"
        id={id}
        sources={sources}
        statuses={statuses}
        playHref={(sid) => withSource(watchHref('movie', id), sid)}
      />
      <CastRow d={d} />
      <VideosRow d={d} />
      {source.kind !== 'hls' && source.kind !== 'mp4' && <WhereToWatch providers={d.providers} />}
      <Row title={strings.detail.similar} items={d.similar} hideWhenEmpty />
      <Row title={strings.detail.recommendations} items={d.recommendations} hideWhenEmpty />
      <Facts
        items={[
          [strings.detail.status, d.status],
          [strings.detail.released, formatDate(d.date)],
          [strings.detail.originalLanguage, d.originalLanguage ? languageName(d.originalLanguage) : ''],
          [strings.detail.budget, money(d.movie?.budget ?? 0)],
          [strings.detail.revenue, money(d.movie?.revenue ?? 0)],
        ]}
      />
    </article>
  )
}
