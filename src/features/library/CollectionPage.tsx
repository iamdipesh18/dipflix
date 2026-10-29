import { useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { NotFound } from '@/components/NotFound'
import { PosterCard } from '@/components/PosterCard'
import { GridSkeleton, PosterGrid } from '@/components/Row'
import { ErrorState, PendingState } from '@/components/states'
import { getCollection, toneGradient } from '@/data/content/collections'
import { useTitles } from '@/data/tmdb/hooks'
import { useActiveProfile } from '@/data/user/hooks'
import { usePageMeta } from '@/lib/hooks'
import { strings } from '@/lib/strings'

const KIDS_GENRES = [16, 10751, 10762]

export default function CollectionPage() {
  const { slug } = useParams()
  const collection = getCollection(slug)
  const kids = Boolean(useActiveProfile()?.isKids)
  const refs = useMemo(() => collection?.items ?? [], [collection])
  const titles = useTitles(refs)
  usePageMeta(collection?.title, collection?.description)

  const items = useMemo(() => {
    const byKey = new Map(titles.data.map((t) => [`${t.mediaType}:${t.id}`, t]))
    return refs
      .map((r) => byKey.get(`${r.mediaType}:${r.id}`))
      .filter((t) => t != null)
      .filter((t) => !kids || t.genreIds.some((g) => KIDS_GENRES.includes(g)))
  }, [refs, titles.data, kids])

  // Unknown slug goes to 404 (plan section 8).
  if (!collection) return <NotFound />

  return (
    <div>
      <header className="relative overflow-hidden px-4 pb-10 pt-8 text-white sm:px-6 lg:px-10 lg:pt-12" style={{ background: toneGradient[collection.tone] }}>
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/60 to-black/10" />
        <div className="relative max-w-3xl">
          <Link to="/collections" className="mb-6 inline-flex items-center gap-1 text-sm font-semibold text-white/85 hover:text-white">
            <ChevronLeft className="size-4" aria-hidden /> {strings.collections.title}
          </Link>
          <h1 className="font-display text-4xl font-extrabold sm:text-5xl">{collection.title}</h1>
          <p className="mt-2 text-lg font-medium text-white/90">{collection.tagline}</p>
          <p className="mt-3 text-white/85">{collection.description}</p>
        </div>
      </header>
      <div className="px-4 py-8 sm:px-6 lg:px-10">
        {(titles.isLoading || titles.fetchStatus === 'paused') && !items.length ? (
          <PendingState query={titles} skeleton={<GridSkeleton count={refs.length} />} />
        ) : titles.isError ? (
          <ErrorState error={titles.error} onRetry={titles.refetch} />
        ) : (
          <PosterGrid label={collection.title}>
            {items.map((t) => (
              <div role="listitem" key={`${t.mediaType}-${t.id}`}>
                <PosterCard item={t} />
              </div>
            ))}
          </PosterGrid>
        )}
      </div>
    </div>
  )
}
