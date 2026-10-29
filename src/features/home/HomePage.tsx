import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { X } from 'lucide-react'
import { CollectionTile } from '@/components/CollectionTile'
import { PosterCard } from '@/components/PosterCard'
import { Row } from '@/components/Row'
import { Chip } from '@/components/ui/Chip'
import { collections } from '@/data/content/collections'
import { PD_CERTAIN_YEAR } from '@/data/playback/archive'
import { useArchiveMatches } from '@/data/playback/hooks'
import { isInLibrary, libraryTitles } from '@/data/playback/resolve'
import { MOODS } from '@/data/tmdb/genres'
import { useDiscover, useList, useTitles } from '@/data/tmdb/hooks'
import type { ListName } from '@/data/tmdb/endpoints'
import type { TitleDetail } from '@/data/tmdb/types'
import { useActiveProfile, useContinueWatching } from '@/data/user/hooks'
import { episodeLabel, formatRemaining } from '@/lib/format'
import { useInView, usePageMeta } from '@/lib/hooks'
import { watchHref } from '@/lib/links'
import { strings } from '@/lib/strings'
import { TonightsPick } from './TonightsPick'

const ROWS: { name: ListName; title: string; kids?: string }[] = [
  { name: 'popularMovies', title: strings.home.rows.popularMovies, kids: strings.home.rows.kidsMovies },
  { name: 'popularSeries', title: strings.home.rows.popularSeries, kids: strings.home.rows.kidsSeries },
  { name: 'topRatedMovies', title: strings.home.rows.topRatedMovies },
  { name: 'nowPlaying', title: strings.home.rows.nowPlaying },
  { name: 'topRatedSeries', title: strings.home.rows.topRatedSeries },
  { name: 'upcoming', title: strings.home.rows.upcoming },
  { name: 'onTheAir', title: strings.home.rows.onTheAir },
]

export default function HomePage() {
  usePageMeta(undefined, 'Browse films and series, watch trailers and legally streamable classics.')
  const kids = Boolean(useActiveProfile()?.isKids)
  const trending = useList('trending', kids)
  const heroItems = useMemo(
    () => (trending.data ?? []).filter((t) => t.backdropPath || t.posterPath || t.overview).slice(0, 6),
    [trending.data],
  )

  return (
    <div className="flex flex-col gap-10 pb-6">
      <TonightsPick items={heroItems} isLoading={trending.isLoading} error={trending.error} onRetry={() => trending.refetch()} />
      <ContinueWatchingRow />
      <MoodSection kids={kids} />
      <Row
        title={strings.home.rows.trending}
        items={trending.data}
        isLoading={trending.isLoading}
        error={trending.error}
        onRetry={() => trending.refetch()}
      />
      <LibraryRow />
      {!kids && <FreeClassicsRow />}
      {ROWS.map((r, i) => (
        <ListRow key={r.name} name={r.name} title={kids && r.kids ? r.kids : r.title} kids={kids} hideForKids={kids && !r.kids && i > 1} />
      ))}
      <CollectionsStrip />
    </div>
  )
}

function ListRow({ name, title, kids, hideForKids }: { name: ListName; title: string; kids: boolean; hideForKids: boolean }) {
  const q = useList(name, kids)
  if (hideForKids) return null
  return <Row title={title} items={q.data} isLoading={q.isLoading} error={q.error} onRetry={() => q.refetch()} hideWhenEmpty />
}

function ContinueWatchingRow() {
  const { data: progress } = useContinueWatching()
  const refs = useMemo(() => progress.slice(0, 20).map((p) => ({ id: p.tmdbId, mediaType: p.mediaType })), [progress])
  const titles = useTitles(refs)

  const items = useMemo(() => {
    const byKey = new Map(titles.data.map((t) => [`${t.mediaType}:${t.id}`, t]))
    return progress
      .map((p) => ({ p, t: byKey.get(`${p.mediaType}:${p.tmdbId}`) }))
      .filter((x): x is { p: (typeof progress)[number]; t: TitleDetail } => Boolean(x.t))
  }, [progress, titles.data])

  // Hidden entirely when there is nothing to continue (plan section 8).
  if (!progress.length) return null

  return (
    <Row
      title={strings.home.continueWatching}
      items={items.map((x) => x.t)}
      isLoading={titles.isLoading && !items.length}
      hideWhenEmpty
      renderItem={(t, i) => {
        const p = items[i]!.p
        const sub = [
          p.mediaType === 'tv' && p.season != null && p.episode != null ? episodeLabel(p.season, p.episode) : null,
          formatRemaining(p.positionSec, p.durationSec),
        ]
          .filter(Boolean)
          .join(' · ')
        return (
          <PosterCard
            item={t}
            progress={p.durationSec ? p.positionSec / p.durationSec : 0}
            subtitle={sub}
            href={watchHref(p.mediaType, p.tmdbId, p.season, p.episode)}
          />
        )
      }}
    />
  )
}

function LibraryRow() {
  const refs = useMemo(() => libraryTitles(), [])
  const titles = useTitles(refs)
  return (
    <Row
      title={strings.home.rows.library}
      items={titles.data.length ? titles.data : undefined}
      isLoading={titles.isLoading}
      error={titles.isError ? new Error('library') : undefined}
      onRetry={titles.refetch}
      hideWhenEmpty
      action={
        <Link to="/collections/free-on-dipflix" className="mr-2 text-sm font-semibold text-link hover:underline">
          {strings.common.seeAll}
        </Link>
      }
    />
  )
}

/**
 * Well-loved older films, checked in the background against the Internet
 * Archive; only verified free copies are shown. Starts when scrolled near.
 */
function FreeClassicsRow() {
  const [visible, setVisible] = useState(false)
  const ref = useInView<HTMLDivElement>(() => setVisible(true), !visible, '400px')
  const candidates = useDiscover('movie', { releasedBefore: `${PD_CERTAIN_YEAR}-12-31`, minVotes: 100, sort: 'vote_count.desc' }, visible)
  const refs = useMemo(
    () => (candidates.data ?? []).filter((t) => !isInLibrary('movie', t.id)).map((t) => ({ id: t.id, mediaType: t.mediaType })),
    [candidates.data],
  )
  const details = useTitles(visible ? refs : [])
  const { found, pending } = useArchiveMatches(details.data, visible)
  const loading = visible && (candidates.isLoading || details.isLoading || (pending && found.length === 0))

  return (
    <div ref={ref} className="min-h-1">
      {(loading || found.length > 0) && (
        <Row title={strings.home.rows.freeClassics} items={found.length ? found : undefined} isLoading={loading} />
      )}
    </div>
  )
}

function MoodSection({ kids }: { kids: boolean }) {
  const [moodId, setMoodId] = useState<string | null>(null)
  const mood = MOODS.find((m) => m.id === moodId) ?? null
  const results = useDiscover('movie', { ...(mood?.filters ?? {}), kids: kids || undefined }, Boolean(mood))

  return (
    <section aria-labelledby="moods-heading" className="flex flex-col gap-4">
      <div className="px-4 sm:px-6 lg:px-10">
        <h2 id="moods-heading" className="mb-3 font-display text-lg font-semibold sm:text-xl">
          {strings.home.moods}
        </h2>
        <div className="scrollbar-none relative -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
          {MOODS.map((m) => (
            <Chip key={m.id} selected={m.id === moodId} onClick={() => setMoodId(m.id === moodId ? null : m.id)} icon={<span aria-hidden>{m.emoji}</span>}>
              {m.label}
            </Chip>
          ))}
          {mood && (
            <Chip onClick={() => setMoodId(null)} icon={<X className="size-4" aria-hidden />} className="border-dashed">
              {strings.home.clearMood}
            </Chip>
          )}
        </div>
      </div>
      {mood && (
        <div className="animate-slide-up">
          <Row
            title={strings.home.moodResults(mood.label)}
            items={results.data}
            isLoading={results.isLoading || (results.isPlaceholderData && results.isFetching)}
            error={results.error}
            onRetry={() => results.refetch()}
          />
        </div>
      )}
    </section>
  )
}

function CollectionsStrip() {
  return (
    <section aria-labelledby="collections-heading" className="px-4 sm:px-6 lg:px-10">
      <div className="mb-4 flex items-end justify-between">
        <h2 id="collections-heading" className="font-display text-lg font-semibold sm:text-xl">
          {strings.home.collections}
        </h2>
        <Link to="/collections" className="text-sm font-semibold text-link hover:underline">
          {strings.common.seeAll}
        </Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {collections.slice(0, 3).map((c, i) => (
          <CollectionTile key={c.slug} collection={c} large={i === 0} className={i === 0 ? 'sm:col-span-2 xl:col-span-1' : ''} />
        ))}
      </div>
    </section>
  )
}
