import { config } from '@/config'
import { cn } from '@/lib/utils'

/** The Dipflix wordmark: "dip" in the heading font with a small play-triangle drop. */
export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 font-display font-extrabold tracking-tight', className)}>
      <svg viewBox="0 0 24 30" className="h-[1.1em] w-auto" aria-hidden>
        <path d="M12 1C12 1 2 12.5 2 19a10 10 0 0 0 20 0C22 12.5 12 1 12 1z" fill="var(--accent)" />
        <path d="M9.5 15v9l7.5-4.5z" fill="var(--bg)" />
      </svg>
      {!compact && (
        <span className="text-[1em] leading-none">
          dip<span className="text-accent-text">flix</span>
        </span>
      )}
      <span className="sr-only">{config.appName}</span>
    </span>
  )
}
