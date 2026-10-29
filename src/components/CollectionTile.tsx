import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { toneGradient, type Collection } from '@/data/content/collections'
import { strings } from '@/lib/strings'
import { cn } from '@/lib/utils'

/** Large editorial tile for a hand-curated collection. */
export function CollectionTile({ collection, className, large }: { collection: Collection; className?: string; large?: boolean }) {
  return (
    <Link
      to={`/collections/${collection.slug}`}
      className={cn(
        'group relative flex flex-col justify-end overflow-hidden rounded-3xl p-5 text-white shadow-sm transition-transform duration-200 ease-out hover:-translate-y-1 focus-visible:-translate-y-1 sm:p-6',
        large ? 'min-h-64 sm:min-h-72' : 'min-h-48',
        className,
      )}
      style={{ background: toneGradient[collection.tone] }}
    >
      <div
        aria-hidden
        className="absolute -right-10 -top-10 size-48 rounded-full bg-white/15 blur-2xl transition-transform duration-300 group-hover:scale-110"
      />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
      <div className="relative">
        <p className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-white/80">
          {strings.collections.titles(collection.items.length)}
        </p>
        <h3 className={cn('font-display font-bold leading-tight', large ? 'text-3xl sm:text-4xl' : 'text-2xl')}>{collection.title}</h3>
        <p className="mt-1 max-w-sm text-sm text-white/85">{collection.tagline}</p>
      </div>
      <ArrowUpRight className="absolute right-5 top-5 size-6 opacity-70 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
    </Link>
  )
}
