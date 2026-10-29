import { useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { FilterX, Loader2 } from 'lucide-react'
import { PosterCard } from '@/components/PosterCard'
import { GridSkeleton, PosterGrid } from '@/components/Row'
import { EmptyState, ErrorState } from '@/components/states'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Select'
import { useGenres, useInfiniteDiscover } from '@/data/tmdb/hooks'
import type { DiscoverFilters, MediaType } from '@/data/tmdb/types'
import { useActiveProfile } from '@/data/user/hooks'
import { useInView, usePageMeta } from '@/lib/hooks'
import { strings } from '@/lib/strings'
import { uniqueBy } from '@/lib/utils'

const CURRENT_YEAR = new Date().getFullYear()
const YEARS = Array.from({ length: CURRENT_YEAR + 1 - 1920 }, (_, i) =>
  String(CURRENT_YEAR + 1 - i),
)
const RATINGS = ['8', '7', '6', '5']
const SORTS = Object.entries(strings.browse.sortOptions).map(([value, label]) => ({ value, label }))

/** Reads and writes filters in the URL so reloads and shared links restore them. */
function useUrlFilters() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const filters: DiscoverFilters = useMemo(() => {
    const num = (k: string) => {
      const v = Number(params.get(k))
      return Number.isFinite(v) && v > 0 ? v : undefined
    }
    const sort = params.get('sort')
    return {
      genre: num('genre'),
      year: num('year'),
      minRating: num('rating'),
      sort: sort && sort in strings.browse.sortOptions ? sort : undefined,
    }
  }, [params])

  const set = (key: 'genre' | 'year' | 'rating' | 'sort', value: string) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value) next.set(key, value)
        else next.delete(key)
        return next
      },
      { replace: true },
    )
  }
  const clear = () => navigate({ search: '' }, { replace: true })
  const active = Boolean(filters.genre || filters.year || filters.minRating || filters.sort)
  return { filters, set, clear, active }
}

export function BrowsePage({ type }: { type: MediaType }) {
  const title = type === 'movie' ? strings.browse.moviesTitle : strings.browse.seriesTitle
  usePageMeta(title)
  const kids = Boolean(useActiveProfile()?.isKids)
  const { filters, set, clear, active } = useUrlFilters()
  const genres = useGenres(type)
  const query = useInfiniteDiscover(type, { ...filters, kids: kids || undefined })

  const items = useMemo(
    () => uniqueBy(query.data?.pages.flatMap((p) => p.results) ?? [], (t) => t.id),
    [query.data],
  )
  const total = query.data?.pages[0]?.totalResults ?? 0
  const loadMore = () => {
    if (query.hasNextPage && !query.isFetchingNextPage && !query.isError) query.fetchNextPage()
  }
  const sentinel = useInView<HTMLDivElement>(loadMore, Boolean(query.hasNextPage))

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
      <header className="mb-6 flex flex-col gap-1">
        <h1 className="font-display text-3xl font-bold sm:text-4xl">{title}</h1>
        <p className="text-muted">
          {type === 'movie' ? strings.browse.moviesIntro : strings.browse.seriesIntro}
        </p>
      </header>

      <div
        role="search"
        aria-label={`${title} filters`}
        className="sticky top-14 z-20 -mx-4 mb-6 grid grid-cols-2 items-end gap-3 border-b border-border bg-bg/90 px-4 py-3 backdrop-blur-xl sm:-mx-6 sm:flex sm:flex-wrap sm:px-6 lg:top-0 lg:-mx-10 lg:px-10"
      >
        <Select
          label={strings.browse.genre}
          value={filters.genre ? String(filters.genre) : ''}
          onValueChange={(v) => set('genre', v)}
          options={[
            { value: '', label: strings.browse.anyGenre },
            ...(genres.data ?? []).map((g) => ({ value: String(g.id), label: g.name })),
          ]}
        />
        <Select
          label={strings.browse.year}
          value={filters.year ? String(filters.year) : ''}
          onValueChange={(v) => set('year', v)}
          options={[
            { value: '', label: strings.browse.anyYear },
            ...YEARS.map((y) => ({ value: y, label: y })),
          ]}
        />
        <Select
          label={strings.browse.rating}
          value={filters.minRating ? String(filters.minRating) : ''}
          onValueChange={(v) => set('rating', v)}
          options={[
            { value: '', label: strings.browse.anyRating },
            ...RATINGS.map((r) => ({ value: r, label: `${r}+ ★` })),
          ]}
        />
        <Select
          label={strings.browse.sort}
          value={filters.sort ?? 'popularity.desc'}
          onValueChange={(v) => set('sort', v === 'popularity.desc' ? '' : v)}
          options={SORTS}
        />
        {active && (
          <Button
            variant="ghost"
            size="sm"
            className="h-10"
            onClick={clear}
            icon={<FilterX className="size-4" aria-hidden />}
          >
            {strings.browse.clearFilters}
          </Button>
        )}
        <p
          className="col-span-2 self-center text-right text-sm text-muted sm:ml-auto"
          aria-live="polite"
        >
          {query.isSuccess ? strings.browse.results(total) : ''}
        </p>
      </div>

      {query.isLoading ? (
        <GridSkeleton count={18} />
      ) : query.isError && !items.length ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : !items.length ? (
        <EmptyState
          title={strings.browse.noMatches}
          body={strings.browse.noMatchesBody}
          action={
            active ? (
              <Button onClick={clear} icon={<FilterX className="size-4" aria-hidden />}>
                {strings.browse.clearFilters}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <PosterGrid label={title}>
            {items.map((t, i) => (
              <div role="listitem" key={t.id}>
                <PosterCard item={t} eager={i < 6} />
              </div>
            ))}
          </PosterGrid>

          <div ref={sentinel} className="flex min-h-24 items-center justify-center py-8">
            {query.isFetchingNextPage ? (
              <span className="inline-flex items-center gap-2 text-muted" role="status">
                <Loader2 className="size-5 animate-spin" aria-hidden />
                {strings.app.loading}
              </span>
            ) : query.isFetchNextPageError ? (
              <ErrorState
                compact
                error={query.error}
                onRetry={() => query.fetchNextPage()}
                className="w-full max-w-lg"
              />
            ) : query.hasNextPage ? (
              <Button variant="secondary" onClick={loadMore}>
                {strings.browse.loadMore}
              </Button>
            ) : (
              <p className="text-sm text-muted">{strings.browse.endOfResults}</p>
            )}
          </div>
        </>
      )}
    </div>
  )
}
