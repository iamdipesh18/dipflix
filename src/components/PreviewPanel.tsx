import { useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Clock, Play, Star, X } from 'lucide-react'
import { isFreeToWatch } from '@/data/playback/hooks'
import { useDetail } from '@/data/tmdb/hooks'
import { genreName } from '@/data/tmdb/genres'
import { formatRating, formatRuntime } from '@/lib/format'
import { titleHref } from '@/lib/links'
import { usePreview } from '@/lib/previewStore'
import { strings } from '@/lib/strings'
import { ListButton, RatingButtons } from './TitleActions'
import { TmdbImage } from './TmdbImage'
import { ButtonLink } from './ui/Button'
import { Badge } from './ui/Chip'
import { IconButton } from './ui/IconButton'
import { Skeleton } from './ui/misc'

/**
 * Side preview panel for a card. Non-modal so browsing continues behind it.
 * Opening from the keyboard moves focus in; Escape closes and returns focus.
 */
export function PreviewPanel() {
  const { item, mode, focusOnOpen, opener, close, pin, scheduleClose, cancelClose } = usePreview()
  const panel = useRef<HTMLElement>(null)
  const location = useLocation()
  const detail = useDetail(item?.mediaType ?? 'movie', item?.id ?? 0)

  // Close on navigation.
  useEffect(() => {
    close()
  }, [location.pathname, close])

  useEffect(() => {
    if (item && focusOnOpen) panel.current?.focus()
  }, [item, focusOnOpen])

  useEffect(() => {
    if (!item) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        close()
        opener?.focus()
      }
    }
    // A click anywhere outside the panel closes it (cards' info buttons reopen their own).
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node
      if (panel.current?.contains(target) || opener?.contains(target)) return
      close()
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [item, close, opener])

  if (!item) return null
  const d = detail.data
  const free = isFreeToWatch(item.mediaType, item.id)
  const genres = d?.genres.map((g) => g.name) ?? item.genreIds.map(genreName).filter(Boolean)
  const runtime = d?.runtime ? formatRuntime(d.runtime) : ''

  return (
    <aside
      ref={panel}
      tabIndex={-1}
      data-mode={mode}
      onPointerEnter={cancelClose}
      onPointerLeave={scheduleClose}
      // Interacting with a hover panel pins it, so it no longer closes on pointer leave.
      onPointerDown={pin}
      onFocus={pin}
      aria-label={`${strings.common.moreInfo}: ${item.title}`}
      className="fixed inset-x-0 bottom-0 z-40 max-h-[80dvh] overflow-y-auto rounded-t-3xl border border-border bg-bg-elevated shadow-[var(--shadow)] animate-slide-up outline-none sm:inset-x-auto sm:bottom-4 sm:right-4 sm:top-4 sm:max-h-none sm:w-[380px] sm:rounded-3xl sm:animate-slide-in-right"
    >
      <div className="relative">
        <TmdbImage
          path={item.backdropPath ?? item.posterPath}
          kind="backdrop"
          size="w780"
          sizes="(min-width: 640px) 380px, 100vw"
          alt=""
          label={item.title}
          seed={item.id}
          width={780}
          height={439}
          mediaType={item.mediaType}
          className="aspect-video w-full"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-bg-elevated via-transparent to-transparent" aria-hidden />
        <IconButton
          label={strings.common.close}
          icon={<X />}
          variant="glass"
          size="sm"
          className="absolute right-3 top-3"
          onClick={() => {
            close()
            opener?.focus()
          }}
        />
      </div>
      <div className="flex flex-col gap-4 p-5 pt-1">
        <div>
          <h2 className="font-display text-2xl font-bold leading-tight">{item.title}</h2>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            {item.year && <span>{item.year}</span>}
            {runtime && (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3.5" aria-hidden /> {runtime}
              </span>
            )}
            {formatRating(item.rating) && (
              <span className="inline-flex items-center gap-1">
                <Star className="size-3.5 fill-current text-accent" aria-hidden /> {formatRating(item.rating)}
              </span>
            )}
            {d?.certification && <Badge tone="outline">{d.certification}</Badge>}
            {free && <Badge tone="accent">{strings.common.free}</Badge>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {free ? (
            <ButtonLink to={item.mediaType === 'movie' ? `/watch/movie/${item.id}` : titleHref(item)} icon={<Play className="size-5 fill-current" aria-hidden />}>
              {strings.common.play}
            </ButtonLink>
          ) : (
            <ButtonLink to={titleHref(item)}>{strings.common.moreInfo}</ButtonLink>
          )}
          <ListButton id={item.id} mediaType={item.mediaType} title={item.title} compact />
          <RatingButtons id={item.id} mediaType={item.mediaType} />
        </div>
        {d?.tagline && <p className="font-display text-lg italic text-muted">“{d.tagline}”</p>}
        <p className="text-sm leading-relaxed">{item.overview || d?.overview}</p>
        {genres.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {genres.slice(0, 4).map((g) => (
              <Badge key={g}>{g}</Badge>
            ))}
          </div>
        )}
        {detail.isLoading ? (
          <Skeleton className="h-4 w-2/3 rounded-md" />
        ) : (
          d &&
          d.cast.length > 0 && (
            <p className="text-sm text-muted">
              <span className="font-semibold text-text">{strings.detail.cast}: </span>
              {d.cast.slice(0, 4).map((c) => c.name).join(', ')}
            </p>
          )
        )}
        {free && <p className="text-xs text-muted">{strings.detail.librarySourceNote}</p>}
        <Link to={titleHref(item)} className="text-sm font-semibold text-link hover:underline">
          {strings.common.moreInfo} →
        </Link>
      </div>
    </aside>
  )
}
