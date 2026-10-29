import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { NotFound } from '@/components/NotFound'
import { PosterCard } from '@/components/PosterCard'
import { PosterGrid } from '@/components/Row'
import { TmdbImage } from '@/components/TmdbImage'
import { ErrorState, PendingState } from '@/components/states'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/misc'
import { isTmdbError } from '@/data/tmdb/client'
import { usePerson } from '@/data/tmdb/hooks'
import type { PersonDetail } from '@/data/tmdb/types'
import { formatDate } from '@/lib/format'
import { usePageMeta } from '@/lib/hooks'
import { strings } from '@/lib/strings'

export default function PersonPage() {
  const id = Number(useParams().id)
  const q = usePerson(id)
  const p = q.data
  usePageMeta(p?.name, p?.biography)

  if (!Number.isFinite(id) || id <= 0) return <NotFound />
  if (q.isError) {
    if (isTmdbError(q.error) && q.error.isNotFound) return <NotFound />
    return <ErrorState error={q.error} onRetry={() => q.refetch()} className="py-24" />
  }
  if (!p) return <PendingState query={q} skeleton={<PersonSkeleton />} className="py-24" />
  // Keyed so local state (the expanded bio) resets when moving between people.
  return <PersonContent key={id} p={p} />
}

function PersonContent({ p }: { p: PersonDetail }) {
  const [expanded, setExpanded] = useState(false)
  const bio = p.biography || strings.detail.noBio
  const long = bio.length > 600

  return (
    <article className="px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
      <header className="mb-10 flex flex-col gap-6 sm:flex-row sm:items-start">
        <TmdbImage
          path={p.profilePath}
          kind="profile"
          size="w342"
          sizes="(min-width: 640px) 208px, 176px"
          alt={p.name}
          seed={p.id}
          width={342}
          height={456}
          eager
          mediaType="person"
          className="mx-auto aspect-[3/4] w-44 shrink-0 rounded-[var(--radius-card)] shadow-[var(--shadow)] sm:mx-0 sm:w-52"
        />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-4xl font-extrabold">{p.name}</h1>
          <p className="mt-2 text-sm text-muted">
            {[p.department, p.birthday && `${strings.detail.born} ${formatDate(p.birthday)}`, p.placeOfBirth].filter(Boolean).join(' · ')}
          </p>
          <h2 className="mt-6 font-display text-lg font-semibold">{strings.detail.biography}</h2>
          <p className={`mt-2 max-w-3xl whitespace-pre-line leading-relaxed ${!expanded && long ? 'line-clamp-6' : ''}`}>{bio}</p>
          {long && (
            <Button variant="ghost" size="sm" className="mt-2 -ml-3" onClick={() => setExpanded((e) => !e)} aria-expanded={expanded}>
              {expanded ? strings.detail.showLess : strings.detail.readMore}
            </Button>
          )}
        </div>
      </header>
      {p.credits.length > 0 && (
        <section aria-labelledby="filmography">
          <h2 id="filmography" className="mb-4 font-display text-xl font-semibold">
            {strings.detail.filmography} <span className="text-base font-normal text-muted">({p.credits.length})</span>
          </h2>
          <PosterGrid label={strings.detail.filmography}>
            {p.credits.slice(0, 60).map((c) => (
              <div role="listitem" key={`${c.mediaType}-${c.id}`}>
                <PosterCard item={c} subtitle={[c.year, c.character].filter(Boolean).join(' · ')} />
              </div>
            ))}
          </PosterGrid>
        </section>
      )}
    </article>
  )
}

function PersonSkeleton() {
  return (
    <div className="flex flex-col gap-6 px-4 py-10 sm:flex-row sm:px-6 lg:px-10" aria-busy="true" aria-label={strings.app.loading}>
      <Skeleton className="mx-auto aspect-[3/4] w-48 sm:mx-0" />
      <div className="flex flex-1 flex-col gap-3">
        <Skeleton className="h-10 w-1/2 rounded-lg" />
        <Skeleton className="h-4 w-1/3 rounded-md" />
        <Skeleton className="h-24 w-full rounded-lg" />
      </div>
    </div>
  )
}
