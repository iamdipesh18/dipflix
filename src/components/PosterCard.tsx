import { memo, useRef } from 'react'
import { Link } from 'react-router-dom'
import { HardDrive, Info, PlayCircle, Star } from 'lucide-react'
import { isFreeToWatch } from '@/data/playback/hooks'
import { useOwnsTitle } from '@/data/playback/localProviders'
import { usePrefetchDetail } from '@/data/tmdb/hooks'
import type { TitleSummary } from '@/data/tmdb/types'
import { formatRating } from '@/lib/format'
import { titleHref } from '@/lib/links'
import { usePreview } from '@/lib/previewStore'
import { strings } from '@/lib/strings'
import { cn } from '@/lib/utils'
import { TmdbImage } from './TmdbImage'
import { ProgressBar, Skeleton } from './ui/misc'

export interface PosterCardProps {
  item: TitleSummary
  /** 0..1, shows a progress bar (Continue Watching). */
  progress?: number
  subtitle?: string
  eager?: boolean
  className?: string
  href?: string
}

const HOVER_INTENT_MS = 650

/**
 * 3:4 poster card. Hover or focus prefetches the detail; resting on it (or
 * the info button) opens the side preview panel.
 */
export const PosterCard = memo(function PosterCard({ item, progress, subtitle, eager, className, href }: PosterCardProps) {
  const prefetch = usePrefetchDetail()
  const openPreview = usePreview((s) => s.open)
  const scheduleClose = usePreview((s) => s.scheduleClose)
  const cancelClose = usePreview((s) => s.cancelClose)
  const timer = useRef<number | undefined>(undefined)
  const free = isFreeToWatch(item.mediaType, item.id)
  const owned = useOwnsTitle(item)
  const rating = formatRating(item.rating)
  const typeLabel = item.mediaType === 'movie' ? strings.common.movie : strings.common.series
  const meta = subtitle ?? [item.year, typeLabel].filter(Boolean).join(' · ')

  const canHoverPreview = () =>
    typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 1280px)').matches

  const onEnter = () => {
    prefetch(item)
    if (!canHoverPreview()) return
    // Moving between cards keeps the open panel instead of flickering it closed.
    cancelClose()
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => openPreview(item), HOVER_INTENT_MS)
  }
  const onLeave = () => {
    window.clearTimeout(timer.current)
    // Hover-opened panels close shortly after the pointer leaves, unless it reaches the panel.
    scheduleClose()
  }

  return (
    <div
      className={cn('group/card relative flex w-full flex-col gap-2', className)}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
    >
      <div className="relative">
      <Link
        to={href ?? titleHref(item)}
        onFocus={() => prefetch(item)}
        className="relative block overflow-hidden rounded-[var(--radius-card)] bg-surface shadow-sm ring-1 ring-border/60 transition-[transform,box-shadow] duration-200 ease-out group-hover/card:-translate-y-1 group-hover/card:shadow-[var(--shadow)] focus-visible:-translate-y-1"
      >
        {/* The accessible name comes from this text so it always matches what is shown. */}
        <span className="sr-only">
          {item.title}
          {item.year ? ` (${item.year})` : ''}, {typeLabel}
          {owned ? ', in your media folder' : free ? `, ${strings.common.free}` : ''}
          {rating ? `, rated ${rating}` : ''}
        </span>
        <TmdbImage
          path={item.posterPath}
          kind="poster"
          alt=""
          label={item.title}
          seed={item.id}
          width={342}
          height={456}
          eager={eager}
          mediaType={item.mediaType}
          className="aspect-[3/4] w-full"
        />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-2">
          {owned ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-accent-2 px-2 py-0.5 text-[11px] font-bold text-[#04201c] shadow">
              <HardDrive className="size-3" aria-hidden /> Yours
            </span>
          ) : free ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-accent-ink shadow">
              <PlayCircle className="size-3" aria-hidden /> Free
            </span>
          ) : (
            <span />
          )}
          {rating && (
            <span className="inline-flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur">
              <Star className="size-3 fill-current text-accent" aria-hidden />
              {rating}
            </span>
          )}
        </div>
        {progress != null && (
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-2 pt-6">
            <ProgressBar value={progress} />
          </div>
        )}
      </Link>
      <button
        type="button"
        onClick={(e) => openPreview(item, { focus: true, opener: e.currentTarget })}
        aria-label={`${strings.common.moreInfo}: ${item.title}`}
        className={cn(
          'absolute right-2 inline-flex size-8 items-center justify-center rounded-full bg-black/60 text-white opacity-0 backdrop-blur transition-opacity focus-visible:opacity-100 group-hover/card:opacity-100 max-xl:sr-only max-xl:focus-visible:not-sr-only',
          progress != null ? 'bottom-5' : 'bottom-2',
        )}
      >
        <Info className="size-4" aria-hidden />
      </button>
      </div>
      <div className="min-w-0 px-0.5">
        <p className="truncate text-sm font-semibold leading-snug">{item.title}</p>
        {meta && <p className="truncate text-xs text-muted">{meta}</p>}
      </div>
    </div>
  )
})

export function PosterCardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('flex w-full flex-col gap-2', className)} aria-hidden>
      <Skeleton className="aspect-[3/4] w-full" />
      <Skeleton className="h-3.5 w-4/5 rounded-md" />
      <Skeleton className="h-3 w-1/2 rounded-md" />
    </div>
  )
}
