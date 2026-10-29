import { CollectionTile } from '@/components/CollectionTile'
import { collections } from '@/data/content/collections'
import { usePageMeta } from '@/lib/hooks'
import { strings } from '@/lib/strings'

export default function CollectionsPage() {
  usePageMeta(strings.collections.title, strings.collections.intro)
  return (
    <div className="px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
      <header className="mb-8 flex flex-col gap-1">
        <h1 className="font-display text-3xl font-bold sm:text-4xl">{strings.collections.title}</h1>
        <p className="max-w-2xl text-muted">{strings.collections.intro}</p>
      </header>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {collections.map((c, i) => (
          <li key={c.slug} className={i === 0 ? 'sm:col-span-2' : ''}>
            <CollectionTile collection={c} large={i === 0} className="h-full" />
          </li>
        ))}
      </ul>
    </div>
  )
}
