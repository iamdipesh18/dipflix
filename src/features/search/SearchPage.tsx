import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Clock, Loader2, Search as SearchIcon, X } from 'lucide-react'
import { PosterCard } from '@/components/PosterCard'
import { GridSkeleton, PosterGrid, Row } from '@/components/Row'
import { TmdbImage } from '@/components/TmdbImage'
import { EmptyState, ErrorState } from '@/components/states'
import { IconButton } from '@/components/ui/IconButton'
import { config } from '@/config'
import { useList, useSearch } from '@/data/tmdb/hooks'
import type { PersonSummary, TitleSummary } from '@/data/tmdb/types'
import { useActiveProfile, useRecentSearches } from '@/data/user/hooks'
import { useDebouncedValue, usePageMeta } from '@/lib/hooks'
import { strings } from '@/lib/strings'

export default function SearchPage() {
  const [params, setParams] = useSearchParams()
  const urlQ = params.get('q') ?? ''
  const [input, setInput] = useState(urlQ)
  const debounced = useDebouncedValue(input, config.limits.searchDebounceMs)
  const kids = Boolean(useActiveProfile()?.isKids)
  const term = debounced.trim()
  const ready = term.length >= config.limits.searchMinChars
  const search = useSearch(term, kids)
  const { recents, add, remove, clear } = useRecentSearches()
  const inputRef = useRef<HTMLInputElement>(null)
  usePageMeta(urlQ ? strings.search.resultsFor(urlQ) : strings.search.title)

  // Push the debounced term to the URL (shareable, survives reload). Only reacts to
  // typing, so an Enter or a back navigation is never overwritten by a stale value.
  const lastDebounced = useRef(debounced)
  useEffect(() => {
    if (debounced === lastDebounced.current) return
    lastDebounced.current = debounced
    const q = debounced.trim()
    setParams(q ? { q } : {}, { replace: true })
  }, [debounced, setParams])

  // Back/forward or a recent-search click changes the URL; mirror it into the box.
  useEffect(() => {
    setInput((cur) => (cur.trim() === urlQ.trim() ? cur : urlQ))
  }, [urlQ])

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    const t = input.trim()
    if (t.length >= config.limits.searchMinChars) {
      add(t)
      setParams({ q: t }, { replace: true })
    }
    inputRef.current?.blur()
  }

  const results = search.data
  const showResults = ready && results && results.totalResults > 0
  const noResults = ready && search.isSuccess && !search.isPlaceholderData && results?.totalResults === 0
  const pending = ready && (search.isLoading || (search.isFetching && search.isPlaceholderData))

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
      <h1 className="mb-4 font-display text-3xl font-bold sm:text-4xl">{strings.search.title}</h1>
      <form role="search" onSubmit={onSubmit} className="relative mb-8 max-w-3xl">
        <label htmlFor="search-input" className="sr-only">
          {strings.search.label}
        </label>
        <SearchIcon className="pointer-events-none absolute left-5 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden />
        <input
          ref={inputRef}
          id="search-input"
          type="search"
          autoFocus
          autoComplete="off"
          enterKeyHint="search"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={strings.search.placeholder}
          className="h-14 w-full rounded-full border border-border bg-surface pl-14 pr-24 text-lg text-text shadow-sm placeholder:text-muted hover:border-muted focus-visible:border-accent [&::-webkit-search-cancel-button]:hidden"
        />
        <div className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1">
          {pending && <Loader2 className="size-5 animate-spin text-muted" aria-label={strings.app.loading} />}
          {input && (
            <IconButton
              label={strings.common.clear}
              icon={<X />}
              size="sm"
              onClick={() => {
                setInput('')
                inputRef.current?.focus()
              }}
            />
          )}
        </div>
      </form>

      <div aria-live="polite" className="sr-only">
        {showResults ? `${results.totalResults} results` : noResults ? strings.search.noResults(term) : ''}
      </div>

      {!ready ? (
        <IdleState
          tooShort={input.trim().length > 0}
          recents={recents}
          onPick={(q) => {
            setInput(q)
            add(q)
          }}
          onRemove={remove}
          onClear={clear}
          kids={kids}
        />
      ) : search.isError && !results ? (
        <ErrorState error={search.error} onRetry={() => search.refetch()} />
      ) : search.isLoading ? (
        <GridSkeleton count={12} />
      ) : noResults ? (
        <>
          <EmptyState title={strings.search.noResults(term)} body={strings.search.noResultsBody} />
          <Suggestions kids={kids} />
        </>
      ) : showResults ? (
        <div className={pending ? 'opacity-60 transition-opacity' : 'transition-opacity'} onClickCapture={() => add(term)}>
          <ResultGroup title={strings.search.movies} items={results.movies} />
          <ResultGroup title={strings.search.series} items={results.series} />
          <PeopleGroup people={results.people} />
        </div>
      ) : null}
    </div>
  )
}

function ResultGroup({ title, items }: { title: string; items: TitleSummary[] }) {
  if (!items.length) return null
  return (
    <section className="mb-10" aria-label={title}>
      <h2 className="mb-4 font-display text-xl font-semibold">
        {title} <span className="text-base font-normal text-muted">({items.length})</span>
      </h2>
      <PosterGrid label={title}>
        {items.map((t) => (
          <div role="listitem" key={`${t.mediaType}-${t.id}`}>
            <PosterCard item={t} />
          </div>
        ))}
      </PosterGrid>
    </section>
  )
}

function PeopleGroup({ people }: { people: PersonSummary[] }) {
  if (!people.length) return null
  return (
    <section className="mb-10" aria-label={strings.search.people}>
      <h2 className="mb-4 font-display text-xl font-semibold">
        {strings.search.people} <span className="text-base font-normal text-muted">({people.length})</span>
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {people.map((p) => (
          <li key={p.id}>
            <Link to={`/person/${p.id}`} className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3 transition-colors hover:border-muted hover:bg-surface-2">
              <TmdbImage path={p.profilePath} kind="profile" alt="" seed={p.id} width={185} height={185} mediaType="person" sizes="56px" className="size-14 shrink-0 rounded-full" />
              <span className="min-w-0">
                <span className="block truncate font-semibold">{p.name}</span>
                <span className="block truncate text-sm text-muted">
                  {[p.department, p.knownFor.join(', ')].filter(Boolean).join(' · ')}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function IdleState({
  tooShort,
  recents,
  onPick,
  onRemove,
  onClear,
  kids,
}: {
  tooShort: boolean
  recents: string[]
  onPick: (q: string) => void
  onRemove: (q: string) => void
  onClear: () => void
  kids: boolean
}) {
  return (
    <div className="flex flex-col gap-10">
      {tooShort && <p className="text-muted">{strings.search.tooShort}</p>}
      <section aria-labelledby="recent-heading" className="max-w-3xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="recent-heading" className="font-display text-xl font-semibold">
            {strings.search.recent}
          </h2>
          {recents.length > 0 && (
            <button onClick={onClear} className="text-sm font-semibold text-link hover:underline">
              {strings.search.clearRecent}
            </button>
          )}
        </div>
        {recents.length ? (
          <ul className="flex flex-wrap gap-2">
            {recents.map((q) => (
              <li key={q} className="flex items-center rounded-full border border-border bg-surface pl-1">
                <button onClick={() => onPick(q)} className="inline-flex h-9 items-center gap-2 rounded-full px-3 text-sm hover:text-accent-text">
                  <Clock className="size-4 text-muted" aria-hidden />
                  {q}
                </button>
                <IconButton label={strings.search.removeRecent(q)} icon={<X />} size="sm" onClick={() => onRemove(q)} className="mr-0.5" />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">{strings.search.noRecent}</p>
        )}
      </section>
      <Suggestions kids={kids} />
    </div>
  )
}

function Suggestions({ kids }: { kids: boolean }) {
  const trending = useList('trending', kids)
  return (
    <div className="-mx-4 sm:-mx-6 lg:-mx-10">
      <Row title={strings.search.suggestions} items={trending.data} isLoading={trending.isLoading} error={trending.error} onRetry={() => trending.refetch()} />
    </div>
  )
}
