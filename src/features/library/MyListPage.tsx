import { useMemo, useState } from 'react'
import { Compass, Trash2 } from 'lucide-react'
import { toast } from '@/lib/toast'
import { PosterCard } from '@/components/PosterCard'
import { GridSkeleton, PosterGrid } from '@/components/Row'
import { EmptyState, ErrorState, PendingState } from '@/components/states'
import { Button, ButtonLink } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { Select } from '@/components/ui/Select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/misc'
import { useTitles } from '@/data/tmdb/hooks'
import { useMyList, useToggleList } from '@/data/user/hooks'
import { formatRelative } from '@/lib/format'
import { usePageMeta } from '@/lib/hooks'
import { strings } from '@/lib/strings'

type Filter = 'all' | 'movie' | 'tv'
type Sort = 'recent' | 'title'

export default function MyListPage() {
  usePageMeta(strings.list.title)
  const list = useMyList()
  const toggle = useToggleList()
  const [filter, setFilter] = useState<Filter>('all')
  const [sort, setSort] = useState<Sort>('recent')
  const items = useMemo(() => list.data ?? [], [list.data])
  const refs = useMemo(() => items.map((i) => ({ id: i.tmdbId, mediaType: i.mediaType })), [items])
  const titles = useTitles(refs)

  const notFoundCount = titles.notFound.filter(Boolean).length
  const rows = useMemo(() => {
    const byKey = new Map(titles.data.map((t) => [`${t.mediaType}:${t.id}`, t]))
    const out = items
      // Index before filtering: notFound is aligned with refs, which mirror items.
      .map((i, idx) => ({ item: i, title: byKey.get(`${i.mediaType}:${i.tmdbId}`), gone: Boolean(titles.notFound[idx]) }))
      .filter((r) => filter === 'all' || r.item.mediaType === filter)
      // Titles TMDB no longer has stay listed as placeholders so they can still be removed.
      .filter((r) => r.title || r.gone)
    if (sort === 'title') {
      out.sort((a, b) => (a.title && b.title ? a.title.title.localeCompare(b.title.title) : a.title ? -1 : b.title ? 1 : 0))
    }
    return out
  }, [items, titles.data, titles.notFound, filter, sort])

  const remove = (tmdbId: number, mediaType: 'movie' | 'tv', name: string) =>
    toggle.mutate(
      { tmdbId, mediaType, add: false },
      {
        onSuccess: () =>
          toast(strings.common.removedFromList, {
            description: name,
            action: { label: 'Undo', onClick: () => toggle.mutate({ tmdbId, mediaType, add: true }) },
          }),
      },
    )

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
      <header className="mb-6 flex flex-col gap-1">
        <h1 className="font-display text-3xl font-bold sm:text-4xl">{strings.list.title}</h1>
        <p className="text-muted">
          {strings.list.intro} {items.length > 0 && <span>({strings.common.itemsCount(items.length)})</span>}
        </p>
      </header>

      {items.length === 0 && !list.isLoading ? (
        <EmptyState
          illustration
          title={strings.list.emptyTitle}
          body={strings.list.emptyBody}
          action={
            <ButtonLink to="/movies" icon={<Compass className="size-5" aria-hidden />}>
              {strings.list.browse}
            </ButtonLink>
          }
        />
      ) : (
        <>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
              <TabsList label="Filter by type">
                <TabsTrigger value="all">{strings.list.filterAll}</TabsTrigger>
                <TabsTrigger value="movie">{strings.list.filterMovies}</TabsTrigger>
                <TabsTrigger value="tv">{strings.list.filterSeries}</TabsTrigger>
              </TabsList>
            </Tabs>
            <Select
              label="Sort"
              value={sort}
              onValueChange={(v) => setSort(v as Sort)}
              options={[
                { value: 'recent', label: strings.list.sortRecent },
                { value: 'title', label: strings.list.sortTitle },
              ]}
            />
          </div>

          {(titles.isLoading || titles.fetchStatus === 'paused') && rows.length === 0 ? (
            <PendingState query={titles} skeleton={<GridSkeleton count={Math.min(items.length, 12)} />} />
          ) : titles.isError && notFoundCount === 0 ? (
            <ErrorState error={titles.error} onRetry={titles.refetch} />
          ) : rows.length === 0 ? (
            <EmptyState title={strings.list.noneOfType} action={<ButtonLink to={filter === 'tv' ? '/series' : '/movies'} variant="secondary">{strings.list.browse}</ButtonLink>} />
          ) : (
            <PosterGrid label={strings.list.title}>
              {rows.map(({ item, title }) =>
                title ? (
                  <div role="listitem" key={`${item.mediaType}-${item.tmdbId}`} className="group/remove relative">
                    <PosterCard item={title} subtitle={`Added ${formatRelative(item.addedAt)}`} />
                    <IconButton
                      label={`${strings.common.remove} ${title.title}`}
                      icon={<Trash2 />}
                      variant="glass"
                      size="sm"
                      className="absolute left-2 top-9 opacity-100 transition-opacity sm:opacity-0 sm:group-hover/remove:opacity-100 sm:focus-visible:opacity-100"
                      onClick={() => remove(item.tmdbId, item.mediaType, title.title)}
                    />
                  </div>
                ) : (
                  <div role="listitem" key={`${item.mediaType}-${item.tmdbId}`}>
                    <div className="flex aspect-[3/4] flex-col items-center justify-center gap-3 rounded-[var(--radius-card)] border border-dashed border-border bg-surface-2 p-3 text-center">
                      <p className="font-semibold">{strings.list.unavailableTitle}</p>
                      <p className="text-xs text-muted">{strings.list.unavailableBody}</p>
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={<Trash2 className="size-4" aria-hidden />}
                        aria-label={`${strings.common.remove} ${strings.list.unavailableTitle}`}
                        onClick={() => remove(item.tmdbId, item.mediaType, strings.list.unavailableTitle)}
                      >
                        {strings.common.remove}
                      </Button>
                    </div>
                    <p className="mt-2 text-sm text-muted">{`Added ${formatRelative(item.addedAt)}`}</p>
                  </div>
                ),
              )}
            </PosterGrid>
          )}
          {titles.failed - notFoundCount > 0 && !(titles.isError && notFoundCount === 0) && (
            <p className="mt-6 text-sm text-muted">
              {strings.list.failedCount(titles.failed - notFoundCount)}{' '}
              <button className="font-semibold text-link hover:underline" onClick={titles.refetch}>
                {strings.common.retry}
              </button>
            </p>
          )}
        </>
      )}
    </div>
  )
}
