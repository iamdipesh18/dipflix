import { GridSkeleton } from '@/components/Row'
import { Skeleton } from '@/components/ui/misc'
import { strings } from '@/lib/strings'

/** Generic page-shaped loading state used while a lazy route loads. */
export function PageFallback() {
  return (
    <div role="status" className="px-4 py-8 sm:px-6 lg:px-10" aria-busy="true" aria-label={strings.app.loading}>
      <Skeleton className="mb-3 h-9 w-48 rounded-lg" />
      <Skeleton className="mb-8 h-4 w-72 rounded-md" />
      <GridSkeleton count={12} />
    </div>
  )
}
