import type { FetchStatus } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { AlertTriangle, CloudOff, SearchX } from 'lucide-react'
import { isTmdbError, TmdbError } from '@/data/tmdb/client'
import { useOnline } from '@/lib/hooks'
import { strings } from '@/lib/strings'
import { cn } from '@/lib/utils'
import { Button } from './ui/Button'

export function errorMessage(error: unknown): string {
  if (isTmdbError(error)) {
    if (error.isAuth) return strings.states.authError
    if (error.status === 429) return strings.states.rateLimited
  }
  return strings.states.errorBody
}

export function EmptyState({
  title,
  body,
  action,
  icon,
  className,
  illustration,
}: {
  title: string
  body?: ReactNode
  action?: ReactNode
  icon?: ReactNode
  className?: string
  illustration?: boolean
}) {
  return (
    <div className={cn('mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-14 text-center', className)}>
      {illustration ? (
        <EmptyIllustration />
      ) : (
        <div className="flex size-14 items-center justify-center rounded-2xl bg-surface-2 text-muted">
          {icon ?? <SearchX className="size-7" aria-hidden />}
        </div>
      )}
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      {body && <p className="text-muted">{body}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

export function ErrorState({
  error,
  onRetry,
  title,
  compact,
  className,
}: {
  error?: unknown
  onRetry?: () => void
  title?: string
  compact?: boolean
  className?: string
}) {
  const online = useOnline()
  const Icon = online ? AlertTriangle : CloudOff
  if (compact) {
    return (
      <div role="alert" className={cn('flex items-center gap-3 rounded-2xl border border-border bg-surface p-4 text-sm', className)}>
        <Icon className="size-5 shrink-0 text-danger" aria-hidden />
        <p className="flex-1 text-muted">{online ? errorMessage(error) : strings.states.offlineBody}</p>
        {onRetry && (
          <Button size="sm" variant="secondary" onClick={onRetry}>
            {strings.common.retry}
          </Button>
        )}
      </div>
    )
  }
  return (
    <div role="alert" className={cn('mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-14 text-center', className)}>
      <div className="flex size-14 items-center justify-center rounded-2xl bg-surface-2 text-danger">
        <Icon className="size-7" aria-hidden />
      </div>
      <h2 className="font-display text-xl font-semibold">{title ?? (online ? strings.states.errorTitle : strings.states.offlineTitle)}</h2>
      <p className="text-muted">{online ? errorMessage(error) : strings.states.offlineBody}</p>
      {onRetry && (
        <Button className="mt-2" onClick={onRetry}>
          {strings.common.retry}
        </Button>
      )}
    </div>
  )
}

const pausedError = new TmdbError('Network error', 0, 'network')

/**
 * Stand-in for a query with no data and no error yet. With networkMode
 * 'offlineFirst', a first fetch that fails offline pauses its retries: the
 * query stays pending but is neither loading nor errored, so a bare skeleton
 * (or `return null`) would never resolve. Paused gets an offline state instead.
 */
export function PendingState({
  query,
  skeleton,
  compact,
  className,
}: {
  query: { fetchStatus: FetchStatus; refetch: () => unknown }
  skeleton: ReactNode
  compact?: boolean
  className?: string
}) {
  if (query.fetchStatus === 'paused') {
    return (
      <ErrorState
        title={strings.states.offlineTitle}
        error={pausedError}
        onRetry={() => void query.refetch()}
        compact={compact}
        className={className}
      />
    )
  }
  return <>{skeleton}</>
}

/** A small, owned illustration: an empty film reel and a drop. */
function EmptyIllustration() {
  return (
    <svg viewBox="0 0 160 120" className="mb-2 h-28 w-auto" aria-hidden>
      <rect x="18" y="26" width="124" height="78" rx="14" fill="var(--surface-2)" />
      <rect x="30" y="38" width="30" height="40" rx="6" fill="var(--surface)" />
      <rect x="66" y="38" width="30" height="40" rx="6" fill="var(--surface)" />
      <rect x="102" y="38" width="28" height="40" rx="6" fill="var(--surface)" stroke="var(--accent)" strokeDasharray="4 4" strokeWidth="2" />
      <rect x="30" y="86" width="60" height="6" rx="3" fill="var(--border)" />
      <path d="M128 8c0 0-12 13.5-12 21a12 12 0 0 0 24 0c0-7.5-12-21-12-21z" fill="var(--accent)" />
      <path d="M125 24v10l8-5z" fill="var(--bg)" />
    </svg>
  )
}

export function OfflineBanner() {
  const online = useOnline()
  if (online) return null
  return (
    <div role="status" className="flex items-center justify-center gap-2 bg-danger px-4 py-2 text-sm font-medium text-danger-ink">
      <CloudOff className="size-4" aria-hidden />
      {strings.app.offline}
    </div>
  )
}
