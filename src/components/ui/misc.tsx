import * as RSwitch from '@radix-ui/react-switch'
import * as RTabs from '@radix-ui/react-tabs'
import * as RTooltip from '@radix-ui/react-tooltip'
import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

/* ---------- Skeleton ---------- */

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('skeleton rounded-[var(--radius-card)]', className)} />
}

/* ---------- ProgressBar ---------- */

export function ProgressBar({
  value,
  label,
  className,
}: {
  value: number
  label?: string
  className?: string
}) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100)
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      aria-label={label ?? `${pct}% watched`}
      className={cn('h-1 w-full overflow-hidden rounded-full bg-white/25', className)}
    >
      <div className="h-full rounded-full bg-accent-2" style={{ width: `${pct}%` }} />
    </div>
  )
}

/* ---------- Switch ---------- */

export function Switch({
  checked,
  onCheckedChange,
  label,
  description,
  id,
}: {
  checked: boolean
  onCheckedChange: (v: boolean) => void
  label: string
  description?: string
  id: string
}) {
  return (
    <div className="flex items-start justify-between gap-6">
      <div>
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        {description && (
          <p id={`${id}-desc`} className="text-sm text-muted">
            {description}
          </p>
        )}
      </div>
      <RSwitch.Root
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        aria-describedby={description ? `${id}-desc` : undefined}
        className="relative h-7 w-12 shrink-0 rounded-full bg-surface-2 ring-1 ring-border transition-colors data-[state=checked]:bg-accent"
      >
        <RSwitch.Thumb className="block size-5 translate-x-1 rounded-full bg-white shadow transition-transform duration-200 data-[state=checked]:translate-x-6" />
      </RSwitch.Root>
    </div>
  )
}

/* ---------- Tabs ---------- */

export const Tabs = RTabs.Root
export const TabsContent = RTabs.Content

export function TabsList({
  children,
  label,
  className,
}: {
  children: ReactNode
  label: string
  className?: string
}) {
  return (
    <RTabs.List
      aria-label={label}
      className={cn(
        'inline-flex gap-1 rounded-full border border-border bg-surface p-1',
        className,
      )}
    >
      {children}
    </RTabs.List>
  )
}

export function TabsTrigger({ value, children }: { value: string; children: ReactNode }) {
  return (
    <RTabs.Trigger
      value={value}
      className="rounded-full px-4 py-1.5 text-sm font-medium text-muted transition-colors hover:text-text data-[state=active]:bg-accent data-[state=active]:text-accent-ink"
    >
      {children}
    </RTabs.Trigger>
  )
}

/* ---------- Tooltip ---------- */

// Carries its own provider so Radix Tooltip only loads with the pages that use it.
export function Tooltip({ content, children }: { content: ReactNode; children: ReactNode }) {
  return (
    <RTooltip.Provider delayDuration={300}>
      <RTooltip.Root>
        <RTooltip.Trigger asChild>{children}</RTooltip.Trigger>
        <RTooltip.Portal>
          <RTooltip.Content
            sideOffset={6}
            className="z-[70] rounded-lg bg-text px-2.5 py-1.5 text-xs font-medium text-bg shadow animate-fade-in"
          >
            {content}
          </RTooltip.Content>
        </RTooltip.Portal>
      </RTooltip.Root>
    </RTooltip.Provider>
  )
}

/* ---------- Input ---------- */

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...rest }, ref) {
    return (
      <input
        ref={ref}
        className={cn(
          'h-11 w-full rounded-xl border border-border bg-surface px-4 text-text placeholder:text-muted transition-colors hover:border-muted focus-visible:border-accent aria-[invalid=true]:border-danger',
          className,
        )}
        {...rest}
      />
    )
  },
)

/* ---------- Section heading ---------- */

export function SectionHeading({
  id,
  children,
  action,
  className,
}: {
  id?: string
  children: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('mb-3 flex items-end justify-between gap-4', className)}>
      <h2 id={id} className="font-display text-xl font-semibold sm:text-2xl">
        {children}
      </h2>
      {action}
    </div>
  )
}
