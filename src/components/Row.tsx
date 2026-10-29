import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { TitleSummary } from '@/data/tmdb/types'
import { strings } from '@/lib/strings'
import { cn } from '@/lib/utils'
import { PosterCard, PosterCardSkeleton } from './PosterCard'
import { ErrorState } from './states'
import { IconButton } from './ui/IconButton'

const CARD_W = 'w-[38vw] min-w-[128px] max-w-[176px] sm:w-[168px] lg:w-[176px]'

export interface RowProps {
  title: ReactNode
  items?: TitleSummary[]
  isLoading?: boolean
  error?: unknown
  onRetry?: () => void
  action?: ReactNode
  /** Hide the whole row when it has nothing to show (instead of an empty message). */
  hideWhenEmpty?: boolean
  renderItem?: (item: TitleSummary, index: number, total: number) => ReactNode
  eagerCount?: number
  className?: string
}

/**
 * Horizontal scroller: scroll-snap, arrow buttons, left/right arrow keys
 * between cards, and faded edges. Exposed as a labelled list so screen
 * readers announce the position of each card.
 */
export function Row({ title, items, isLoading, error, onRetry, action, hideWhenEmpty, renderItem, eagerCount = 0, className }: RowProps) {
  const headingId = useId()
  const scroller = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ start: true, end: true })

  const updateEdges = useCallback(() => {
    const el = scroller.current
    if (!el) return
    setEdges({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 })
  }, [])

  useEffect(() => {
    updateEdges()
    const el = scroller.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(updateEdges)
    ro.observe(el)
    return () => ro.disconnect()
  }, [updateEdges, items?.length])

  const scrollBy = (dir: 1 | -1) => {
    const el = scroller.current
    if (!el) return
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: 'smooth' })
  }

  /** Arrow keys move focus card to card, keeping the row keyboard-friendly. */
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return
    const links = Array.from(scroller.current?.querySelectorAll<HTMLElement>('[data-row-item]') ?? []).map((el) => el.querySelector<HTMLAnchorElement>('a[href]')).filter((a): a is HTMLAnchorElement => a != null)
    const idx = links.findIndex((l) => l === document.activeElement)
    if (idx === -1) return
    e.preventDefault()
    const next =
      e.key === 'Home' ? 0 : e.key === 'End' ? links.length - 1 : idx + (e.key === 'ArrowRight' ? 1 : -1)
    const target = links[Math.max(0, Math.min(links.length - 1, next))]
    target?.focus()
    target?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
  }

  const empty = !isLoading && !error && (!items || items.length === 0)
  if (empty && hideWhenEmpty) return null

  const total = items?.length ?? 0

  return (
    <section aria-labelledby={headingId} className={cn('relative', className)}>
      <div className="mb-3 flex items-end justify-between gap-4 px-4 sm:px-6 lg:px-10">
        <h2 id={headingId} className="font-display text-lg font-semibold sm:text-xl">
          {title}
        </h2>
        <div className="flex items-center gap-1">
          {action}
          <div className="hidden gap-1 md:flex">
            <IconButton label={strings.common.scrollLeft} icon={<ChevronLeft />} size="sm" variant="solid" onClick={() => scrollBy(-1)} disabled={edges.start} />
            <IconButton label={strings.common.scrollRight} icon={<ChevronRight />} size="sm" variant="solid" onClick={() => scrollBy(1)} disabled={edges.end} />
          </div>
        </div>
      </div>

      {error ? (
        <div className="px-4 sm:px-6 lg:px-10">
          <ErrorState compact error={error} onRetry={onRetry} />
        </div>
      ) : empty ? (
        <p className="px-4 text-sm text-muted sm:px-6 lg:px-10">{strings.states.emptyRow}</p>
      ) : (
        <div
          ref={scroller}
          onScroll={updateEdges}
          onKeyDown={onKeyDown}
          role="list"
          aria-labelledby={headingId}
          aria-busy={isLoading || undefined}
          className={cn(
            'scrollbar-none relative flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-4 pt-1 sm:scroll-px-6 sm:gap-4 sm:px-6 lg:scroll-px-10 lg:px-10',
            !edges.start && !edges.end && 'edge-fade-x',
          )}
        >
          {isLoading && !items
            ? Array.from({ length: 8 }, (_, i) => (
                <div key={i} role="listitem" className={cn('shrink-0 snap-start', CARD_W)}>
                  <PosterCardSkeleton />
                </div>
              ))
            : items!.map((item, i) => (
                <div key={`${item.mediaType}-${item.id}`} data-row-item role="listitem" aria-posinset={i + 1} aria-setsize={total} className={cn('shrink-0 snap-start', CARD_W)}>
                  {renderItem ? (
                    renderItem(item, i, total)
                  ) : (
                    <PosterCard item={item} eager={i < eagerCount} />
                  )}
                </div>
              ))}
        </div>
      )}
    </section>
  )
}

export function PosterGrid({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <div
      role="list"
      aria-label={label}
      className={cn('grid grid-cols-2 gap-x-3 gap-y-6 min-[480px]:grid-cols-3 sm:gap-x-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7', className)}
    >
      {children}
    </div>
  )
}

export function GridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <PosterGrid>
      {Array.from({ length: count }, (_, i) => (
        <PosterCardSkeleton key={i} />
      ))}
    </PosterGrid>
  )
}
