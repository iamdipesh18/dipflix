import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Clapperboard, Info, Play, Sparkles, Star } from 'lucide-react'
import { ListButton } from '@/components/TitleActions'
import { TmdbImage } from '@/components/TmdbImage'
import { TrailerDialog } from '@/components/TrailerDialog'
import { ErrorState } from '@/components/states'
import { ButtonLink, Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Chip'
import { IconButton } from '@/components/ui/IconButton'
import { Skeleton } from '@/components/ui/misc'
import { isFreeToWatch } from '@/data/playback/hooks'
import { pickTrailer } from '@/data/playback/resolve'
import { genreName } from '@/data/tmdb/genres'
import { useDetail } from '@/data/tmdb/hooks'
import type { TitleSummary } from '@/data/tmdb/types'
import { formatRating, formatRuntime } from '@/lib/format'
import { titleHref, watchHref } from '@/lib/links'
import { strings } from '@/lib/strings'

/**
 * "Tonight's pick" hero: split layout (poster and details side by side), no
 * autoplay, and it only rotates when the user asks.
 */
export function TonightsPick({
  items,
  isLoading,
  error,
  onRetry,
}: {
  items: TitleSummary[]
  isLoading: boolean
  error: unknown
  onRetry: () => void
}) {
  const [index, setIndex] = useState(0)
  const [trailerOpen, setTrailerOpen] = useState(false)
  const pick = items.length ? items[index % items.length]! : null
  const detail = useDetail(pick?.mediaType ?? 'movie', pick?.id ?? 0)

  if (error && !items.length) {
    return (
      <div className="px-4 pt-6 sm:px-6 lg:px-10">
        <ErrorState error={error} onRetry={onRetry} />
      </div>
    )
  }

  if (isLoading) return <HeroSkeleton />
  // Nothing to pick (e.g. a kids profile filtered everything out, or the first fetch is
  // paused offline): skip the hero rather than shimmer forever; the rest of Home still shows.
  if (!pick) return null

  const d = detail.data
  const trailer = pickTrailer(d?.videos)
  const free = isFreeToWatch(pick.mediaType, pick.id)
  const genres = (d?.genres.map((g) => g.name) ?? pick.genreIds.map(genreName)).filter(Boolean).slice(0, 3)
  const runtime = formatRuntime(d?.runtime)
  const go = (dir: 1 | -1) => setIndex((i) => (i + dir + items.length) % items.length)

  return (
    <section aria-roledescription="carousel" aria-label={strings.home.tonightsPick} className="relative overflow-hidden">
      {/* Soft, blurred backdrop wash; decorative */}
      <div aria-hidden className="absolute inset-0 -z-10">
        <TmdbImage
          key={`bg-${pick.id}`}
          path={pick.backdropPath}
          kind="backdrop"
          // Blurred and dimmed behind the pick, so the smallest backdrop is plenty.
          size="w300"
          alt=""
          seed={pick.id}
          label=""
          width={780}
          height={439}
          eager
          className="size-full scale-110 opacity-40 blur-2xl"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-bg/40 via-bg/70 to-bg" />
      </div>

      <div
        key={pick.id}
        aria-roledescription="slide"
        aria-label={strings.home.pickOf((index % items.length) + 1, items.length)}
        className="grid animate-fade-in items-center gap-6 px-4 pb-8 pt-6 sm:grid-cols-[minmax(0,220px)_1fr] sm:px-6 md:grid-cols-[minmax(0,280px)_1fr] lg:gap-10 lg:px-10 lg:pt-10 xl:grid-cols-[300px_minmax(0,780px)]"
      >
        <Link to={titleHref(pick)} className="mx-auto block w-48 shrink-0 sm:mx-0 sm:w-full" tabIndex={-1} aria-hidden>
          <TmdbImage
            path={pick.posterPath}
            kind="poster"
            size="w500"
            sizes="(min-width: 1280px) 300px, (min-width: 768px) 280px, (min-width: 640px) 220px, 192px"
            alt=""
            label={pick.title}
            seed={pick.id}
            width={500}
            height={667}
            eager
            mediaType={pick.mediaType}
            className="aspect-[3/4] w-full rounded-[var(--radius-card)] shadow-[var(--shadow)] ring-1 ring-white/10"
          />
        </Link>

        <div className="flex min-w-0 flex-col gap-4">
          <p className="inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.14em] text-accent-text">
            <Sparkles className="size-4" aria-hidden />
            {strings.home.tonightsPick}
          </p>
          <h1 className="font-display text-[clamp(2rem,5vw,3rem)] font-extrabold leading-[1.05] text-balance">{pick.title}</h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted">
            {pick.year && <span>{pick.year}</span>}
            {runtime && <span>{runtime}</span>}
            {formatRating(pick.rating) && (
              <span className="inline-flex items-center gap-1">
                <Star className="size-4 fill-current text-accent" aria-hidden />
                <span className="font-semibold text-text">{formatRating(pick.rating)}</span>
              </span>
            )}
            {d?.certification && <Badge tone="outline">{d.certification}</Badge>}
            <Badge>{pick.mediaType === 'movie' ? strings.common.movie : strings.common.series}</Badge>
            {free && <Badge tone="accent">{strings.common.free}</Badge>}
          </div>
          {genres.length > 0 && <p className="text-sm font-medium">{genres.join(' · ')}</p>}
          <p className="line-clamp-4 max-w-2xl leading-relaxed text-text/90">{pick.overview}</p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {free && pick.mediaType === 'movie' ? (
              <ButtonLink to={watchHref('movie', pick.id)} size="lg" icon={<Play className="size-5 fill-current" aria-hidden />}>
                {strings.common.play}
              </ButtonLink>
            ) : trailer ? (
              <Button size="lg" onClick={() => setTrailerOpen(true)} icon={<Clapperboard className="size-5" aria-hidden />}>
                {strings.common.trailer}
              </Button>
            ) : null}
            <ButtonLink to={titleHref(pick)} size="lg" variant="secondary" icon={<Info className="size-5" aria-hidden />}>
              {strings.common.moreInfo}
            </ButtonLink>
            <ListButton id={pick.id} mediaType={pick.mediaType} title={pick.title} compact />
            {items.length > 1 && (
              // In the action row (not floating) so it never covers buttons at any width.
              <div className="ml-auto flex items-center gap-2">
                <span className="mr-1 text-sm tabular-nums text-muted" aria-live="polite">
                  {(index % items.length) + 1} / {items.length}
                </span>
                <IconButton label={strings.home.prevPick} icon={<ChevronLeft />} variant="solid" onClick={() => go(-1)} />
                <IconButton label={strings.home.nextPick} icon={<ChevronRight />} variant="solid" onClick={() => go(1)} />
              </div>
            )}
          </div>
        </div>

      </div>

      <TrailerDialog video={trailer} title={pick.title} open={trailerOpen} onOpenChange={setTrailerOpen} />
    </section>
  )
}

function HeroSkeleton() {
  return (
    <div className="grid gap-6 px-4 pb-8 pt-6 sm:grid-cols-[220px_1fr] sm:px-6 md:grid-cols-[280px_1fr] lg:gap-10 lg:px-10 lg:pt-10" aria-busy="true" aria-label={strings.app.loading}>
      <Skeleton className="mx-auto aspect-[3/4] w-48 sm:mx-0 sm:w-full" />
      <div className="flex flex-col gap-4 pt-4">
        <Skeleton className="h-4 w-36 rounded-md" />
        <Skeleton className="h-12 w-3/4 rounded-lg" />
        <Skeleton className="h-4 w-1/2 rounded-md" />
        <Skeleton className="h-20 w-full max-w-2xl rounded-lg" />
        <div className="flex gap-3">
          <Skeleton className="h-13 w-32 rounded-full" />
          <Skeleton className="h-13 w-36 rounded-full" />
        </div>
      </div>
    </div>
  )
}
