import { isRouteErrorResponse, Link, useRouteError } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'
import { NotFound } from '@/components/NotFound'
import { Logo } from '@/components/Logo'
import { buttonClasses, Button } from '@/components/ui/Button'
import { isTmdbError } from '@/data/tmdb/client'
import { strings } from '@/lib/strings'

/** Error boundary page for any route (render errors and missing routes). */
export function RouteError() {
  const error = useRouteError()
  const notFound =
    (isRouteErrorResponse(error) && error.status === 404) || (isTmdbError(error) && error.isNotFound)
  if (notFound) return <NotFound />
  console.error(error)
  // A failed lazy chunk usually means a new deploy; a reload fixes it.
  const chunkError = error instanceof Error && /dynamically imported module|Loading chunk|Importing a module script failed/i.test(error.message)
  return (
    <div role="alert" className="flex min-h-[70dvh] flex-col items-center justify-center gap-4 px-6 text-center">
      <Logo className="text-3xl" />
      <h1 className="font-display text-3xl font-bold">{strings.states.errorTitle}</h1>
      <p className="max-w-md text-muted">
        {chunkError ? 'A newer version of the site is available. Reload to continue.' : strings.states.errorBody}
      </p>
      <div className="flex gap-3">
        <Button onClick={() => window.location.reload()} icon={<RefreshCw className="size-4" aria-hidden />}>
          Reload
        </Button>
        <Link to="/" className={buttonClasses('secondary')}>
          {strings.states.goHome}
        </Link>
      </div>
    </div>
  )
}

